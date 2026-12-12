// No runtime imports: tests load this file directly.
import type { ExperienceDependency, ExperienceDependencyRole, ResolvedExperienceDependency, UploadedFileReference, WorkshopAsset } from "../api/workshop/types";

/** Summary of an experience JSON (the game's PresetDefinition), shown in the wizard before upload. */
export interface ExperiencePreview {
  name: string;
  category: string | null;
  subCategory: string | null;
  description: string | null;
  ruleCount: number;
  variants: string[];
  sectionCount: number;
}

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

export const EXPERIENCE_ROLE_TYPES: Record<ExperienceDependencyRole, string> = {
  map: "map",
  mode: "custom_logic",
  addon: "addon",
};

/**
 * R10/R22: structural check of PresetDefinition JSON, matching what the game reads
 * (Aottg2-Unity Settings/Experiences/PresetDefinition.cs). Rule strings are not parsed.
 * `Variants` is an object of `{ "<name>": ["rule", ...] }`, as `PresetDefinition.ReadVariants` requires.
 */
export function parseExperienceJson(text: string): ParseResult<ExperiencePreview> {
  let data: unknown;
  try {
    data = JSON.parse(stripBom(text));
  } catch {
    return { ok: false, error: "The experience file is not valid JSON." };
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return { ok: false, error: "The experience file must be a JSON object." };
  const preset = data as Record<string, unknown>;

  if (typeof preset.Name !== "string" || !preset.Name.trim()) return { ok: false, error: "The experience needs a \"Name\" string." };
  for (const key of ["Category", "SubCategory", "Description", "Extends"]) {
    if (preset[key] !== undefined && preset[key] !== null && typeof preset[key] !== "string") return { ok: false, error: `"${key}" must be a string.` };
  }
  if (preset.UIRules !== undefined && preset.UIRules !== null && !isStringArray(preset.UIRules)) return { ok: false, error: "\"UIRules\" must be a list of rule strings." };

  const variants: string[] = [];
  if (preset.Variants !== undefined && preset.Variants !== null) {
    if (typeof preset.Variants !== "object" || Array.isArray(preset.Variants)) {
      return { ok: false, error: "\"Variants\" must be an object of variant name to rule list." };
    }
    for (const [name, rules] of Object.entries(preset.Variants as Record<string, unknown>)) {
      if (!name.trim()) return { ok: false, error: "Variant names cannot be empty." };
      if (variants.some((existing) => existing.toLowerCase() === name.toLowerCase())) return { ok: false, error: `Variant "${name}" is listed twice.` };
      if (!isStringArray(rules)) return { ok: false, error: `Variant "${name}" must be a list of rule strings.` };
      variants.push(name);
    }
  }

  if (preset.UISections !== undefined && preset.UISections !== null && !Array.isArray(preset.UISections)) return { ok: false, error: "\"UISections\" must be a list." };

  return {
    ok: true,
    value: {
      name: preset.Name.trim(),
      category: optionalString(preset.Category),
      subCategory: optionalString(preset.SubCategory),
      description: optionalString(preset.Description),
      ruleCount: Array.isArray(preset.UIRules) ? preset.UIRules.length : 0,
      variants,
      sectionCount: Array.isArray(preset.UISections) ? preset.UISections.length : 0,
    },
  };
}

/** R10: at least one map, no duplicate assets, valid roles and pins. Returns the first problem or null. */
export function dependencyProblem(dependencies: readonly ExperienceDependency[]): string | null {
  if (!dependencies.some((dependency) => dependency.role === "map")) return "Choose at least one map.";
  const seen = new Set<string>();
  for (const dependency of dependencies) {
    if (!dependency.assetId) return "Every dependency needs an asset.";
    if (!(dependency.role in EXPERIENCE_ROLE_TYPES)) return `Unknown dependency role "${dependency.role}".`;
    if (seen.has(dependency.assetId)) return "The same asset is added twice.";
    seen.add(dependency.assetId);
    if (dependency.pinnedVersion !== undefined && dependency.pinnedVersion !== null && (!Number.isInteger(dependency.pinnedVersion) || dependency.pinnedVersion < 1)) {
      return "A pinned version must be a whole number from 1.";
    }
  }
  return null;
}

/** R10 payload. Pins are only sent when set. */
export function buildExperiencePayload(file: UploadedFileReference, dependencies: readonly ExperienceDependency[]) {
  const problem = dependencyProblem(dependencies);
  if (problem) throw new Error(problem);
  return {
    file,
    dependencies: dependencies.map((dependency) => ({
      assetId: dependency.assetId,
      role: dependency.role,
      ...(typeof dependency.pinnedVersion === "number" ? { pinnedVersion: dependency.pinnedVersion } : {}),
    })),
  };
}

/** Dependencies to show on an experience page: the Service's resolved list, else the raw payload. Maps first. */
export function experienceDependencies(asset: Pick<WorkshopAsset, "payload" | "dependencies" | "resolvedDependencies">): ResolvedExperienceDependency[] {
  const payloadDependencies = (asset.payload as { dependencies?: unknown }).dependencies;
  const raw = Array.isArray(asset.dependencies)
    ? asset.dependencies
    : Array.isArray(asset.resolvedDependencies)
      ? asset.resolvedDependencies
      : Array.isArray(payloadDependencies)
        ? (payloadDependencies as ExperienceDependency[])
        : [];
  const order: Record<string, number> = { map: 0, mode: 1, addon: 2 };
  return raw.filter((item) => item && item.assetId).sort((left, right) => (order[left.role] ?? 3) - (order[right.role] ?? 3));
}

/** A dependency the Service reports as hidden or removed. */
export function dependencyUnavailable(dependency: ResolvedExperienceDependency) {
  if (dependency.visible === false) return true;
  return Boolean(dependency.status && dependency.status !== "visible");
}

/** Current version of an asset: `version`, else the older `latestVersion`. */
export function assetVersion(asset: Pick<WorkshopAsset, "version" | "latestVersion">) {
  if (typeof asset.version === "number") return asset.version;
  return typeof asset.latestVersion === "number" ? asset.latestVersion : null;
}

export function dependencyHref(dependency: ResolvedExperienceDependency) {
  if (dependency.creatorName && dependency.assetSlug) return `/${encodeURIComponent(dependency.creatorName)}/${encodeURIComponent(dependency.assetSlug)}`;
  return `/library/${encodeURIComponent(dependency.publicId || dependency.assetId)}`;
}

/** "v3", "v3 (pinned)" or "latest". */
export function dependencyVersionLabel(dependency: ResolvedExperienceDependency) {
  if (typeof dependency.pinnedVersion === "number") return `v${dependency.pinnedVersion} (pinned)`;
  if (typeof dependency.version === "number") return `v${dependency.version} (latest)`;
  return "latest";
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function optionalString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** Minimal shape of a wizard dependency row (features/create-asset ExperienceDependencyForm). */
export interface ExperienceRowLike {
  role: ExperienceDependencyRole;
  source: "existing" | "upload";
  asset: { id: string } | null;
  file: unknown | null;
  title: string;
  pinnedVersion: string;
}

const roleNames: Record<ExperienceDependencyRole, string> = { map: "map", mode: "mode", addon: "addon" };

/** R22: what is missing before the wizard can publish. New uploads need a title and a finished file. */
export function experienceRowProblem(rows: readonly ExperienceRowLike[]): string | null {
  if (!rows.some((row) => row.role === "map")) return "Choose at least one map.";
  for (const row of rows) {
    const name = roleNames[row.role];
    if (row.source === "existing" && !row.asset) return `Choose a published ${name}, or remove the empty ${name} row.`;
    if (row.source === "upload" && !row.asset) {
      if (!row.title.trim()) return `Give the new ${name} a title.`;
      if (!row.file) return `Upload the new ${name} file.`;
    }
    if (row.pinnedVersion && !/^[1-9][0-9]*$/.test(row.pinnedVersion)) return "A pinned version must be a whole number from 1.";
  }
  const ids = rows.flatMap((row) => (row.asset ? [row.asset.id] : []));
  if (new Set(ids).size !== ids.length) return "The same asset is added twice.";
  return null;
}

/** Rows whose asset still has to be created by the wizard, in order. */
export function rowsToCreate<T extends ExperienceRowLike>(rows: readonly T[]): T[] {
  return rows.filter((row) => row.source === "upload" && !row.asset);
}

/** R10 dependency list once every row has an asset. */
export function rowsToDependencies(rows: readonly ExperienceRowLike[]): ExperienceDependency[] {
  return rows.map((row) => {
    if (!row.asset) throw new Error("Every dependency needs a published asset first.");
    return { assetId: row.asset.id, role: row.role, ...(row.pinnedVersion ? { pinnedVersion: Number(row.pinnedVersion) } : {}) };
  });
}

function stripBom(text: string) {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}
