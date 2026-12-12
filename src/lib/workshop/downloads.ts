// No runtime imports: tests load this file directly.

/** One downloadable file: an asset's own file, or (R13) one dependency of an experience. */
export interface WorkshopDownloadFile {
  assetId?: string | null;
  role: string;
  version?: number | null;
  filename?: string | null;
  url: string;
}

export interface DownloadResponseBody {
  url?: string | null;
  method?: string;
  objectKey?: string;
  expiresAt?: string;
  files?: Array<Partial<WorkshopDownloadFile>> | null;
  [key: string]: unknown;
}

/**
 * Single-file assets return `{ url }`; experiences return `{ files: [...] }` (R13).
 * Both become a list of files with a URL, own file first.
 */
export function normalizeDownloadResponse(body: DownloadResponseBody | null | undefined): WorkshopDownloadFile[] {
  if (!body) return [];
  const files: WorkshopDownloadFile[] = [];
  if (Array.isArray(body.files)) {
    for (const entry of body.files) {
      if (!entry || typeof entry.url !== "string" || !entry.url) continue;
      files.push({
        assetId: entry.assetId ?? null,
        role: typeof entry.role === "string" && entry.role ? entry.role : "file",
        version: typeof entry.version === "number" ? entry.version : null,
        filename: entry.filename ?? null,
        url: entry.url,
      });
    }
  }
  if (typeof body.url === "string" && body.url && !files.some((file) => file.url === body.url)) {
    files.unshift({ role: "file", url: body.url, filename: filenameFromObjectKey(body.objectKey), version: null, assetId: null });
  }
  const order = (role: string) => (role === "experience" || role === "file" ? 0 : role === "map" ? 1 : role === "mode" ? 2 : 3);
  return files.sort((left, right) => order(left.role) - order(right.role));
}

function filenameFromObjectKey(objectKey?: string) {
  if (!objectKey) return null;
  const last = objectKey.split("/").pop();
  return last || null;
}

/** Text a user can paste somewhere: one "role vN filename: url" line per file. */
export function downloadListText(files: WorkshopDownloadFile[]) {
  return files
    .map((file) => `${file.role}${typeof file.version === "number" ? ` v${file.version}` : ""}${file.filename ? ` ${file.filename}` : ""}: ${file.url}`)
    .join("\n");
}

/** R4a: download URLs live about 5 minutes. An expired one answers 404; ask for a fresh URL once, never more. */
export function shouldRetryDownload(status: number, attempt: number) {
  return status === 404 && attempt === 0;
}

/** Finds the same file (asset + role) in a freshly requested list. */
export function matchFreshFile(stale: WorkshopDownloadFile, fresh: WorkshopDownloadFile[]) {
  const key = (file: WorkshopDownloadFile) => `${file.assetId ?? ""}:${file.role}`;
  return fresh.find((file) => key(file) === key(stale)) ?? (fresh.length === 1 ? fresh[0] : null);
}

/** Filename from a `Content-Disposition: attachment; filename="..."` header. */
export function filenameFromDisposition(header: string | null | undefined) {
  if (!header) return null;
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(header);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]).trim() || null;
  } catch {
    return match[1].trim() || null;
  }
}
