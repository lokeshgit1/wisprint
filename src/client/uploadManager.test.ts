import { describe, expect, it, vi } from "vitest";
import { uploadFilesBatch, type UploadTask } from "@/client/uploadManager";

function makeTask(id: string, size = 1000): UploadTask {
  return {
    clientFileId: id,
    file: new File([new Uint8Array(size)], `${id}.pdf`, { type: "application/pdf" }),
    signedUrl: `https://storage.example/${id}`,
    contentType: "application/pdf",
  };
}

describe("client/uploadManager", () => {
  it("TC-UNIT-15 enforces concurrency 2, retries 5xx with backoff, and treats 409 as uploaded", async () => {
    let active = 0;
    let maxActive = 0;
    const attempts: Record<string, number> = {};
    const sleepCalls: number[] = [];

    const transport = vi.fn(async ({ url, onProgress }) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      attempts[url] = (attempts[url] ?? 0) + 1;

      await Promise.resolve();
      onProgress(500, 1000);
      active -= 1;

      if (url.endsWith("/c1") && attempts[url] === 1) {
        return { status: 503 };
      }
      if (url.endsWith("/c2")) {
        return { status: 409 };
      }
      return { status: 200 };
    });

    const result = await uploadFilesBatch({
      tasks: [makeTask("c1"), makeTask("c2"), makeTask("c3")],
      concurrency: 2,
      retryDelaysMs: [1000, 3000, 9000],
      randomFn: () => 0.5,
      sleepFn: async (ms) => {
        sleepCalls.push(ms);
      },
      transport,
      onUpdate: () => undefined,
    });

    expect(maxActive).toBeLessThanOrEqual(2);
    expect(result.allSucceeded).toBe(true);
    expect(result.progress.c1?.status).toBe("uploaded");
    expect(result.progress.c2?.status).toBe("uploaded");
    expect(result.progress.c3?.status).toBe("uploaded");
    expect(sleepCalls).toEqual([1000]);
  });

  it("TC-UNIT-15 does not retry non-retryable 400 errors and supports cancellation", async () => {
    const transport = vi.fn(async () => ({ status: 400 }));
    const sleepFn = vi.fn(async () => undefined);

    const res = await uploadFilesBatch({
      tasks: [makeTask("c1")],
      transport,
      sleepFn,
      onUpdate: () => undefined,
    });

    expect(transport).toHaveBeenCalledTimes(1);
    expect(sleepFn).not.toHaveBeenCalled();
    expect(res.allSucceeded).toBe(false);
    expect(res.progress.c1?.status).toBe("failed");

    const abortMap = new Map<string, AbortController>();
    const ac = new AbortController();
    ac.abort();
    abortMap.set("c2", ac);

    const abortedRes = await uploadFilesBatch({
      tasks: [makeTask("c2")],
      abortSignals: abortMap,
      transport,
      onUpdate: () => undefined,
    });
    expect(abortedRes.progress.c2?.status).toBe("cancelled");
  });
});
