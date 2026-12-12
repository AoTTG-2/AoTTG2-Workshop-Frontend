import assert from "node:assert/strict";
import {
  bodyTypeFor, characterFileName, characterPartRows, cleanRequirements, defaultCharacterSet, faceOptions, parseCharacterJson,
  requirementAdvice, requirementMismatches, requirementProblems, requirementSummary, skinUrlProblem, validateCharacterSet,
} from "../src/lib/workshop/character.ts";

const range = (n, p) => Array.from({ length: n }, (_, i) => `${p}${i}`);
const catalog = {
  hairMale: range(35, "HairM"), hairFemale: range(33, "HairF"),
  costumeMale: range(12, "CostumeM"), costumeFemale: range(11, "CostumeF"),
  hat: ["HatNone", ...range(17, "Hat")], head: ["HeadNone", ...range(8, "Head")], back: ["BackNone", ...range(8, "Back")],
};
const hosts = ["i.imgur.com/", "cdn.discordapp.com/attachments/"];

// Defaults match the game's HumanCustomSet and pass validation.
assert.deepEqual(validateCharacterSet(defaultCharacterSet(), catalog, hosts), []);

// Upload: Patreon effects and Name/Preset/UniqueId are dropped (R17), valid set returned.
const uploaded = { ...defaultCharacterSet(), Name: "Levi", Preset: true, UniqueId: "abc", HairEffect: "Fire", HairEffectColor: [1, 2, 3, 4], BladeEffect: "x", BladeEffectColor: [0, 0, 0, 0], SkinHair: "https://i.imgur.com/hair.png", SkinHookLTiling: 2 };
const parsed = parseCharacterJson(JSON.stringify(uploaded), catalog, hosts);
assert.deepEqual(parsed.errors, []);
assert.deepEqual(parsed.dropped.sort(), ["BladeEffect", "BladeEffectColor", "HairEffect", "HairEffectColor", "Name", "Preset", "UniqueId"]);
assert.equal(parsed.set.Name, undefined);
assert.equal(parsed.set.SkinHair, "https://i.imgur.com/hair.png");

// Bad JSON and non-objects.
assert.deepEqual(parseCharacterJson("{", catalog).errors, ["The character file is not valid JSON."]);
assert.deepEqual(parseCharacterJson("[]", catalog).errors, ["The character file must be a JSON object."]);

// Range and catalog checks.
const errorsFor = (patch) => validateCharacterSet({ ...defaultCharacterSet(), ...patch }, catalog, hosts);
assert.deepEqual(errorsFor({ Sex: 2 }), ['"Sex" is out of range.']);
assert.deepEqual(errorsFor({ Eye: 68 }), ['"Eye" is out of range.']);
assert.deepEqual(errorsFor({ Eye: 67 }), []);
assert.deepEqual(errorsFor({ Sex: 1, Costume: 11 }), ['"Costume" is out of range.']);
assert.deepEqual(errorsFor({ Sex: 0, Costume: 11 }), []);
assert.deepEqual(errorsFor({ Face: "Face20" }), ['"Face" value "Face20" is not a known part.']);
assert.deepEqual(errorsFor({ Glass: "Glass9" }), []);
assert.deepEqual(errorsFor({ Hat: "Hat99" }), ['"Hat" value "Hat99" is not a known part.']);
assert.deepEqual(errorsFor({ HoodUp: "yes" }), ['"HoodUp" must be true or false.']);
assert.deepEqual(errorsFor({ SkinColor: [256, 0, 0, 255] }), ['"SkinColor" must be [r, g, b, a] with values 0-255.']);
assert.deepEqual(errorsFor({ HairColor: [1, 2, 3] }), ['"HairColor" must be [r, g, b, a] with values 0-255.']);
assert.deepEqual(errorsFor({ Boots: 1.5 }), ['"Boots" must be a whole number.']);
assert.deepEqual(errorsFor({ SkinHookRTiling: 0 }), ['"SkinHookRTiling" must be a number above 0.']);
assert.equal(faceOptions(null).length, 21);
assert.equal(faceOptions({ humanPartCounts: { Face: 3 } }).length, 4);

// Skin URLs.
assert.equal(skinUrlProblem("https://i.imgur.com/a.png", hosts), null);
assert.equal(skinUrlProblem("https://www.i.imgur.com/a.JPG", hosts), null);
assert.equal(skinUrlProblem("https://evil.com/i.imgur.com/a.png", hosts), "host is not on the texture allowlist.");
assert.equal(skinUrlProblem("https://i.imgur.com/a.gif", hosts), "must end in .png, .jpg or .jpeg.");
assert.equal(skinUrlProblem("ftp://i.imgur.com/a.png", hosts), "must be an http(s) URL.");
assert.equal(skinUrlProblem(`https://i.imgur.com/${"a".repeat(200)}.png`, hosts), "URL is longer than 200 characters.");
assert.equal(skinUrlProblem("not a url", hosts), "is not a valid URL.");
assert.deepEqual(errorsFor({ SkinCostume: "https://bad.host/c.png" }), ["SkinCostume: host is not on the texture allowlist."]);

// Body types (CostumeInfo.json fallback and catalog override).
assert.equal(bodyTypeFor(null, 0, 0), "UniformB");
assert.equal(bodyTypeFor(null, 0, 6), "UniformA");
assert.equal(bodyTypeFor(null, 1, 5), "UniformA");
assert.equal(bodyTypeFor(null, 1, 99), null);
assert.equal(bodyTypeFor({ costumeBodyTypes: { male: ["CasualB"] } }, 0, 0), "CasualB");

// Requirements (R18).
assert.equal(cleanRequirements({ sex: null, hair: " ", costume: undefined }), null);
assert.deepEqual(cleanRequirements({ sex: 1, bodyType: "CasualA", hat: "Hat2", head: "" }), { sex: 1, bodyType: "CasualA", hat: "Hat2" });
assert.deepEqual(requirementProblems({ costume: 2 }, catalog), ["Choose a sex when requiring a specific costume."]);
assert.deepEqual(requirementProblems({ sex: 1, costume: 11 }, catalog), ["That costume does not exist for this sex."]);
assert.deepEqual(requirementProblems({ sex: 0, costume: 0, bodyType: "CasualA" }, catalog), ["The costume does not use the chosen body type."]);
assert.deepEqual(requirementProblems({ sex: 0, costume: 0, bodyType: "UniformB" }, catalog), []);
assert.deepEqual(requirementProblems({ hair: "HairX" }, catalog), ["Unknown hair."]);
assert.match(requirementAdvice(null, "Costume"), /Costume textures fit one body shape/);
assert.equal(requirementAdvice({ bodyType: "UniformA" }, "Skin"), null);
assert.equal(requirementAdvice({ sex: 0, costume: 3 }, "Costume"), null);
assert.equal(requirementAdvice(null, "Hair"), null);
assert.deepEqual(requirementProblems(null, catalog), []);

const character = { ...defaultCharacterSet(), Sex: 1, Costume: 5, Hat: "Hat2" };
assert.deepEqual(requirementMismatches({ sex: 1, bodyType: "UniformA", hat: "Hat2" }, character), []);
assert.deepEqual(requirementMismatches({ sex: 0, bodyType: "CasualB", hair: "HairF1" }, character), ["needs a male character", "needs a CasualB body", "needs hair HairF1"]);
assert.deepEqual(requirementMismatches(null, character), []);
assert.equal(requirementSummary({ sex: 1, bodyType: "UniformA", costume: 5 }), "Female, UniformA, Costume #5");
assert.equal(requirementSummary({}), null);

// Preview rows and file names.
const rows = characterPartRows({ ...character, SkinHair: "https://i.imgur.com/h.png" }, null);
assert.deepEqual(rows.find((row) => row.label === "Costume"), { label: "Costume", value: "#5 (UniformA)" });
assert.deepEqual(rows.find((row) => row.label === "Skins"), { label: "Skins", value: "Hair" });
assert.equal(characterFileName("Levi's Squad / Captain"), "Levis-Squad-Captain.json");
assert.equal(characterFileName("///"), "character.json");
