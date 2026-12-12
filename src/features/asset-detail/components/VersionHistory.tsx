import { Button } from "@aottg2/ui";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { getAccessToken } from "@/auth/storage";
import { SideCard } from "@/components/SideCard";
import { listAssetVersions, type WorkshopAsset } from "@/lib/api/workshop";
import { assetVersion } from "@/lib/workshop/experience";
import { versionText } from "@/lib/workshop/notifications";
import { formatDate } from "../format";

/** R23 version history (R12), newest first. Older files stay downloadable (R13). */
export function VersionHistory({ asset, canDownload, onDownloadVersion }: { asset: WorkshopAsset; canDownload: boolean; onDownloadVersion: (version: number) => void }) {
  const query = useQuery({
    queryKey: ["workshop", "asset-versions", asset.publicId || asset.id],
    queryFn: () => listAssetVersions(asset.publicId || asset.id, getAccessToken()),
  });
  const latest = query.data?.[0]?.version ?? assetVersion(asset);

  return (
    <SideCard title="Version History" variant="secondary">
      {query.isLoading ? <div className="h-16 animate-pulse bg-muted" /> : null}
      {query.isError ? <p className="text-sm text-muted-foreground">Version history is unavailable right now.</p> : null}
      {query.data && query.data.length === 0 ? <p className="text-sm text-muted-foreground">No versions published yet.</p> : null}
      {query.data && query.data.length > 0 ? (
        <ol className="grid max-h-96 gap-3 overflow-y-auto pr-1">
          {query.data.map((version) => (
            <li key={version.version} className="grid gap-1 border-l-2 border-border pl-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-primary text-sm font-semibold uppercase text-foreground">
                  {versionText(version.version, version.label)}
                  {version.version === latest ? <span className="ml-2 text-xs text-primary">Latest</span> : null}
                </span>
                <span className="text-xs text-muted-foreground">{formatDate(version.createdAt)}</span>
              </div>
              {version.changelog ? <p className="whitespace-pre-line break-words text-sm text-muted-foreground">{version.changelog}</p> : null}
              {canDownload && version.version !== latest ? (
                <Button type="button" size="sm" variant="ghost" className="justify-self-start" onClick={() => onDownloadVersion(version.version)}>
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Download v{version.version}
                </Button>
              ) : null}
            </li>
          ))}
        </ol>
      ) : null}
    </SideCard>
  );
}
