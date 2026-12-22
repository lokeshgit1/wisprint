"use client";

import { useEffect, useRef, useState } from "react";
import { createRealtimeClient } from "@/client/supabaseBrowser";
import {
  POLL_FALLBACK_DEGRADED_MS,
  POLL_FALLBACK_MS,
  REALTIME_DEBOUNCE_MS,
  STALE_REFETCH_MS,
  TOKEN_REFRESH_MS,
} from "@/lib/constants";

export type ConnectionStatus = "live" | "reconnecting" | "offline";

export type RealtimeChannelLike = {
  on: (
    event: "postgres_changes",
    filter: {
      event: "*";
      schema: "public";
      table: "orders";
      filter: string;
    },
    callback: () => void,
  ) => RealtimeChannelLike;
  subscribe: (callback: (status: string) => void) => RealtimeChannelLike;
};

export type RealtimeClientLike = {
  channel: (name: string) => RealtimeChannelLike;
  removeChannel: (channel: RealtimeChannelLike) => Promise<unknown> | void;
  realtime: {
    setAuth: (token?: string) => Promise<void> | void;
  };
};

export type LiveOrdersControllerOptions = {
  storeId: string;
  realtimeEnabled: boolean;
  onSync: () => Promise<void>;
  getToken: () => Promise<string | null>;
  createClient?: (getToken: () => Promise<string | null>) => RealtimeClientLike | null;
  onStatusChange?: (status: ConnectionStatus) => void;
  now?: () => number;
};

/**
 * Pure monotonic merge helper: never overwrites a local order summary with
 * an older server version during out-of-order Realtime/action responses.
 */
export function mergeOrdersByVersion<T extends { id: string; version: number }>(
  current: readonly T[],
  incoming: readonly T[],
): T[] {
  const byId = new Map<string, T>();
  for (const item of current) {
    byId.set(item.id, item);
  }

  return incoming.map((nextItem) => {
    const existing = byId.get(nextItem.id);
    if (existing && existing.version > nextItem.version) {
      return existing;
    }
    return nextItem;
  });
}

function isBrowserOnline(): boolean {
  if (typeof navigator === "undefined" || typeof navigator.onLine !== "boolean") {
    return true;
  }
  return navigator.onLine;
}

export class LiveOrdersController {
  private readonly options: LiveOrdersControllerOptions;
  private readonly now: () => number;
  private status: ConnectionStatus;
  private client: RealtimeClientLike | null = null;
  private channel: RealtimeChannelLike | null = null;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private tokenTimer: ReturnType<typeof setInterval> | null = null;
  private inFlight = false;
  private pendingFollowUp = false;
  private destroyed = false;
  private lastSyncAtMs: number;
  private removeEnvListeners: (() => void) | null = null;

  constructor(options: LiveOrdersControllerOptions) {
    this.options = options;
    this.now = options.now ?? (() => Date.now());
    this.lastSyncAtMs = this.now();

    const online = isBrowserOnline();
    if (!online) {
      this.status = "offline";
    } else if (options.realtimeEnabled) {
      this.status = "live";
    } else {
      this.status = "reconnecting";
    }
  }

  public getStatus(): ConnectionStatus {
    return this.status;
  }

  private setStatus(next: ConnectionStatus): void {
    if (this.status === next) {
      return;
    }
    this.status = next;
    this.options.onStatusChange?.(next);
  }

  public start(): void {
    if (this.destroyed) {
      return;
    }

    this.attachBrowserListeners();
    this.options.onStatusChange?.(this.status);

    const online = isBrowserOnline();
    if (!online) {
      this.setStatus("offline");
      return;
    }

    if (!this.options.realtimeEnabled) {
      this.setStatus("reconnecting");
      this.startPolling(POLL_FALLBACK_DEGRADED_MS);
      return;
    }

    this.connectRealtime();
  }

  public notifyRealtimeChange(): void {
    if (this.destroyed) {
      return;
    }
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      void this.triggerSyncNow();
    }, REALTIME_DEBOUNCE_MS);
  }

  public async triggerSyncNow(): Promise<void> {
    if (this.destroyed) {
      return;
    }
    if (this.inFlight) {
      this.pendingFollowUp = true;
      return;
    }

    this.inFlight = true;
    try {
      await this.options.onSync();
      this.lastSyncAtMs = this.now();
    } catch {
      // Transient fetch failures recover on subsequent Realtime or poll tick.
    } finally {
      this.inFlight = false;
      if (this.pendingFollowUp && !this.destroyed) {
        this.pendingFollowUp = false;
        void this.triggerSyncNow();
      }
    }
  }

  public handleVisibilityChange(visible: boolean): void {
    if (!visible || this.destroyed) {
      return;
    }
    const stale = this.now() - this.lastSyncAtMs >= STALE_REFETCH_MS;
    if (stale || this.status !== "live") {
      void this.triggerSyncNow();
    } else {
      void this.triggerSyncNow();
    }
  }

  public handleOnlineState(isOnline: boolean): void {
    if (this.destroyed) {
      return;
    }
    if (!isOnline) {
      this.stopPolling();
      this.setStatus("offline");
      return;
    }

    if (!this.options.realtimeEnabled) {
      this.setStatus("reconnecting");
      this.startPolling(POLL_FALLBACK_DEGRADED_MS);
      void this.triggerSyncNow();
      return;
    }

    this.setStatus("reconnecting");
    this.connectRealtime();
    void this.triggerSyncNow();
  }

  private connectRealtime(): void {
    if (this.client && this.channel) {
      return;
    }

    const factory =
      this.options.createClient ??
      ((getToken: () => Promise<string | null>) =>
        createRealtimeClient(getToken) as unknown as RealtimeClientLike | null);

    const client = factory(this.options.getToken);
    if (!client) {
      this.setStatus("reconnecting");
      this.startPolling(POLL_FALLBACK_MS);
      return;
    }

    this.client = client;

    void this.refreshAuth();
    if (!this.tokenTimer) {
      this.tokenTimer = setInterval(() => {
        void this.refreshAuth();
      }, TOKEN_REFRESH_MS);
    }

    const channel = client
      .channel(`orders:${this.options.storeId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `store_id=eq.${this.options.storeId}`,
        },
        () => {
          this.notifyRealtimeChange();
        },
      )
      .subscribe((channelStatus) => {
        if (this.destroyed) {
          return;
        }
        if (!isBrowserOnline()) {
          this.setStatus("offline");
          this.stopPolling();
          return;
        }

        if (channelStatus === "SUBSCRIBED") {
          this.setStatus("live");
          this.stopPolling();
          void this.triggerSyncNow();
          return;
        }

        if (
          channelStatus === "CHANNEL_ERROR" ||
          channelStatus === "TIMED_OUT" ||
          channelStatus === "CLOSED"
        ) {
          this.setStatus("reconnecting");
          this.startPolling(POLL_FALLBACK_MS);
        }
      });

    this.channel = channel;
  }

  private async refreshAuth(): Promise<void> {
    if (!this.client || this.destroyed) {
      return;
    }
    try {
      const token = await this.options.getToken();
      if (token && !this.destroyed) {
        await this.client.realtime.setAuth(token);
      }
    } catch {
      // Retry next TOKEN_REFRESH_MS interval cleanly.
    }
  }

  private startPolling(intervalMs: number): void {
    if (this.pollTimer || this.destroyed) {
      return;
    }
    this.pollTimer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) {
        return;
      }
      void this.triggerSyncNow();
    }, intervalMs);
  }

  private stopPolling(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private attachBrowserListeners(): void {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return;
    }
    const onOnline = () => this.handleOnlineState(true);
    const onOffline = () => this.handleOnlineState(false);
    const onVisibility = () => this.handleVisibilityChange(!document.hidden);

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVisibility);

    this.removeEnvListeners = () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    this.stopPolling();
    if (this.tokenTimer) {
      clearInterval(this.tokenTimer);
      this.tokenTimer = null;
    }
    this.removeEnvListeners?.();
    this.removeEnvListeners = null;

    if (this.client && this.channel) {
      void this.client.removeChannel(this.channel);
    }
    this.channel = null;
    this.client = null;
  }
}

export function useLiveOrders(params: {
  storeId: string;
  realtimeEnabled: boolean;
  onSync: () => Promise<void>;
  getToken: () => Promise<string | null>;
}): { status: ConnectionStatus; triggerSyncNow: () => Promise<void> } {
  const [status, setStatus] = useState<ConnectionStatus>(() => {
    if (!isBrowserOnline()) {
      return "offline";
    }
    return params.realtimeEnabled ? "live" : "reconnecting";
  });

  const onSyncRef = useRef(params.onSync);
  const getTokenRef = useRef(params.getToken);
  const controllerRef = useRef<LiveOrdersController | null>(null);

  useEffect(() => {
    onSyncRef.current = params.onSync;
  }, [params.onSync]);

  useEffect(() => {
    getTokenRef.current = params.getToken;
  }, [params.getToken]);

  useEffect(() => {
    const controller = new LiveOrdersController({
      storeId: params.storeId,
      realtimeEnabled: params.realtimeEnabled,
      onSync: () => onSyncRef.current(),
      getToken: () => getTokenRef.current(),
      onStatusChange: (nextStatus) => {
        setStatus(nextStatus);
      },
    });
    controllerRef.current = controller;
    controller.start();

    return () => {
      controller.destroy();
      if (controllerRef.current === controller) {
        controllerRef.current = null;
      }
    };
  }, [params.storeId, params.realtimeEnabled]);

  return {
    status,
    triggerSyncNow: async () => {
      await controllerRef.current?.triggerSyncNow();
    },
  };
}
