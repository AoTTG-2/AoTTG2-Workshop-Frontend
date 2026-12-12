// No runtime imports: tests load this file directly.
import type { Color255, CostumeBodyType, HumanCustomSet, SkinPartRequirements, VariantCatalog } from "../api/workshop/types";

/**
 * Character sets (R17/R18/R25). Formats follow Aottg2-Unity:
 * Settings/InGame/HumanCustomSet.cs (fields and defaults), Resources/Data/Info/CostumeInfo.json (counts, body types).
 */

export type CharacterCatalog = Pick<VariantCatalog, "hairMale" | "hairFemale" | "costumeMale" | "costumeFemale" | "hat" | "head" | "back" | "costumeBodyTypes" | "partCounts">;

export const SEX_OPTIONS = [
  { value: 0, label: "Male" },
  { value: 1, label: "Female" },
] as const;

export const BODY_TYPES: readonly CostumeBodyType[] = ["UniformA", "UniformB", "CasualA", "CasualB"];

/** CostumeInfo.json "Costume" Type per index, used when the Service's catalog has no `costumeBodyTypes` yet. */
export const FALLBACK_COSTUME_BODY_TYPES: { male: CostumeBodyType[]; female: CostumeBodyType[] } = {
  male: ["UniformB", "CasualB", "UniformB", "CasualB", "UniformB", "CasualB", "UniformA", "CasualA", "UniformA", "CasualA", "CasualA", "CasualA"],
  female: ["UniformB", "CasualB", "UniformB", "UniformB", "CasualB", "UniformA", "CasualA", "UniformA", "CasualA", "CasualA", "CasualA"],
};

/** CostumeInfo.json counts (R16). */
export const FALLBACK_PART_COUNTS: Record<string, number> = { Eye: 68, Face: 20, Glass: 10, Back: 8, Head: 8, Hat: 17 };

export const COLOR_FIELDS = ["SkinColor", "HairColor", "ShirtColor", "StrapsColor", "PantsColor", "JacketColor", "BootsColor"] as const;
export type CharacterColorField = (typeof COLOR_FIELDS)[number];

/** HumanCustomSet skin slots (game field `Skin<Slot>`), ≤ 200 characters each. */
export const CHARACTER_SKIN_SLOTS = ["Hair", "Eye", "Glass", "Face", "Skin", "Costume", "Logo", "GearL", "GearR", "Gas", "Hoodie", "WeaponTrail", "Horse", "ThunderspearL", "ThunderspearR", "HookL", "HookR", "Hat", "Head", "Back", "Cloak"] as const;
const SKIN_TILING_FIELDS = ["SkinHookLTiling", "SkinHookRTiling"];

/** Patreon-only effects (R17) and fields the Service sets itself (R19). */
const DROPPED_FIELDS = ["HairEffect", "HairEffectColor", "BladeEffect", "BladeEffectColor", "Name", "Preset", "UniqueId"];

const MAX_SKIN_URL = 200;
const SKIN_URL_EXTENSIONS = [".png", ".jpg", ".jpeg"];

export function defaultCharacterSet(): HumanCustomSet {
  return {
    Sex: 0,
    Eye: 0,
    Face: "FaceNone",
    Glass: "GlassNone",
    Hair: "HairM0",
    Costume: 0,
    Boots: 0,
    Cape: 0,
    HoodUp: false,
    Logo: 0,
    Hat: "HatNone",
    Head: "HeadNone",
    Back: "BackNone",
    SkinColor: [255, 220, 196, 255],
    HairColor: [128, 128, 128, 255],
    ShirtColor: [255, 255, 255, 255],
    StrapsColor: [98, 81, 65, 255],
    PantsColor: [255, 255, 255, 255],
    JacketColor: [183, 144, 107, 255],
    BootsColor: [49, 36, 33, 255],
  };
}

export function partCount(catalog: Partial<CharacterCatalog> | null | undefined, part: string) {
  const count = catalog?.partCounts?.[part.toLowerCase()];
  return typeof count === "number" && count > 0 ? count : FALLBACK_PART_COUNTS[part] ?? 0;
}

export function faceOptions(catalog?: Partial<CharacterCatalog> | null) {
  return ["FaceNone", ...range(partCount(catalog, "Face")).map((index) => `Face${index}`)];
}

export function glassOptions(catalog?: Partial<CharacterCatalog> | null) {
  return ["GlassNone", ...range(partCount(catalog, "Glass")).map((index) => `Glass${index}`)];
}

export function hairOptions(catalog: CharacterCatalog, sex: number) {
  return sex === 1 ? catalog.hairFemale : catalog.hairMale;
}

export function costumeCount(catalog: CharacterCatalog, sex: number) {
  return (sex === 1 ? catalog.costumeFemale : catalog.costumeMale).length;
}

/** R16: body type of a costume index for a sex, from the catalog or CostumeInfo.json. */
export function bodyTypeFor(catalog: Partial<CharacterCatalog> | null | undefined, sex: number, costume: number): CostumeBodyType | null {
  const key = sex === 1 ? "female" : "male";
  const list = (catalog?.costumeBodyTypes?.[key] as string[] | undefined) ?? FALLBACK_COSTUME_BODY_TYPES[key];
  const value = list[costume];
  return (BODY_TYPES as readonly string[]).includes(value) ? (value as CostumeBodyType) : null;
}

export interface CharacterParseResult {
  set: HumanCustomSet | null;
  errors: string[];
  /** Fields that were removed (Patreon effects, Name/Preset/UniqueId). */
  dropped: string[];
}

/** R17/R25: parse uploaded HumanCustomSet JSON, drop fields the Workshop ignores, then validate. */
export function parseCharacterJson(text: string, catalog: CharacterCatalog, allowedHosts: readonly string[] = []): CharacterParseResult {
  let data: unknown;
  try {
    data = JSON.parse(stripBom(text));
  } catch {
    return { set: null, errors: ["The character file is not valid JSON."], dropped: [] };
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return { set: null, errors: ["The character file must be a JSON object."], dropped: [] };
  const { set, dropped } = stripCharacterSet(data as Record<string, unknown>);
  const errors = validateCharacterSet(set, catalog, allowedHosts);
  return { set: errors.length ? null : (set as unknown as HumanCustomSet), errors, dropped };
}

export function stripCharacterSet(input: Record<string, unknown>) {
  const set: Record<string, unknown> = {};
  const dropped: string[] = [];
  for (const [key, value] of Object.entries(input)) {
    if (DROPPED_FIELDS.includes(key)) {
      dropped.push(key);
      continue;
    }
    set[key] = value;
  }
  return { set, dropped };
}

/** R17: types, catalog indices/ids, colour ranges and skin URL rules. Returns every problem found. */
export function validateCharacterSet(set: Record<string, unknown>, catalog: CharacterCatalog, allowedHosts: readonly string[] = []): string[] {
  const errors: string[] = [];
  const intField = (key: string, min: number, max: number | null) => {
    const value = set[key];
    if (!Number.isInteger(value)) return errors.push(`"${key}" must be a whole number.`);
    if ((value as number) < min || (max !== null && (value as number) > max)) errors.push(`"${key}" is out of range.`);
  };
  const idField = (key: string, options: readonly string[]) => {
    const value = set[key];
    if (typeof value !== "string") return errors.push(`"${key}" must be a string.`);
    if (!options.includes(value)) errors.push(`"${key}" value "${value}" is not a known part.`);
  };

  intField("Sex", 0, 1);
  const sex = set.Sex === 1 ? 1 : 0;
  intField("Eye", 0, partCount(catalog, "Eye") - 1);
  intField("Costume", 0, costumeCount(catalog, sex) - 1);
  intField("Boots", 0, null);
  intField("Cape", 0, null);
  intField("Logo", 0, null);
  if (typeof set.HoodUp !== "boolean") errors.push("\"HoodUp\" must be true or false.");
  idField("Face", faceOptions(catalog));
  idField("Glass", glassOptions(catalog));
  idField("Hair", [...catalog.hairMale, ...catalog.hairFemale]);
  idField("Hat", catalog.hat);
  idField("Head", catalog.head);
  idField("Back", catalog.back);

  for (const field of COLOR_FIELDS) {
    if (!isColor(set[field])) errors.push(`"${field}" must be [r, g, b, a] with values 0-255.`);
  }

  for (const slot of CHARACTER_SKIN_SLOTS) {
    const value = set[`Skin${slot}`];
    if (value === undefined || value === null || value === "") continue;
    const problem = skinUrlProblem(value, allowedHosts);
    if (problem) errors.push(`Skin${slot}: ${problem}`);
  }
  for (const field of SKIN_TILING_FIELDS) {
    const value = set[field];
    if (value !== undefined && (typeof value !== "number" || !Number.isFinite(value) || value <= 0)) errors.push(`"${field}" must be a number above 0.`);
  }
  return errors;
}

/** R17: skin slot URLs are `.png/.jpg/.jpeg`, ≤ 200 characters, on the texture host allowlist. */
export function skinUrlProblem(value: unknown, allowedHosts: readonly string[] = []): string | null {
  if (typeof value !== "string") return "must be a URL string.";
  if (value.length > MAX_SKIN_URL) return `URL is longer than ${MAX_SKIN_URL} characters.`;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return "is not a valid URL.";
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return "must be an http(s) URL.";
  if (!SKIN_URL_EXTENSIONS.some((extension) => url.pathname.toLowerCase().endsWith(extension))) return "must end in .png, .jpg or .jpeg.";
  if (allowedHosts.length > 0) {
    // Same rule as create-asset validateTextureUrl: prefix match after dropping scheme and "www.".
    const target = stripUrlPrefix(value.trim().toLowerCase());
    const prefixes = allowedHosts.map((entry) => stripUrlPrefix(entry.trim().toLowerCase())).filter(Boolean);
    if (!prefixes.some((prefix) => target.startsWith(prefix))) return "host is not on the texture allowlist.";
  }
  return null;
}

function stripUrlPrefix(value: string) {
  let next = value;
  for (const prefix of ["https://", "http://", "www."]) {
    if (next.startsWith(prefix)) next = next.slice(prefix.length);
  }
  return next;
}

/** Parts preview rows (R25). */
export function characterPartRows(set: HumanCustomSet, catalog: Partial<CharacterCatalog> | null | undefined): Array<{ label: string; value: string }> {
  const bodyType = bodyTypeFor(catalog, set.Sex, set.Costume);
  const rows = [
    { label: "Sex", value: set.Sex === 1 ? "Female" : "Male" },
    { label: "Costume", value: `#${set.Costume}${bodyType ? ` (${bodyType})` : ""}` },
    { label: "Hair", value: set.Hair },
    { label: "Eye", value: `#${set.Eye}` },
    { label: "Face", value: set.Face },
    { label: "Glass", value: set.Glass },
    { label: "Hat", value: set.Hat },
    { label: "Head", value: set.Head },
    { label: "Back", value: set.Back },
    { label: "Boots", value: `#${set.Boots}` },
    { label: "Cape", value: `#${set.Cape}${set.HoodUp ? ", hood up" : ""}` },
    { label: "Logo", value: `#${set.Logo}` },
  ];
  const skins = CHARACTER_SKIN_SLOTS.filter((slot) => typeof set[`Skin${slot}`] === "string" && set[`Skin${slot}`]);
  if (skins.length) rows.push({ label: "Skins", value: skins.join(", ") });
  return rows;
}

/** Keys the `requires` object may hold (R18). */
export const REQUIREMENT_KEYS = ["sex", "costume", "bodyType", "hair", "hat", "head", "back"] as const;

/** Drops empty values so the payload only carries set requirements; returns null when nothing is required. */
export function cleanRequirements(requires: SkinPartRequirements | null | undefined): SkinPartRequirements | null {
  if (!requires) return null;
  const clean: SkinPartRequirements = {};
  if (requires.sex === 0 || requires.sex === 1) clean.sex = requires.sex;
  if (typeof requires.costume === "number" && Number.isInteger(requires.costume) && requires.costume >= 0) clean.costume = requires.costume;
  if (requires.bodyType && (BODY_TYPES as readonly string[]).includes(requires.bodyType)) clean.bodyType = requires.bodyType;
  for (const key of ["hair", "hat", "head", "back"] as const) {
    const value = requires[key];
    if (typeof value === "string" && value.trim()) clean[key] = value.trim();
  }
  return Object.keys(clean).length ? clean : null;
}

/** R18: validates `requires` against the catalog. */
export function requirementProblems(requires: SkinPartRequirements | null | undefined, catalog: CharacterCatalog): string[] {
  const problems: string[] = [];
  const clean = cleanRequirements(requires);
  if (clean?.costume !== undefined) {
    if (clean.sex === undefined) problems.push("Choose a sex when requiring a specific costume.");
    else if ((clean.costume ?? 0) >= costumeCount(catalog, clean.sex ?? 0)) problems.push("That costume does not exist for this sex.");
    else if (clean.bodyType && bodyTypeFor(catalog, clean.sex ?? 0, clean.costume ?? 0) !== clean.bodyType) problems.push("The costume does not use the chosen body type.");
  }
  if (clean?.hair && ![...catalog.hairMale, ...catalog.hairFemale].includes(clean.hair)) problems.push("Unknown hair.");
  if (clean?.hat && !catalog.hat.includes(clean.hat)) problems.push("Unknown hat.");
  if (clean?.head && !catalog.head.includes(clean.head)) problems.push("Unknown head accessory.");
  if (clean?.back && !catalog.back.includes(clean.back)) problems.push("Unknown back accessory.");
  return problems;
}

/** R18 advice (not an error): Costume and Skin slot textures should set bodyType or costume. */
export function requirementAdvice(requires: SkinPartRequirements | null | undefined, slot?: string | null): string | null {
  const clean = cleanRequirements(requires);
  if ((slot === "Costume" || slot === "Skin") && clean?.bodyType === undefined && clean?.costume === undefined) {
    return `${slot} textures fit one body shape. Set the body type or costume so players know which characters this works on.`;
  }
  return null;
}

/** R18: does a character satisfy a skin part's requirements? Lists what does not match. */
export function requirementMismatches(requires: SkinPartRequirements | null | undefined, set: HumanCustomSet, catalog?: Partial<CharacterCatalog> | null): string[] {
  const clean = cleanRequirements(requires);
  if (!clean) return [];
  const misses: string[] = [];
  if (clean.sex !== undefined && clean.sex !== set.Sex) misses.push(clean.sex === 1 ? "needs a female character" : "needs a male character");
  if (clean.costume !== undefined && clean.costume !== set.Costume) misses.push(`needs costume #${clean.costume}`);
  if (clean.bodyType !== undefined && bodyTypeFor(catalog, set.Sex, set.Costume) !== clean.bodyType) misses.push(`needs a ${clean.bodyType} body`);
  if (clean.hair !== undefined && clean.hair !== set.Hair) misses.push(`needs hair ${clean.hair}`);
  if (clean.hat !== undefined && clean.hat !== set.Hat) misses.push(`needs hat ${clean.hat}`);
  if (clean.head !== undefined && clean.head !== set.Head) misses.push(`needs head ${clean.head}`);
  if (clean.back !== undefined && clean.back !== set.Back) misses.push(`needs back ${clean.back}`);
  return misses;
}

/** Short text for a `requires` object, for skin part pages. */
export function requirementSummary(requires: SkinPartRequirements | null | undefined): string | null {
  const clean = cleanRequirements(requires);
  if (!clean) return null;
  const parts: string[] = [];
  if (clean.sex !== undefined) parts.push(clean.sex === 1 ? "Female" : "Male");
  if (clean.bodyType) parts.push(clean.bodyType);
  if (clean.costume !== undefined) parts.push(`Costume #${clean.costume}`);
  if (clean.hair) parts.push(clean.hair);
  if (clean.hat) parts.push(clean.hat);
  if (clean.head) parts.push(clean.head);
  if (clean.back) parts.push(clean.back);
  return parts.join(", ");
}

/** File name for "Copy for game" downloads. */
export function characterFileName(title: string) {
  const base = title.trim().replace(/[^a-z0-9-_ ]/gi, "").replace(/\s+/g, "-").slice(0, 48) || "character";
  return `${base}.json`;
}

function isColor(value: unknown): value is Color255 {
  return Array.isArray(value) && value.length === 4 && value.every((part) => Number.isInteger(part) && part >= 0 && part <= 255);
}

function range(count: number) {
  return Array.from({ length: Math.max(0, count) }, (_, index) => index);
}

function stripBom(text: string) {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}
