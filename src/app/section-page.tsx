import type { Metadata } from "next";
import AppFrame from "./app-frame";
import { LibraryView } from "./library/library-view";
import { listAssets, type AssetListQuery, type AssetListResponse } from "../lib/api/workshop";
import { absoluteUrl, safeJsonLd } from "../lib/seo";
import { getSection, sectionQueryTypes, type WorkshopSectionKey } from "../lib/workshop/sections";

const pageSize = 24;

type SearchParams = Record<string, string | string[] | undefined>;

export function sectionMetadata(key: WorkshopSectionKey): Metadata {
  const section = getSection(key);
  return {
    title: `${section.label} | AoTTG2 Workshop`,
    description: `Browse AoTTG2 Workshop ${section.label.toLowerCase()}. ${section.description}`,
    alternates: { canonical: section.href },
  };
}

/** R21: a browse page for one section, loaded on the server with a single `types=` request. */
export async function SectionPage({ sectionKey, searchParams }: { sectionKey: WorkshopSectionKey; searchParams: Promise<SearchParams> }) {
  const section = getSection(sectionKey);
  const query = parseSectionQuery(sectionKey, await searchParams);
  const { data, error } = await loadSection(sectionKey, query);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `AoTTG2 Workshop ${section.label}`,
    url: absoluteUrl(section.href),
    numberOfItems: data.total,
  };

  return (
    <AppFrame>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
      <LibraryView initialData={data} initialError={error} initialQuery={query} sectionKey={sectionKey} defaultSort="trending" />
    </AppFrame>
  );
}

function parseSectionQuery(sectionKey: WorkshopSectionKey, params: SearchParams): AssetListQuery & { page: number; pageSize: number } {
  const section = getSection(sectionKey);
  const type = single(params.type) ?? "";
  const isSkins = sectionKey === "skins";
  return {
    q: single(params.q) ?? "",
    type: section.types.includes(type) ? type : "",
    tag: single(params.tag) ?? "",
    category: isSkins ? single(params.category) ?? "" : "",
    slot: isSkins ? single(params.slot) ?? "" : "",
    target: isSkins ? single(params.target) ?? "" : "",
    sort: single(params.sort) ?? "trending",
    page: Math.max(1, Number(single(params.page) ?? "1") || 1),
    pageSize,
  };
}

async function loadSection(sectionKey: WorkshopSectionKey, query: AssetListQuery): Promise<{ data: AssetListResponse; error: boolean }> {
  try {
    const types = sectionQueryTypes(getSection(sectionKey), query.type);
    return { data: await listAssets({ ...query, type: undefined, types }), error: false };
  } catch {
    return { data: { total: 0, page: query.page ?? 1, pageSize, assets: [] }, error: true };
  }
}

function single(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}
