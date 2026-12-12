import assert from "node:assert/strict";
import { buildAssetListParams, getSection, sectionForType, sectionQueryTypes, WORKSHOP_SECTIONS } from "../src/lib/workshop/sections.ts";

// R11 mapping.
assert.deepEqual(WORKSHOP_SECTIONS.map((section) => [section.key, section.types.join(",")]), [
  ["maps", "map"],
  ["modes", "custom_logic"],
  ["addons", "addon"],
  ["experiences", "experience"],
  ["skins", "skin_part,skin_set,shifter_skin_set,skybox_skin_set"],
  ["characters", "character_set,full_preset"],
]);
assert.equal(sectionForType("custom_logic").key, "modes");
assert.equal(sectionForType("full_preset").key, "characters");
assert.equal(sectionForType("titan_skin_set"), null);
assert.throws(() => getSection("nope"));

// Sub-type inside the section narrows; outside it is ignored.
const skins = getSection("skins");
assert.deepEqual(sectionQueryTypes(skins, "skin_set"), ["skin_set"]);
assert.deepEqual(sectionQueryTypes(skins, "map"), [...skins.types]);
assert.deepEqual(sectionQueryTypes(skins, ""), [...skins.types]);

// One request with a comma list; `type` only when no `types`.
assert.equal(buildAssetListParams({ types: ["skin_part", "skin_set", "skin_part"], sort: "trending", page: 2, pageSize: 24 }).toString(), "types=skin_part%2Cskin_set&sort=trending&page=2&pageSize=24");
assert.equal(buildAssetListParams({ type: "map", types: [] }).toString(), "type=map");
assert.equal(buildAssetListParams({ type: "map", types: ["addon"] }).toString(), "types=addon");
assert.equal(buildAssetListParams({ q: "  forest ", tag: " pve ", mine: true, page: 1 }).toString(), "q=forest&tag=pve&mine=true");
assert.equal(buildAssetListParams({}).toString(), "");
