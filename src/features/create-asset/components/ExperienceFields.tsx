import { Button, Input, Label } from "@aottg2/ui";
import { FileArchive, FileCode2, Map, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { SideCard } from "@/components/SideCard";
import type { ExperienceDependencyRole, WorkshopAsset } from "@/lib/api/workshop";
import { assetVersion, EXPERIENCE_ROLE_TYPES, parseExperienceJson } from "@/lib/workshop/experience";
import type { ExperienceDependencyForm, ExperienceForm } from "../types";
import { uploadConfig } from "../uploadConfig";
import { AssetPickerDialog } from "./AssetPickerDialog";
import { WorkshopFileUploadControl } from "./WorkshopFileUploadControl";

const roleCopy: Record<ExperienceDependencyRole, { title: string; hint: string; icon: typeof Map; add: string }> = {
  map: { title: "Map", hint: "Required. Pick a published map or upload a new one.", icon: Map, add: "Add another map" },
  mode: { title: "Mode", hint: "Optional. The custom logic the experience runs.", icon: FileCode2, add: "Add a mode" },
  addon: { title: "Addons", hint: "Optional. Any number of addons.", icon: FileArchive, add: "Add an addon" },
};

let dependencyKey = 0;
export function blankDependency(role: ExperienceDependencyRole): ExperienceDependencyForm {
  dependencyKey += 1;
  return { key: `${role}-${dependencyKey}`, role, source: "existing", asset: null, file: null, title: "", pinnedVersion: "" };
}

/** R22 wizard data step: choose or upload a map, optionally a mode and addons, then upload the experience JSON. */
export function ExperienceFields({ value, onChange, onUploadBusyChange }: { value: ExperienceForm; onChange: (update: (current: ExperienceForm) => ExperienceForm) => void; onUploadBusyChange: (key: string, busy: boolean) => void }) {
  const [pickerFor, setPickerFor] = useState<ExperienceDependencyForm | null>(null);
  const config = uploadConfig.experience;

  function updateDependency(key: string, patch: Partial<ExperienceDependencyForm>) {
    onChange((current) => ({ ...current, dependencies: current.dependencies.map((item) => (item.key === key ? { ...item, ...patch } : item)) }));
  }

  async function validateExperienceFile(file: globalThis.File) {
    const result = parseExperienceJson(await file.text());
    if (!result.ok) return result.error;
    onChange((current) => ({ ...current, preview: result.value }));
    return null;
  }

  return (
    <section className="grid gap-5 border-t border-border pt-6">
      <h2 className="text-sm font-semibold uppercase text-muted-foreground">Experience Bundle</h2>
      {(Object.keys(roleCopy) as ExperienceDependencyRole[]).map((role) => {
        const copy = roleCopy[role];
        const rows = value.dependencies.filter((item) => item.role === role);
        return (
          <SideCard key={role} title={`${copy.title}${role === "map" ? "" : " (optional)"}`} variant="secondary" contentClassName="grid gap-3">
            <p className="text-sm text-muted-foreground">{copy.hint}</p>
            {rows.map((row) => (
              <DependencyRow
                key={row.key}
                row={row}
                canRemove={role !== "map" || rows.length > 1}
                onChange={(patch) => updateDependency(row.key, patch)}
                onPick={() => setPickerFor(row)}
                onRemove={() => onChange((current) => ({ ...current, dependencies: current.dependencies.filter((item) => item.key !== row.key) }))}
                onUploadBusyChange={(busy) => onUploadBusyChange(row.key, busy)}
              />
            ))}
            <div>
              <Button type="button" variant="ghost" onClick={() => onChange((current) => ({ ...current, dependencies: [...current.dependencies, blankDependency(role)] }))}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                {copy.add}
              </Button>
            </div>
          </SideCard>
        );
      })}

      <SideCard title="Experience JSON" variant="secondary" contentClassName="grid gap-3 lg:grid-cols-2">
        <div className="grid content-start gap-3">
          <p className="text-sm text-muted-foreground">The game&apos;s experience preset file: a <code>Name</code>, the <code>UIRules</code> to show, and optional <code>Variants</code>. Up to {config.limit}.</p>
          <WorkshopFileUploadControl accept={config.accept} allowedExtensions={config.allowedExtensions} assetType="experience" label={config.label} onBusyChange={(busy) => onUploadBusyChange("experience-json", busy)} onReferenceChange={(file) => onChange((current) => ({ ...current, file, preview: file ? current.preview : null }))} reference={value.file} required={!value.file} validateFile={validateExperienceFile} />
        </div>
        {value.preview ? (
          <dl className="grid content-start grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 border border-border bg-card/40 p-4 text-sm">
            <dt className="text-muted-foreground">Name</dt><dd>{value.preview.name}</dd>
            <dt className="text-muted-foreground">Category</dt><dd>{[value.preview.category, value.preview.subCategory].filter(Boolean).join(" / ") || "None"}</dd>
            <dt className="text-muted-foreground">Rules</dt><dd>{value.preview.ruleCount}</dd>
            <dt className="text-muted-foreground">Variants</dt><dd className="break-words">{value.preview.variants.length ? value.preview.variants.join(", ") : "None"}</dd>
            <dt className="text-muted-foreground">Sections</dt><dd>{value.preview.sectionCount}</dd>
            {value.preview.description ? <><dt className="text-muted-foreground">About</dt><dd className="break-words">{value.preview.description}</dd></> : null}
          </dl>
        ) : (
          <div className="border border-dashed border-border p-6 text-sm text-muted-foreground">A summary of the experience appears after you choose the file.</div>
        )}
      </SideCard>

      <AssetPickerDialog
        open={pickerFor !== null}
        onOpenChange={(open) => { if (!open) setPickerFor(null); }}
        types={pickerFor ? [EXPERIENCE_ROLE_TYPES[pickerFor.role]] : undefined}
        mine={false}
        selectedId={pickerFor?.asset?.id ?? null}
        title={pickerFor ? `Choose a ${roleCopy[pickerFor.role].title.replace(/s$/, "").toLowerCase()}` : undefined}
        description="Any visible Workshop asset can be used, including other creators' work."
        onSelect={(asset: WorkshopAsset) => {
          if (pickerFor) updateDependency(pickerFor.key, { asset, source: "existing" });
          setPickerFor(null);
        }}
      />
    </section>
  );
}

function DependencyRow({ row, canRemove, onChange, onPick, onRemove, onUploadBusyChange }: { row: ExperienceDependencyForm; canRemove: boolean; onChange: (patch: Partial<ExperienceDependencyForm>) => void; onPick: () => void; onRemove: () => void; onUploadBusyChange: (busy: boolean) => void }) {
  const type = EXPERIENCE_ROLE_TYPES[row.role] as "map" | "custom_logic" | "addon";
  const config = uploadConfig[type];
  const created = row.source === "upload" && row.asset;

  return (
    <div className="grid gap-3 border border-border bg-background/50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1" role="group" aria-label="Source">
          <Button type="button" size="sm" variant={row.source === "existing" ? "default" : "ghost"} disabled={Boolean(created)} aria-pressed={row.source === "existing"} onClick={() => onChange({ source: "existing", asset: null, file: null })}>Use published</Button>
          <Button type="button" size="sm" variant={row.source === "upload" ? "default" : "ghost"} disabled={Boolean(created)} aria-pressed={row.source === "upload"} onClick={() => onChange({ source: "upload", asset: null })}>Upload new</Button>
        </div>
        {canRemove ? (
          <Button type="button" size="icon" variant="ghost" aria-label="Remove" onClick={onRemove}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        ) : null}
      </div>

      {row.source === "existing" ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="min-w-0 truncate text-sm">{row.asset ? <><span className="font-semibold">{row.asset.title}</span> <span className="text-muted-foreground">by {row.asset.authorDisplayName}{assetVersion(row.asset) !== null ? `, v${assetVersion(row.asset)}` : ""}</span></> : <span className="text-muted-foreground">Nothing chosen yet.</span>}</span>
          <Button type="button" size="sm" variant="secondary" onClick={onPick}>{row.asset ? "Change" : "Choose"}</Button>
        </div>
      ) : created ? (
        <p className="text-sm text-emerald-300">Published as &quot;{row.asset?.title}&quot;. It will be linked to the experience.</p>
      ) : (
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor={`${row.key}-title`}>Title for the new {config.label.replace(" File", "").toLowerCase()}</Label>
            <Input id={`${row.key}-title`} value={row.title} maxLength={80} placeholder="Forest Arena" onChange={(event) => onChange({ title: event.target.value })} />
          </div>
          <WorkshopFileUploadControl accept={config.accept} allowedExtensions={config.allowedExtensions} assetType={type} label={config.label} onBusyChange={onUploadBusyChange} onReferenceChange={(file) => onChange({ file })} reference={row.file} required={!row.file} />
        </div>
      )}

      <div className="grid max-w-xs gap-1.5">
        <Label htmlFor={`${row.key}-pin`}>Version</Label>
        <Input id={`${row.key}-pin`} type="number" min={1} step={1} placeholder="Latest (recommended)" value={row.pinnedVersion} onChange={(event) => onChange({ pinnedVersion: event.target.value.replace(/[^0-9]/g, "") })} />
        <span className="text-xs text-muted-foreground">Leave empty to always use the newest version. Pin a number to lock it.</span>
      </div>
    </div>
  );
}
