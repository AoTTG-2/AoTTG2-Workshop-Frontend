// No runtime imports: tests load this file directly.
import type { AssetListResponse, SubscriptionListResponse, WorkshopAssetVersion, WorkshopStatus } from "./types";

/** R8: missing fields read as "enabled" so an older Service never blocks the UI. */
export function normalizeWorkshopStatus(data: Partial<WorkshopStatus> | null | undefined): WorkshopStatus {
  const source = data ?? {};
  return {
    uploadsEnabled: source.uploadsEnabled !== false,
    publishingEnabled: source.publishingEnabled !== false,
    disabledAssetTypes: Array.isArray(source.disabledAssetTypes) ? source.disabledAssetTypes : [],
    message: typeof source.message === "string" ? source.message : null,
  };
}

/** R12: `{ versions: [...] }` or a bare array, newest first. */
export function normalizeVersions(data: { versions?: WorkshopAssetVersion[] | null } | WorkshopAssetVersion[] | null | undefined): WorkshopAssetVersion[] {
  const versions = Array.isArray(data) ? data : data?.versions ?? [];
  return [...versions].sort((left, right) => right.version - left.version);
}

/** A list response with paging defaults filled in. */
export function normalizeAssetList(data: Partial<AssetListResponse> | null | undefined): AssetListResponse {
  const assets = data?.assets ?? [];
  return { total: data?.total ?? assets.length, page: data?.page ?? 1, pageSize: data?.pageSize ?? assets.length, assets };
}

/** R14: drops rows whose asset is gone; paging falls back to what was asked for. */
export function normalizeSubscriptions(data: Partial<SubscriptionListResponse> | null | undefined, page: number, pageSize: number): SubscriptionListResponse {
  const subscriptions = (data?.subscriptions ?? []).filter((item) => item?.asset);
  return { total: data?.total ?? subscriptions.length, page: data?.page ?? page, pageSize: data?.pageSize ?? pageSize, subscriptions };
}
