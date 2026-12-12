import assert from "node:assert/strict";
import { notificationLabel, notificationTitle, parseNotificationMetadata, versionText } from "../src/lib/workshop/notifications.ts";

const updated = { type: "asset_updated", assetTitle: "Forest Map", metadataJson: JSON.stringify({ version: 3, label: "Winter" }) };
assert.equal(notificationLabel("asset_updated"), "Update Available");
assert.equal(notificationTitle(updated), "Forest Map has a new version: v3 · Winter");
assert.equal(notificationTitle({ ...updated, metadataJson: JSON.stringify({ version: 4, label: null }) }), "Forest Map has a new version: v4");
assert.equal(notificationTitle({ type: "asset_updated", assetTitle: null, metadataJson: "not json" }), "An asset you downloaded has a new version");
assert.equal(notificationTitle({ type: "creator_followed", assetTitle: null, metadataJson: JSON.stringify({ displayName: "Ana" }) }), "Ana followed you");
assert.equal(notificationTitle({ type: "asset_commented", assetTitle: "X", metadataJson: "{}" }), "X");
assert.equal(notificationLabel("asset_commented"), "Asset Commented");
assert.deepEqual(parseNotificationMetadata("[1]"), {});
assert.deepEqual(parseNotificationMetadata(null), {});
assert.equal(versionText(2, "  "), "v2");
assert.equal(versionText(undefined, "beta"), "beta");
assert.equal(versionText(undefined, null), null);
