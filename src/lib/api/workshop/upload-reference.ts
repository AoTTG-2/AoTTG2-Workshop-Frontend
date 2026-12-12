// No runtime imports: tests load this file directly.

/** R1/R3: returned by `PUT /uploads/{id}/content` after the Service checked and stored the file. */
export interface WorkshopUploadSession {
  uploadId: string;
  status: string;
  /** Dropped from public contracts by spec R4a; kept only if an older Service still sends it. */
  objectKey?: string | null;
  filename?: string | null;
  sizeBytes?: number | null;
  contentType?: string | null;
  sha256?: string | null;
  etag?: string | null;
  expiresAt: string;
  completedAt?: string | null;
}

export interface UploadedWorkshopFileReference {
  uploadId: string;
  key?: string;
  objectKey?: string;
  filename: string;
  sizeBytes: number;
  contentType: string;
}

/** R20: the payload reference comes from what the Service stored, never from client guesses. */
export function referenceFromUploadSession(session: WorkshopUploadSession, file: { name: string; size: number }): UploadedWorkshopFileReference {
  if (!session.uploadId) throw new Error("Upload did not complete. Retry the upload.");
  if (session.status && session.status.toLowerCase() !== "completed") throw new Error("Upload did not complete. Retry the upload.");
  return {
    uploadId: session.uploadId,
    ...(session.objectKey ? { key: session.objectKey, objectKey: session.objectKey } : {}),
    filename: session.filename || file.name,
    sizeBytes: typeof session.sizeBytes === "number" ? session.sizeBytes : file.size,
    contentType: session.contentType || "text/plain; charset=utf-8",
  };
}

