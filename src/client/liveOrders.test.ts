import { afterEach, describe, expect, it, vi } from "vitest";
import {
  LiveOrdersController,
  mergeOrdersByVersion,
  type ConnectionStatus,
  type RealtimeChannelLike,
  type RealtimeClientLike,
} from "@/client/liveOrders";
import { POLL_FALLBACK_DEGRADED_MS, POLL_FALLBACK_MS, REALTIME_DEBOUNCE_MS } from "@/lib/constants";

function createMockRealtimeHarness() {
  let changeHandler: (() => void) | null = null;
  let statusHandler: ((status: string) => void) | null = null;
  const setAuth = vi.fn();
  const removeChannel = vi.fn();

  const channel: RealtimeChannelLike = {
    on: (_event, _filter, cb) => {
      changeHandler = cb;
      return channel;
    },
    subscribe: (cb) => {
      statusHandler = cb;
      return channel;
    },
  };

  const client: RealtimeClientLike = {
    channel: () => channel,
    removeChannel,
    realtime: { setAuth },
  };

  return {
    client,
    setAuth,
    removeChannel,
    emitChange: () => changeHandler?.(),
    emitStatus: (status: string) => statusHandler?.(status),
  };
}

describe("client/liveOrders", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("TC-UNIT-16 debounces bursts over 500 ms and enforces single-flight sync with 1 follow-up", async () => {
    vi.useFakeTimers();
    const harness = createMockRealtimeHarness();

    let resolveFirst!: () => void;
    let callCount = 0;
    const onSync = vi.fn(async () => {
      callCount += 1;
      if (callCount === 1) {
        await new Promise<void>((resolve) => {
          resolveFirst = resolve;
        });
      }
    });

    const controller = new LiveOrdersController({
      storeId: "11111111-1111-4111-8111-111111111111",
      realtimeEnabled: true,
      onSync,
      getToken: async () => "jwt-token",
      createClient: () => harness.client,
    });

    controller.start();

    // Burst of 5 realtime events within 500 ms must coalesce into 1 sync
    harness.emitChange();
    vi.advanceTimersByTime(200);
    harness.emitChange();
    vi.advanceTimersByTime(200);
    harness.emitChange();
    expect(onSync).toHaveBeenCalledTimes(0);

    await vi.advanceTimersByTimeAsync(REALTIME_DEBOUNCE_MS);
    expect(onSync).toHaveBeenCalledTimes(1);

    // Triggering 2 more changes while first sync is still in-flight queues strictly 1 follow-up
    harness.emitChange();
    await vi.advanceTimersByTimeAsync(REALTIME_DEBOUNCE_MS);
    harness.emitChange();
    await vi.advanceTimersByTimeAsync(REALTIME_DEBOUNCE_MS);
    expect(onSync).toHaveBeenCalledTimes(1);

    resolveFirst();
    await vi.advanceTimersByTimeAsync(0);
    expect(onSync).toHaveBeenCalledTimes(2);

    controller.destroy();
    expect(harness.removeChannel).toHaveBeenCalledTimes(1);
  });

  it("TC-UNIT-16 falls back to 30 s polling on CHANNEL_ERROR and recovers cleanly on SUBSCRIBED", async () => {
    vi.useFakeTimers();
    const harness = createMockRealtimeHarness();
    const statuses: ConnectionStatus[] = [];
    const onSync = vi.fn(async () => undefined);

    const controller = new LiveOrdersController({
      storeId: "11111111-1111-4111-8111-111111111111",
      realtimeEnabled: true,
      onSync,
      getToken: async () => "jwt-token",
      createClient: () => harness.client,
      onStatusChange: (status) => statuses.push(status),
    });

    controller.start();
    harness.emitStatus("CHANNEL_ERROR");
    expect(controller.getStatus()).toBe("reconnecting");

    await vi.advanceTimersByTimeAsync(POLL_FALLBACK_MS);
    expect(onSync).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(POLL_FALLBACK_MS);
    expect(onSync).toHaveBeenCalledTimes(2);

    harness.emitStatus("SUBSCRIBED");
    await vi.advanceTimersByTimeAsync(0);
    expect(controller.getStatus()).toBe("live");
    // SUBSCRIBED triggers immediate sync once, then polling stops
    expect(onSync).toHaveBeenCalledTimes(3);

    await vi.advanceTimersByTimeAsync(POLL_FALLBACK_MS * 2);
    expect(onSync).toHaveBeenCalledTimes(3);
    expect(statuses).toContain("reconnecting");
    expect(statuses[statuses.length - 1]).toBe("live");

    controller.destroy();
  });

  it("TC-UNIT-16 polls every 10 s when FEATURE_REALTIME=false and handles offline transition", async () => {
    vi.useFakeTimers();
    const onSync = vi.fn(async () => undefined);

    const controller = new LiveOrdersController({
      storeId: "11111111-1111-4111-8111-111111111111",
      realtimeEnabled: false,
      onSync,
      getToken: async () => null,
    });

    controller.start();
    expect(controller.getStatus()).toBe("reconnecting");

    await vi.advanceTimersByTimeAsync(POLL_FALLBACK_DEGRADED_MS);
    expect(onSync).toHaveBeenCalledTimes(1);

    controller.handleOnlineState(false);
    expect(controller.getStatus()).toBe("offline");
    await vi.advanceTimersByTimeAsync(POLL_FALLBACK_DEGRADED_MS * 2);
    expect(onSync).toHaveBeenCalledTimes(1);

    controller.destroy();
  });

  it("TC-UNIT-16 never overwrites higher local order version during merge", () => {
    const merged = mergeOrdersByVersion(
      [
        { id: "o1", version: 3, status: "COMPLETED" },
        { id: "o2", version: 1, status: "NEW" },
      ],
      [
        { id: "o1", version: 2, status: "PRINTING" },
        { id: "o2", version: 2, status: "PRINTING" },
      ],
    );

    expect(merged).toEqual([
      { id: "o1", version: 3, status: "COMPLETED" },
      { id: "o2", version: 2, status: "PRINTING" },
    ]);
  });
});
