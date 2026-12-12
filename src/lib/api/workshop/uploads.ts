import { getAccessToken } from "../../../auth/storage";
import { refreshSession } from "../../../auth/api";
import { WORKSHOP_CONTENT_API_BASE_URL } from "../../config";
import { filenameFromDisposition, matchFreshFile, normalizeDownloadResponse, shouldRetryDownload, type DownloadResponseBody, type WorkshopDownloadFile } from "../../workshop/downloads";
import { apiErrorFromBody, parseErrorText, WorkshopApiError } from "./errors";
import { authHeaders, jsonAuthInit, workshopJson } from "./http";
import type { EngagementWriteResponse } from "./types";
import { referenceFromUploadSession, type UploadedWorkshopFileReference, type WorkshopUploadSession } from "./upload-reference";

export { referenceFromUploadSession, type UploadedWorkshopFileReference, type WorkshopUploadSession } from "./upload-reference";

export type WorkshopUploadAssetType = "map" | "custom_logic" | "addon" | "experience" | "character_set";

export interface CreateWorkshopUploadRequest {
  assetType: WorkshopUploadAssetType;
  filename: string;
  sizeBytes: number;
}

/** R1: `POST /uploads` returns a session with no URL. */
export interface WorkshopUploadTicket {
  uploadId: string;
  maxBytes: number;
  expiresAt: string;
}

export interface WorkshopAssetDownloadUrl {
  method?: string;
  url?: string;
  objectKey?: string;
  expiresAt?: string;
  engagement?: EngagementWriteResponse | null;
  files: WorkshopDownloadFile[];
}

export async function createWorkshopUpload(accessToken: string, request: CreateWorkshopUploadRequest): Promise<WorkshopUploadTicket> {
  return workshopJson<WorkshopUploadTicket>("/uploads", jsonAuthInit("POST", accessToken, request));
}

/**
 * R20: create an upload session, then send the raw file to the Workshop API (never to storage directly).
 * The Service validates and stores the file; the returned session is the source of truth for the reference.
 */
export async function uploadWorkshopFile(
  accessToken: string,
  assetType: WorkshopUploadAssetType,
  file: globalThis.File,
  onProgress?: (progress: number) => void,
): Promise<UploadedWorkshopFileReference> {
  const ticket = await createWorkshopUpload(accessToken, { assetType, filename: file.name, sizeBytes: file.size });
  if (ticket.maxBytes > 0 && file.size > ticket.maxBytes) {
    throw new WorkshopApiError(`This file is ${formatLimit(file.size)}; the limit for this type is ${formatLimit(ticket.maxBytes)}.`, 413);
  }

  let session: WorkshopUploadSession;
  try {
    session = await putUploadContent(ticket.uploadId, accessToken, file, onProgress);
  } catch (error) {
    if (!(error instanceof WorkshopApiError) || error.status !== 401 || !(await refreshSession())) throw error;
    const nextToken = getAccessToken();
    if (!nextToken) throw new Error("Sign in required.");
    onProgress?.(0);
    session = await putUploadContent(ticket.uploadId, nextToken, file, onProgress);
  }

  return referenceFromUploadSession(session, file);
}

function putUploadContent(uploadId: string, accessToken: string, file: globalThis.File, onProgress?: (progress: number) => void) {
  return new Promise<WorkshopUploadSession>((resolve, reject) => {
    const xhr = new globalThis.XMLHttpRequest();
    xhr.open("PUT", `${WORKSHOP_CONTENT_API_BASE_URL}/uploads/${encodeURIComponent(uploadId)}/content`);
    xhr.setRequestHeader("authorization", `Bearer ${accessToken}`);
    xhr.setRequestHeader("content-type", "application/octet-stream");
    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      onProgress?.(Math.min(99, Math.round((event.loaded / event.total) * 100)));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        try {
          resolve(JSON.parse(xhr.responseText) as WorkshopUploadSession);
        } catch {
          reject(new Error("Upload finished but the server reply was unreadable. Retry the upload."));
        }
        return;
      }
      reject(apiErrorFromBody(parseErrorText(xhr.responseText), xhr.status));
    };
    xhr.onerror = () => reject(new Error("Upload failed. Check your connection and retry."));
    xhr.ontimeout = () => reject(new Error("Upload timed out. Retry the upload."));
    xhr.send(file);
  });
}

export interface DownloadRequestOptions {
  version?: number | null;
}

export async function createAssetDownloadUrl(
  id: string,
  reference: { uploadId?: string; key?: string; objectKey?: string } | null,
  accessToken?: string | null,
  options: DownloadRequestOptions = {},
): Promise<WorkshopAssetDownloadUrl> {
  const body: Record<string, unknown> = {};
  if (reference?.uploadId) body.uploadId = reference.uploadId;
  // R4a: uploads are referenced by uploadId; a key is only sent for legacy payloads without one.
  else if (reference?.objectKey || reference?.key) body.objectKey = reference.objectKey || reference.key;
  if (typeof options.version === "number") body.version = options.version;

  const response = await workshopJson<DownloadResponseBody>(`/assets/${encodeURIComponent(id)}/download-url`, {
    method: "POST",
    headers: { "content-type": "application/json", ...authHeaders(accessToken) },
    body: JSON.stringify(body),
  });
  return { ...response, url: response.url ?? undefined, files: normalizeDownloadResponse(response) };
}

export interface FetchedWorkshopDownload {
  blob: globalThis.Blob;
  filename: string | null;
}

/**
 * R4a: fetches one file from its short-lived `/downloads/{token}` URL (no auth header).
 * A 404 means the link expired: `refresh` requests new URLs and the fetch is tried once more.
 * Network/CORS failures are thrown as TypeError so callers can fall back to plain navigation.
 */
export async function fetchWorkshopDownload(file: WorkshopDownloadFile, refresh: () => Promise<WorkshopDownloadFile[]>): Promise<FetchedWorkshopDownload> {
  let current = file;
  for (let attempt = 0; ; attempt += 1) {
    const response = await fetch(current.url, { cache: "no-store" });
    if (response.ok) {
      return { blob: await response.blob(), filename: current.filename || filenameFromDisposition(response.headers.get("content-disposition")) };
    }
    if (shouldRetryDownload(response.status, attempt)) {
      const fresh = matchFreshFile(current, await refresh());
      if (fresh) {
        current = fresh;
        continue;
      }
    }
    throw new Error(response.status === 404 ? "The download link expired or the file is no longer available. Try again." : `Download failed (${response.status}).`);
  }
}

function formatLimit(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
