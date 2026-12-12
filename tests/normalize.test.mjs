import assert from "node:assert/strict";
import { normalizeAssetList, normalizeSubscriptions, normalizeVersions, normalizeWorkshopStatus } from "../src/lib/api/workshop/normalize.ts";
import { viewAllowed } from "../src/features/moderation/permissions.ts";

// R8: an old Service with no status fields never blocks the UI.
assert.deepEqual(normalizeWorkshopStatus({}), { uploadsEnabled: true, publishingEnabled: true, disabledAssetTypes: [], message: null });
assert.deepEqual(normalizeWorkshopStatus(null), { uploadsEnabled: true, publishingEnabled: true, disabledAssetTypes: [], message: null });
assert.deepEqual(normalizeWorkshopStatus({ uploadsEnabled: false, publishingEnabled: false, disabledAssetTypes: ["map"], message: "Maintenance" }), { uploadsEnabled: false, publishingEnabled: false, disabledAssetTypes: ["map"], message: "Maintenance" });
assert.equal(normalizeWorkshopStatus({ disabledAssetTypes: "map", message: 3 }).disabledAssetTypes.length, 0);

// R12: object or bare array, newest first.
const v = (version) => ({ version, changelog: "", createdAt: "x" });
assert.deepEqual(normalizeVersions({ versions: [v(1), v(3), v(2)] }).map((item) => item.version), [3, 2, 1]);
assert.deepEqual(normalizeVersions([v(1), v(2)]).map((item) => item.version), [2, 1]);
assert.deepEqual(normalizeVersions({}), []);
assert.deepEqual(normalizeVersions(null), []);

// Paging defaults.
assert.deepEqual(normalizeAssetList({ assets: [{ id: "a" }, { id: "b" }] }), { total: 2, page: 1, pageSize: 2, assets: [{ id: "a" }, { id: "b" }] });
assert.deepEqual(normalizeAssetList({ total: 9, page: 2, pageSize: 4, assets: [] }), { total: 9, page: 2, pageSize: 4, assets: [] });
assert.deepEqual(normalizeAssetList(undefined), { total: 0, page: 1, pageSize: 0, assets: [] });

// R14: rows whose asset was removed are dropped.
const subs = normalizeSubscriptions({ subscriptions: [{ asset: { id: "a" }, latestVersion: 2, hasUpdate: true }, { asset: null, latestVersion: 1, hasUpdate: false }] }, 3, 10);
assert.deepEqual(subs, { total: 1, page: 3, pageSize: 10, subscriptions: [{ asset: { id: "a" }, latestVersion: 2, hasUpdate: true }] });
assert.equal(normalizeSubscriptions({ total: 5, page: 1, pageSize: 24, subscriptions: [] }, 2, 10).total, 5);

// R24: the settings view needs asset moderation, nothing else.
assert.equal(viewAllowed("settings", true, true, false, true, true), false);
assert.equal(viewAllowed("settings", false, false, true, false, false), true);
assert.equal(viewAllowed("reports", true, false, false, false, false), true);
