import assert from "node:assert/strict";
import { assetWithVersion, buildVersionRequest, editNeedsVersion, isFileVersionedType, isMetadataOnlyEditType, metadataPatchFrom, payloadChanged, payloadWithNewFile } from "../src/lib/workshop/versions.ts";

const file = { uploadId: "u9", key: "k", objectKey: "k", filename: "new.txt", sizeBytes: 3, contentType: "text/plain; charset=utf-8" };

assert.deepEqual(payloadWithNewFile({ type: "map", payload: { file: { uploadId: "old" }, screenshots: ["a"] } }, file), { screenshots: ["a"], file });
assert.deepEqual(payloadWithNewFile({ type: "map", payload: {} }, file), { file });
assert.deepEqual(payloadWithNewFile({ type: "custom_logic", payload: { files: [{ uploadId: "legacy" }] } }, file), { file });
assert.deepEqual(payloadWithNewFile({ type: "experience", payload: { dependencies: [{ assetId: "m", role: "map", pinnedVersion: 2, title: "x" }, { assetId: "c", role: "mode" }] } }, file), {
  file,
  dependencies: [{ assetId: "m", role: "map", pinnedVersion: 2 }, { assetId: "c", role: "mode" }],
});
assert.deepEqual(payloadWithNewFile({ type: "character_set", payload: { skins: [{ slot: "Hair", skinAssetId: "s" }] } }, file), { file, skins: [{ slot: "Hair", skinAssetId: "s" }] });
assert.throws(() => payloadWithNewFile({ type: "skin_part", payload: {} }, file), /edit page/);
assert.equal(isFileVersionedType("addon"), true);
assert.equal(isFileVersionedType("skin_set"), false);

assert.deepEqual(buildVersionRequest({ a: 1 }, "  Fixed spawns ", " v1.1 "), { payload: { a: 1 }, changelog: "Fixed spawns", label: "v1.1" });
assert.deepEqual(buildVersionRequest({}, "x", ""), { payload: {}, changelog: "x" });
assert.throws(() => buildVersionRequest({}, "  ", ""), /changelog/);
assert.throws(() => buildVersionRequest({}, "a".repeat(2001), ""), /2000/);
assert.throws(() => buildVersionRequest({}, "ok", "a".repeat(33)), /32/);

assert.equal(payloadChanged({ a: 1, b: [1, { c: 2 }] }, { b: [1, { c: 2 }], a: 1 }), false);
assert.equal(payloadChanged({ a: 1 }, { a: 2 }), true);
assert.equal(payloadChanged({ a: 1, b: undefined }, { a: 1 }), false);
assert.equal(payloadChanged(undefined, null), false);
// Experiences keep their dependencies even when only the asset-level `dependencies` field carries them.
assert.deepEqual(payloadWithNewFile({ type: "experience", payload: {}, dependencies: [{ assetId: "m", role: "map", pinnedVersion: 2, title: "Forest", visible: true }] }, file), { file, dependencies: [{ assetId: "m", role: "map", pinnedVersion: 2 }] });

// R12: edits of experiences and character sets are listing-only.
assert.equal(isMetadataOnlyEditType("experience"), true);
assert.equal(isMetadataOnlyEditType("character_set"), true);
assert.equal(isMetadataOnlyEditType("map"), false);
// PATCH carries metadata only, never payload or type.
assert.deepEqual(metadataPatchFrom({ type: "map", title: "T", payload: { file: {} }, tags: ["a"], media: [], officialUseContactAllowed: false, assetSlug: "s" }), { title: "T", tags: ["a"], media: [], officialUseContactAllowed: false });
assert.deepEqual(metadataPatchFrom(null), {});
// Only a real payload change makes a version; screenshot-only changes do not.
assert.equal(editNeedsVersion({ file: { uploadId: "a" }, screenshots: ["x"] }, { screenshots: ["y"], file: { uploadId: "a" } }), false);
assert.equal(editNeedsVersion({ file: { uploadId: "a" } }, { file: { uploadId: "b" } }), true);
assert.equal(editNeedsVersion({ slot: "SkinHair", url: "a" }, { url: "a", slot: "SkinHair" }), false);
assert.equal(editNeedsVersion(undefined, { file: {} }), true);
// POST /versions returns the record; the asset keeps its listing and takes the new version and payload.
assert.deepEqual(assetWithVersion({ id: "a", title: "T", version: 1, payload: { file: { uploadId: "old" } } }, { version: 2, payload: { file: { uploadId: "new" } } }), { id: "a", title: "T", version: 2, payload: { file: { uploadId: "new" } } });
assert.deepEqual(assetWithVersion({ id: "a", version: 1, payload: { x: 1 } }, { version: 2 }), { id: "a", version: 2, payload: { x: 1 } });
