import { downloadZip } from "client-zip";

export type ZipFileSource = {
  fileId: string;
  name: string;
  url: string;
  size: number;
};

export async function buildAndSaveZip(params: {
  zipName: string;
  files: readonly ZipFileSource[];
  onProgress: (done: number, total: number) => void;
}): Promise<void> {
  if (typeof ReadableStream === "undefined") {
    throw new Error("STREAM_UNSUPPORTED");
  }

  const total = params.files.length;
  let completed = 0;

  async function* generateEntries() {
    for (const file of params.files) {
      const response = await fetch(file.url);
      if (!response.ok || !response.body) {
        throw new Error(`Failed to fetch ${file.name}`);
      }
      completed += 1;
      params.onProgress(completed, total);
      yield {
        name: file.name,
        input: response,
        size: file.size,
      };
    }
  }

  const blob = await downloadZip(generateEntries()).blob();
  const objectUrl = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = params.zipName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }
}

export async function downloadFilesSequentially(
  orderId: string,
  fileIds: readonly string[],
): Promise<void> {
  for (let i = 0; i < fileIds.length; i++) {
    const fileId = fileIds[i];
    if (!fileId) continue;
    const anchor = document.createElement("a");
    anchor.href = `/api/dashboard/orders/${encodeURIComponent(orderId)}/files/${encodeURIComponent(fileId)}/download`;
    anchor.download = "";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    if (i < fileIds.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 800));
    }
  }
}
