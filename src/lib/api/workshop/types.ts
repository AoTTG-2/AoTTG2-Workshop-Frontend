export interface WorkshopUser {
  authAccountId: string;
  displayName: string;
  creatorName: string | null;
  photonUserId?: string | null;
  roles: string[];
  permissions?: string[];
  lastSeenAt: string;
}

export interface PublicProfile {
  accountId: string;
  displayName: string;
  description?: string | null;
  avatarKey?: string | null;
  bannerKey?: string | null;
  socials: Record<string, string>;
  createdAt: string;
}

export type WorkshopAssetType =
  | "skin_part"
  | "skin_set"
  | "titan_skin_set"
  | "shifter_skin_set"
  | "skybox_skin_set"
  | "full_preset"
  | "map"
  | "custom_logic"
  | "addon"
  | "experience"
  | "character_set";

export interface WorkshopMedia {
  kind: "thumbnail" | "gallery" | string;
  url: string;
  description?: string | null;
}

export interface SkinPartPayload {
  category?: string;
  slot?: string;
  textureUrl?: string;
  textureUrls?: PairedTextureUrls | null;
  variantScope?: "all" | "specific" | string;
  variants?: string[];
  boots?: boolean | null;
  mirror?: boolean | null;
  hookTilings?: HookTilings | null;
  requires?: SkinPartRequirements | null;
}

/** R18: which character parts a skin part needs. `sex` follows the game's HumanSex enum (0 male, 1 female). */
export interface SkinPartRequirements {
  sex?: number | null;
  costume?: number | null;
  bodyType?: CostumeBodyType | null;
  hair?: string | null;
  hat?: string | null;
  head?: string | null;
  back?: string | null;
}

export type CostumeBodyType = "UniformA" | "UniformB" | "CasualA" | "CasualB";

export interface SkinSetItem {
  slot?: string;
  skinAssetId?: string | null;
  textureUrl?: string | null;
  textureUrls?: PairedTextureUrls | null;
  variantScope?: "all" | "specific" | string | null;
  variants?: string[] | null;
  boots?: boolean | null;
  mirror?: boolean | null;
  hookTilings?: HookTilings | null;
}

export interface PairedTextureUrls {
  left?: string | null;
  right?: string | null;
}

export interface HookTilings {
  left?: number | null;
  right?: number | null;
}

export interface SkinSetPayload {
  category?: string;
  items?: SkinSetItem[];
}

export interface ShifterSkinSetPayload {
  category?: "shifter" | string;
  target?: "eren" | "annie" | "colossal" | string;
  textureUrl?: string | null;
}

export interface SkyboxSkinSetPayload {
  category?: "skybox" | string;
  front?: string | null;
  back?: string | null;
  left?: string | null;
  right?: string | null;
  up?: string | null;
  down?: string | null;
}

export interface CustomLogicFile {
  filename?: string;
  uploadId?: string;
  key?: string;
  objectKey?: string;
  sizeBytes?: number;
  contentType?: string | null;
}

export interface CustomLogicPayload {
  file?: UploadedFileReference | null;
  files?: CustomLogicFile[];
}

export interface MapPayload {
  file?: UploadedFileReference | null;
  screenshots?: string[];
}

export interface AddonFile {
  filename?: string;
  contentType?: string | null;
  uploadId?: string;
  key?: string;
  objectKey?: string;
  sizeBytes?: number;
}

export interface UploadedFileReference {
  uploadId?: string;
  key?: string;
  objectKey?: string;
  filename?: string;
  sizeBytes?: number;
  contentType?: string | null;
}

export interface AddonPayload {
  file?: UploadedFileReference | null;
  files?: AddonFile[];
}

export type ExperienceDependencyRole = "map" | "mode" | "addon";

/** R10: what the client sends. */
export interface ExperienceDependency {
  assetId: string;
  role: ExperienceDependencyRole;
  pinnedVersion?: number | null;
}

/** R11: what the Service returns for each dependency of an experience. */
export interface ResolvedExperienceDependency extends ExperienceDependency {
  title?: string | null;
  creatorName?: string | null;
  assetSlug?: string | null;
  publicId?: string | null;
  type?: string | null;
  version?: number | null;
  visible?: boolean | null;
}

export interface ExperiencePayload {
  file?: UploadedFileReference | null;
  dependencies?: ExperienceDependency[];
}

export interface CharacterSkinSlot {
  slot: string;
  skinAssetId: string;
}

/** R17: the HumanCustomSet JSON lives in the uploaded file; `skins` links skin_part assets to slots. */
export interface CharacterSetPayload {
  file?: UploadedFileReference | null;
  skins?: CharacterSkinSlot[];
}

export type Color255 = [number, number, number, number];

/** The game's HumanCustomSet JSON (Aottg2-Unity Settings/InGame/HumanCustomSet.cs). */
export interface HumanCustomSet {
  Name?: string;
  Preset?: boolean;
  UniqueId?: string;
  Sex: number;
  Eye: number;
  Face: string;
  Glass: string;
  Hair: string;
  Costume: number;
  Boots: number;
  Cape: number;
  HoodUp: boolean;
  Logo: number;
  Hat: string;
  Head: string;
  Back: string;
  SkinColor: Color255;
  HairColor: Color255;
  ShirtColor: Color255;
  StrapsColor: Color255;
  PantsColor: Color255;
  JacketColor: Color255;
  BootsColor: Color255;
  [skinSlot: `Skin${string}`]: string | number | Color255 | undefined;
}

export interface WorkshopAsset {
  id: string;
  publicId: string;
  creatorName: string;
  assetSlug: string;
  status: "visible" | "hidden" | "deleted" | string;
  type: WorkshopAssetType | string;
  title: string;
  descriptionMarkdown?: string | null;
  shortDescription?: string | null;
  media: WorkshopMedia[];
  payload: SkinPartPayload | SkinSetPayload | ShifterSkinSetPayload | SkyboxSkinSetPayload | CustomLogicPayload | MapPayload | AddonPayload | ExperiencePayload | CharacterSetPayload | Record<string, unknown>;
  tags: string[];
  ownerAuthAccountId: string;
  authorDisplayName: string;
  authorCreatorName?: string | null;
  authorAvatarKey?: string | null;
  createdAt: string;
  updatedAt: string;
  engagement?: AssetEngagement;
  viewerEngagement?: ViewerEngagement | null;
  officialUseContactAllowed?: boolean;
  /** R12: current version number. */
  version?: number | null;
  /** Experiences only: the Service's resolved dependency list. */
  dependencies?: ResolvedExperienceDependency[] | null;
}

export interface WorkshopAssetVersion {
  version: number;
  label?: string | null;
  changelog: string;
  createdAt: string;
  /** Returned by `POST /versions` (201). */
  payload?: unknown;
}

export interface PublishAssetVersionRequest {
  payload: unknown;
  changelog: string;
  label?: string | null;
}

export interface WorkshopSubscription {
  asset: WorkshopAsset;
  latestVersion: number;
  lastSeenVersion?: number | null;
  hasUpdate: boolean;
  subscribedAt?: string | null;
}

export interface SubscriptionListResponse {
  total: number;
  page: number;
  pageSize: number;
  subscriptions: WorkshopSubscription[];
}

/** R8 public status. */
export interface WorkshopStatus {
  uploadsEnabled: boolean;
  publishingEnabled: boolean;
  disabledAssetTypes: string[];
  message?: string | null;
}

/** R6/R8 moderator settings. */
export interface WorkshopRuntimeSettings extends WorkshopStatus {
  updatedByAccountId?: string | null;
  updatedAt?: string | null;
  /** Environment overrides on the Service; the toggles cannot turn these back on. */
  forceUploadsDisabled?: boolean;
  forcePublishingDisabled?: boolean;
}

export interface AssetEngagement {
  likeCount: number;
  favoriteCount: number;
  viewCount: number;
  downloadCount: number;
  commentCount: number;
}

export interface ViewerEngagement {
  liked: boolean;
  favorited: boolean;
  /** R14: following updates. */
  subscribed?: boolean;
}

export interface EngagementWriteResponse {
  engagement: AssetEngagement;
  viewerEngagement?: ViewerEngagement | null;
  counted: boolean;
}

export interface AssetListQuery {
  q?: string;
  type?: string;
  /** R11: server-side section filter, sent as `types=a,b,c`. */
  types?: readonly string[];
  tag?: string;
  category?: string;
  slot?: string;
  target?: string;
  sort?: string;
  mine?: boolean;
  page?: number;
  pageSize?: number;
}

export interface AssetListResponse {
  total: number;
  page: number;
  pageSize: number;
  assets: WorkshopAsset[];
}

export interface TagSuggestion {
  tag: string;
  count: number;
}

export interface TagSuggestionResponse {
  tags: TagSuggestion[];
}

export interface CreatorStats {
  assetCount: number;
  skinPartCount: number;
  skinSetCount: number;
  downloadCount: number;
  likeCount: number;
  viewCount: number;
  commentCount: number;
}

export interface PublicCreator {
  creatorName: string;
  authAccountId: string;
  displayName: string;
  profile?: PublicProfile | null;
  stats: CreatorStats;
  followerCount: number;
  viewerFollowing: boolean;
  featuredAssets: WorkshopAsset[];
  latestAssets: WorkshopAsset[];
}

export interface CreatorSummary {
  creatorName: string;
  authAccountId: string;
  displayName: string;
  profile?: PublicProfile | null;
  stats: CreatorStats;
  followerCount: number;
  viewerFollowing: boolean;
}

export interface CreatorListQuery {
  q?: string;
  tab?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
}

export interface CreatorListResponse {
  total: number;
  page: number;
  pageSize: number;
  creators: CreatorSummary[];
}

export interface CreatorFollowResponse {
  following: boolean;
  followerCount: number;
}

export interface DashboardComment {
  id: string;
  assetId: string;
  assetPublicId: string;
  assetTitle: string;
  creatorName: string;
  assetSlug: string;
  parentCommentId?: string | null;
  body: string;
  status: "visible" | "deleted" | "hidden" | string;
  authorAuthAccountId: string;
  authorDisplayName: string;
  authorCreatorName?: string | null;
  authorAvatarKey?: string | null;
  createdAt: string;
}

export interface DashboardCommentListResponse {
  total: number;
  page: number;
  pageSize: number;
  comments: DashboardComment[];
}

export interface WorkshopNotification {
  id: string;
  type: string;
  actorAuthAccountId?: string | null;
  assetId?: string | null;
  assetPublicId?: string | null;
  assetTitle?: string | null;
  creatorName?: string | null;
  assetSlug?: string | null;
  commentId?: string | null;
  metadataJson: string;
  readAt?: string | null;
  createdAt: string;
}

export interface NotificationListResponse {
  total: number;
  unread: number;
  page: number;
  pageSize: number;
  notifications: WorkshopNotification[];
}

export interface DashboardResponse {
  stats: CreatorStats;
  unreadNotificationCount: number;
  recentAssets: WorkshopAsset[];
  recentComments: DashboardComment[];
  recentNotifications: WorkshopNotification[];
}

export interface WorkshopVariantOption {
  id: string;
  label: string;
  previewUrl?: string | null;
}

export interface VariantCatalog {
  hairMale: string[];
  hairFemale: string[];
  costumeMale: string[];
  costumeFemale: string[];
  hat: string[];
  head: string[];
  back: string[];
  humanSkinParts: string[];
  humanCompatibilitySlots?: string[];
  humanCompatibilityVariants?: Record<string, WorkshopVariantOption[]>;
  textureUrlAllowlist?: string[];
  textureFileExtensions?: string[];
  /** R16: costume index → body type, per sex. */
  costumeBodyTypes?: { male?: string[]; female?: string[] } | null;
  bodyTypes?: string[] | null;
  /** R16: part counts, keys `eye`, `face`, `glass`, `back`, `head`, `hat`. */
  partCounts?: Record<string, number> | null;
}
