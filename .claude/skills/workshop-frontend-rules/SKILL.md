---
name: workshop-frontend-rules
description: Use when changing auth/token handling, any API call to the Workshop or auth service, the upload/publish flow, environment configuration, or any user-facing page or component in the Workshop frontend — and when reviewing such changes.
---

# Workshop frontend rules

Apply all of these; name this skill under `Skills applied:` in spec.md.

1. **Tokens**: only `src/auth/` reads or writes tokens. Refresh only via `refreshSession()` (single-flight). Clear the session only when `/me` returns 401, never on network errors or 5xx.
2. **API calls**: go through `src/lib/api/workshop/*` (`workshopJson`, `workshopApiJson`, `jsonAuthInit`) or `src/auth/api.ts`. No ad-hoc `fetch` to service URLs from components. Base URLs come from `src/lib/config.ts` only.
3. **Errors**: API functions throw `Error` with a user-facing message; UI shows `toast.error(msg, { description })` and keeps the user's input. Every query has loading, error and empty states.
4. **Uploads**: presign → upload → complete must stay in that order with progress and a clear failure message; never send a payload referencing an upload that did not complete.
5. **Env**: `NEXT_PUBLIC_*` values are public and baked at build time — never put secrets there. New variables go in `.env.example`, `src/lib/config.ts`, and the Dockerfile/CI build args.
6. **Content safety**: render user text as text; markdown via `react-markdown` without raw HTML; external links through `ExternalLinkGuard`; login `next` redirects stay on allowed origins.
7. **Accessibility**: new interactive elements are real buttons/links/labels with keyboard support (see 2fbe01b's file drop zone).
8. **SEO**: public pages keep `metadata`, canonical URLs via `src/lib/seo.ts`, and sitemap entries.

Logic with branches (URL building, pagination, validation, payload mapping) gets a `tests/*.test.mjs` case; UI changes get checked in the browser with a screenshot.
