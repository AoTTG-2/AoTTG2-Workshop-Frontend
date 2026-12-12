import { Boxes, FileArchive, FileCode2, Map, Palette, UserRound } from "lucide-react";
import type { WorkshopAssetType } from "@/lib/api/workshop";
import { getSection, sectionForType, WORKSHOP_SECTIONS, type WorkshopSectionKey } from "./sections";

export { getSection, sectionForType, sectionQueryTypes, WORKSHOP_SECTIONS, type WorkshopSection, type WorkshopSectionKey } from "./sections";

/** Every cosmetic type: the Skins and Characters sections, plus titan sets (not in a section yet). */
export const SKIN_ASSET_TYPES = [
  "skin_part",
  "skin_set",
  "titan_skin_set",
  "shifter_skin_set",
  "skybox_skin_set",
  "full_preset",
  "character_set",
] as const satisfies readonly WorkshopAssetType[];

/** Gameplay content: Maps, Modes, Addons and Experiences sections. */
export const GAMEPLAY_ASSET_TYPES = [
  "map",
  "custom_logic",
  "addon",
  "experience",
] as const satisfies readonly WorkshopAssetType[];

export type SkinAssetType = (typeof SKIN_ASSET_TYPES)[number];
export type GameplayAssetType = (typeof GAMEPLAY_ASSET_TYPES)[number];

export const WORKSHOP_ASSET_TYPE_LABELS = {
  skin_part: "Skin Part",
  skin_set: "Skin Set",
  titan_skin_set: "Titan Skin Set",
  shifter_skin_set: "Shifter Skin Set",
  skybox_skin_set: "Skybox Skin Set",
  full_preset: "Full Preset",
  map: "Map",
  custom_logic: "Mode",
  addon: "Addon",
  experience: "Experience",
  character_set: "Character Set",
} as const satisfies Record<WorkshopAssetType, string>;

export const SECTION_ICONS = {
  maps: Map,
  modes: FileCode2,
  addons: FileArchive,
  experiences: Boxes,
  skins: Palette,
  characters: UserRound,
} as const satisfies Record<WorkshopSectionKey, typeof Map>;

export const NAV_SECTIONS = WORKSHOP_SECTIONS.map((section) => ({ ...section, icon: SECTION_ICONS[section.key] }));

export function isSkinAssetType(type: string): type is SkinAssetType {
  return (SKIN_ASSET_TYPES as readonly string[]).includes(type);
}

export function isGameplayAssetType(type: string): type is GameplayAssetType {
  return (GAMEPLAY_ASSET_TYPES as readonly string[]).includes(type);
}

/** Browse path for an asset type's section (used for tag links). */
export function sectionHrefForType(type: string) {
  return sectionForType(type)?.href ?? (isSkinAssetType(type) ? getSection("skins").href : "/discover");
}

export function assetTypeLabel(type: string) {
  return WORKSHOP_ASSET_TYPE_LABELS[type as WorkshopAssetType] ?? formatTaxonomyLabel(type);
}

function formatTaxonomyLabel(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
