import type { HumanCustomSet, VariantCatalog } from "@/lib/api/workshop";
import { characterPartRows, COLOR_FIELDS } from "@/lib/workshop/character";

/** R25 preview: the parts list (with body type) and colour swatches of a HumanCustomSet. */
export function CharacterPartPreview({ set, catalog }: { set: HumanCustomSet; catalog: VariantCatalog }) {
  return (
    <div className="grid gap-4 border border-border bg-card/40 p-4">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
        {characterPartRows(set, catalog).map((row) => (
          <div key={row.label} className="contents">
            <dt className="text-muted-foreground">{row.label}</dt>
            <dd className="break-words text-foreground">{row.value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-2" aria-label="Colours">
        {COLOR_FIELDS.map((field) => {
          const [r, g, b] = set[field];
          return (
            <span key={field} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="h-4 w-4 border border-border" style={{ backgroundColor: `rgb(${r}, ${g}, ${b})` }} aria-hidden="true" />
              {field.replace("Color", "")}
            </span>
          );
        })}
      </div>
    </div>
  );
}
