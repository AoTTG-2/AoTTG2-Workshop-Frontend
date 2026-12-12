# Spec: Workshop content v2

From: intent.md
Status: accepted (agreed in chat 2026-12-13)
Skills applied: secure-workshop-api, ef-migrations (Service); workshop-frontend-rules (Frontend)

This spec is the contract between AoTTG2-Workshop-Service ("Service") and AoTTG2-Workshop-Frontend ("Frontend"). All paths are under `/v1/workshop` unless noted. Errors use the existing shape, `{ "error": "..." }`; a new optional `code` field is added where noted. Exact field names can be adjusted during planning, but whoever changes one must update this file and tell the other session.

## Requirements

### A. Proxied upload and verification
- **R1. No client-facing upload URLs.**
  - `POST /uploads` takes `{ assetType, filename, sizeBytes }` and returns `{ uploadId, maxBytes, expiresAt }`, with no URL. It keeps the current rules: creator name required, filename sanitized, quotas, a 1–10 minute TTL.
  - `PUT /uploads/{uploadId}/content` takes the raw file as the body. The Service checks it, writes it to S3 with its own credentials, marks the session completed, and returns the `UploadSessionResponse`.
  - `POST /uploads/presign`, `POST /uploads/complete` and the presigned PUT are removed.
- **R2. Server-side checks before storing.** A file that fails any check gets a 400 with a specific error and is never written to storage.
  - Byte length equals the declared `sizeBytes` and is no more than the per-type limit.
  - The extension is on the per-type allowlist:

    | Type | Extensions | Limit |
    |---|---|---|
    | map | `.txt` | 5 MB |
    | custom_logic | `.cl`, `.txt` | 1 MB |
    | addon | `.addon`, `.cl`, `.txt` | 1 MB (its own setting, not shared with custom_logic) |
    | experience | `.json` | 256 KB |
    | character_set | `.json` | 64 KB |

  - The content is valid UTF-8 text with no NUL bytes or other control characters, except tab, CR and LF.
  - **Map shape:** current MapScript files contain at least the `/// Options` and `/// Objects` section headers. Legacy-format maps are accepted when they match the game's legacy detection (copy that rule from `MapConverter.IsLegacy`).
  - **custom_logic and addon shape:** at least one top-level `class`, `component` or `extension` declaration. The files are not parsed.
  - **experience and character_set shape:** a valid JSON object matching R10 or R17.
- **R3.** The Service records the size, a SHA-256 hash and the ETag on the session. It sets the stored content type itself (`text/plain; charset=utf-8` or `application/json`) and ignores whatever the client sends.
- **R4. Request body limits.**
  - Per-endpoint limits are enforced: a `Content-Length` above the session's `maxBytes` is rejected before the body is read.
  - The Kestrel and endpoint limits are set to the largest type limit plus a small margin.
  - The `PublicServiceUrl` path and MinIO CORS are removed from the docker-compose setup. The bucket is never reachable by clients for uploads or downloads (see R4a).
- **R4a. Proxied downloads, so users never see the storage URL.**
  - `POST /assets/{id}/download-url` keeps all of today's access checks: visible asset, or the caller is the owner or a moderator, plus the payload reference and size/ETag match.
  - Instead of a presigned S3 GET, it returns a URL to the API: `GET /v1/workshop/downloads/{token}`.
  - The token is an HMAC-signed value made by the Service: asset id, upload id, version, expiry, and the caller's key hash. The signing key comes from config (`WorkshopDownloads__SigningKey`, required in Production). The token is valid for 5 minutes, at most 10, and is never stored in the database.
  - `GET /downloads/{token}` needs no auth header, so `window.location` and the future game client can use it.
  - It verifies the signature and expiry, re-checks that the asset is still downloadable and that the object's size and ETag still match, and then streams the object from S3 through the API.
  - Response headers: `Content-Type: text/plain; charset=utf-8` (or `application/json` for JSON types), `Content-Disposition: attachment; filename="<sanitized>"`, `X-Content-Type-Options: nosniff`, and `Cache-Control: private, no-store`.
  - A bad or expired token gets a 404 with no detail.
  - Download tracking happens in `download-url`, as today, not in the streaming endpoint.
  - The streaming endpoint is rate-limited per IP (default 60 per minute) in addition to the global `/v1` limiter.
  - No S3 URL, bucket name or object key appears in any API response. `ObjectKey` is removed from the public download contracts; uploads are referenced by `uploadId` only.
- **R5.** The existing binding rules stay. Payloads may only reference completed uploads owned by the asset owner, with matching type, key, filename, size and content type. Each upload can be consumed once, and the ETag must still match at download time.

### B. Kill switch and abuse controls
- **R6. Runtime settings, persisted and cached.**
  - Fields: `uploadsEnabled`, `publishingEnabled`, `disabledAssetTypes[]`, `message`, `updatedByAccountId`, `updatedAt`.
  - The Service caches them for at most 15 seconds, so a change takes effect within 15 seconds without a restart.
  - Environment overrides: `WorkshopFeatures__ForceUploadsDisabled` and `WorkshopFeatures__ForcePublishingDisabled`.
- **R7. Enforcement.**
  - When uploads are disabled, or the type is in `disabledAssetTypes`, `POST /uploads` and `PUT /uploads/{id}/content` return 503 with `code: "uploads_disabled"`.
  - When publishing is disabled, creating an asset, publishing a version and changing an asset's metadata return 503 with `code: "publishing_disabled"`.
  - Moderation actions (hide, restore, resolve reports) always keep working.
- **R8. Control endpoints.**
  - `GET /status` is public and returns `{ uploadsEnabled, publishingEnabled, disabledAssetTypes, message }`.
  - `GET /moderation/settings` and `PUT /moderation/settings` require `workshop.assets.moderate`. Every change writes an audit event.
- **R9. Abuse limits.**
  - Asset creation is limited per account, with configurable defaults of 10 per hour and 50 per day. Over the limit returns 429.
  - `PUT /moderation/users/{accountId}/hide-assets` and `PUT /moderation/users/{accountId}/restore-assets` hide or restore all of a user's assets. They require `workshop.assets.moderate` and are audited per asset.

### C. Sections, experiences, versions, subscriptions
- **R10. New `experience` asset type.**
  - Payload: `{ file: UploadedFileReference, dependencies: [{ assetId, role: "map"|"mode"|"addon", pinnedVersion?: int }] }`.
  - The file is experience JSON in the game's `PresetDefinition` shape: `Name` is a required string; `Category`, `SubCategory` and `Description` are optional strings; `UIRules` is a string array; `Variants` is an object mapping a variant name to a string array of rules (`{ "Default": ["rule", ...] }`, as `PresetDefinition.ReadVariants` reads it); `Extends` and `UISections` are optional.
  - Validation is structural (required keys and types). Rule strings are not parsed.
  - Every dependency must exist, be visible, and have the matching type (`map`, `custom_logic`, `addon`). Assets from other creators are allowed. The list has at least one map and no duplicates.
- **R11. Sections.**
  - The list and browse endpoints accept `types=a,b,c` and do the filtering on the server.
  - Section mapping:

    | Section | Types |
    |---|---|
    | Maps | `map` |
    | Modes | `custom_logic` |
    | Addons | `addon` |
    | Experiences | `experience` |
    | Skins | `skin_part`, `skin_set`, `shifter_skin_set`, `skybox_skin_set` |
    | Characters | `character_set`, `full_preset` |

  - Experience responses include their dependencies, each with resolved title, creator, type, version and visibility.
- **R12. Versions.**
  - New table `WorkshopAssetVersions`: asset id, version number (int, sequential from 1), optional label (≤ 32), changelog (≤ 2000), payload snapshot, created at.
  - Creating an asset makes v1. A migration backfills v1 for every existing asset.
  - `POST /assets/{id}/versions` takes `{ payload, changelog, label? }`. It is owner-only (or a moderator), and its uploads bind under the R5 rules.
  - `PATCH /assets/{id}` changes metadata only (title, description, media, tags) and does not create a version.
  - `GET /assets/{id}/versions` returns the history, newest first.
- **R13. Downloads by version.**
  - `POST /assets/{id}/download-url` accepts an optional `version` and defaults to the latest. Files of older versions stay downloadable and are never deleted when a new version is published.
  - For an experience, the endpoint returns proxied download URLs (R4a) for its own file and for each dependency, resolved to the latest version unless pinned. Each entry carries `{ assetId, role, version, filename, url }`.
  - Every `url` returned by any download endpoint is an R4a `/downloads/{token}` URL.
- **R14. Subscriptions.**
  - New table `WorkshopAssetSubscriptions`: account, asset, `lastSeenVersion`, created at.
  - A signed-in download auto-subscribes the user (owners are excluded).
  - `PUT /assets/{id}/subscribe` and `DELETE /assets/{id}/subscribe` turn it on and off.
  - `GET /me/subscriptions` returns each asset with `latestVersion`, `lastSeenVersion` and `hasUpdate`. Downloading a version updates `lastSeenVersion`.
- **R15. Update notifications.** Publishing a version creates an `asset_updated` notification for every subscriber except the author. The metadata is `{ version, label }`. Fan-out runs in batches, so a popular asset can't time out the request.

### D. Character sets and skin compatibility
- **R16. Catalog.** The human catalog gains the costume body-type map from the game's `CostumeInfo.json`: sex + costume index → `UniformA|UniformB|CasualA|CasualB`, plus the part counts (Eye 68, Face 20, Glass 10, Back 8, Head 8, Hat 17, plus the Costume and Hair lists). It is exposed through `GET /variants`.
- **R17. New `character_set` asset type.**
  - Payload: `{ file: UploadedFileReference }` holding `HumanCustomSet` JSON:
    - integers: `Sex`, `Eye`, `Costume`, `Boots`, `Cape`, `Logo`
    - boolean: `HoodUp`
    - strings: `Face`, `Glass`, `Hair`, `Hat`, `Head`, `Back`
    - colour arrays `[r,g,b,a]`
    - optional skin slots
  - Indices and IDs are checked against the R16 catalog, and colours must be in range.
  - Each skin slot is either an allowlisted URL (`.png`/`.jpg`/`.jpeg`, ≤ 200 characters, the existing host allowlist) or a `skinAssetId` dependency on a visible human `skin_part` with the matching slot.
  - Patreon-only effects (`HairEffect`, `BladeEffect` and their colours) are dropped. `Name`, `Preset` and `UniqueId` are ignored from the upload.
- **R18. Skin part requirements.**
  - `skin_part` gains an optional `requires` object: `{ sex?, costume?, bodyType?, hair?, hat?, head?, back? }`, each validated against the catalog. Costume and Skin slot textures should set `bodyType` or `costume`.
  - `GET /assets/{id}/compatible` returns the compatible character sets for a skin part, or the compatible skin parts for a character set, based on `requires`.
- **R19. Game-ready character JSON.**
  - `GET /assets/{id}/install` (character_set) returns a `HumanCustomSet` JSON that the game can paste or import.
  - Skin asset references are resolved to their URLs, `Preset` is empty, `UniqueId` is new, and `Name` is the asset title (≤ the game limit).
  - It counts as a download (R14).

### E. Frontend
- **R20.** Uploads go through R1 in `uploads.ts`: an XHR PUT to the API with the Bearer token and upload progress. The presign and S3 code is removed.
- **R21.** Navigation and browse pages have the R11 sections, with server-side type filtering and no merging of several requests in the browser.
- **R22. Experience publishing wizard.** Choose or upload a map, optionally a mode and addons, then upload the experience JSON. The wizard creates any missing assets, then the experience. The experience page renders it as its own thing: dependencies with links and versions, a "download all" button, and a pin indicator.
- **R23. Updates.**
  - "Publish update" on owned assets: new file(s), changelog and label.
  - A version history on the asset page.
  - A subscribe toggle.
  - An "updates" list on the dashboard (from `/me/subscriptions`).
  - `asset_updated` rendered in the notifications inbox.
- **R24. Kill switch in the UI.**
  - A site banner showing `/status` `message` whenever something is disabled.
  - Upload and publish controls are disabled, with the reason shown, when the relevant flag is off. A 503 with `code` is also handled.
  - A moderation "Workshop settings" panel (R8) and a "Hide all assets" action on the moderation user page (R9).
- **R25. Character sets in the UI.**
  - Create flow (upload JSON or build from catalog pickers) with a preview of parts.
  - A Characters section.
  - On a character page: compatible skins, and a "Copy for game" button using `/install` (copy to clipboard and download as `.json`).
  - On a skin part: a `requires` editor and a list of compatible character sets.

## Contract details settled by the Service build (2026-12-13)

The Service session pinned down these names and shapes where the requirements above left them open. Both sessions build against them.

1. **Upload content response.** `PUT /uploads/{id}/content` returns `UploadSessionResponse` `{ uploadId, status, expiresAt, completedAt, filename, sizeBytes, contentType, sha256 }`, with no object key (R4a). Payloads reference the upload as `{ uploadId, filename, sizeBytes, contentType }`. A `key`/`objectKey` is optional; if one is sent it must match the upload. Asset responses never include it. A Content-Length above `maxBytes` gets 413 before the body is read, and the body must be exactly `sizeBytes`. A failed check marks the session `rejected`; start a new session to retry.
2. **Experience `Variants`** is an object, as written in R10 above.
3. **Server-derived payload fields (read-only).** `character_set` payload: `{ file, skins?: [{ slot, skinAssetId }] }`; the server adds `payload.character` (normalized HumanCustomSet fields plus skin URLs). Experiences get `payload.experience` `{ name, category, subCategory, description }`. `dependencies[].assetId` is stored as the GUID, even when a publicId was sent.
4. **Download response.** `POST /assets/{id}/download-url` takes the body `{ version?, uploadId?, objectKey? }`, and the body is optional (`objectKey` is only for legacy payloads). The response is `{ method, url, expiresAt, engagement, version, files: [{ assetId, role, version, filename, url }] }`, with no `objectKey`. Every `url` is `…/v1/workshop/downloads/{token}`, on the request's origin or on `WorkshopDownloads__PublicBaseUrl` when it is set. `role` is `experience`, `map`, `mode` or `addon` for an experience bundle, and `file` for a single asset. `url` is null when a dependency is no longer visible. A missing `version` gets 404.
5. **Asset response.** `AssetResponse` adds `version` (int) and, for experiences only, `dependencies: [{ assetId, publicId, role, pinnedVersion, version, title, creatorName, assetSlug, type, visible }]`. `viewerEngagement` adds `subscribed` (bool).
6. **PATCH and versions.** `PATCH /assets/{id}` with a `payload` on map, custom_logic, addon, experience or character_set returns 400 and points to `POST /assets/{id}/versions`. Skin types still accept `payload` in PATCH and edit the current version in place. `POST /assets/{id}/versions` takes `{ payload, changelog, label? }` and returns 201 `{ version, label, changelog, createdAt, payload }`. `GET /assets/{id}/versions` returns `{ assetId, latestVersion, versions: [...] }`, newest first.
7. **Kill switch and bulk moderation.** A blocked write returns 503 `{ error, code }`, with code `uploads_disabled` or `publishing_disabled`. `GET/PUT /moderation/settings` returns `{ uploadsEnabled, publishingEnabled, disabledAssetTypes, message, updatedByAccountId, updatedAt, forceUploadsDisabled, forcePublishingDisabled }`. Bulk hide and restore return `{ affected, skipped }`.
8. **Subscriptions.** `PUT/DELETE /assets/{id}/subscribe` returns `{ assetId, subscribed, latestVersion, lastSeenVersion }`. Subscribing to your own asset gets 400. `GET /me/subscriptions?page&pageSize` returns `{ total, page, pageSize, subscriptions: [{ asset, latestVersion, lastSeenVersion, hasUpdate, subscribedAt }] }`.
9. **Lists.** `types=a,b` works on `GET /assets` and on `GET /creators/{name}/assets`; an unknown type gets 400.
10. **Catalog.** `GET /variants` adds `bodyTypes`, `costumeBodyTypes: { male[], female[] }` and `partCounts: { eye, face, glass, back, head, hat }`.
11. **Install.** `GET /assets/{id}/install?version=` returns the HumanCustomSet JSON with `Content-Type: application/json`. It counts as a download, and a non-owner caller with a token is subscribed.
12. **Proxied download stream (R4a).** `GET /downloads/{token}` needs no auth. A token issued to the owner or a moderator still works while the asset is hidden, as download-url allowed before; everyone else's token stops working once the asset is hidden. Deleted assets, changed objects and expired or invalid tokens all get a bare 404. CORS on this route uses the existing workshop origins and exposes `Content-Disposition`.

## Design
- **Service:**
  - New `Services/Uploads` flow: create session → `ReceiveAsync(session, Stream)` with a bounded buffer → `WorkshopFileValidator` per type → `IWorkshopUploadStorage.PutObjectAsync`.
  - New `WorkshopRuntimeSettingsService` (database row plus a cache of ≤ 15 seconds, plus environment overrides) checked by uploads and asset writes.
  - New entities `WorkshopRuntimeSettings`, `WorkshopAssetVersion` and `WorkshopAssetSubscription`, each added with an EF migration that includes the v1 backfill.
  - The asset type registry and validators are extended for `experience` and `character_set`.
- **Frontend:**
  - API clients in `src/lib/api/workshop/*` for status, settings, versions, subscriptions, install and compatible.
  - Sections in `taxonomy.ts`. Create-flow steps for experience and character_set. Updated asset detail components.

## How each constraint in the intent is met
| Constraint | How it is met | Requirement |
|---|---|---|
| No Unity changes, game formats respected | Files stay MapScript, `.cl`, PresetDefinition JSON and HumanCustomSet JSON; `/install` outputs the game's own format | R2, R10, R17, R19 |
| No auth-service change | Settings and bulk hide reuse `workshop.assets.moderate` | R8, R9 |
| `.cl` checks structural only | Shape check without parsing | R2 |
| Existing assets keep working | v1 backfill migration, legacy map acceptance | R2, R12 |
| Keep security rules | Binding, ETag and download access rules unchanged; skill updated for the proxied upload and download flow | R4, R4a, R5 |
| Users never see the bucket (security report) | Uploads and downloads both go through the API; no storage URLs in responses | R1, R4a |

## Open questions from the intent
- Whether an experience's subscribers get notified about dependency updates. **Carried forward**; default is no, only direct subscribers (R15).
- Creation limits. **Answered** with configurable defaults of 10 per hour and 50 per day (R9).

## Areas of concern
1. **Storage growth:** versions keep old files. A per-account total storage quota may be needed later. Owner: gisketch.
2. **Notification fan-out cost** for popular assets (R15 batching). Owner: Workshop API session.
3. **EF InMemory tests miss Postgres-only failures** (column lengths, JSON queries). Every new column gets a stored-value assertion, and query-heavy endpoints get a manual Postgres check. Owner: Workshop API session.
4. **Frontend is built against this contract before the Service ships.** The frontend uses typed clients matching this file. Any contract change is made here first, and both sessions are told. Owner: both sessions.
5. **Production reverse proxy body size** (not in these repos): the deploy needs `client_max_body_size` ≥ 6 MB on the workshop API route. Owner: gisketch (infra).
6. **Download bandwidth now goes through the API.** Files are at most 5 MB, but a popular asset multiplies that. Responses are streamed from S3, never fully buffered, and the per-IP limit applies. A CDN in front of `/downloads/` could be added later if bandwidth becomes a problem. Owner: Workshop API session / gisketch.
7. **New secret `WorkshopDownloads__SigningKey`**, which the deploy has to set. Owner: gisketch (infra).
