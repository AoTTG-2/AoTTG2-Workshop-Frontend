// No runtime imports: tests load this file directly with Node's type stripping.

export interface ApiError {
  error?: string;
  code?: string;
  title?: string;
  detail?: string;
  errors?: Record<string, string[]>;
}

export type WorkshopServiceDisabledCode = "uploads_disabled" | "publishing_disabled";

/** An API failure with the HTTP status and the optional machine-readable `code` (spec R7). */
export class WorkshopApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "WorkshopApiError";
    this.status = status;
    this.code = code;
  }
}

export function fallbackWorkshopError(status: number) {
  if (status === 400) return "Check the fields and try again.";
  if (status === 404) return "This item is unavailable.";
  if (status === 413) return "This file is too large.";
  if (status === 429) return "Slow down and try again in a moment.";
  if (status === 503) return "This Workshop feature is turned off right now. Try again later.";
  if (status >= 500) return "Workshop server error. Try again later.";
  return "Workshop request failed.";
}

export function messageFromApiError(data: ApiError | null | undefined, status: number) {
  const validationMessage = Object.values(data?.errors ?? {}).flat()[0];
  return data?.error || data?.detail || validationMessage || data?.title || fallbackWorkshopError(status);
}

export function apiErrorFromBody(data: ApiError | null | undefined, status: number) {
  return new WorkshopApiError(messageFromApiError(data, status), status, typeof data?.code === "string" ? data.code : undefined);
}

/** Parses a response body that may be JSON, plain text or empty (XHR responses). */
export function parseErrorText(text: string): ApiError {
  const trimmed = text.trim();
  if (!trimmed) return {};
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as ApiError) : {};
  } catch {
    return trimmed.length <= 300 && !trimmed.startsWith("<") ? { error: trimmed } : {};
  }
}

export function serviceDisabledCode(error: unknown): WorkshopServiceDisabledCode | null {
  if (!(error instanceof WorkshopApiError) || error.status !== 503) return null;
  return error.code === "uploads_disabled" || error.code === "publishing_disabled" ? error.code : null;
}

export function isRateLimited(error: unknown) {
  return error instanceof WorkshopApiError && error.status === 429;
}
