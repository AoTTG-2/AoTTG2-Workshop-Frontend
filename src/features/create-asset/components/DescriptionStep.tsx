import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Label, Textarea } from "@aottg2/ui";
import { markdownComponents } from "../markdown";
import { splitList } from "../form-utils";
import type { AddonForm, AssetKind, CommonAssetForm, CustomLogicForm, MapForm, ShifterSkinSetForm, SkyboxSkinSetForm, VariantTargetForm } from "../types";
import { Field } from "./Field";
import { GalleryPreview } from "./ListingPreview";
import { MarkdownEditor } from "./MarkdownEditor";
import { ReviewSummary } from "./ReviewSummary";

export function DescriptionStep({ addon, common, customLogic, dataSummary, items, kind, map, part, setCommon, shifter, skybox, changelog }: { addon: AddonForm; common: CommonAssetForm; customLogic: CustomLogicForm; dataSummary?: string; items: VariantTargetForm[]; kind: AssetKind; map: MapForm; part: VariantTargetForm; setCommon: (common: CommonAssetForm) => void; shifter: ShifterSkinSetForm; skybox: SkyboxSkinSetForm; changelog?: { value: string; required: boolean; onChange: (value: string) => void } }) {
  return (
    <section className="grid gap-6 border-t border-border pt-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="grid content-start gap-4">
        <h2 className="text-sm font-semibold uppercase text-muted-foreground">Publish Preview</h2>
        <Field label="Gallery URLs *">
          <Textarea placeholder="https://i.imgur.com/preview-1.png&#10;https://i.imgur.com/preview-2.png" value={common.galleryUrls} onChange={(event) => setCommon({ ...common, galleryUrls: event.target.value })} />
          <p className="text-xs text-muted-foreground">Add at least one image URL.</p>
        </Field>
        <GalleryPreview urls={splitList(common.galleryUrls)} title={common.title.trim() || "Untitled Asset"} />
        <MarkdownEditor value={common.descriptionMarkdown} onChange={(descriptionMarkdown) => setCommon({ ...common, descriptionMarkdown })} />
        {changelog ? (
          <div className="grid gap-2 border border-border bg-card/50 p-4">
            <Label htmlFor="edit-changelog">What changed {changelog.required ? "(required: the asset data changed, so this publishes a new version)" : "(only used if the asset data changed)"}</Label>
            <Textarea id="edit-changelog" rows={3} maxLength={2000} value={changelog.value} placeholder="Fixed the hood texture seam." onChange={(event) => changelog.onChange(event.target.value)} />
          </div>
        ) : null}
        <div className="border border-border bg-card/50 p-4 text-sm leading-6 text-foreground">
          {common.descriptionMarkdown.trim() ? <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>{common.descriptionMarkdown}</ReactMarkdown> : <p className="text-muted-foreground">No post content yet.</p>}
        </div>
      </div>
      <ReviewSummary addon={addon} common={common} customLogic={customLogic} dataSummary={dataSummary} items={items} kind={kind} map={map} part={part} shifter={shifter} skybox={skybox} />
    </section>
  );
}
