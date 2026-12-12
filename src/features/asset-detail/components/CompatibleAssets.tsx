import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { getAccessToken } from "@/auth/storage";
import { SideCard } from "@/components/SideCard";
import { assetPath, listCompatibleAssets, type SkinPartPayload, type WorkshopAsset } from "@/lib/api/workshop";
import { requirementSummary } from "@/lib/workshop/character";

/** R18/R25: compatible skins for a character set, or compatible character sets for a skin part. */
export function CompatibleAssets({ asset }: { asset: WorkshopAsset }) {
  const router = useRouter();
  const isCharacter = asset.type === "character_set";
  const query = useQuery({
    queryKey: ["workshop", "asset-compatible", asset.publicId || asset.id],
    queryFn: () => listCompatibleAssets(asset.publicId || asset.id, getAccessToken()),
  });
  const requires = asset.type === "skin_part" ? requirementSummary((asset.payload as SkinPartPayload).requires) : null;

  return (
    <SideCard title={isCharacter ? "Compatible Skins" : "Compatible Characters"} variant="secondary">
      {!isCharacter ? <p className="mb-2 text-xs text-muted-foreground">{requires ? `Needs: ${requires}` : "Works with any character."}</p> : null}
      {query.isLoading ? <div className="h-12 animate-pulse bg-muted" /> : null}
      {query.isError ? <p className="text-sm text-muted-foreground">Compatibility is unavailable right now.</p> : null}
      {query.data && query.data.assets.length === 0 ? <p className="text-sm text-muted-foreground">{isCharacter ? "No skin parts match this character yet." : "No character sets match yet."}</p> : null}
      {query.data && query.data.assets.length > 0 ? (
        <ul className="grid gap-1">
          {query.data.assets.slice(0, 12).map((item) => (
            <li key={item.id}>
              <button type="button" className="workshop-control-free w-full truncate px-2 py-1.5 text-left text-sm text-foreground hover:bg-muted/60 hover:text-primary" onClick={() => router.push(assetPath(item))}>
                {item.title}
                <span className="ml-2 text-xs text-muted-foreground">{item.authorDisplayName}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </SideCard>
  );
}
