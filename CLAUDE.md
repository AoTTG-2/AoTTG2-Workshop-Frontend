# AoTTG2 Workshop Frontend

Next.js 16 (App Router, React 18) site for the AoTTG2 Workshop at workshop.aottg2.com: discover/browse, asset pages, creator profiles, publishing with file uploads, dashboard, moderation. Talks to the Workshop Service (`/v1/workshop`) and the auth service; login is delegated to the main website.

## Adding features
New features go through the intent process in `intent/README.md`: `intent.md` → `spec.md` → `plan.md` (approved by a human) → build → verify. Use the `new-feature` skill. Bug fixes, small tweaks and chores skip it. Commit, branch and push as usual, only when asked.

## Commands
- Install: `npm ci` (`@aottg2/ui` is a GitHub dependency pinned by commit)
- Dev: `npm run dev` → http://localhost:3000 (needs Workshop API on :5011 and auth on :5010, or set `NEXT_PUBLIC_*` per `.env.example`)
- Lint: `npm run lint` → exit 0 (`no-console` warnings allowed)
- Typecheck: `npm run typecheck` → no output, exit 0
- Test: `npm test` → silent, exit 0. Plain `node:assert` scripts in `tests/` importing `.ts`; needs Node ≥ 22.18.
- Build: `npm run build` → ends with Next's route table
- `dev:prod-auth` uses POSIX env syntax: run it from Git Bash/WSL, not PowerShell.

## Verifying your work
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`: all exit 0.
- UI changes: run the dev server, open the changed page in a browser, screenshot it, and compare against the spec/mock; iterate (2–3 rounds is normal). Check the nearest neighboring flows too.
- Run all of the above before reporting any task complete, and paste the output. Then run the `verifier` subagent.
- If a test fails, fix the code, not the test.

## Architecture
- `src/app/`: routes. `page.tsx` is mostly a server component (metadata, `revalidate = 300`, server data loading) rendering a client `*-view.tsx`. `app-frame.tsx` composes QueryClient → `Aottg2Theme` → `AuthProvider` → `AppShell`.
- `src/features/{asset-detail,create-asset,moderation}/`: feature modules. `src/components/`: shared UI. `src/page/` and `src/App.tsx`: legacy Vite-era components still used by routes (not the Pages Router).
- `src/lib/config.ts`: base URLs from `NEXT_PUBLIC_*` (give bases without `/v1`; code appends it). `src/lib/api/workshop/*`: API client (`http.ts` has `workshopJson`, `jsonAuthInit`, error extraction).
- `src/auth/`: tokens in localStorage (`aottg2_access`/`aottg2_refresh`), `request()` and single-flight `refreshSession()`.
- Uploads: `uploads.ts` presign → XHR PUT/POST with progress → complete; payloads reference `uploadId`.
- State: TanStack Query v5 + React context for auth. UI: `@aottg2/ui`, Tailwind 3, lucide/react-icons. Dark mode is forced.

## Conventions
- `interface` over `type` for object shapes (lint error). Components PascalCase `.tsx`; route-local views kebab-case.
- Authenticated calls pass the token explicitly (`getAccessToken()`); API functions throw `Error` with a user-facing message; surface with `toast.error(msg, { description })`.
- Forms validate with zod (`features/create-asset/validation.ts`).
- English strings inline; no i18n.

## Policy skills
`workshop-frontend-rules` (auth/tokens, API calls, uploads, env, anything user-facing).

## Things Claude gets wrong
- Never call `/auth/refresh` directly; always `refreshSession()` (rotating refresh tokens break under parallel refresh: 50a44a7). Clear tokens only on a 401 from `/me`.
- `NEXT_PUBLIC_*` are baked in at build time; changing env needs a rebuild. `WORKSHOP_API_BASE_URL` falls back to localhost even in prod builds.
- Do not run `shadcn add` or create local copies of `@aottg2/ui` components.
- Do not edit `next-env.d.ts`, `package-lock.json` by hand, or `public/optimized/` (script output).
- `tsconfig.app.json` and the `index.html` Tailwind glob are Vite leftovers; ignore them.
- Imgur URLs that already have a size suffix are left unchanged by `thumbnailDisplayUrls`.
