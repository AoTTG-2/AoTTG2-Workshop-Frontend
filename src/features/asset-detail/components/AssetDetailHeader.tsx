import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@aottg2/ui";
import { motion } from "motion/react";
import { Copy, Download, Eye, Flag, Link as LinkIcon, MessageCircle, MoreHorizontal, Pencil, Star, ThumbsUp, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import type { WorkshopAsset } from "@/lib/api/workshop";
import { assetVersion } from "@/lib/workshop/experience";
import type { ImportAction } from "./AssetDetailContent";
import { formatCount } from "../format";
import { motionAnimate, motionInitial, motionTransition, reactionBurst, reactionTap, reactionTransition } from "../motion";

export function AssetDetailHeader({
  asset,
  canDeleteAsset,
  canEditAsset,
  extraActions,
  importBusy = false,
  favoriteBurst,
  favorited,
  importAction,
  isOwnAsset,
  likeBurst,
  liked,
  publicAssetUrl,
  reduceMotion,
  onCopyText,
  onEditAsset,
  onFavoriteAnimationComplete,
  onImport,
  onLikeAnimationComplete,
  onOpenDelete,
  onOpenReport,
  onToggleFavorite,
  onToggleLike,
}: {
  asset: WorkshopAsset;
  canDeleteAsset: boolean;
  canEditAsset: boolean;
  /** Subscribe toggle, Publish Update and similar buttons (R23). */
  extraActions?: ReactNode;
  importBusy?: boolean;
  favoriteBurst: boolean;
  favorited: boolean;
  importAction: ImportAction;
  isOwnAsset: boolean;
  likeBurst: boolean;
  liked: boolean;
  publicAssetUrl: string;
  reduceMotion: boolean | null;
  onCopyText: (label: string, value: string) => void | Promise<void>;
  onEditAsset: () => void;
  onFavoriteAnimationComplete: () => void;
  onImport: () => void;
  onLikeAnimationComplete: () => void;
  onOpenDelete: () => void;
  onOpenReport: () => void;
  onToggleFavorite: () => void;
  onToggleLike: () => void;
}) {
  return (
    <motion.header className="relative z-30 mt-5 border-b border-border pb-5" initial={motionInitial(reduceMotion, 8)} animate={motionAnimate} transition={motionTransition(0.03)}>
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="font-primary text-balance text-4xl font-semibold uppercase leading-none tracking-tight">
            {asset.title}
            {assetVersion(asset) !== null ? <span className="ml-3 align-middle font-sans text-sm font-semibold normal-case text-muted-foreground">v{assetVersion(asset)}{asset.latestVersionLabel ? ` · ${asset.latestVersionLabel}` : ""}</span> : null}
          </h1>
          {asset.shortDescription ? <p className="mt-3 line-clamp-1 max-w-2xl text-base text-foreground">{asset.shortDescription}</p> : null}
          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-semibold uppercase text-muted-foreground">
            <EngagementStat icon={<Download className="h-4 w-4" />} label="download" value={asset.engagement?.downloadCount ?? 0} />
            <EngagementStat icon={<ThumbsUp className="h-4 w-4" />} label="Thanks" value={asset.engagement?.likeCount ?? 0} />
            <EngagementStat icon={<Eye className="h-4 w-4" />} label="view" value={asset.engagement?.viewCount ?? 0} />
            <EngagementStat icon={<MessageCircle className="h-4 w-4" />} label="comment" value={asset.engagement?.commentCount ?? 0} />
          </div>
        </div>
        <TooltipProvider delayDuration={0} skipDelayDuration={0}>
          <div className="flex flex-wrap items-start gap-2 md:justify-end">
            <div className="grid gap-1">
              <Button type="button" aria-describedby="asset-import-hint" disabled={importBusy} onClick={onImport}>
                {importAction.kind === "download" ? <Download className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                {importBusy ? "Preparing..." : importAction.label}
              </Button>
              <span id="asset-import-hint" className="max-w-[16rem] truncate text-xs text-muted-foreground">{importAction.hint}</span>
            </div>
            {extraActions}
            <Tooltip>
              <TooltipTrigger asChild>
                <motion.button type="button" className={"workshop-control-free workshop-reaction-button group ml-3 inline-flex items-center gap-2 px-2 py-1 text-lg font-semibold hover:text-primary hover:drop-shadow-[0_0_8px_currentColor] " + (liked ? "text-primary drop-shadow-[0_0_8px_currentColor]" : "text-muted-foreground")} aria-label={liked ? "Remove Thanks" : "Send Thanks"} whileTap={reactionTap(reduceMotion)} animate={reactionBurst(likeBurst, reduceMotion)} transition={reactionTransition} onClick={onToggleLike} onAnimationComplete={onLikeAnimationComplete}>
                  <ThumbsUp className="workshop-reaction-icon h-7 w-7 fill-none transition-colors" aria-hidden="true" />
                  {formatCount(asset.engagement?.likeCount ?? 0)}
                </motion.button>
              </TooltipTrigger>
              <TooltipContent>{liked ? "Remove Thanks" : "Send Thanks"}</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <motion.button type="button" className={"workshop-control-free workshop-reaction-button group inline-flex items-center px-2 py-1 hover:text-yellow-400 hover:drop-shadow-[0_0_8px_currentColor] " + (favorited ? "text-yellow-400 drop-shadow-[0_0_8px_currentColor]" : "text-muted-foreground")} aria-label={favorited ? "Unfavorite" : "Favorite"} whileTap={reactionTap(reduceMotion)} animate={reactionBurst(favoriteBurst, reduceMotion)} transition={reactionTransition} onClick={onToggleFavorite} onAnimationComplete={onFavoriteAnimationComplete}>
                  <Star className={"workshop-reaction-icon h-7 w-7 transition-colors " + (favorited ? "fill-current" : "fill-none group-hover:fill-current")} aria-hidden="true" />
                </motion.button>
              </TooltipTrigger>
              <TooltipContent>{favorited ? "Unfavorite" : "Favorite"}</TooltipContent>
            </Tooltip>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" className="px-3" aria-label="More actions">
                  <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-44">
                <MenuAction icon={<LinkIcon className="h-4 w-4" />} label="Copy link" onClick={() => onCopyText("asset link", publicAssetUrl)} />
                <MenuAction icon={<Copy className="h-4 w-4" />} label="Copy ID" onClick={() => onCopyText("asset id", asset.publicId)} />
                {canEditAsset ? <MenuAction icon={<Pencil className="h-4 w-4" />} label="Edit asset" onClick={onEditAsset} /> : null}
                {!isOwnAsset || canDeleteAsset ? <DropdownMenuSeparator /> : null}
                {!isOwnAsset ? <MenuAction icon={<Flag className="h-4 w-4" />} label="Report" onClick={onOpenReport} /> : null}
                {canDeleteAsset ? <MenuAction destructive icon={<Trash2 className="h-4 w-4" />} label="Delete asset" onClick={onOpenDelete} /> : null}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </TooltipProvider>
      </div>
    </motion.header>
  );
}

function EngagementStat({ icon, label, value }: { icon: ReactNode; label: string; value: number }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {icon}
      {formatCount(value)} {label === "Thanks" ? "Thanks" : value === 1 ? label : label + "s"}
    </span>
  );
}

function MenuAction({ icon, label, destructive = false, onClick }: { icon: ReactNode; label: string; destructive?: boolean; onClick: () => void | Promise<void> }) {
  return (
    <DropdownMenuItem className={"gap-2 " + (destructive ? "text-destructive focus:text-destructive" : "")} onSelect={() => void onClick()}>
      {icon}
      {label}
    </DropdownMenuItem>
  );
}
