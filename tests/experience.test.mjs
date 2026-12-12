import assert from "node:assert/strict";
import { buildExperiencePayload, assetVersion, dependencyHref, dependencyProblem, dependencyUnavailable, dependencyVersionLabel, experienceDependencies, parseExperienceJson } from "../src/lib/workshop/experience.ts";
import { downloadListText, filenameFromDisposition, matchFreshFile, normalizeDownloadResponse, shouldRetryDownload } from "../src/lib/workshop/downloads.ts";

// Valid PresetDefinition with the game's object-shaped Variants.
const good = parseExperienceJson(JSON.stringify({
  Name: " Titan Rush ",
  Category: "PvE",
  UIRules: ["general.MapName=Forest", "general.GameMode=Survive"],
  Variants: { Default: ["titan.Count=10"], Hard: ["titan.Count=30"] },
  UISections: [{ Name: "Titans", Settings: ["titan.Count"] }],
}));
assert.equal(good.ok, true);
assert.deepEqual(good.value, { name: "Titan Rush", category: "PvE", subCategory: null, description: null, ruleCount: 2, variants: ["Default", "Hard"], sectionCount: 1 });

// BOM is tolerated; minimal file is valid.
assert.equal(parseExperienceJson("\uFEFF{\"Name\":\"A\"}").ok, true);

// Failures.
const fail = (value) => { const result = parseExperienceJson(typeof value === "string" ? value : JSON.stringify(value)); assert.equal(result.ok, false); return result.error; };
assert.match(fail("{nope"), /not valid JSON/);
assert.match(fail([1]), /JSON object/);
assert.match(fail({ Category: "x" }), /Name/);
assert.match(fail({ Name: "  " }), /Name/);
assert.match(fail({ Name: "A", Category: 3 }), /Category/);
assert.match(fail({ Name: "A", UIRules: ["ok", 2] }), /UIRules/);
assert.match(fail({ Name: "A", Variants: [{ Name: "Default", UIRules: [] }] }), /Variants/);
assert.match(fail({ Name: "A", Variants: { Default: "x" } }), /Default/);
assert.match(fail({ Name: "A", Variants: { Hard: [], hard: [] } }), /twice/);
assert.match(fail({ Name: "A", UISections: {} }), /UISections/);

// Dependency rules (R10).
assert.equal(dependencyProblem([{ assetId: "m1", role: "map" }]), null);
assert.equal(dependencyProblem([{ assetId: "c1", role: "mode" }]), "Choose at least one map.");
assert.equal(dependencyProblem([{ assetId: "m1", role: "map" }, { assetId: "m1", role: "addon" }]), "The same asset is added twice.");
assert.equal(dependencyProblem([{ assetId: "m1", role: "map", pinnedVersion: 0 }]), "A pinned version must be a whole number from 1.");
assert.equal(dependencyProblem([{ assetId: "m1", role: "map", pinnedVersion: 2 }]), null);
assert.equal(dependencyProblem([{ assetId: "m1", role: "map" }, { assetId: "x", role: "skin" }]), 'Unknown dependency role "skin".');

const file = { uploadId: "u1", key: "k", objectKey: "k", filename: "a.json", sizeBytes: 10, contentType: "application/json" };
assert.deepEqual(buildExperiencePayload(file, [{ assetId: "m1", role: "map", pinnedVersion: null }, { assetId: "c1", role: "mode", pinnedVersion: 3 }]), {
  file,
  dependencies: [{ assetId: "m1", role: "map" }, { assetId: "c1", role: "mode", pinnedVersion: 3 }],
});
assert.throws(() => buildExperiencePayload(file, []), /at least one map/);

// Display: resolved list preferred, maps first, raw payload fallback.
const resolved = experienceDependencies({ payload: {}, resolvedDependencies: [{ assetId: "a", role: "addon" }, { assetId: "m", role: "map", creatorName: "gis", assetSlug: "forest", version: 4 }] });
assert.deepEqual(resolved.map((item) => item.assetId), ["m", "a"]);
assert.equal(dependencyHref(resolved[0]), "/gis/forest");
assert.equal(dependencyHref({ assetId: "a b", role: "addon" }), "/library/a%20b");
assert.equal(dependencyVersionLabel(resolved[0]), "v4 (latest)");
assert.equal(dependencyVersionLabel({ assetId: "x", role: "map", pinnedVersion: 2, version: 5 }), "v2 (pinned)");
assert.equal(dependencyVersionLabel({ assetId: "x", role: "map" }), "latest");
assert.deepEqual(experienceDependencies({ payload: { dependencies: [{ assetId: "c", role: "mode" }, { assetId: "m", role: "map" }] } }).map((item) => item.role), ["map", "mode"]);
assert.deepEqual(experienceDependencies({ payload: {} }), []);
// The Service's `dependencies` field wins over the older name and the payload.
assert.deepEqual(experienceDependencies({ payload: { dependencies: [{ assetId: "p", role: "map" }] }, dependencies: [{ assetId: "s", role: "mode", visible: false }], resolvedDependencies: [{ assetId: "r", role: "map" }] }).map((item) => item.assetId), ["s"]);
assert.equal(dependencyUnavailable({ assetId: "s", role: "mode", visible: false }), true);
assert.equal(dependencyUnavailable({ assetId: "s", role: "mode", status: "hidden" }), true);
assert.equal(dependencyUnavailable({ assetId: "s", role: "mode", visible: true }), false);
assert.equal(dependencyUnavailable({ assetId: "s", role: "mode" }), false);
assert.equal(assetVersion({ version: 3, latestVersion: 2 }), 3);
assert.equal(assetVersion({ latestVersion: 2 }), 2);
assert.equal(assetVersion({}), null);

// Download normalisation (R13).
assert.deepEqual(normalizeDownloadResponse({ url: "https://s3/x/map.txt", objectKey: "assets/x/map.txt" }), [{ role: "file", url: "https://s3/x/map.txt", filename: "map.txt", version: null, assetId: null }]);
const bundle = normalizeDownloadResponse({ files: [
  { assetId: "a", role: "addon", version: 1, filename: "a.addon", url: "https://s3/a" },
  { assetId: "m", role: "map", version: 4, filename: "m.txt", url: "https://s3/m" },
  { assetId: "e", role: "experience", version: 2, filename: "e.json", url: "https://s3/e" },
  { assetId: "bad", role: "mode" },
] });
assert.deepEqual(bundle.map((item) => item.role), ["experience", "map", "addon"]);
assert.equal(downloadListText(bundle), "experience v2 e.json: https://s3/e\nmap v4 m.txt: https://s3/m\naddon v1 a.addon: https://s3/a");
assert.deepEqual(normalizeDownloadResponse(null), []);
assert.deepEqual(normalizeDownloadResponse({}), []);

// Wizard rows (R22).
import { experienceRowProblem, rowsToCreate, rowsToDependencies } from "../src/lib/workshop/experience.ts";
const row = (patch) => ({ role: "map", source: "existing", asset: null, file: null, title: "", pinnedVersion: "", ...patch });
assert.equal(experienceRowProblem([]), "Choose at least one map.");
assert.equal(experienceRowProblem([row({})]), "Choose a published map, or remove the empty map row.");
assert.equal(experienceRowProblem([row({ source: "upload" })]), "Give the new map a title.");
assert.equal(experienceRowProblem([row({ source: "upload", title: "Forest" })]), "Upload the new map file.");
assert.equal(experienceRowProblem([row({ source: "upload", title: "Forest", file: {} })]), null);
assert.equal(experienceRowProblem([row({ asset: { id: "m" }, pinnedVersion: "0" })]), "A pinned version must be a whole number from 1.");
assert.equal(experienceRowProblem([row({ asset: { id: "m" } }), row({ role: "addon", asset: { id: "m" } })]), "The same asset is added twice.");
assert.equal(experienceRowProblem([row({ asset: { id: "m" } }), row({ role: "mode", asset: { id: "c" }, pinnedVersion: "3" })]), null);
const rows = [row({ asset: { id: "m" } }), row({ role: "mode", source: "upload", title: "Mode", file: {} }), row({ role: "addon", source: "upload", title: "A", file: {}, asset: { id: "created" } })];
assert.deepEqual(rowsToCreate(rows).map((item) => item.title), ["Mode"]);
assert.throws(() => rowsToDependencies(rows), /published asset first/);
assert.deepEqual(rowsToDependencies([row({ asset: { id: "m" }, pinnedVersion: "2" }), row({ role: "addon", asset: { id: "a" } })]), [{ assetId: "m", role: "map", pinnedVersion: 2 }, { assetId: "a", role: "addon" }]);

// R4a: an expired link (404) gets one fresh URL, never a loop; other errors are not retried.
assert.equal(shouldRetryDownload(404, 0), true);
assert.equal(shouldRetryDownload(404, 1), false);
assert.equal(shouldRetryDownload(500, 0), false);
const staleMap = { assetId: "m", role: "map", url: "https://api/v1/workshop/downloads/old" };
assert.equal(matchFreshFile(staleMap, [{ assetId: "e", role: "experience", url: "e2" }, { assetId: "m", role: "map", url: "m2" }]).url, "m2");
assert.equal(matchFreshFile({ assetId: null, role: "file", url: "old" }, [{ assetId: null, role: "file", url: "new" }]).url, "new");
assert.equal(matchFreshFile(staleMap, [{ assetId: "x", role: "addon", url: "a" }, { assetId: "y", role: "mode", url: "b" }]), null);
assert.equal(filenameFromDisposition('attachment; filename="forest map.txt"'), "forest map.txt");
assert.equal(filenameFromDisposition("attachment; filename*=UTF-8''f%C3%B6rest.txt"), "f\u00f6rest.txt");
assert.equal(filenameFromDisposition(null), null);
assert.equal(filenameFromDisposition("inline"), null);
