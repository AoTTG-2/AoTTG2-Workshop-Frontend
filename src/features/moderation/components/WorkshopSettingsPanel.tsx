import { Button, Card, CardContent, CardHeader, CardTitle, Checkbox, Label, Switch, Textarea } from "@aottg2/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { getAccessToken } from "@/auth/storage";
import { getWorkshopSettings, updateWorkshopSettings, type UpdateWorkshopSettingsRequest } from "@/lib/api/workshop";
import { toast } from "@/lib/toast";
import { assetTypeLabel } from "@/lib/workshop/taxonomy";
import { workshopStatusQueryKey } from "@/lib/workshop/useWorkshopStatus";
import { formatDate } from "../utils";
import { EmptyPanel, LoadingPanel } from "./Common";

const TOGGLEABLE_TYPES = ["map", "custom_logic", "addon", "experience", "character_set", "skin_part", "skin_set", "shifter_skin_set", "skybox_skin_set", "full_preset"];
const MAX_MESSAGE = 500;

/** R8/R24: the kill switch. Changes reach every Service instance within 15 seconds. */
export function WorkshopSettingsPanel() {
  const token = getAccessToken();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["workshop", "moderation", "settings"],
    queryFn: () => getWorkshopSettings(token!),
    enabled: Boolean(token),
  });
  const [draft, setDraft] = useState<UpdateWorkshopSettingsRequest | null>(null);

  useEffect(() => {
    if (query.data) {
      setDraft({
        uploadsEnabled: query.data.uploadsEnabled,
        publishingEnabled: query.data.publishingEnabled,
        disabledAssetTypes: query.data.disabledAssetTypes ?? [],
        message: query.data.message ?? null,
      });
    }
  }, [query.data]);

  const save = useMutation({
    mutationFn: (next: UpdateWorkshopSettingsRequest) => updateWorkshopSettings(token!, { ...next, message: next.message?.trim() || null }),
    onSuccess: (saved) => {
      queryClient.setQueryData(["workshop", "moderation", "settings"], saved);
      void queryClient.invalidateQueries({ queryKey: workshopStatusQueryKey });
      toast.success("Workshop settings saved", { description: "Takes effect within 15 seconds." });
    },
    onError: (error) => toast.error("Could not save settings", { description: error instanceof Error ? error.message : "Try again." }),
  });

  if (query.isLoading || (query.data && !draft)) return <LoadingPanel />;
  if (query.isError || !draft) return <EmptyPanel title="Settings unavailable" text={query.error instanceof Error ? query.error.message : "Could not load Workshop settings."} />;

  const dirty = JSON.stringify(draft) !== JSON.stringify({ uploadsEnabled: query.data!.uploadsEnabled, publishingEnabled: query.data!.publishingEnabled, disabledAssetTypes: query.data!.disabledAssetTypes ?? [], message: query.data!.message ?? null });

  function toggleType(type: string, checked: boolean) {
    setDraft((current) => current && { ...current, disabledAssetTypes: checked ? [...new Set([...current.disabledAssetTypes, type])] : current.disabledAssetTypes.filter((item) => item !== type) });
  }

  return (
    <Card>
      <CardHeader className="gap-1">
        <CardTitle className="text-lg">Workshop Settings</CardTitle>
        <p className="text-sm text-muted-foreground">Turn off uploads or publishing during an attack or spam wave. Moderation actions keep working. Every change is audited.</p>
      </CardHeader>
      <CardContent className="grid gap-6">
        <div className="flex flex-wrap gap-3">
          <Button type="button" variant="destructive" disabled={save.isPending || (!draft.uploadsEnabled && !draft.publishingEnabled)} onClick={() => save.mutate({ ...draft, uploadsEnabled: false, publishingEnabled: false })}>
            Stop all uploads and publishing now
          </Button>
          <Button type="button" variant="secondary" disabled={save.isPending || (draft.uploadsEnabled && draft.publishingEnabled && draft.disabledAssetTypes.length === 0)} onClick={() => save.mutate({ ...draft, uploadsEnabled: true, publishingEnabled: true, disabledAssetTypes: [] })}>
            Turn everything back on
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <ToggleRow id="uploads-enabled" label="Uploads" description="File uploads for maps, modes, addons, experiences and characters." checked={draft.uploadsEnabled} onChange={(uploadsEnabled) => setDraft({ ...draft, uploadsEnabled })} />
          <ToggleRow id="publishing-enabled" label="Publishing" description="Creating assets, publishing versions and editing listings." checked={draft.publishingEnabled} onChange={(publishingEnabled) => setDraft({ ...draft, publishingEnabled })} />
        </div>

        {query.data?.forceUploadsDisabled || query.data?.forcePublishingDisabled ? (
          <p className="border border-destructive/50 bg-destructive/10 p-3 text-sm" role="status">
            {[query.data.forceUploadsDisabled ? "Uploads" : null, query.data.forcePublishingDisabled ? "Publishing" : null].filter(Boolean).join(" and ")} {query.data.forceUploadsDisabled && query.data.forcePublishingDisabled ? "are" : "is"} forced off by the server configuration. These toggles cannot turn {query.data.forceUploadsDisabled && query.data.forcePublishingDisabled ? "them" : "it"} back on until that override is removed.
          </p>
        ) : null}

        <fieldset className="grid gap-2">
          <legend className="mb-2 font-primary text-sm uppercase">Turn off single types</legend>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {TOGGLEABLE_TYPES.map((type) => (
              <label key={type} className="flex items-center gap-2 text-sm">
                <Checkbox checked={draft.disabledAssetTypes.includes(type)} onCheckedChange={(checked) => toggleType(type, checked === true)} />
                {assetTypeLabel(type)}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-2">
          <Label htmlFor="workshop-status-message">Banner message (optional)</Label>
          <Textarea id="workshop-status-message" rows={2} maxLength={MAX_MESSAGE} value={draft.message ?? ""} placeholder="Uploads are paused while we deal with spam. Back soon." onChange={(event) => setDraft({ ...draft, message: event.target.value })} />
          <span className="text-xs text-muted-foreground">Shown in the site banner whenever something is turned off.</span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <span className="text-xs text-muted-foreground">{query.data?.updatedAt ? `Last changed ${formatDate(query.data.updatedAt)}${query.data.updatedByAccountId ? ` by ${query.data.updatedByAccountId}` : ""}` : "Never changed"}</span>
          <Button type="button" disabled={!dirty || save.isPending} onClick={() => save.mutate(draft)}>{save.isPending ? "Saving..." : "Save Settings"}</Button>
        </div>
      </CardContent>
    </Card>
  );
}

function ToggleRow({ id, label, description, checked, onChange }: { id: string; label: string; description: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <div className={`flex items-start justify-between gap-4 border p-4 ${checked ? "border-border" : "border-destructive/60 bg-destructive/10"}`}>
      <div className="grid gap-1">
        <Label htmlFor={id} className="font-primary uppercase">{label}: {checked ? "On" : "Off"}</Label>
        <span className="text-xs text-muted-foreground">{description}</span>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
