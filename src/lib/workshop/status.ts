// No runtime imports: tests load this file directly.
import type { WorkshopStatus } from "../api/workshop/types";

const typeLabels: Record<string, string> = {
  map: "Map",
  custom_logic: "Mode",
  addon: "Addon",
  experience: "Experience",
  character_set: "Character set",
};

/** R24: why uploads of `assetType` are blocked right now, or null when they are allowed. */
export function uploadBlockReason(status: WorkshopStatus | null | undefined, assetType?: string | null): string | null {
  if (!status) return null;
  if (!status.uploadsEnabled) return withMessage("Uploads are turned off right now.", status.message);
  if (assetType && status.disabledAssetTypes.includes(assetType)) {
    return withMessage(`${typeLabels[assetType] ?? "This type of"} uploads are turned off right now.`, status.message);
  }
  return null;
}

/** R24: why creating, updating or publishing versions is blocked right now, or null. */
export function publishBlockReason(status: WorkshopStatus | null | undefined, assetType?: string | null): string | null {
  if (!status) return null;
  if (!status.publishingEnabled) return withMessage("Publishing is turned off right now.", status.message);
  if (assetType && status.disabledAssetTypes.includes(assetType)) {
    return withMessage(`Publishing ${typeLabels[assetType]?.toLowerCase() ?? "this type"}s is turned off right now.`, status.message);
  }
  return null;
}

/** R24: show the site banner whenever anything is disabled. */
export function statusBannerText(status: WorkshopStatus | null | undefined): string | null {
  if (!status) return null;
  const off: string[] = [];
  if (!status.uploadsEnabled) off.push("uploads");
  if (!status.publishingEnabled) off.push("publishing");
  const disabledTypes = status.disabledAssetTypes.map((type) => typeLabels[type] ?? type);
  if (off.length === 0 && disabledTypes.length === 0) return null;
  const parts: string[] = [];
  if (off.length) parts.push(`${capitalize(off.join(" and "))} ${off.length > 1 || off[0] === "uploads" ? "are" : "is"} turned off.`);
  if (disabledTypes.length) parts.push(`Turned off for: ${disabledTypes.join(", ")}.`);
  return withMessage(parts.join(" "), status.message);
}

/** Message for a 503 with `code` (R7), when the cached status had not caught up yet. */
export function serviceDisabledMessage(code: string | null | undefined): string | null {
  if (code === "uploads_disabled") return "Uploads are turned off right now. Try again later.";
  if (code === "publishing_disabled") return "Publishing is turned off right now. Try again later.";
  return null;
}

function withMessage(text: string, message?: string | null) {
  const extra = message?.trim();
  return extra ? `${text} ${extra}` : text;
}

function capitalize(value: string) {
  return value ? value[0].toUpperCase() + value.slice(1) : value;
}
