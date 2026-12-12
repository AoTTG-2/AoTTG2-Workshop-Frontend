"use client";

import { Check, Copy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { SideCard } from "@/components/SideCard";
import { assetPath, type SkinSetItem, type WorkshopAsset } from "@/lib/api/workshop";
import { toast } from "@/lib/toast";
import { formatLabel } from "../format";
import { isAddonPayload, isCustomLogicPayload, isGroupedSlot, isMapPayload, isShifterSkinSetPayload, isSkinPartPayload, isSkinSetPayload, isSkyboxSkinSetPayload, summarizeGroupedSlot, summarizeSetItemDetails } from "../summary";

export function AssetSummary({ asset }: { asset: WorkshopAsset }) {
  if (asset.type === "skin_part" && isSkinPartPayload(asset.payload)) {
    return (
      <dl className="grid gap-2 text-sm">
        <SummaryRow label="Slot" value={asset.payload.slot} />
        <UrlRow label="Texture" value={asset.payload.textureUrl} />
        <UrlRow label="Left texture" value={asset.payload.textureUrls?.left} />
        <UrlRow label="Right texture" value={asset.payload.textureUrls?.right} />
        {isGroupedSlot(asset.payload.slot) ? (
          <>
            <SummaryRow label="Sides" value={summarizeGroupedSlot(asset.payload)} />
            {asset.payload.slot === "Hooks" ? <SummaryRow label="Hook Tilings" value={`${asset.payload.hookTilings?.left ?? 1} / ${asset.payload.hookTilings?.right ?? 1}`} /> : null}
          </>
        ) : (
          <>
            <SummaryRow label="Scope" value={asset.payload.variantScope} />
            <SummaryRow label="Variants" value={asset.payload.variants?.join(", ")} />
          </>
        )}
        {asset.payload.slot === "Costume" ? <SummaryRow label="Boots" value={asset.payload.boots === false ? "Off" : "On"} /> : null}
      </dl>
    );
  }

  if (asset.type === "skin_set" && isSkinSetPayload(asset.payload)) {
    return (
      <div className="grid gap-3 text-sm">
        {(asset.payload.items ?? []).map((item, index) => (
          <div key={`${item.slot}-${index}`} className="grid gap-1 border-l-2 border-primary/40 pl-3 text-muted-foreground">
            <div className="font-semibold text-foreground">{item.slot ?? "Unknown slot"}</div>
            <SetItemSummary item={item} />
          </div>
        ))}
      </div>
    );
  }

  if (asset.type === "shifter_skin_set" && isShifterSkinSetPayload(asset.payload)) {
    return (
      <dl className="grid gap-2 text-sm">
        <SummaryRow label="Target" value={formatLabel(asset.payload.target ?? "shifter")} />
        <UrlRow label="Texture" value={asset.payload.textureUrl} />
      </dl>
    );
  }

  if (asset.type === "skybox_skin_set" && isSkyboxSkinSetPayload(asset.payload)) {
    return (
      <dl className="grid gap-2 text-sm">
        <UrlRow label="Top" value={asset.payload.up} />
        <UrlRow label="Left" value={asset.payload.left} />
        <UrlRow label="Front" value={asset.payload.front} />
        <UrlRow label="Right" value={asset.payload.right} />
        <UrlRow label="Back" value={asset.payload.back} />
        <UrlRow label="Bottom" value={asset.payload.down} />
      </dl>
    );
  }

  if (asset.type === "map" && isMapPayload(asset.payload)) {
    return (
      <dl className="grid gap-2 text-sm">
        <SummaryRow label="File" value={asset.payload.file?.filename} />
      </dl>
    );
  }

  if (asset.type === "custom_logic" && isCustomLogicPayload(asset.payload)) {
    return (
      <dl className="grid gap-2 text-sm">
        <SummaryRow label="File" value={asset.payload.file?.filename ?? asset.payload.files?.[0]?.filename} />
      </dl>
    );
  }

  if (asset.type === "addon" && isAddonPayload(asset.payload)) {
    return (
      <dl className="grid gap-2 text-sm">
        <SummaryRow label="File" value={asset.payload.file?.filename ?? asset.payload.files?.[0]?.filename} />
      </dl>
    );
  }

  return <pre className="overflow-auto bg-muted p-3 text-xs text-foreground">{JSON.stringify(asset.payload, null, 2)}</pre>;
}

export function UsedBySetsCard({ assets }: { assets: WorkshopAsset[] }) {
  return (
    <SideCard title="Used In Sets" variant="secondary">
      <div className="grid gap-2">
        {assets.map((asset) => (
          <Link key={asset.id} className="group border border-border bg-muted/30 p-3 hover:border-primary/70 hover:bg-muted/50" href={assetPath(asset)}>
            <span className="block truncate font-primary text-sm font-semibold uppercase text-foreground group-hover:text-primary">{asset.title}</span>
            <span className="mt-1 block text-xs text-muted-foreground">by {asset.authorDisplayName}</span>
          </Link>
        ))}
      </div>
    </SideCard>
  );
}

function SetItemSummary({ item }: { item: SkinSetItem }) {
  const details = summarizeSetItemDetails(item).replace(/^ - /, "");
  return (
    <div className="grid min-w-0 gap-1">
      {item.skinAssetId ? (
        <Link className="font-semibold text-primary hover:underline" href={`/library/${encodeURIComponent(item.skinAssetId)}`}>
          Linked skin part
        </Link>
      ) : (
        <>
          <UrlField label={`${item.slot ?? "Item"} texture`} value={item.textureUrl} />
          <UrlField label={`${item.slot ?? "Item"} left texture`} value={item.textureUrls?.left} />
          <UrlField label={`${item.slot ?? "Item"} right texture`} value={item.textureUrls?.right} />
          {!item.textureUrl && !item.textureUrls?.left && !item.textureUrls?.right ? <span>No texture</span> : null}
        </>
      )}
      {details ? <span className="text-xs">{details}</span> : null}
    </div>
  );
}

function UrlRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="grid gap-1">
      <dt className="text-xs font-semibold uppercase text-muted-foreground">{label}</dt>
      <dd className="min-w-0"><UrlField label={label} value={value} /></dd>
    </div>
  );
}

function UrlField({ label, value }: { label: string; value?: string | null }) {
  const [copied, setCopied] = useState(false);
  if (!value) return null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(value!);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Could not copy link", { description: "Clipboard access is unavailable or blocked." });
    }
  }

  return (
    <span className="flex min-w-0 items-center bg-background/70 shadow-[inset_0_1px_2px_rgb(0_0_0_/_0.45)]">
      <a className="min-w-0 flex-1 truncate px-2 py-1.5 font-mono text-xs text-foreground hover:text-primary" href={value} target="_blank" rel="noreferrer" title={value}>
        {value.replace(/^https?:\/\//, "")}
      </a>
      <button type="button" className="workshop-control-free grid h-8 w-8 shrink-0 place-items-center text-muted-foreground hover:text-primary" aria-label={copied ? `${label} copied` : `Copy ${label}`} onClick={() => void copy()}>
        {copied ? <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
      </button>
    </span>
  );
}

export function SummaryRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="grid gap-1">
      <dt className="text-xs font-semibold uppercase text-muted-foreground">{label}</dt>
      <dd className="break-words text-foreground">{value}</dd>
    </div>
  );
}
