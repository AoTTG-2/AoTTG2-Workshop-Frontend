# Plan: Workshop content v2, Frontend half (from intent.md and spec.md)

Status: approved
Approved by: gisketch, 2026-12-13 (approved in chat, recorded by Claude)

Scope: R20–R25. R1–R19 are the API contract this repo calls; the Service is built in parallel, so every API shape lives in `src/lib/api/workshop/*` and nowhere else.

## Contract assumptions (spec leaves these names open)
These are the field names the typed clients will use. They are written to the shared notes folder for the API session; if the Service picks different names, only the client files change.

| Area | Assumption |
|---|---|
| Errors | Error body `{ error, code? }`. The client throws `WorkshopApiError extends Error` carrying `status` and `code`, so the UI can tell `uploads_disabled` / `publishing_disabled` (503) and 429 apart. |
| Upload (R1) | `POST /uploads` → `{ uploadId, maxBytes, expiresAt }`; `PUT /uploads/{id}/content` (raw body, `Authorization: Bearer`) → `UploadSessionResponse` `{ uploadId, status, filename, sizeBytes, contentType, sha256?, etag?, expiresAt, completedAt }`. The reference sent in payloads is built from that response (`uploadId`, `filename`, `sizeBytes`, `contentType`). |
| Status (R8) | `GET /status` → `{ uploadsEnabled, publishingEnabled, disabledAssetTypes, message }`. |
| Settings (R8) | `GET/PUT /moderation/settings` → `{ uploadsEnabled, publishingEnabled, disabledAssetTypes, message, updatedByAccountId, updatedAt }`; PUT body is the first four fields. |
| Bulk hide (R9) | `PUT /moderation/users/{accountId}/hide-assets` and `/restore-assets` → `{ affected: number }` (UI tolerates any JSON). |
| List (R11) | `GET /assets?types=a,b,c` (comma list). `type=` is still sent for a single sub-type filter inside a section. |
| Asset (R12/R14) | `WorkshopAsset` gains optional `latestVersion?: number`, `latestVersionLabel?: string`, and `viewerSubscription?: { subscribed: boolean; lastSeenVersion?: number } \| null`. |
| Experience (R10/R11) | Payload `{ file, dependencies: [{ assetId, role, pinnedVersion? }] }`; the response adds `resolvedDependencies?: [{ assetId, role, pinnedVersion?, title, creatorName, assetSlug, type, version, status }]`. The UI falls back to the raw `dependencies` when `resolvedDependencies` is missing. |
| Versions (R12) | `GET /assets/{id}/versions` → `{ versions: [{ version, label?, changelog, createdAt }] }` (also accepts a bare array). `POST /assets/{id}/versions` body `{ payload, changelog, label? }` → `WorkshopAsset`. |
| Download (R13) | `POST /assets/{id}/download-url` body `{ uploadId?, version? }` (R4a: URLs point at `/v1/workshop/downloads/{token}`). A single-file asset returns today's `{ url, ... }`. An experience returns `{ files: [{ assetId, role, version, filename, url }] }` (role `experience` for its own file). The client normalises both to a `files[]` list. |
| Subscriptions (R14) | `PUT/DELETE /assets/{id}/subscribe` → `{ subscribed }`. `GET /me/subscriptions?page&pageSize` → `{ total, page, pageSize, subscriptions: [{ asset, latestVersion, lastSeenVersion, hasUpdate }] }`. |
| Notification (R15) | `type: "asset_updated"`, `metadataJson` `{ version, label }`, plus the existing asset fields. |
| Catalog (R16) | `GET /variants` gains optional `costumeBodyTypes?: { male: string[]; female: string[] }` (index → `UniformA\|UniformB\|CasualA\|CasualB`) and `humanPartCounts?: Record<string, number>`. The UI falls back to the spec's counts (Eye 68, Face 20, Glass 10, Back 8, Head 8, Hat 17) when absent. |
| Character set (R17) | Payload `{ file, skins?: [{ slot, skinAssetId }] }`. The `HumanCustomSet` JSON itself is in the uploaded file. |
| Requires (R18) | `skin_part` payload `requires?: { sex?, costume?, bodyType?, hair?, hat?, head?, back? }`; `sex` is `0` (male) or `1` (female), as in the game's `HumanSex` enum; `costume` is an index; the rest are catalog ids. `GET /assets/{id}/compatible` → `AssetListResponse`. |
| Install (R19) | `GET /assets/{id}/install` → the `HumanCustomSet` JSON object (Bearer optional). |
| Game formats (checked in `Aottg2-Unity`) | `HumanCustomSet`: `Sex` 0/1, colours are int `[r,g,b,a]` 0–255, `Preset` is a **bool** (so "empty" = `false`), Face/Glass ids `FaceNone`/`Face{n}`, `GlassNone`/`Glass{n}`. `PresetDefinition.Variants` is an **object** `{ "<name>": ["rule", ...] }` (`PresetDefinition.ReadVariants`), not the array of `{ Name, UIRules }` written in spec R10; the frontend validates the object form and the API session has been told. |

## Files that change
API layer
- `src/lib/api/workshop/http.ts`: `WorkshopApiError` (status, code), `isServiceDisabledError()`.
- `src/lib/api/workshop/uploads.ts`: proxied upload, download normalisation.
- `src/lib/api/workshop/types.ts`: `experience`, `character_set` types; payloads; version, subscription, dependency and status types.
- `src/lib/api/workshop/assets.ts`: `types=` param, versions, publish update, subscribe, compatible, install.
- `src/lib/api/workshop/status.ts` (new): `getWorkshopStatus`.
- `src/lib/api/workshop/moderation.ts`: settings get/put, hide/restore all user assets.
- `src/lib/api/workshop/dashboard.ts`: `listSubscriptions`.
- `src/lib/api/workshop.ts`: re-export `status`.

Logic (testable, no React)
- `src/lib/workshop/taxonomy.ts`: sections table (R11), labels for new types.
- `src/lib/workshop/sections.ts` (new): section lookup and list-query building.
- `src/lib/workshop/status.ts` (new): `uploadBlockReason(status, assetType)`, `publishBlockReason(status)`.
- `src/lib/workshop/experience.ts` (new): parse/validate `PresetDefinition` JSON, dependency checks, download-all normalisation.
- `src/lib/workshop/character.ts` (new): parse/validate `HumanCustomSet`, build from pickers, body type lookup, `requires` matching and validation.
- `src/lib/workshop/notifications.ts` (new): notification label/text including `asset_updated`.
- `tests/sections.test.mjs`, `tests/status.test.mjs`, `tests/experience.test.mjs`, `tests/character.test.mjs`, `tests/notifications.test.mjs`, `tests/uploads.test.mjs` (new).

UI
- `src/components/WorkshopStatusBanner.tsx` (new), `src/lib/workshop/useWorkshopStatus.ts` (new hook, TanStack Query, 30 s refetch); `src/App.tsx` (banner in `AppShell`, nav items for sections).
- `src/features/create-asset/components/WorkshopFileUploadControl.tsx`: disabled state with reason; 503 handling.
- `src/features/create-asset/CreateAsset.tsx`, `TypeStep.tsx`, `DataStep.tsx`, `types.ts`, `payload.ts`, `constants.ts`, `hydrateAsset.ts`, `ExperienceDataFields.tsx`: Modes naming, new kinds `experience` and `character_set`, publish disabled state, edit sends metadata only.
- `src/features/create-asset/components/ExperienceWizard.tsx` (new, R22), `DependencyPicker.tsx` (new).
- `src/features/create-asset/components/CharacterSetFields.tsx` (new, R25), `CharacterPartPreview.tsx` (new), `RequiresEditor.tsx` (new, R18/R25).
- `src/features/asset-detail/components/AssetDetailContent.tsx`, `AssetDetailHeader.tsx`, `AssetDetailSidebar.tsx`, `AssetSummary.tsx`: subscribe toggle, publish update, download-all, versions.
- `src/features/asset-detail/components/VersionHistory.tsx` (new), `PublishUpdateDialog.tsx` (new), `ExperienceDependencies.tsx` (new), `CompatibleAssets.tsx` (new), `CopyForGameButton.tsx` (new).
- `src/page/Dashboard.tsx`: "Updates" tab and `asset_updated` rendering.
- `src/features/moderation/ModerationShell.tsx`, `components/WorkshopSettingsPanel.tsx` (new), `components/UserModeration.tsx`: settings tab, hide/restore all.
- `src/app/{maps,modes,addons,characters}/page.tsx` (new), `src/app/experiences/page.tsx`, `src/app/skins/page.tsx`, `src/app/library/library-view.tsx`, `src/app/discover/discover-view.tsx`, `src/lib/workshop/discover.ts`, `src/lib/workshop/asset-groups.ts`, `src/app/sitemap.ts`: sections with server-side `types=`.

## Order of work
1. Typed API clients for every new endpoint and `WorkshopApiError` (R20–R25 foundation).
2. Proxied upload in `uploads.ts`: `POST /uploads` then XHR `PUT /uploads/{id}/content` with Bearer token and progress; on 401 call `refreshSession()` once and retry; remove presign/complete/S3 code; map 503 `uploads_disabled`, 400 and 413 to clear messages (R20).
3. Kill switch: `useWorkshopStatus`, site banner, disabled upload/publish controls with reason, 503 handling in create and update mutations; moderation "Workshop settings" panel (R8) and "Hide all assets"/"Restore all assets" with confirm dialog on the moderation user page (R24).
4. Sections: `SECTIONS` table in taxonomy; routes `/maps`, `/modes`, `/addons`, `/experiences` (now the `experience` type only), `/skins`, `/characters`; each loads one `listAssets({ types })` request on the server and in the client; remove `listAssetsByTypes` browser merging and the per-type fan-out in discover (R21).
5. Updates: "Publish update" dialog on owned assets (new file for file types, or JSON for experience/character, plus changelog and label) → `POST /assets/{id}/versions`; version history card; subscribe toggle; dashboard "Updates" tab from `/me/subscriptions` with "Update available" badges; `asset_updated` notification row text "v{version} {label}". The existing Edit flow sends metadata only (title, descriptions, media, tags) since R12 makes `PATCH` metadata-only; payload edits move to "Publish update" (R23).
6. Experience: new "Experience" type choice opens a wizard: step Map (pick existing map, or upload a new one with title), Mode (optional; pick or upload), Addons (optional, many), Experience JSON (upload; parsed client-side to show `Name`, `Category`, variants, and reject non-objects early), optional pin per dependency, then the usual Listing and Publish steps. On publish it creates any missing map/mode/addon assets first (reporting which step failed and keeping created ones so a retry does not duplicate), then the experience. Experience page: dependency list with links, type, version and pin badge, and "Download all" that requests the experience download and saves/copies every file URL (R22).
7. Character sets: type choice "Character"; data step with two tabs, "Upload JSON" (parse and validate `HumanCustomSet`, drop Patreon fields) and "Build" (sex, eye, face, glass, hair, costume, hat, head, back, boots, cape, logo, hood, colour pickers), a text preview of parts with body type; optional skin slots linked to skin parts. Characters section. Character page: compatible skins (`/compatible`), "Copy for game" (`/install` → clipboard + `.json` download). Skin part create/edit: `requires` editor; skin part page: compatible character sets (R25).
8. Verify: lint, typecheck, test, build; browser checks; `verifier` subagent.

## Risks
- **The Service is not ready.** Field names above are guesses where the spec is silent. Mitigation: all shapes in clients, tolerant parsing (optional fields, array-or-object), notes to the API session. UI that depends on missing endpoints shows its error/empty state rather than breaking the page.
- **Edit flow change (R12).** Today Edit PATCHes the payload too; after the Service ships, a payload in PATCH is either ignored or rejected. Sending metadata only before the Service ships means payload edits are unavailable until "Publish update" works against the new API. Accepted: both land together.
- **Experience wizard partial failure.** Creating several assets in sequence can fail midway (rate limit 429, kill switch). Created dependencies are kept in wizard state and reused on retry; the error toast names the failed step.
- **Removing per-type fan-out** breaks browse pages against an old Service that ignores `types=`: it would return all types. Accepted, since R11 ships with the Service.
- **Upload retry on 401** re-sends the body; files are ≤ 5 MB so that is fine.
- **Clipboard** may be blocked; "Copy for game" always also offers the `.json` download.
- Not taken: a 3D character preview (no Unity/WebGL assets here); a text/part-list preview instead.

## Proof
- R20: `tests/uploads.test.mjs` (request building, error mapping for 400/413/503); browser upload of a map file against the local Service showing progress and a completed reference, if the Service is up; `grep -r "presign" src` empty.
- R21: `tests/sections.test.mjs` (section → `types=` query, unknown sub-type dropped); screenshots of `/maps`, `/modes`, `/addons`, `/experiences`, `/skins`, `/characters`; network tab shows one `/assets?types=...` request per page load.
- R22: `tests/experience.test.mjs` (PresetDefinition validation, at-least-one-map and duplicate checks, download-all normalisation); screenshots of each wizard step and the experience page.
- R23: `tests/notifications.test.mjs` (`asset_updated` text); screenshots of the publish-update dialog, version history, subscribe toggle and dashboard Updates tab.
- R24: `tests/status.test.mjs` (block reasons for uploads off, publishing off, disabled type, 503 code mapping); screenshots of the banner and disabled controls (status mocked if the Service is not up), the settings panel and the hide-all dialog.
- R25: `tests/character.test.mjs` (HumanCustomSet validation, Patreon field stripping, builder output, body type lookup, `requires` matching/validation); screenshots of the create flow (both tabs), the character page with Copy for game, and the skin `requires` editor.
- All: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` exit 0; `verifier` subagent PASS.

## Deviations
Contract (changed while building, from the Service session and the updated spec.md):
- Experience `Variants` is an object `{ "Default": [rules] }` (the game's PresetDefinition format), not the array written in R10. `parseExperienceJson` accepts that.
- R4a (added to the spec during the build): downloads go through `/downloads/{token}` and responses no longer carry `objectKey`. `download-url` is called with `uploadId` (`objectKey` only for a legacy payload with no `uploadId`). The client never builds a storage URL; it only uses the `url` values the Service returns. URLs are requested per click and never cached. Files are fetched from the URL and saved locally. On a 404 (expired link) the client asks for new URLs once and retries (`shouldRetryDownload`, `matchFreshFile`). If the browser cannot fetch the URL at all, it falls back to opening the link. Copy Links always requests fresh links.
- Field names settled by the Service (spec "Contract details settled by the Service build", items 1–11) replace the planned guesses:
  - The asset has `version` and `viewerEngagement.subscribed`; there is no `latestVersion`, `latestVersionLabel` or `viewerSubscription`.
  - Experiences carry `dependencies[]` with `visible`; a dependency with `visible: false` shows as unavailable, and its download entry (`url: null`) is skipped.
  - `POST /versions` returns the version record (201), which the client folds into the asset (`assetWithVersion`). `GET /versions` returns `{ assetId, latestVersion, versions }`.
  - The catalog uses `partCounts` with lower-case keys. Settings return `forceUploadsDisabled`/`forcePublishingDisabled`, which the settings panel shows as a warning.
  - Payload references are `{ uploadId, filename, sizeBytes, contentType }`; responses carry no object key, so `key` is sent only for older payloads that already had one.
  - Bulk hide/restore returns `{ affected, skipped }`, and the toast shows both.
- R4a is built in the Service (spec items 1, 4, 12): every download `url` is `/v1/workshop/downloads/{token}`, which allows CORS from the workshop origins and exposes `Content-Disposition`, so the fetch-and-save path and the retry once on 404 apply. Link navigation remains only as the fallback for network failures.
- `PATCH /assets/{id}` rejects `payload` for map/mode/addon/experience/character_set, so editing those sends a metadata PATCH and, when the payload changed, `POST /versions` with a changelog (the description step asks for one). Experience and character set edits are metadata-only in the wizard; new files go through Publish Update on the asset page.

Behaviour:
- "Costume/Skin should set bodyType" is a warning (`requirementAdvice`), not a blocking error, so existing skins without it can still be saved.
- Discover shows Gameplay rows (map, mode, addon, experience) with one `types=` request each. `lib/workshop/asset-groups.ts` (client-side merging) was deleted.
- Nav: desktop shows a BROWSE dropdown of the six sections instead of six top-level links; mobile lists them all.
- Moderation user search covers every user when the search box has text; the reported-only list is used only when it is empty.

Files that differ from the plan:
- New, not listed: `lib/api/workshop/{errors,upload-reference,status}.ts`, `lib/workshop/{downloads,versions,notifications,useWorkshopStatus}.ts`, `features/create-asset/uploadConfig.ts`, `components/{NativeSelect,CharacterSetFields,CharacterPartPreview,RequiresEditor,ExperienceFields}.tsx`, `app/section-page.tsx` and the six section routes.
- Renamed: ExperienceWizard → `ExperienceFields` (a data step inside the existing wizard); DependencyPicker → `AssetPickerDialog`, generalized with `types`/`mine`; CopyForGameButton folded into `AssetDetailContent` (`copyCharacterForGame`).
- Extra test files: `tests/versions.test.mjs`, `tests/normalize.test.mjs`. Response normalisers moved into pure `lib/api/workshop/normalize.ts`, and edit helpers (`editNeedsVersion`, `metadataPatchFrom`, `isMetadataOnlyEditType`) into `lib/workshop/versions.ts`, so they can be tested.
- Listed but not changed: `features/create-asset/constants.ts` (the new types' labels and upload limits live in `uploadConfig.ts` and `taxonomy.ts`) and `asset-detail/components/AssetSummary.tsx` (the version tag went into `AssetDetailHeader`, and dependencies went into `ExperienceDependencies`).
- Changed but not listed: `app/home-view.tsx` and `app/discover/page.tsx` (section links and Gameplay row text), `create-asset/components/{DescriptionStep,ListingPreview,ReviewSummary}.tsx` (changelog field and summaries for the new kinds), `moderation/{permissions,types}.ts` (settings view), and `package.json` (test script only).
- Not covered by tests: the upload XHR request and its 401 retry (`uploads.ts`), and the download fetch with retry (the decision helpers are tested). These need a fake XHR/fetch, or a live API.
