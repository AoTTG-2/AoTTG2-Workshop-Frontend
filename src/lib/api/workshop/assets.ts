import { WORKSHOP_CONTENT_API_BASE_URL } from "../../config";
import { buildAssetListParams } from "../../workshop/sections";
import { apiErrorFromBody } from "./errors";
import { authHeaders, jsonAuthInit, optionalAuthInit, parseJson, workshopApiJson, workshopJson, type ApiError } from "./http";
import type { AssetListQuery, AssetListResponse, HumanCustomSet, PublishAssetVersionRequest, WorkshopAsset, WorkshopAssetVersion } from "./types";
import { normalizeAssetList, normalizeVersions } from "./normalize";

export function assetPath(asset: Pick<WorkshopAsset, "creatorName" | "assetSlug" | "publicId">) {
  return asset.creatorName && asset.assetSlug
    ? `/${encodeURIComponent(asset.creatorName)}/${encodeURIComponent(asset.assetSlug)}`
    : `/library/${encodeURIComponent(asset.publicId)}`;
}

export async function listAssets(query: AssetListQuery = {}, accessToken?: string | null): Promise<AssetListResponse> {
  const params = buildAssetListParams(query);
  const response = await fetch(`${WORKSHOP_CONTENT_API_BASE_URL}/assets${params.size ? `?${params.toString()}` : ""}`, {
    headers: authHeaders(accessToken),
  });

  if (!response.ok) {
    throw new Error("Failed to load assets");
  }

  return parseJson<AssetListResponse>(response);
}

export async function listFavoriteAssets(accessToken: string, page = 1, pageSize = 24): Promise<AssetListResponse> {
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  return workshopApiJson<AssetListResponse>(`/me/favorites?${params.toString()}`, { headers: { authorization: `Bearer ${accessToken}` } });
}

export async function listAssetUsedBy(id: string, accessToken?: string | null): Promise<AssetListResponse> {
  const response = await fetch(`${WORKSHOP_CONTENT_API_BASE_URL}/assets/${encodeURIComponent(id)}/used-by`, {
    headers: authHeaders(accessToken),
  });

  if (!response.ok) {
    throw new Error("Failed to load linked sets");
  }

  return parseJson<AssetListResponse>(response);
}

export async function getAsset(id: string, accessToken?: string | null): Promise<WorkshopAsset> {
  const response = await fetch(`${WORKSHOP_CONTENT_API_BASE_URL}/assets/${encodeURIComponent(id)}`, {
    headers: authHeaders(accessToken),
  });

  if (response.status === 404) {
    throw new Error("Asset not found");
  }

  if (!response.ok) {
    throw new Error("Failed to load asset");
  }

  return parseJson<WorkshopAsset>(response);
}

export async function getAssetBySeoPath(creatorName: string, assetSlug: string, accessToken?: string | null): Promise<WorkshopAsset> {
  const response = await fetch(`${WORKSHOP_CONTENT_API_BASE_URL}/assets/${encodeURIComponent(creatorName)}/${encodeURIComponent(assetSlug)}`, {
    headers: authHeaders(accessToken),
  });

  if (response.status === 404) {
    throw new Error("Asset not found");
  }

  if (!response.ok) {
    throw new Error("Failed to load asset");
  }

  return parseJson<WorkshopAsset>(response);
}

export async function deleteWorkshopAsset(id: string, accessToken: string): Promise<{ deleted: boolean }> {
  return workshopJson<{ deleted: boolean }>(`/assets/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { authorization: `Bearer ${accessToken}` },
  });
}

export async function createAsset(accessToken: string, asset: unknown): Promise<WorkshopAsset> {
  const response = await fetch(`${WORKSHOP_CONTENT_API_BASE_URL}/assets`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(asset),
  });

  if (response.status === 401) {
    throw new Error("Your session expired. Sign in again before creating an asset.");
  }

  if (!response.ok) {
    const data = await parseJson<ApiError>(response);
    const validationMessage = Object.values(data.errors ?? {}).flat()[0];
    const serverMessage = data.error || data.detail || validationMessage || data.title;
    const fallbackMessage =
      response.status === 404
        ? "Workshop asset creation endpoint was not found. Check the frontend API URL."
        : response.status === 429
          ? "You have created a lot of assets recently. Wait a while and try again."
          : response.status === 503
            ? "Publishing is turned off right now. Try again later."
            : response.status >= 500
              ? "Workshop server error. Try again after the server recovers."
              : "Workshop rejected this asset. Check the fields and try again.";

    throw apiErrorFromBody({ ...data, error: serverMessage || fallbackMessage }, response.status);
  }

  return parseJson<WorkshopAsset>(response);
}

export async function updateAsset(accessToken: string, id: string, asset: unknown): Promise<WorkshopAsset> {
  return workshopJson<WorkshopAsset>(`/assets/${encodeURIComponent(id)}`, jsonAuthInit("PATCH", accessToken, asset));
}

/** R12: metadata only (title, descriptions, media, tags). Payload changes go through `publishAssetVersion`. */
export async function updateAssetMetadata(accessToken: string, id: string, metadata: AssetMetadataPatch): Promise<WorkshopAsset> {
  return updateAsset(accessToken, id, metadata);
}

export interface AssetMetadataPatch {
  title?: string;
  descriptionMarkdown?: string | null;
  shortDescription?: string | null;
  media?: unknown[];
  tags?: string[];
  officialUseContactAllowed?: boolean;
}

/** R12 */
export async function listAssetVersions(id: string, accessToken?: string | null): Promise<WorkshopAssetVersion[]> {
  const data = await workshopJson<{ versions?: WorkshopAssetVersion[] } | WorkshopAssetVersion[]>(`/assets/${encodeURIComponent(id)}/versions`, optionalAuthInit(accessToken));
  return normalizeVersions(data);
}

/** R12 */
export async function publishAssetVersion(accessToken: string, id: string, request: PublishAssetVersionRequest): Promise<WorkshopAssetVersion> {
  return workshopJson<WorkshopAssetVersion>(`/assets/${encodeURIComponent(id)}/versions`, jsonAuthInit("POST", accessToken, request));
}

/** R14 */
export interface SubscriptionChange {
  subscribed: boolean;
  latestVersion?: number | null;
  lastSeenVersion?: number | null;
}

/** R14: `{ assetId, subscribed, latestVersion, lastSeenVersion }`. Subscribing to your own asset gets 400. */
export async function setAssetSubscription(accessToken: string, id: string, subscribed: boolean): Promise<SubscriptionChange> {
  const data = await workshopJson<Partial<SubscriptionChange>>(`/assets/${encodeURIComponent(id)}/subscribe`, {
    method: subscribed ? "PUT" : "DELETE",
    headers: { authorization: `Bearer ${accessToken}` },
  });
  return { subscribed: typeof data.subscribed === "boolean" ? data.subscribed : subscribed, latestVersion: data.latestVersion ?? null, lastSeenVersion: data.lastSeenVersion ?? null };
}

/** R18: compatible character sets for a skin part, or compatible skin parts for a character set. */
export async function listCompatibleAssets(id: string, accessToken?: string | null): Promise<AssetListResponse> {
  const data = await workshopJson<Partial<AssetListResponse>>(`/assets/${encodeURIComponent(id)}/compatible`, optionalAuthInit(accessToken));
  return normalizeAssetList(data);
}

/** R19: game-ready HumanCustomSet JSON. Counts as a download. */
export async function getCharacterInstallJson(id: string, accessToken?: string | null): Promise<HumanCustomSet> {
  return workshopJson<HumanCustomSet>(`/assets/${encodeURIComponent(id)}/install`, optionalAuthInit(accessToken));
}
