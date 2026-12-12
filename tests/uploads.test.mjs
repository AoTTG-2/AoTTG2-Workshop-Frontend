import assert from "node:assert/strict";
import { referenceFromUploadSession } from "../src/lib/api/workshop/upload-reference.ts";

const file = { name: "local.txt", size: 12 };
// R20: the reference is built from the Service's stored session.
assert.deepEqual(referenceFromUploadSession({ uploadId: "u1", status: "completed", objectKey: "uploads/u1/forest.txt", filename: "forest.txt", sizeBytes: 11, contentType: "text/plain; charset=utf-8", expiresAt: "x" }, file), {
  uploadId: "u1", key: "uploads/u1/forest.txt", objectKey: "uploads/u1/forest.txt", filename: "forest.txt", sizeBytes: 11, contentType: "text/plain; charset=utf-8",
});
// Missing optional fields fall back to the local file.
assert.deepEqual(referenceFromUploadSession({ uploadId: "u2", status: "Completed", objectKey: "k", expiresAt: "x" }, file), {
  uploadId: "u2", key: "k", objectKey: "k", filename: "local.txt", sizeBytes: 12, contentType: "text/plain; charset=utf-8",
});
// R4a: the Service no longer returns objectKey; uploadId alone is the reference.
assert.deepEqual(referenceFromUploadSession({ uploadId: "u4", status: "completed", filename: "a.txt", sizeBytes: 3, contentType: "text/plain", expiresAt: "x" }, file), {
  uploadId: "u4", filename: "a.txt", sizeBytes: 3, contentType: "text/plain",
});
// Never reference an upload that did not complete (workshop-frontend-rules 4).
assert.throws(() => referenceFromUploadSession({ uploadId: "u3", status: "pending", objectKey: "k", expiresAt: "x" }, file), /did not complete/);
assert.throws(() => referenceFromUploadSession({ uploadId: "", status: "completed", objectKey: "k", expiresAt: "x" }, file), /did not complete/);
