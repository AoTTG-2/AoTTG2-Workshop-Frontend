import { Boxes, FileArchive, Image as ImageIcon, Code2, Map, PersonStanding, UserRound, Zap } from "lucide-react";
import { SideCard } from "@/components/SideCard";
import { legacyGroupedSlots, shifterTargets } from "../constants";
import { skinTypeIcon, skinTypeLabel, targetSlotPatch } from "../catalog";
import type { AssetKind, ShifterSkinSetForm, SkinCategory, VariantTargetForm } from "../types";
import { TypeChoice } from "./TypeChoice";

export function TypeStep({ humanPartChoices, kind, part, setKind, setPart, setShifter, shifter, skinCategory, selectSkinCategory }: { humanPartChoices: string[]; kind: AssetKind; part: VariantTargetForm; setKind: (kind: AssetKind | ((kind: AssetKind) => AssetKind)) => void; setPart: (update: VariantTargetForm | ((part: VariantTargetForm) => VariantTargetForm)) => void; setShifter: (update: ShifterSkinSetForm | ((shifter: ShifterSkinSetForm) => ShifterSkinSetForm)) => void; shifter: ShifterSkinSetForm; skinCategory: SkinCategory; selectSkinCategory: (category: SkinCategory) => void }) {
  const skinPartActive = kind === "skin_part";

  function chooseHuman(nextKind: "skin_set" | "skin_part") {
    selectSkinCategory("human");
    setKind(nextKind);
  }

  return (
    <section className="grid gap-6 border-t border-border pt-6">
      <div className="grid gap-1">
        <h2 className="font-primary text-2xl uppercase leading-none">What are you publishing?</h2>
        <p className="text-sm text-muted-foreground">Pick one. You can change it until you publish.</p>
      </div>
      <SideCard title="Skins & characters" variant="secondary" contentClassName="grid auto-rows-fr gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <TypeChoice active={kind === "skin_set"} icon={skinTypeIcon("Set")} title="Skin set" body="Several human parts together, like hair, costume and blades." onClick={() => chooseHuman("skin_set")} />
        <TypeChoice active={skinPartActive} icon={<UserRound className="h-5 w-5" aria-hidden="true" />} title="Single part" body="One human slot, like a hat or a blade trail." onClick={() => chooseHuman("skin_part")} />
        <TypeChoice active={kind === "shifter_skin_set"} icon={<Zap className="h-5 w-5" aria-hidden="true" />} title="Shifter" body="Eren, Annie or Colossal titan texture." onClick={() => selectSkinCategory("shifter")} />
        <TypeChoice active={kind === "skybox_skin_set"} icon={<ImageIcon className="h-5 w-5" aria-hidden="true" />} title="Skybox" body="Six face textures for the sky." onClick={() => selectSkinCategory("skybox")} />
        <TypeChoice active={kind === "character_set"} icon={<PersonStanding className="h-5 w-5" aria-hidden="true" />} title="Character" body="A game-ready character: upload its JSON or build one." onClick={() => setKind("character_set")} />
      </SideCard>
      <SideCard title="Gameplay" variant="secondary" contentClassName="grid auto-rows-fr gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <TypeChoice active={kind === "map"} icon={<Map className="h-5 w-5" aria-hidden="true" />} title="Map" body="A playable map file." onClick={() => setKind("map")} />
        <TypeChoice active={kind === "custom_logic"} icon={<Code2 className="h-5 w-5" aria-hidden="true" />} title="Mode" body="One custom logic (.cl) file." onClick={() => setKind("custom_logic")} />
        <TypeChoice active={kind === "addon"} icon={<FileArchive className="h-5 w-5" aria-hidden="true" />} title="Addon" body="An addon file." onClick={() => setKind("addon")} />
        <TypeChoice active={kind === "experience"} icon={<Boxes className="h-5 w-5" aria-hidden="true" />} title="Experience" body="Bundle a map, a mode and addons with an experience JSON." onClick={() => setKind("experience")} />
      </SideCard>
      {skinPartActive && skinCategory === "human" ? (
        <SideCard title="Which slot?" contentClassName="grid auto-rows-fr gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {humanPartChoices.filter((slot) => !legacyGroupedSlots.has(slot)).map((slot) => (
            <TypeChoice key={slot} active={part.slot === slot} compact icon={skinTypeIcon(slot)} title={skinTypeLabel(slot)} onClick={() => setPart((current) => targetSlotPatch(current, slot))} />
          ))}
        </SideCard>
      ) : kind === "shifter_skin_set" ? (
        <SideCard title="Which shifter?" contentClassName="grid auto-rows-fr gap-3 sm:grid-cols-3">
          {shifterTargets.map((target) => (
            <TypeChoice key={target.key} active={shifter.target === target.key} compact icon={<Zap className="h-5 w-5" aria-hidden="true" />} title={target.label} onClick={() => setShifter((current) => ({ ...current, target: target.key }))} />
          ))}
        </SideCard>
      ) : null}
    </section>
  );
}
