import { clearTokens, getAccessToken } from "../../../auth/storage";
import { refreshSession } from "../../../auth/api";
import { WORKSHOP_API_BASE_URL, WORKSHOP_CONTENT_API_BASE_URL } from "../../config";
import { apiErrorFromBody, type ApiError } from "./errors";

export { fallbackWorkshopError, isRateLimited, serviceDisabledCode, WorkshopApiError, type ApiError } from "./errors";

export function authHeaders(accessToken?: string | null) {
  return accessToken ? { authorization: `Bearer ${accessToken}` } : undefined;
}

export async function parseJson<T>(response: Response): Promise<T> {
  try {
    return (await response.json()) as T;
  } catch {
    return {} as T;
  }
}

export async function workshopJsonFrom<T>(baseUrl: string, path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, init);

  if (response.status === 401 && retry) {
    if (await refreshSession()) {
      const nextToken = getAccessToken();
      return workshopJsonFrom<T>(baseUrl, path, {
        ...init,
        headers: { ...(init.headers as Record<string, string> | undefined), authorization: `Bearer ${nextToken}` },
      }, false);
    }
  }

  if (response.status === 401) {
    clearTokens();
    throw new Error("Sign in required.");
  }

  if (!response.ok) {
    throw apiErrorFromBody(await parseJson<ApiError>(response), response.status);
  }

  return parseJson<T>(response);
}

export async function workshopJson<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  return workshopJsonFrom<T>(WORKSHOP_CONTENT_API_BASE_URL, path, init, retry);
}

export async function workshopApiJson<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  return workshopJsonFrom<T>(WORKSHOP_API_BASE_URL, path, init, retry);
}

export function jsonAuthInit(method: string, accessToken: string, body?: unknown): RequestInit {
  return {
    method,
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${accessToken}`,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  };
}

/** GET with an optional Bearer token (public endpoints that personalise when signed in). */
export function optionalAuthInit(accessToken?: string | null): RequestInit {
  return { headers: authHeaders(accessToken) };
}
