import { listAssets, type WorkshopAsset } from "@/lib/api/workshop";
import { GAMEPLAY_ASSET_TYPES, SKIN_ASSET_TYPES } from "./taxonomy";

export interface DiscoverSectionData {
  assets: WorkshopAsset[];
  error: boolean;
}

export interface DiscoverData {
  featuredSkins: DiscoverSectionData;
  featuredGameplay: DiscoverSectionData;
  trendingGameplay: DiscoverSectionData;
  trendingSkins: DiscoverSectionData;
  newSkins: DiscoverSectionData;
  newGameplay: DiscoverSectionData;
}

/** R21: one `types=` request per row; the server filters and sorts. */
export async function loadDiscoverData(): Promise<DiscoverData> {
  const [featuredGameplay, featuredSkins, trendingGameplay, trendingSkins, newGameplay, newSkins] = await Promise.all([
    loadTypeGroup(GAMEPLAY_ASSET_TYPES, "popular", 12),
    loadTypeGroup(SKIN_ASSET_TYPES, "popular", 12),
    loadTypeGroup(GAMEPLAY_ASSET_TYPES, "trending", 24),
    loadTypeGroup(SKIN_ASSET_TYPES, "trending", 24),
    loadTypeGroup(GAMEPLAY_ASSET_TYPES, "newest", 12),
    loadTypeGroup(SKIN_ASSET_TYPES, "newest", 12),
  ]);

  return { featuredSkins, featuredGameplay, trendingGameplay, trendingSkins, newSkins, newGameplay };
}

async function loadTypeGroup(types: readonly string[], sort: "newest" | "popular" | "trending", pageSize: number): Promise<DiscoverSectionData> {
  try {
    const result = await listAssets({ types, sort, pageSize });
    return { assets: result.assets, error: false };
  } catch {
    return { assets: [], error: true };
  }
}
