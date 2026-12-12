# Intent: Workshop content v2 (safe uploads, bundles and updates, kill switch, character sets)

Author: gisketch
Date: 2026-12-13
Status: accepted (agreed in chat 2026-12-13)

## Problem
The request, as received:
1. Verify files and proxy uploads through the server. Users should never be sent an arbitrary upload link.
2. Maps, modes and so on are lacking in the workshop. There should be a section for each, plus bundled sections. People upload maps with modes, or maps with modes plus an experience JSON (a file that describes which settings to show). We need a good way to bundle these together and render the bundle in the UI as its own thing. Users also need a way to post updates to their content, and downloaders need to be notified of updates.
3. We need a way to turn off uploads quickly in case of a hacker or spammer.
4. Skin sets don't say when a custom character part is needed for them to work, so there is still no direct way to just load the content in the game. Recommendation: expand skins to include character-set JSONs and let users upload bundles that take character-set parts as a dependency. A user should be able to pull a character with a skin in one click.

Today, the browser gets a presigned S3 PUT URL and the server never reads file contents. Maps, modes and addons are single-file assets with no versions, dependencies or update notifications. "Experience" exists only as a frontend grouping. There is no kill switch, and options are read only at startup. Skins are texture URLs that don't record which body mesh they fit, and the game's `HumanCustomSet` character format isn't used.

## Proposed outcome
- Every upload goes through the Workshop API, which checks the file and writes it to storage itself.
- The Workshop has sections for Maps, Modes, Addons, Experiences (bundles), Skins and Characters.
- An experience bundles its own experience JSON with references to map, mode and addon assets.
- Assets have versions with changelogs. Downloaders are subscribed and get notified when a new version is published.
- Moderators can turn off uploads or publishing in seconds, with no redeploy.
- Character sets are assets. Skins declare which character parts they need, and a character set plus its skins can be fetched as one game-ready JSON.

## Affected users and systems
- Users: creators (publishing, updating), players (browsing, downloading, getting update notifications), moderators (kill switch, bulk hide).
- Systems:
  - AoTTG2-Workshop-Service (API, database, S3)
  - AoTTG2-Workshop-Frontend
  - Not in this round: the Unity game and the auth service.

## Constraints
- No Unity changes this round. Formats must still match what the game reads: MapScript `.txt`, `.cl` files, the `PresetDefinition` experience JSON, and the `HumanCustomSet` JSON.
- No auth-service change. Use existing permissions (`workshop.assets.moderate`).
- `.cl` and addon checks are structural only: file type, size, UTF-8 text, no binary data, basic shape. No server-side parsing of custom logic.
- Existing assets keep working and become version 1.
- Keep the current security rules (`secure-workshop-api` skill), updated to fit the proxied upload flow.

## Open questions
1. Should an experience's subscribers also be notified when a dependency it doesn't pin gets updated? Owner: gisketch. Default: no, only direct subscribers.
2. What are the final per-account asset-creation limits? Owner: gisketch. Default: 10 per hour, 50 per day, configurable.
