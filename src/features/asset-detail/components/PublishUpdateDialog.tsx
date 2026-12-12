import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, Label, Textarea } from "@aottg2/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { getAccessToken } from "@/auth/storage";
import { publishAssetVersion, serviceDisabledCode, type UploadedWorkshopFileReference, type WorkshopAsset } from "@/lib/api/workshop";
import { toast } from "@/lib/toast";
import { serviceDisabledMessage } from "@/lib/workshop/status";
import { useWorkshopStatus } from "@/lib/workshop/useWorkshopStatus";
import { assetVersion } from "@/lib/workshop/experience";
import { assetWithVersion, buildVersionRequest, MAX_CHANGELOG, MAX_VERSION_LABEL, payloadWithNewFile } from "@/lib/workshop/versions";
import { isUploadAssetType, uploadConfig } from "@/features/create-asset/uploadConfig";
import { WorkshopFileUploadControl } from "@/features/create-asset/components/WorkshopFileUploadControl";

/** R23: owners upload a new file with a changelog and optional label; the Service creates the next version (R12). */
export function PublishUpdateDialog({ asset, open, onOpenChange, onPublished }: { asset: WorkshopAsset; open: boolean; onOpenChange: (open: boolean) => void; onPublished: (asset: WorkshopAsset) => void }) {
  const queryClient = useQueryClient();
  const workshopStatus = useWorkshopStatus();
  const [file, setFile] = useState<UploadedWorkshopFileReference | null>(null);
  const [uploading, setUploading] = useState(false);
  const [changelog, setChangelog] = useState("");
  const [label, setLabel] = useState("");
  const blockReason = workshopStatus.publishBlockReason(asset.type);
  const currentVersion = assetVersion(asset);
  const nextVersion = currentVersion !== null ? currentVersion + 1 : null;

  const mutation = useMutation({
    mutationFn: () => {
      const token = getAccessToken();
      if (!token) throw new Error("Sign in again before publishing an update.");
      if (!file) throw new Error("Upload the new file first.");
      return publishAssetVersion(token, asset.publicId || asset.id, buildVersionRequest(payloadWithNewFile(asset, file), changelog, label));
    },
    onSuccess: (record) => {
      toast.success("Update published", { description: `${asset.title} ${assetVersion(record) !== null ? `is now v${assetVersion(record)}` : "has a new version"}. Followers will be notified.` });
      void queryClient.invalidateQueries({ queryKey: ["workshop", "asset-versions"] });
      void queryClient.invalidateQueries({ queryKey: ["workshop", "asset"] });
      setFile(null);
      setChangelog("");
      setLabel("");
      onPublished(assetWithVersion(asset, record));
      onOpenChange(false);
    },
    onError: (error) => {
      workshopStatus.noteError(error);
      toast.error("Could not publish update", { description: serviceDisabledMessage(serviceDisabledCode(error)) ?? (error instanceof Error ? error.message : "Try again.") });
    },
  });

  if (!isUploadAssetType(asset.type)) return null;
  const config = uploadConfig[asset.type];

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!mutation.isPending && !uploading) onOpenChange(next); }}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Publish Update{nextVersion ? ` (v${nextVersion})` : ""}</DialogTitle>
          <DialogDescription>Upload the new file and describe what changed. Older versions stay downloadable, and everyone following this asset gets a notification.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          {blockReason ? <p className="border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-100" role="status">{blockReason}</p> : null}
          <WorkshopFileUploadControl accept={config.accept} allowedExtensions={config.allowedExtensions} assetType={asset.type} label={`New ${config.label}`} onBusyChange={setUploading} onReferenceChange={setFile} reference={file} required={!file} />
          <div className="grid gap-2">
            <Label htmlFor="version-label">Label (optional)</Label>
            <Input id="version-label" value={label} maxLength={MAX_VERSION_LABEL} placeholder="Winter patch" onChange={(event) => setLabel(event.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="version-changelog">Changelog</Label>
            <Textarea id="version-changelog" value={changelog} maxLength={MAX_CHANGELOG} rows={5} placeholder="Fixed the spawn points, added a night variant." onChange={(event) => setChangelog(event.target.value)} />
            <span className="text-right text-xs text-muted-foreground">{changelog.length}/{MAX_CHANGELOG}</span>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" disabled={mutation.isPending || uploading} onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="button" disabled={!file || !changelog.trim() || uploading || mutation.isPending || Boolean(blockReason)} onClick={() => mutation.mutate()}>
            {mutation.isPending ? "Publishing..." : "Publish Update"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
