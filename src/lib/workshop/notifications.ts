// No runtime imports: tests load this file directly.
import type { WorkshopNotification } from "../api/workshop/types";

export interface NotificationMetadata {
  assetTitle?: string;
  commentPreview?: string;
  displayName?: string;
  /** R15 `asset_updated` */
  version?: number;
  label?: string | null;
}

export function parseNotificationMetadata(value: string | null | undefined): NotificationMetadata {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as NotificationMetadata) : {};
  } catch {
    return {};
  }
}

const labels: Record<string, string> = {
  asset_updated: "Update Available",
  creator_followed: "New Follower",
};

export function notificationLabel(type: string) {
  return labels[type] ?? type.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

/** "v3" or "v3 · Winter patch". */
export function versionText(version?: number | null, label?: string | null) {
  if (typeof version !== "number") return label?.trim() || null;
  return label?.trim() ? `v${version} · ${label.trim()}` : `v${version}`;
}

/** The main line of a notification row. */
export function notificationTitle(notification: Pick<WorkshopNotification, "type" | "assetTitle" | "metadataJson">) {
  const meta = parseNotificationMetadata(notification.metadataJson);
  const assetTitle = notification.assetTitle || meta.assetTitle || "";
  if (notification.type === "creator_followed") return `${meta.displayName ?? "Someone"} followed you`;
  if (notification.type === "asset_updated") {
    const version = versionText(meta.version, meta.label);
    return `${assetTitle || "An asset you downloaded"} has a new version${version ? `: ${version}` : ""}`;
  }
  return assetTitle || "Workshop update";
}
