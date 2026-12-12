import { Button, Checkbox, Input, Label, Tabs, TabsContent, TabsList, TabsTrigger } from "@aottg2/ui";
import { Link2, Trash2, UploadCloud } from "lucide-react";
import { useState } from "react";
import { getAccessToken } from "@/auth/storage";
import { SideCard } from "@/components/SideCard";
import { serviceDisabledCode, uploadWorkshopFile, type Color255, type HumanCustomSet, type SkinPartPayload, type VariantCatalog, type WorkshopAsset } from "@/lib/api/workshop";
import { toast } from "@/lib/toast";
import { bodyTypeFor, COLOR_FIELDS, costumeCount, faceOptions, glassOptions, hairOptions, parseCharacterJson, partCount, requirementMismatches, SEX_OPTIONS, validateCharacterSet } from "@/lib/workshop/character";
import { serviceDisabledMessage } from "@/lib/workshop/status";
import { useWorkshopStatus } from "@/lib/workshop/useWorkshopStatus";
import { skinPartSlot } from "../catalog";
import type { CharacterSetForm } from "../types";
import { uploadConfig } from "../uploadConfig";
import { AssetPickerDialog } from "./AssetPickerDialog";
import { CharacterPartPreview } from "./CharacterPartPreview";
import { NativeSelect } from "./NativeSelect";
import { WorkshopFileUploadControl } from "./WorkshopFileUploadControl";

export function characterFingerprint(set: HumanCustomSet) {
  return JSON.stringify(set);
}

/** R25 create flow: upload HumanCustomSet JSON or build one from catalog pickers, preview it, link skin parts. */
export function CharacterSetFields({ value, catalog, onChange, onUploadBusyChange }: { value: CharacterSetForm; catalog: VariantCatalog; onChange: (update: (current: CharacterSetForm) => CharacterSetForm) => void; onUploadBusyChange: (busy: boolean) => void }) {
  const [savingBuild, setSavingBuild] = useState(false);
  const [skinPickerOpen, setSkinPickerOpen] = useState(false);
  const workshopStatus = useWorkshopStatus();
  const config = uploadConfig.character_set;
  const buildErrors = validateCharacterSet(value.set as unknown as Record<string, unknown>, catalog, catalog.textureUrlAllowlist ?? []);
  const buildSaved = value.mode === "build" && value.file && value.uploadedFrom === characterFingerprint(value.set);
  const uploadBlocked = workshopStatus.uploadBlockReason("character_set");

  function setField<K extends keyof HumanCustomSet>(key: K, next: HumanCustomSet[K]) {
    onChange((current) => ({ ...current, set: { ...current.set, [key]: next } }));
  }

  async function validateUpload(file: globalThis.File) {
    const result = parseCharacterJson(await file.text(), catalog, catalog.textureUrlAllowlist ?? []);
    if (!result.set) return result.errors.slice(0, 3).join(" ");
    const set = result.set;
    onChange((current) => ({ ...current, set, dropped: result.dropped, uploadedFrom: characterFingerprint(set) }));
    return null;
  }

  async function saveBuild() {
    const token = getAccessToken();
    if (!token) return toast.info("Sign in required.", { description: "Sign in before saving the character." });
    if (buildErrors.length) return toast.error("Fix the character first", { description: buildErrors[0] });
    const fingerprint = characterFingerprint(value.set);
    const file = new globalThis.File([JSON.stringify(value.set, null, 2)], "character.json", { type: "application/json" });
    setSavingBuild(true);
    onUploadBusyChange(true);
    try {
      const reference = await uploadWorkshopFile(token, "character_set", file);
      onChange((current) => ({ ...current, file: reference, uploadedFrom: fingerprint }));
      toast.success("Character saved", { description: "The character file is ready to publish." });
    } catch (error) {
      workshopStatus.noteError(error);
      toast.error("Could not save the character", { description: serviceDisabledMessage(serviceDisabledCode(error)) ?? (error instanceof Error ? error.message : "Try again.") });
    } finally {
      setSavingBuild(false);
      onUploadBusyChange(false);
    }
  }

  function linkSkin(asset: WorkshopAsset) {
    const slot = skinPartSlot(asset) || "Hair";
    onChange((current) => ({ ...current, skins: [...current.skins.filter((item) => item.slot !== slot), { slot, asset }] }));
    setSkinPickerOpen(false);
  }

  return (
    <section className="grid gap-5 border-t border-border pt-6">
      <h2 className="text-sm font-semibold uppercase text-muted-foreground">Character</h2>
      <Tabs value={value.mode} onValueChange={(mode) => onChange((current) => ({ ...current, mode: mode as CharacterSetForm["mode"], file: null, uploadedFrom: null, dropped: [] }))}>
        <TabsList>
          <TabsTrigger value="upload">Upload JSON</TabsTrigger>
          <TabsTrigger value="build">Build</TabsTrigger>
        </TabsList>
        <TabsContent value="upload" className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="grid content-start gap-3">
            <p className="text-sm text-muted-foreground">Export a character from the game (Character editor, Export) and upload the JSON file. Up to {config.limit}.</p>
            <WorkshopFileUploadControl accept={config.accept} allowedExtensions={config.allowedExtensions} assetType="character_set" label={config.label} onBusyChange={onUploadBusyChange} onReferenceChange={(file) => onChange((current) => ({ ...current, file }))} reference={value.file} required={!value.file} validateFile={validateUpload} />
            {value.dropped.length ? <p className="text-xs text-muted-foreground">Ignored from your file: {value.dropped.join(", ")}. Patreon effects aren&apos;t shared, and the name comes from the listing title.</p> : null}
          </div>
          {value.uploadedFrom ? <CharacterPartPreview set={value.set} catalog={catalog} /> : <div className="border border-dashed border-border p-6 text-sm text-muted-foreground">The parts preview appears after you choose a file.</div>}
        </TabsContent>
        <TabsContent value="build" className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="grid content-start gap-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <NativeSelect id="char-sex" label="Sex" value={String(value.set.Sex)} onChange={(next) => onChange((current) => {
                const sex = Number(next);
                const hair = hairOptions(catalog, sex);
                return { ...current, set: { ...current.set, Sex: sex, Costume: Math.min(current.set.Costume, costumeCount(catalog, sex) - 1), Hair: hair.includes(current.set.Hair) ? current.set.Hair : hair[0] ?? current.set.Hair } };
              })}>
                {SEX_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </NativeSelect>
              <NativeSelect id="char-costume" label="Costume" value={String(value.set.Costume)} onChange={(next) => setField("Costume", Number(next))}>
                {Array.from({ length: costumeCount(catalog, value.set.Sex) }, (_, index) => <option key={index} value={index}>#{index} ({bodyTypeFor(catalog, value.set.Sex, index) ?? "?"})</option>)}
              </NativeSelect>
              <NativeSelect id="char-hair" label="Hair" value={value.set.Hair} onChange={(next) => setField("Hair", next)}>
                {hairOptions(catalog, value.set.Sex).map((hair) => <option key={hair} value={hair}>{hair}</option>)}
              </NativeSelect>
              <NativeSelect id="char-eye" label="Eye" value={String(value.set.Eye)} onChange={(next) => setField("Eye", Number(next))}>
                {Array.from({ length: partCount(catalog, "Eye") }, (_, index) => <option key={index} value={index}>Eye {index}</option>)}
              </NativeSelect>
              <NativeSelect id="char-face" label="Face" value={value.set.Face} onChange={(next) => setField("Face", next)}>
                {faceOptions(catalog).map((face) => <option key={face} value={face}>{face}</option>)}
              </NativeSelect>
              <NativeSelect id="char-glass" label="Glasses" value={value.set.Glass} onChange={(next) => setField("Glass", next)}>
                {glassOptions(catalog).map((glass) => <option key={glass} value={glass}>{glass}</option>)}
              </NativeSelect>
              <NativeSelect id="char-hat" label="Hat" value={value.set.Hat} onChange={(next) => setField("Hat", next)}>
                {catalog.hat.map((hat) => <option key={hat} value={hat}>{hat}</option>)}
              </NativeSelect>
              <NativeSelect id="char-head" label="Head" value={value.set.Head} onChange={(next) => setField("Head", next)}>
                {catalog.head.map((head) => <option key={head} value={head}>{head}</option>)}
              </NativeSelect>
              <NativeSelect id="char-back" label="Back" value={value.set.Back} onChange={(next) => setField("Back", next)}>
                {catalog.back.map((back) => <option key={back} value={back}>{back}</option>)}
              </NativeSelect>
              <NumberField id="char-boots" label="Boots" value={value.set.Boots} onChange={(next) => setField("Boots", next)} />
              <NumberField id="char-cape" label="Cape" value={value.set.Cape} onChange={(next) => setField("Cape", next)} />
              <NumberField id="char-logo" label="Logo" value={value.set.Logo} onChange={(next) => setField("Logo", next)} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={value.set.HoodUp} onCheckedChange={(checked) => setField("HoodUp", checked === true)} />
              Hood up
            </label>
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {COLOR_FIELDS.map((field) => (
                <label key={field} className="grid gap-1.5 text-sm">
                  <span className="font-primary text-xs font-semibold uppercase text-muted-foreground">{field.replace("Color", " colour")}</span>
                  <input type="color" className="h-10 w-full cursor-pointer border border-input bg-background" value={colorToHex(value.set[field])} onChange={(event) => setField(field, hexToColor(event.target.value))} />
                </label>
              ))}
            </div>
            {buildErrors.length ? <ul className="grid gap-1 text-sm text-destructive">{buildErrors.map((error) => <li key={error}>{error}</li>)}</ul> : null}
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" disabled={savingBuild || buildErrors.length > 0 || Boolean(buildSaved) || Boolean(uploadBlocked)} onClick={() => void saveBuild()}>
                <UploadCloud className="h-4 w-4" aria-hidden="true" />
                {savingBuild ? "Saving..." : buildSaved ? "Character saved" : "Save character"}
              </Button>
              <span className={`text-xs ${buildSaved ? "text-emerald-300" : "text-muted-foreground"}`}>{uploadBlocked ?? (buildSaved ? "Ready to publish." : "Save the character before continuing. Changes need a new save.")}</span>
            </div>
          </div>
          <CharacterPartPreview set={value.set} catalog={catalog} />
        </TabsContent>
      </Tabs>

      <SideCard title="Linked Skin Parts (optional)" variant="secondary" contentClassName="grid gap-3">
        <p className="text-sm text-muted-foreground">Link Workshop skin parts to slots. &quot;Copy for game&quot; fills their texture URLs into the character for players.</p>
        {value.skins.length === 0 ? <p className="text-sm text-muted-foreground">No skin parts linked.</p> : (
          <ul className="grid gap-2">
            {value.skins.map((item) => {
              const misses = requirementMismatches((item.asset.payload as SkinPartPayload).requires, value.set, catalog);
              return (
                <li key={item.slot} className="flex flex-wrap items-center justify-between gap-3 border border-border bg-background/50 p-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold"><span className="text-muted-foreground">{item.slot}:</span> {item.asset.title}</div>
                    {misses.length ? <div className="text-xs text-amber-300">This skin {misses.join(", ")}.</div> : <div className="text-xs text-emerald-300">Fits this character.</div>}
                  </div>
                  <Button type="button" size="icon" variant="ghost" aria-label={`Remove ${item.slot} skin`} onClick={() => onChange((current) => ({ ...current, skins: current.skins.filter((skin) => skin.slot !== item.slot) }))}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
        <div><Button type="button" variant="secondary" onClick={() => setSkinPickerOpen(true)}><Link2 className="h-4 w-4" aria-hidden="true" />Link skin part</Button></div>
      </SideCard>
      <AssetPickerDialog open={skinPickerOpen} onOpenChange={setSkinPickerOpen} types={["skin_part"]} mine={false} selectedId={null} onSelect={linkSkin} title="Link a Skin Part" description="Choose any visible human skin part. Its slot decides where it goes on the character." />
    </section>
  );
}

function NumberField({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (value: number) => void }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className="font-primary text-xs font-semibold uppercase text-muted-foreground">{label}</Label>
      <Input id={id} type="number" min={0} step={1} value={value} onChange={(event) => onChange(Math.max(0, Math.floor(Number(event.target.value) || 0)))} />
    </div>
  );
}

function colorToHex([r, g, b]: Color255) {
  return `#${[r, g, b].map((part) => part.toString(16).padStart(2, "0")).join("")}`;
}

function hexToColor(hex: string): Color255 {
  const value = hex.replace("#", "");
  return [parseInt(value.slice(0, 2), 16) || 0, parseInt(value.slice(2, 4), 16) || 0, parseInt(value.slice(4, 6), 16) || 0, 255];
}
