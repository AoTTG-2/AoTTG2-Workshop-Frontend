import { Button } from "@aottg2/ui";
import { Download, Lock } from "lucide-react";
import Link from "next/link";
import { AssetTag } from "@/components/AssetTag";
import type { WorkshopAsset } from "@/lib/api/workshop";
import { dependencyHref, dependencyUnavailable, dependencyVersionLabel, experienceDependencies } from "@/lib/workshop/experience";
import { assetTypeLabel } from "@/lib/workshop/taxonomy";

const roleLabels: Record<string, string> = { map: "Map", mode: "Mode", addon: "Addon" };

/** R22: an experience rendered as its own thing: what it bundles, with links, versions and pins. */
export function ExperienceDependencies({ asset, busy, onDownloadAll }: { asset: WorkshopAsset; busy: boolean; onDownloadAll: () => void }) {
  const dependencies = experienceDependencies(asset);

  return (
    <section className="border border-border bg-card/50 p-5" aria-labelledby="experience-contents">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="experience-contents" className="font-primary text-xl font-semibold uppercase">What&apos;s in this experience</h2>
          <p className="mt-1 text-sm text-muted-foreground">The experience settings file plus {dependencies.length} linked asset{dependencies.length === 1 ? "" : "s"}. Download all gets every file at the right version.</p>
        </div>
        <Button type="button" disabled={busy} onClick={onDownloadAll}>
          <Download className="h-4 w-4" aria-hidden="true" />
          {busy ? "Preparing..." : "Download All"}
        </Button>
      </div>
      {dependencies.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No linked assets.</p>
      ) : (
        <ul className="mt-4 grid gap-2">
          {dependencies.map((dependency) => {
            const unavailable = dependencyUnavailable(dependency);
            return (
              <li key={dependency.assetId} className="flex flex-wrap items-center justify-between gap-3 border border-border bg-background/50 p-3">
                <div className="flex min-w-0 items-center gap-3">
                  <AssetTag variant="category">{roleLabels[dependency.role] ?? dependency.role}</AssetTag>
                  <div className="min-w-0">
                    {unavailable ? (
                      <span className="block truncate text-sm font-semibold text-muted-foreground">{dependency.title || "Unavailable asset"} (unavailable)</span>
                    ) : (
                      <Link className="block truncate text-sm font-semibold text-foreground hover:text-primary" href={dependencyHref(dependency)}>{dependency.title || "Open asset"}</Link>
                    )}
                    <span className="text-xs text-muted-foreground">
                      {dependency.type ? assetTypeLabel(dependency.type) : null}
                      {dependency.creatorName ? ` by ${dependency.creatorName}` : null}
                    </span>
                  </div>
                </div>
                <span className={`inline-flex items-center gap-1 text-xs font-semibold uppercase ${typeof dependency.pinnedVersion === "number" ? "text-amber-300" : "text-muted-foreground"}`} title={typeof dependency.pinnedVersion === "number" ? "Pinned: this version is always used, even when the asset is updated." : "Follows the latest version."}>
                  {typeof dependency.pinnedVersion === "number" ? <Lock className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                  {dependencyVersionLabel(dependency)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
