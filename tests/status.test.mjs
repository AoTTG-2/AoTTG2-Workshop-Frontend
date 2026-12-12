import assert from "node:assert/strict";
import { publishBlockReason, serviceDisabledMessage, statusBannerText, uploadBlockReason } from "../src/lib/workshop/status.ts";
import { apiErrorFromBody, parseErrorText, serviceDisabledCode, WorkshopApiError, isRateLimited } from "../src/lib/api/workshop/errors.ts";

const allOn = { uploadsEnabled: true, publishingEnabled: true, disabledAssetTypes: [], message: null };

// Nothing disabled: no banner, nothing blocked.
assert.equal(statusBannerText(allOn), null);
assert.equal(uploadBlockReason(allOn, "map"), null);
assert.equal(publishBlockReason(allOn, "map"), null);
assert.equal(statusBannerText(null), null);
assert.equal(uploadBlockReason(undefined, "map"), null);

// Uploads off: uploads blocked for every type, publishing still allowed, message appended.
const uploadsOff = { ...allOn, uploadsEnabled: false, message: "Spam wave, back soon." };
assert.equal(uploadBlockReason(uploadsOff, "map"), "Uploads are turned off right now. Spam wave, back soon.");
assert.equal(publishBlockReason(uploadsOff, "map"), null);
assert.equal(statusBannerText(uploadsOff), "Uploads are turned off. Spam wave, back soon.");

// Publishing off.
const publishOff = { ...allOn, publishingEnabled: false };
assert.equal(publishBlockReason(publishOff), "Publishing is turned off right now.");
assert.equal(uploadBlockReason(publishOff, "map"), null);

// Both off.
assert.equal(statusBannerText({ ...allOn, uploadsEnabled: false, publishingEnabled: false }), "Uploads and publishing are turned off.");
assert.equal(statusBannerText(publishOff), "Publishing is turned off.");

// One type disabled: only that type is blocked.
const mapsOff = { ...allOn, disabledAssetTypes: ["map"] };
assert.equal(uploadBlockReason(mapsOff, "map"), "Map uploads are turned off right now.");
assert.equal(uploadBlockReason(mapsOff, "custom_logic"), null);
assert.equal(publishBlockReason(mapsOff, "map"), "Publishing maps is turned off right now.");
assert.equal(statusBannerText(mapsOff), "Turned off for: Map.");

// 503 codes (R7).
const disabled = apiErrorFromBody({ error: "Uploads are disabled.", code: "uploads_disabled" }, 503);
assert.ok(disabled instanceof WorkshopApiError);
assert.equal(disabled.message, "Uploads are disabled.");
assert.equal(serviceDisabledCode(disabled), "uploads_disabled");
assert.equal(serviceDisabledCode(apiErrorFromBody({ code: "publishing_disabled" }, 503)), "publishing_disabled");
assert.equal(serviceDisabledCode(apiErrorFromBody({ code: "uploads_disabled" }, 400)), null);
assert.equal(serviceDisabledCode(new Error("x")), null);
assert.equal(serviceDisabledMessage("publishing_disabled"), "Publishing is turned off right now. Try again later.");
assert.equal(serviceDisabledMessage("other"), null);
assert.equal(apiErrorFromBody({}, 503).message, "This Workshop feature is turned off right now. Try again later.");
assert.ok(isRateLimited(apiErrorFromBody({}, 429)));

// XHR bodies: JSON, plain text, HTML, empty.
assert.deepEqual(parseErrorText('{"error":"File is not valid UTF-8."}'), { error: "File is not valid UTF-8." });
assert.deepEqual(parseErrorText("Payload Too Large"), { error: "Payload Too Large" });
assert.deepEqual(parseErrorText("<html>413</html>"), {});
assert.deepEqual(parseErrorText(""), {});
assert.equal(apiErrorFromBody(parseErrorText(""), 413).message, "This file is too large.");
assert.equal(apiErrorFromBody({ errors: { file: ["Missing /// Objects section."] } }, 400).message, "Missing /// Objects section.");
