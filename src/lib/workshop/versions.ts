// No runtime imports: tests load this file directly.
import type { ExperienceDependency, PublishAssetVersionRequest, UploadedFileReference, WorkshopAsset, WorkshopAssetVersion } from "../api/workshop/types";

export const MAX_CHANGELOG = 2000;
export const MAX_VERSION_LABEL = 32;

/** Asset types whose new version is a new uploaded file (R23 "Publish update"). */
export const FILE_VERSIONED_TYPES = ["map", "custom_logic", "addon", "experience", "character_set"] as const;

export function isFileVersionedType(type: string) {
  return (FILE_VERSIONED_TYPES as readonly string[]).includes(type);
}

/**
 * R12/R23: the next version's payload: the current payload with the new file swapped in.
 * Experiences keep their dependency list, character sets keep their linked skins, maps keep screenshots.
 */
export function payloadWithNewFile(asset: Pick<WorkshopAsset, "type" | "payload"> & Partial<Pick<WorkshopAsset, "dependencies">>, file: UploadedFileReference): Record<string, unknown> {
  const payload = (asset.payload ?? {}) as Record<string, unknown>;
  if (asset.type === "map") return { ...(Array.isArray(payload.screenshots) ? { screenshots: payload.screenshots } : {}), file };
  if (asset.type === "experience") {
    const dependencies = Array.isArray(payload.dependencies) ? (payload.dependencies as ExperienceDependency[]) : (asset.dependencies ?? []);
    return {
      file,
      dependencies: dependencies.map((dependency) => ({
        assetId: dependency.assetId,
        role: dependency.role,
        ...(typeof dependency.pinnedVersion === "number" ? { pinnedVersion: dependency.pinnedVersion } : {}),
      })),
    };
  }
  if (asset.type === "character_set") return { file, ...(Array.isArray(payload.skins) ? { skins: payload.skins } : {}) };
  if (asset.type === "custom_logic" || asset.type === "addon") return { file };
  throw new Error("This asset type is updated from its edit page.");
}

/** R12 limits: changelog required, ≤ 2000; label optional, ≤ 32. */
export function buildVersionRequest(payload: unknown, changelog: string, label: string): PublishAssetVersionRequest {
  const notes = changelog.trim();
  const tag = label.trim();
  if (!notes) throw new Error("Write a changelog so followers know what changed.");
  if (notes.length > MAX_CHANGELOG) throw new Error(`The changelog can be at most ${MAX_CHANGELOG} characters.`);
  if (tag.length > MAX_VERSION_LABEL) throw new Error(`The label can be at most ${MAX_VERSION_LABEL} characters.`);
  return { payload, changelog: notes, ...(tag ? { label: tag } : {}) };
}

/** True when two payloads differ (key order ignored), used by the edit flow to decide on a new version. */
export function payloadChanged(before: unknown, after: unknown) {
  return stableStringify(before ?? null) !== stableStringify(after ?? null);
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value as Record<string, unknown>)
      .filter((key) => (value as Record<string, unknown>)[key] !== undefined)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify((value as Record<string, unknown>)[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

/** Experience and character set edits change the listing only; new files go through Publish Update. */
export function isMetadataOnlyEditType(type: string) {
  return type === "experience" || type === "character_set";
}

const METADATA_KEYS = ["title", "descriptionMarkdown", "shortDescription", "media", "tags", "officialUseContactAllowed"] as const;

/** R12: `PATCH` carries metadata only; payload changes become a new version. */
export function metadataPatchFrom(asset: unknown): Record<string, unknown> {
  const source = (asset ?? {}) as Record<string, unknown>;
  const patch: Record<string, unknown> = {};
  for (const key of METADATA_KEYS) {
    if (key in source) patch[key] = source[key];
  }
  return patch;
}

function withoutScreenshots(payload: unknown) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return payload;
  const copy = { ...(payload as Record<string, unknown>) };
  delete copy.screenshots;
  return copy;
}

/** Whether an edit needs a new version. Map screenshots mirror the gallery (listing media), so they never count (R12). */
export function editNeedsVersion(before: unknown, after: unknown) {
  return payloadChanged(withoutScreenshots(before), withoutScreenshots(after));
}

/** `POST /versions` returns the version record, not the asset: fold it into the asset we already have. */
export function assetWithVersion<T extends Pick<WorkshopAsset, "version" | "payload">>(asset: T, record: Pick<WorkshopAssetVersion, "version" | "payload">): T {
  return { ...asset, version: record.version, payload: (record.payload ?? asset.payload) as T["payload"] };
}
