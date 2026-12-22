import {
  UPLOAD_CONCURRENCY,
  UPLOAD_RETRY_DELAYS_MS,
  UPLOAD_STALL_TIMEOUT_MS,
} from "@/lib/constants";

export type UploadTask = {
  clientFileId: string;
  file: File;
  signedUrl: string;
  contentType: string;
};

export type FileUploadStatus = "waiting" | "uploading" | "uploaded" | "failed" | "cancelled";

export type FileUploadProgress = {
  clientFileId: string;
  status: FileUploadStatus;
  loaded: number;
  total: number;
  errorCode?: "FILE_TYPE_NOT_ALLOWED" | "FILE_TOO_LARGE" | "UPLOAD_FAILED";
};

export type XhrPutResult = {
  status: number;
};

export type XhrTransport = (params: {
  url: string;
  file: File;
  contentType: string;
  stallTimeoutMs: number;
  onProgress: (loaded: number, total: number) => void;
  signal: AbortSignal;
}) => Promise<XhrPutResult>;

function defaultXhrTransport(params: {
  url: string;
  file: File;
  contentType: string;
  stallTimeoutMs: number;
  onProgress: (loaded: number, total: number) => void;
  signal: AbortSignal;
}): Promise<XhrPutResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let stallTimer: ReturnType<typeof setTimeout> | null = null;

    const resetStallTimer = () => {
      if (stallTimer) clearTimeout(stallTimer);
      stallTimer = setTimeout(() => {
        xhr.abort();
        reject(new Error("UPLOAD_STALL_TIMEOUT"));
      }, params.stallTimeoutMs);
    };

    const cleanup = () => {
      if (stallTimer) clearTimeout(stallTimer);
      params.signal.removeEventListener("abort", onAbort);
    };

    const onAbort = () => {
      xhr.abort();
      cleanup();
      reject(new Error("UPLOAD_ABORTED"));
    };

    if (params.signal.aborted) {
      reject(new Error("UPLOAD_ABORTED"));
      return;
    }

    params.signal.addEventListener("abort", onAbort, { once: true });
    xhr.open("PUT", params.url, true);
    xhr.setRequestHeader("Content-Type", params.contentType);

    xhr.upload.onprogress = (evt) => {
      resetStallTimer();
      const total = evt.lengthComputable && evt.total > 0 ? evt.total : params.file.size;
      params.onProgress(evt.loaded, total);
    };

    xhr.onload = () => {
      cleanup();
      resolve({ status: xhr.status });
    };

    xhr.onerror = () => {
      cleanup();
      reject(new Error("UPLOAD_NETWORK_ERROR"));
    };

    xhr.onabort = () => {
      cleanup();
      reject(new Error("UPLOAD_ABORTED"));
    };

    resetStallTimer();
    xhr.send(params.file);
  });
}

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

function jitterDelay(baseMs: number, randomFn: () => number): number {
  const factor = 0.8 + randomFn() * 0.4;
  return Math.round(baseMs * factor);
}

export async function uploadFilesBatch(params: {
  tasks: readonly UploadTask[];
  concurrency?: number;
  retryDelaysMs?: readonly number[];
  stallTimeoutMs?: number;
  transport?: XhrTransport;
  randomFn?: () => number;
  sleepFn?: (ms: number) => Promise<void>;
  abortSignals?: Map<string, AbortController>;
  onUpdate: (progressMap: Record<string, FileUploadProgress>) => void;
}): Promise<{ allSucceeded: boolean; progress: Record<string, FileUploadProgress> }> {
  const concurrency = params.concurrency ?? UPLOAD_CONCURRENCY;
  const retryDelaysMs = params.retryDelaysMs ?? UPLOAD_RETRY_DELAYS_MS;
  const stallTimeoutMs = params.stallTimeoutMs ?? UPLOAD_STALL_TIMEOUT_MS;
  const transport = params.transport ?? defaultXhrTransport;
  const randomFn = params.randomFn ?? Math.random;
  const sleepFn = params.sleepFn ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));

  const progress: Record<string, FileUploadProgress> = {};
  for (const task of params.tasks) {
    progress[task.clientFileId] = {
      clientFileId: task.clientFileId,
      status: "waiting",
      loaded: 0,
      total: task.file.size,
    };
  }
  params.onUpdate({ ...progress });

  let nextIdx = 0;

  async function runOne(task: UploadTask): Promise<void> {
    const controller = params.abortSignals?.get(task.clientFileId) ?? new AbortController();
    params.abortSignals?.set(task.clientFileId, controller);

    for (let attempt = 0; attempt <= retryDelaysMs.length; attempt++) {
      if (controller.signal.aborted) {
        progress[task.clientFileId] = {
          clientFileId: task.clientFileId,
          status: "cancelled",
          loaded: 0,
          total: task.file.size,
        };
        params.onUpdate({ ...progress });
        return;
      }

      progress[task.clientFileId] = {
        clientFileId: task.clientFileId,
        status: "uploading",
        loaded: 0,
        total: task.file.size,
      };
      params.onUpdate({ ...progress });

      try {
        const res = await transport({
          url: task.signedUrl,
          file: task.file,
          contentType: task.contentType,
          stallTimeoutMs,
          signal: controller.signal,
          onProgress: (loaded, total) => {
            progress[task.clientFileId] = {
              clientFileId: task.clientFileId,
              status: "uploading",
              loaded,
              total,
            };
            params.onUpdate({ ...progress });
          },
        });

        // 2xx or 409 ("already exists" on retry/resume) counts as uploaded
        if ((res.status >= 200 && res.status < 300) || res.status === 409) {
          progress[task.clientFileId] = {
            clientFileId: task.clientFileId,
            status: "uploaded",
            loaded: task.file.size,
            total: task.file.size,
          };
          params.onUpdate({ ...progress });
          return;
        }

        // Non-retryable 4xx (e.g., 400/413/415 from bucket)
        if (!isRetryableStatus(res.status)) {
          const errorCode =
            res.status === 413
              ? "FILE_TOO_LARGE"
              : res.status === 415
                ? "FILE_TYPE_NOT_ALLOWED"
                : "UPLOAD_FAILED";
          progress[task.clientFileId] = {
            clientFileId: task.clientFileId,
            status: "failed",
            loaded: 0,
            total: task.file.size,
            errorCode,
          };
          params.onUpdate({ ...progress });
          return;
        }
      } catch (err) {
        if (
          controller.signal.aborted ||
          (err instanceof Error && err.message === "UPLOAD_ABORTED")
        ) {
          progress[task.clientFileId] = {
            clientFileId: task.clientFileId,
            status: "cancelled",
            loaded: 0,
            total: task.file.size,
          };
          params.onUpdate({ ...progress });
          return;
        }
      }

      const delay = retryDelaysMs[attempt];
      if (delay !== undefined) {
        await sleepFn(jitterDelay(delay, randomFn));
      }
    }

    progress[task.clientFileId] = {
      clientFileId: task.clientFileId,
      status: "failed",
      loaded: 0,
      total: task.file.size,
      errorCode: "UPLOAD_FAILED",
    };
    params.onUpdate({ ...progress });
  }

  async function worker() {
    while (nextIdx < params.tasks.length) {
      const idx = nextIdx;
      nextIdx += 1;
      const task = params.tasks[idx];
      if (task) {
        await runOne(task);
      }
    }
  }

  const workerCount = Math.min(concurrency, Math.max(params.tasks.length, 1));
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  const allSucceeded = Object.values(progress).every((p) => p.status === "uploaded");
  return { allSucceeded, progress };
}
