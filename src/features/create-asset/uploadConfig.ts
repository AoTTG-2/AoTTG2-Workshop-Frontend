import type { WorkshopUploadAssetType } from "@/lib/api/workshop";

/** R2 allowlist and limits as shown to users; the Service enforces the real limits. */
export const uploadConfig: Record<WorkshopUploadAssetType, { accept: string; allowedExtensions: readonly string[]; label: string; limit: string }> = {
  map: { accept: ".txt,text/plain", allowedExtensions: [".txt"], label: "Map File", limit: "5 MB" },
  custom_logic: { accept: ".cl,.txt,text/plain", allowedExtensions: [".cl", ".txt"], label: "Mode File", limit: "1 MB" },
  addon: { accept: ".addon,.cl,.txt,text/plain", allowedExtensions: [".addon", ".cl", ".txt"], label: "Addon File", limit: "1 MB" },
  experience: { accept: ".json,application/json", allowedExtensions: [".json"], label: "Experience JSON", limit: "256 KB" },
  character_set: { accept: ".json,application/json", allowedExtensions: [".json"], label: "Character JSON", limit: "64 KB" },
};

export function isUploadAssetType(type: string): type is WorkshopUploadAssetType {
  return type in uploadConfig;
}
