// No runtime imports: tests load this file directly.
import type { AssetListQuery } from "../api/workshop/types";

export type WorkshopSectionKey = "maps" | "modes" | "addons" | "experiences" | "skins" | "characters";

export interface WorkshopSection {
  key: WorkshopSectionKey;
  label: string;
  href: string;
  description: string;
  /** R11 section mapping. */
  types: readonly string[];
  /** Sub-type chips shown inside the section (only when it has more than one type). */
  subTypes: ReadonlyArray<{ type: string; label: string }>;
}

/** R11: the section → types mapping, the single source for navigation, browse pages and discover. */
export const WORKSHOP_SECTIONS: readonly WorkshopSection[] = [
  { key: "maps", label: "Maps", href: "/maps", description: "Playable MapScript maps.", types: ["map"], subTypes: [] },
  { key: "modes", label: "Modes", href: "/modes", description: "Custom logic game modes.", types: ["custom_logic"], subTypes: [] },
  { key: "addons", label: "Addons", href: "/addons", description: "Addons that extend modes and maps.", types: ["addon"], subTypes: [] },
  { key: "experiences", label: "Experiences", href: "/experiences", description: "Bundles of a map, a mode, addons and the settings to show.", types: ["experience"], subTypes: [] },
  {
    key: "skins",
    label: "Skins",
    href: "/skins",
    description: "Human skins, skin sets, shifters and skyboxes.",
    types: ["skin_part", "skin_set", "shifter_skin_set", "skybox_skin_set"],
    subTypes: [
      { type: "skin_part", label: "Skin Parts" },
      { type: "skin_set", label: "Skin Sets" },
      { type: "shifter_skin_set", label: "Shifters" },
      { type: "skybox_skin_set", label: "Skyboxes" },
    ],
  },
  {
    key: "characters",
    label: "Characters",
    href: "/characters",
    description: "Game-ready characters and full presets.",
    types: ["character_set", "full_preset"],
    subTypes: [
      { type: "character_set", label: "Character Sets" },
      { type: "full_preset", label: "Full Presets" },
    ],
  },
];

export function getSection(key: WorkshopSectionKey): WorkshopSection {
  const section = WORKSHOP_SECTIONS.find((item) => item.key === key);
  if (!section) throw new Error(`Unknown section ${key}`);
  return section;
}

export function sectionForType(type: string): WorkshopSection | null {
  return WORKSHOP_SECTIONS.find((section) => section.types.includes(type)) ?? null;
}

/**
 * Types to request for a section: one sub-type if a valid one is selected, else every type of the section.
 * An unknown sub-type is ignored rather than leaking another section's assets.
 */
export function sectionQueryTypes(section: Pick<WorkshopSection, "types">, requestedType?: string | null): string[] {
  if (requestedType && section.types.includes(requestedType)) return [requestedType];
  return [...section.types];
}

/** Query string for `GET /assets` (R11 `types=` is a comma list; `type=` is kept for single-type callers). */
export function buildAssetListParams(query: AssetListQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.q?.trim()) params.set("q", query.q.trim());
  const types = (query.types ?? []).map((type) => type.trim()).filter(Boolean);
  if (types.length > 0) params.set("types", Array.from(new Set(types)).join(","));
  else if (query.type) params.set("type", query.type);
  if (query.tag?.trim()) params.set("tag", query.tag.trim());
  if (query.category?.trim()) params.set("category", query.category.trim());
  if (query.slot?.trim()) params.set("slot", query.slot.trim());
  if (query.target?.trim()) params.set("target", query.target.trim());
  if (query.sort?.trim()) params.set("sort", query.sort.trim());
  if (query.mine) params.set("mine", "true");
  if (query.page && query.page > 1) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  return params;
}
