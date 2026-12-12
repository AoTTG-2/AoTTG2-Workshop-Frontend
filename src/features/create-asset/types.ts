import type { ExperienceDependencyRole, HumanCustomSet, SkinPartRequirements, UploadedFileReference, WorkshopAsset } from "@/lib/api/workshop";
import type { ExperiencePreview } from "@/lib/workshop/experience";

export type AssetKind = "skin_part" | "skin_set" | "shifter_skin_set" | "skybox_skin_set" | "map" | "custom_logic" | "addon" | "experience" | "character_set";
export type ExperienceKind = "map" | "custom_logic" | "addon";
export type SkinCategory = "human" | "shifter" | "skybox";
export type WizardStep = "type" | "listing" | "data" | "description";

export interface VariantTargetForm {
  slot: string;
  source?: "url" | "asset";
  skinAssetId?: string | null;
  linkedAsset?: WorkshopAsset | null;
  textureUrl: string;
  textureUrls?: { left: string; right: string };
  variants: string[];
  hookTiling?: string;
  hookTilings?: { left: string; right: string };
  boots?: boolean;
  mirror?: boolean;
  /** R18: only used for skin parts. */
  requires?: SkinPartRequirements | null;
}

export interface ShifterSkinSetForm {
  target: "eren" | "annie" | "colossal";
  textureUrl: string;
}

export interface SkyboxSkinSetForm {
  front: string;
  back: string;
  left: string;
  right: string;
  up: string;
  down: string;
}

export interface MapForm {
  file: UploadedFileReference | null;
}

export interface CustomLogicForm {
  file: UploadedFileReference | null;
}

export interface AddonForm {
  file: UploadedFileReference | null;
}

export interface CommonAssetForm {
  title: string;
  assetSlug: string;
  shortDescription: string;
  descriptionMarkdown: string;
  thumbnailUrl: string;
  galleryUrls: string;
  tags: string;
}

export interface CreateAssetProps {
  mode?: "create" | "edit";
  initialAsset?: WorkshopAsset | null;
}

/** R22: one linked asset of an experience: an existing Workshop asset, or a new file the wizard publishes first. */
export interface ExperienceDependencyForm {
  key: string;
  role: ExperienceDependencyRole;
  source: "existing" | "upload";
  /** Chosen existing asset, or the asset the wizard created from `file` (kept so a retry does not duplicate it). */
  asset: WorkshopAsset | null;
  file: UploadedFileReference | null;
  title: string;
  /** "" = follow the latest version. */
  pinnedVersion: string;
}

export interface ExperienceForm {
  file: UploadedFileReference | null;
  preview: ExperiencePreview | null;
  dependencies: ExperienceDependencyForm[];
}

/** R25: a character set is uploaded JSON or built with pickers; either way a JSON file is uploaded. */
export interface CharacterSetForm {
  mode: "upload" | "build";
  set: HumanCustomSet;
  file: UploadedFileReference | null;
  /** Fingerprint of the set the current file was uploaded from (build mode re-uploads when it changes). */
  uploadedFrom: string | null;
  /** Skin parts linked to slots (payload `skins`, R17). */
  skins: Array<{ slot: string; asset: WorkshopAsset }>;
  /** Fields removed from an uploaded file (Patreon effects, Name/Preset/UniqueId). */
  dropped: string[];
}
