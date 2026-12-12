import { fetchWorkshopDownload } from "@/lib/api/workshop";
import type { WorkshopDownloadFile } from "@/lib/workshop/downloads";

/**
 * R4a: downloads each file from its API `/downloads/{token}` URL, asking for fresh URLs once if a link expired (404).
 * URLs are never kept past the click that requested them. If the browser cannot fetch the URL (network/CORS),
 * it falls back to opening the link, which the Service serves as an attachment.
 * Throws the first non-network error after trying every file.
 */
export async function triggerFileDownloads(files: WorkshopDownloadFile[], refresh: () => Promise<WorkshopDownloadFile[]>) {
  let failure: Error | null = null;
  for (const [index, file] of files.entries()) {
    if (index > 0) await new Promise((resolve) => globalThis.setTimeout(resolve, 400));
    try {
      const { blob, filename } = await fetchWorkshopDownload(file, refresh);
      saveBlob(filename || `${file.role}.txt`, blob);
    } catch (error) {
      if (error instanceof TypeError) openLink(file.url, file.filename);
      else failure ??= error instanceof Error ? error : new Error("Download failed.");
    }
  }
  if (failure) throw failure;
}

function openLink(url: string, filename?: string | null) {
  const link = document.createElement("a");
  link.href = url;
  if (filename) link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function saveBlob(filename: string, blob: globalThis.Blob) {
  const url = URL.createObjectURL(blob);
  openLink(url, filename);
  globalThis.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Saves a JSON value as a local file (used by "Copy for game"). */
export function saveJsonFile(filename: string, value: unknown) {
  saveBlob(filename, new globalThis.Blob([JSON.stringify(value, null, 2)], { type: "application/json" }));
}
