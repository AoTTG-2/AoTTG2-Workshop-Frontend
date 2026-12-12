import type { SkinPartRequirements, VariantCatalog } from "@/lib/api/workshop";
import { SideCard } from "@/components/SideCard";
import { BODY_TYPES, bodyTypeFor, cleanRequirements, costumeCount, requirementAdvice, requirementProblems } from "@/lib/workshop/character";
import { NativeSelect } from "./NativeSelect";

/** R18/R25: which character parts a skin part needs. Empty means "works with any character". */
export function RequiresEditor({ value, slot, catalog, onChange }: { value: SkinPartRequirements | null | undefined; slot: string; catalog: VariantCatalog; onChange: (value: SkinPartRequirements | null) => void }) {
  const current = value ?? {};
  const problems = requirementProblems(current, catalog);
  const advice = requirementAdvice(current, slot);
  const sex = current.sex === 0 || current.sex === 1 ? current.sex : null;
  const hairChoices = sex === 1 ? catalog.hairFemale : sex === 0 ? catalog.hairMale : [...catalog.hairMale, ...catalog.hairFemale];
  const update = (patch: Partial<SkinPartRequirements>) => onChange(cleanRequirements({ ...current, ...patch }));

  return (
    <SideCard title="Character Requirements" variant="secondary" contentClassName="grid gap-4">
      <p className="text-sm text-muted-foreground">Say which character parts this skin needs to look right. Players see it on the asset page, and compatible characters are matched for them.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <NativeSelect id="requires-sex" label="Sex" value={sex === null ? "" : String(sex)} onChange={(next) => update({ sex: next === "" ? null : Number(next), costume: null })}>
          <option value="">Any</option>
          <option value="0">Male</option>
          <option value="1">Female</option>
        </NativeSelect>
        <NativeSelect id="requires-body" label="Body type" value={current.bodyType ?? ""} onChange={(next) => update({ bodyType: (next || null) as SkinPartRequirements["bodyType"] })}>
          <option value="">Any</option>
          {BODY_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
        </NativeSelect>
        <NativeSelect id="requires-costume" label="Costume" value={typeof current.costume === "number" ? String(current.costume) : ""} hint={sex === null ? "Choose a sex first." : undefined} onChange={(next) => update({ costume: next === "" ? null : Number(next) })}>
          <option value="">Any</option>
          {sex !== null ? Array.from({ length: costumeCount(catalog, sex) }, (_, index) => <option key={index} value={index}>#{index} ({bodyTypeFor(catalog, sex, index) ?? "?"})</option>) : null}
        </NativeSelect>
        <NativeSelect id="requires-hair" label="Hair" value={current.hair ?? ""} onChange={(next) => update({ hair: next || null })}>
          <option value="">Any</option>
          {hairChoices.map((hair) => <option key={hair} value={hair}>{hair}</option>)}
        </NativeSelect>
        <NativeSelect id="requires-hat" label="Hat" value={current.hat ?? ""} onChange={(next) => update({ hat: next || null })}>
          <option value="">Any</option>
          {catalog.hat.map((hat) => <option key={hat} value={hat}>{hat}</option>)}
        </NativeSelect>
        <NativeSelect id="requires-head" label="Head" value={current.head ?? ""} onChange={(next) => update({ head: next || null })}>
          <option value="">Any</option>
          {catalog.head.map((head) => <option key={head} value={head}>{head}</option>)}
        </NativeSelect>
        <NativeSelect id="requires-back" label="Back" value={current.back ?? ""} onChange={(next) => update({ back: next || null })}>
          <option value="">Any</option>
          {catalog.back.map((back) => <option key={back} value={back}>{back}</option>)}
        </NativeSelect>
      </div>
      {problems.length ? <ul className="grid gap-1 text-sm text-destructive">{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul> : null}
      {advice ? <p className="text-sm text-amber-300">{advice}</p> : null}
    </SideCard>
  );
}
