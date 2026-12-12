"use client";

import { useQuery } from "@tanstack/react-query";
import { Button, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@aottg2/ui";
import { CalendarDays, Download, Eye, Grid3X3, Image, Search, Sparkles, ThumbsUp, UploadCloud, User, X, Zap } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { useAuth } from "../../auth/useAuth";
import { BrowseAssetGrid, BrowseSectionSkeleton, BrowseSectionState } from "../../components/BrowseSection";
import { Pagination } from "../../components/Pagination";
import { WorkshopAssetCard } from "../../components/WorkshopAssetCard";
import { assetPath, listAssets, type AssetListQuery, type AssetListResponse } from "../../lib/api/workshop";
import { toast } from "../../lib/toast";
import { listAssetsByTypes } from "../../lib/workshop/asset-groups";
import { assetTypeLabel, EXPERIENCE_ASSET_TYPES, EXPERIENCE_TYPE_FILTERS, isExperienceAssetType, isSkinAssetType, SKIN_ASSET_TYPES } from "../../lib/workshop/taxonomy";

const pageSize = 24;
const typeFilters = [
  { label: "All kinds", value: "" },
  { label: "Skin Parts", value: "skin_part" },
  { label: "Skin Sets", value: "skin_set" },
];
const sortOptions = [
  { label: "Relevance", value: "relevance", icon: Search },
  { label: "Newest", value: "newest", icon: CalendarDays },
  { label: "Popular", value: "popular", icon: Sparkles },
  { label: "Trending", value: "trending", icon: Zap },
  { label: "Most Downloaded", value: "most_downloaded", icon: Download },
  { label: "Most Thanked", value: "most_liked", icon: ThumbsUp },
  { label: "Most Viewed", value: "most_viewed", icon: Eye },
];
interface BrowseTab {
  label: string;
  category?: string;
  type?: string;
  icon: typeof User;
}

interface ActiveFilter {
  key: string;
  label: string;
  clear: Partial<Record<"q" | "tag" | "type" | "slot" | "target", string>>;
}

const anyValue = "any";
const skinTabs: BrowseTab[] = [
  { label: "All skins", icon: Grid3X3 },
  { label: "Human", category: "human", icon: User },
  { label: "Shifter", category: "shifter", icon: Zap },
  { label: "Skybox", category: "skybox", icon: Image },
];
const experienceTabs: BrowseTab[] = [{ label: "All experiences", icon: Grid3X3 }, ...EXPERIENCE_TYPE_FILTERS.map((item) => ({ label: item.label, type: item.type, icon: item.icon }))];
const libraryTabs: BrowseTab[] = [...skinTabs.map((tab, index) => (index === 0 ? { ...tab, label: "All content" } : tab)), ...experienceTabs.slice(1)];
const humanParts = [
  { slot: "Hair", label: "Hair" },
  { slot: "Eye", label: "Eyes" },
  { slot: "Glass", label: "Glasses" },
  { slot: "Face", label: "Face" },
  { slot: "Skin", label: "Body Skin" },
  { slot: "Costume", label: "Costume" },
  { slot: "Logo", label: "Cape Logo" },
  { slot: "Blades", label: "Blades" },
  { slot: "AHSS", label: "AHSS" },
  { slot: "APG", label: "APG" },
  { slot: "Gas", label: "Gas Smoke" },
  { slot: "Hoodie", label: "Hoodie" },
  { slot: "WeaponTrail", label: "Blade Trail" },
  { slot: "Horse", label: "Horse" },
  { slot: "Thunderspears", label: "Thunderspears" },
  { slot: "Hooks", label: "Hooks" },
  { slot: "Hat", label: "Hat" },
  { slot: "Head", label: "Head Accessory" },
  { slot: "Back", label: "Back Accessory" },
];
const shifterTargets = [
  { label: "Eren", target: "eren" },
  { label: "Annie", target: "annie" },
  { label: "Colossal", target: "colossal" },
];

interface LibraryViewProps {
  initialData: AssetListResponse;
  initialQuery: AssetListQuery & { page: number; pageSize: number };
  initialError: boolean;
  mode?: "library" | "skins" | "experiences";
  basePath?: string;
  title?: string;
  description?: string;
  defaultSort?: string;
}

export function LibraryView({
  initialData,
  initialError,
  initialQuery,
  mode = "library",
  basePath = "/library",
  title = "Library",
  description = "Browse shared AoTTG2 skins, sets, maps, and custom logic.",
  defaultSort = "relevance",
}: LibraryViewProps) {
  const { isAuthenticated } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const reduceMotion = useReducedMotion();
  const q = searchParams.get("q") ?? "";
  const requestedType = searchParams.get("type") ?? "";
  const type =
    mode === "skins" && !isSkinAssetType(requestedType)
      ? ""
      : mode === "experiences" && !isExperienceAssetType(requestedType)
        ? ""
        : requestedType;
  const tag = searchParams.get("tag") ?? "";
  const category = mode === "experiences" ? "" : searchParams.get("category") ?? "";
  const slot = mode === "experiences" ? "" : searchParams.get("slot") ?? "";
  const target = mode === "experiences" ? "" : searchParams.get("target") ?? "";
  const sort = searchParams.get("sort") ?? defaultSort;
  const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
  const humanTypeActive = type === "skin_part" || type === "skin_set" || Boolean(slot);
  const isHumanBrowsing = category === "human" || (!category && humanTypeActive);
  const showShifterTypes = category === "shifter";
  const effectiveCategory = isHumanBrowsing ? "human" : category;
  const effectiveType = type;
  const effectiveSlot = isHumanBrowsing ? slot : "";
  const effectiveTarget = showShifterTypes ? target : "";
  const [searchText, setSearchText] = useState(q);

  useEffect(() => {
    setSearchText(q);
  }, [q]);

  const query = useQuery({
    queryKey: ["workshop", "assets", mode, { q, type: effectiveType, tag, category: effectiveCategory, slot: effectiveSlot, target: effectiveTarget, sort, page, pageSize }],
    queryFn: () => {
      const browseQuery = { q, type: effectiveType, tag, category: effectiveCategory, slot: normalizeSlotParam(effectiveSlot), target: effectiveTarget, sort, page, pageSize };
      if (mode === "skins") return listAssetsByTypes(SKIN_ASSET_TYPES, browseQuery);
      if (mode === "experiences") return listAssetsByTypes(EXPERIENCE_ASSET_TYPES, browseQuery);
      return listAssets(browseQuery);
    },
    initialData: sameQuery(initialQuery, { q, type: effectiveType, tag, category: effectiveCategory, slot: effectiveSlot, target: effectiveTarget, sort, page, pageSize }) && !initialError ? initialData : undefined,
  });

  useEffect(() => {
    if (query.error) {
      toast.error("Could not load library", { description: query.error instanceof Error ? query.error.message : "Try again." });
    }
  }, [query.error]);

  function handleAddAsset() {
    router.push(isAuthenticated ? "/library/publish" : "/login?next=%2Flibrary%2Fpublish");
  }

  function updateParams(next: { q?: string; type?: string; tag?: string; category?: string; slot?: string; target?: string; sort?: string; page?: number }) {
    const params = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(next)) {
      if (value === "" || value === undefined || value === 1 || (key === "sort" && value === "relevance")) {
        params.delete(key);
      } else {
        params.set(key, String(value));
      }
    }
    if (next.q !== undefined || next.type !== undefined || next.tag !== undefined || next.category !== undefined || next.slot !== undefined || next.target !== undefined || next.sort !== undefined) {
      params.delete("page");
    }
    router.push(`${basePath}${params.size ? `?${params}` : ""}`);
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateParams({ q: searchText.trim(), sort, page: 1 });
  }

  function handleSortSelect(nextSort: string) {
    updateParams({ q: searchText.trim(), sort: nextSort, page: 1 });
  }

  const tabs = mode === "experiences" ? experienceTabs : mode === "skins" ? skinTabs : libraryTabs;
  const activeTab = tabs.find((tab) => (tab.category ? effectiveCategory === tab.category : tab.type ? type === tab.type : !effectiveCategory && !isExperienceAssetType(type))) ?? tabs[0];
  const activeFilters: ActiveFilter[] = [];
  if (tag) activeFilters.push({ key: "tag", label: `Tag: ${tag}`, clear: { tag: "" } });
  if (q) activeFilters.push({ key: "q", label: `Search: ${q}`, clear: { q: "" } });
  if (effectiveType && !isExperienceAssetType(effectiveType)) activeFilters.push({ key: "type", label: assetTypeLabel(effectiveType), clear: { type: "" } });
  if (effectiveSlot) activeFilters.push({ key: "slot", label: `Slot: ${slotLabel(effectiveSlot)}`, clear: { slot: "" } });
  if (effectiveTarget) activeFilters.push({ key: "target", label: `Shifter: ${formatLabel(effectiveTarget)}`, clear: { target: "" } });

  function selectTab(tab: BrowseTab) {
    updateParams({ category: tab.category ?? "", type: tab.type ?? "", slot: "", target: "", page: 1 });
  }

  function clearAllFilters() {
    setSearchText("");
    updateParams({ q: "", tag: "", type: activeTab.type ?? "", slot: "", target: "", page: 1 });
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
      <motion.header className="mb-5" initial={motionInitial(reduceMotion, 8)} animate={motionAnimate} transition={motionTransition(0)}>
        <h1 className="font-primary text-balance text-3xl font-semibold uppercase leading-none tracking-tight">{title}</h1>
        <p className="mt-2 max-w-2xl text-pretty text-sm text-muted-foreground">{description}</p>
      </motion.header>

      <motion.section className="mb-4 grid gap-4 bg-card/60 p-3 sm:p-4" aria-label="Filters" initial={motionInitial(reduceMotion, 8)} animate={motionAnimate} transition={motionTransition(0.03)}>
        <div className="workshop-scroll-row -mx-1 gap-x-2 gap-y-1 px-1 py-1" role="tablist" aria-label="Content type">
          {tabs.map((tab) => (
            <button key={tab.label} type="button" role="tab" aria-selected={tab === activeTab} className="workshop-control-free workshop-brush-tab shrink-0" onClick={() => selectTab(tab)}>
              <tab.icon className="h-4 w-4" aria-hidden="true" />
              {tab.label}
            </button>
          ))}
        </div>

        <form className="grid grid-cols-[minmax(0,1fr)_auto] gap-2" role="search" onSubmit={handleSearch}>
          <div className="relative min-w-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input className="h-10 pl-9 text-sm" type="search" aria-label="Search" value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder={`Search ${title.toLowerCase()}, creators or tags`} />
          </div>
          <Button type="submit">Search</Button>
        </form>

        <div className="grid gap-3 md:flex md:flex-wrap md:items-center md:gap-x-4">
          <div className="workshop-scroll-row items-center gap-1.5" role="group" aria-label="Sort by">
            <span className="mr-1 font-primary text-xs uppercase tracking-wide text-muted-foreground">Sort</span>
            {sortOptions.filter((option) => option.value !== "relevance" || q).map((option) => (
              <button key={option.value} type="button" aria-pressed={sort === option.value} className="workshop-control-free workshop-chip" onClick={() => handleSortSelect(option.value)}>
                <option.icon className="h-3.5 w-3.5" aria-hidden="true" />
                {option.label}
              </button>
            ))}
          </div>
          {isHumanBrowsing ? (
            <div className="flex flex-wrap items-center gap-2">
              <div className="workshop-scroll-row max-w-full gap-1.5" role="group" aria-label="Kind">
                {typeFilters.map((filter) => (
                  <button key={filter.label} type="button" aria-pressed={effectiveType === filter.value && !effectiveSlot} className="workshop-control-free workshop-chip" onClick={() => updateParams({ category: "human", type: filter.value, slot: "", page: 1 })}>
                    {filter.label}
                  </button>
                ))}
              </div>
              <FilterSelect label="Slot" value={effectiveSlot} anyLabel="Any slot" options={humanParts.map((part) => ({ value: part.slot, label: part.label }))} onChange={(value) => updateParams({ category: "human", type: "", slot: value, page: 1 })} />
            </div>
          ) : null}
          {showShifterTypes ? (
            <FilterSelect label="Shifter" value={effectiveTarget} anyLabel="Any shifter" options={shifterTargets.map((item) => ({ value: item.target, label: item.label }))} onChange={(value) => updateParams({ category: "shifter", type: "", slot: "", target: value, page: 1 })} />
          ) : null}
        </div>
      </motion.section>

      {activeFilters.length ? (
        <div className="mb-4 flex flex-wrap items-center gap-2" aria-label="Active filters">
          {activeFilters.map((filter) => (
            <button key={filter.key} type="button" className="workshop-control-free workshop-chip max-w-full" aria-pressed="true" aria-label={`Remove ${filter.label}`} onClick={() => { if (filter.key === "q") setSearchText(""); updateParams({ ...filter.clear, page: 1 }); }}>
              <span className="truncate">{filter.label}</span>
              <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
          ))}
          <button type="button" className="workshop-control-free px-2 text-xs font-semibold uppercase text-muted-foreground hover:text-primary" onClick={clearAllFilters}>
            Clear all
          </button>
        </div>
      ) : null}

      <section className="min-w-0" aria-live="polite">
        {query.isLoading ? <BrowseSectionSkeleton /> : null}
        {query.isError ? <BrowseSectionState title={`${title} unavailable`} message="Assets could not be loaded right now. Try again in a moment." /> : null}
        {query.data && query.data.assets.length === 0 ? (
          <BrowseSectionState
            title="Nothing here yet"
            message={activeFilters.length ? "No assets match these filters. Remove a filter or try a broader search." : `Nobody has published ${activeTab.label.toLowerCase()} yet. Be the first.`}
            action={activeFilters.length ? <Button type="button" variant="secondary" onClick={clearAllFilters}>Clear filters</Button> : <Button type="button" onClick={handleAddAsset}><UploadCloud className="h-4 w-4" aria-hidden="true" />Publish</Button>}
          />
        ) : null}
        {query.data && query.data.assets.length > 0 ? (
          <>
            <p className="mb-3 text-sm text-muted-foreground">
              {formatRange(page, pageSize, query.data.assets.length, query.data.total)} · {sortLabel(sort)} first
            </p>
            <BrowseAssetGrid
              assets={query.data.assets}
              renderAsset={(asset, index) => (
                <motion.div key={asset.id} className="relative z-0 hover:z-50 focus-within:z-50" initial={motionInitial(reduceMotion, 10)} animate={motionAnimate} transition={motionTransition(Math.min(index, 12) * 0.025)}>
                  <WorkshopAssetCard asset={asset} onOpen={() => router.push(assetPath(asset))} onTagSelect={(nextTag) => updateParams({ tag: nextTag, page: 1 })} />
                </motion.div>
              )}
            />
            <div className="mt-8">
              <Pagination page={page} total={query.data.total} pageSize={pageSize} onPage={(nextPage) => updateParams({ page: nextPage })} />
            </div>
          </>
        ) : null}
      </section>
    </main>
  );
}

function FilterSelect({ label, value, anyLabel, options, onChange }: { label: string; value: string; anyLabel: string; options: Array<{ value: string; label: string }>; onChange: (value: string) => void }) {
  return (
    <Select value={value || anyValue} onValueChange={(next) => onChange(next === anyValue ? "" : next)}>
      <SelectTrigger className="h-8 w-auto min-w-36 gap-2 text-sm" aria-label={label}>
        <span className="font-primary text-xs uppercase text-muted-foreground">{label}</span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={anyValue}>{anyLabel}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function slotLabel(slot: string) {
  return humanParts.find((part) => part.slot === slot)?.label ?? slot;
}

function formatRange(page: number, size: number, count: number, total: number) {
  const first = (page - 1) * size + 1;
  return `${first}–${first + count - 1} of ${total} ${total === 1 ? "asset" : "assets"}`;
}

function normalizeSlotParam(value: string) {
  return value;
}

function formatLabel(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

const motionAnimate = { opacity: 1, y: 0 };

function motionInitial(reduceMotion: boolean | null, y: number) {
  return reduceMotion ? false : { opacity: 0, y };
}

function motionTransition(delay: number) {
  return { duration: 0.18, ease: "easeOut" as const, delay };
}

function sortLabel(sort: string) {
  return sortOptions.find((option) => option.value === sort)?.label ?? formatLabel(sort);
}

function sameQuery(left: AssetListQuery, right: AssetListQuery) {
  return (left.q ?? "") === (right.q ?? "") && (left.type ?? "") === (right.type ?? "") && (left.tag ?? "") === (right.tag ?? "") && (left.category ?? "") === (right.category ?? "") && (left.slot ?? "") === (right.slot ?? "") && (left.target ?? "") === (right.target ?? "") && (left.sort ?? "") === (right.sort ?? "") && (left.page ?? 1) === (right.page ?? 1);
}
