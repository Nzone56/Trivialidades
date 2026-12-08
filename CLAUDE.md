@AGENTS.md

# Project Rules: Trivialidades

This document is the source of truth for AI instructions and developer standards for Trivialidades, a music trivia app: an owner creates and customizes trivias (with audio and images), publishes them, and anyone can open a published trivia and play it.

> **Status:** the general rules below are inherited from the owner's other projects. Sections marked **TBD** are filled in during planning, once the domain (trivia model, player flow, media handling) is decided.

## 1. Core Tech Stack

- **Framework:** Next.js 16 (App Router, `cacheComponents: true`). Read the relevant guide in `node_modules/next/dist/docs/` before using any Next API. Many APIs changed (e.g. `proxy.ts` replaces `middleware.ts`, and caching uses `'use cache'`).
- **Language:** TypeScript (Strict)
- **Styling:** Tailwind CSS v4 (Mobile-first) via `@tailwindcss/postcss` (`postcss.config.mjs`). Do not use the scaffold's `@tailwindcss/turbopack` loader: in a previous project it broke CSS hot reload and `next dev` kept serving stale CSS.
- **Components:** shadcn/ui (Radix UI)
- **Animation:** GSAP + `@gsap/react` (`useGSAP`), imported only from `@/shared/lib/gsap`, for entrance, scroll and sequenced motion. Looping decorative motion is pure CSS so shared visual components stay server-compatible.
- **Icons:** Lucide React
- **Validation:** Zod + React Hook Form
- **Database:** Turso Free (libSQL/SQLite, 5 GB, its own account) through `@libsql/client` and Drizzle ORM. Not Supabase: the owner's Supabase free quota is reserved for another project. A daily Vercel cron touches the database so an idle free database is never archived. Locally, `DATABASE_URL=file:local.db` needs no account.
- **Auth:** Better Auth (Drizzle adapter): admin email + password now, Google and anonymous guests for players (#7).
- **Media storage:** audio clips and images live in Turso too (`media_objects` table), served by the `/media/[...path]` Route Handler with a year-long immutable cache. Owner decision 2026-12-06 (#3): no R2 for now. Bytes are reached only through `features/media/server/storage.ts` (plus `mediaUrl` in `features/media/lib/paths.ts`), so moving to an object store such as R2 later rewrites those two places only.
- **Hosting:** Vercel Hobby on the free `*.vercel.app` subdomain (owner decision 2026-12-08, #10). Vercel's Git integration deploys `main` to production; `vercel.json`'s `ignoreCommand` skips every other branch (no previews: CI builds each PR). Production env vars live only in Vercel (Production scope). Setup and per-release steps: `docs/deploy.md`.
- **Testing:** Vitest + React Testing Library (jsdom by default, `// @vitest-environment node` for server modules, globals). No `@vitejs/plugin-react`: Vite's oxc transform handles TSX. Lint rules for tests come from `@vitest/eslint-plugin` (the old `eslint-plugin-vitest` doesn't support ESLint 10), which is why TypeScript is pinned to `~6.0` (typescript-eslint supports up to 6.0).

## 2. Architectural Guidelines

- **Server-First:** Default to React Server Components (RSC). Use `'use client'` only for interactivity (forms, the trivia builder, the audio player, the play screen, anything DOM-bound).
- **Data Fetching:** The database is reached only from `server-only` modules (`shared/lib/db`, `features/*/server`). Public reads are cached functions using `'use cache'` + `cacheTag(...)` + `cacheLife(...)`; they never read cookies or headers, and they filter to published rows themselves (there is no RLS to do it for them). Owner reads are dynamic and resolve the admin first. Never load initial data from a client `useEffect`.
- **Mutations:** Writes go through Server Actions in `features/<feature>/server/actions.ts`. Every action:
  1. Validates its input with the same Zod schema the form uses.
  2. Re-verifies the user and their permission on the server (never trust the client).
  3. Writes only rows that user may write (the action is the authorization layer: SQLite has no RLS).
  4. Calls `updateTag(FEATURE_CACHE_TAG)` so the change shows immediately.

  Route Handlers are only for non-UI endpoints (crons, beacons, webhooks).

- **Project Structure:**
  - `src/app`: routes, layouts, Route Handlers. `(site)` for public pages, a separate group for the owner's panel. Public URL segments are Spanish; code identifiers and feature folders stay in English.
  - `src/features/<feature>`: feature-scoped modules (**TBD** list).
    - `components/`: mostly JSX. Sub-components inline only when tightly coupled to layout.
    - `hooks/`: every `use*` hook.
    - `lib/`: pure helpers (formatters, predicates, derivations, scoring).
    - `server/`: cached queries (`queries.ts`) and Server Actions (`actions.ts`), with `import 'server-only'`. Cache tags are exported here (e.g. `TRIVIAS_CACHE_TAG`).
    - `types/`: feature-specific interfaces and Zod schemas.
    - `animations/`: GSAP timeline factories. Optional. Each file exports pure functions that take DOM targets and return a timeline. Components own the refs and the `useGSAP` call, and skip the animation when `prefers-reduced-motion: reduce` matches.
    - `copy.ts`: the feature's user-facing Spanish strings.
  - `src/shared`: cross-feature primitives. `shared/components/ui` holds the shadcn base components (generated with `npx shadcn add`, do not edit). `shared/components` holds other cross-feature components. `shared/providers` holds context providers. `shared/lib` holds `cn()`, formatters, `db/` (the libSQL client, Drizzle schema and `env`) and `auth/` (the Better Auth instance).
  - Import aliases: `@/*` → `src/*`, `@features/*`, `@shared/*`. ESLint enforces `import/order`, so run `npx eslint --fix` instead of reordering imports by hand.
  - `drizzle/`: SQL migrations generated by `npm run db:generate` from the Drizzle schema, applied with `npm run db:migrate`. Never change the schema from the Turso dashboard or shell only.

### 2.1 Feature Patterns

Apply these to every feature unless there is a specific reason not to.

- **Pure helpers in `lib/`.** Any function that works without its component (formatter, predicate, derivation) goes there, even a one-liner if it's shared or names a non-obvious operation.
- **Custom hooks in `hooks/`.** Non-trivial `useEffect` / `useMemo` chains become named hooks. Hooks that return a `[value, setValue]` tuple (like `useState`) read best at call sites.
- **Single-responsibility components.** A file holds JSX, its props, and only the sub-components that lose meaning when split out.
- **Pure UI-state derivation.** Helpers return raw booleans (`isAnswered`, `isTimeUp`). Callers decide the badge, icon, or text. The lib knows nothing about rendering.
- **Variant prop, not duplicate components.** Mobile and desktop versions of the same control take a `variant` prop. One source of truth.
- **URL-driven UI state.** Filters, the active tab and shareable view state live in the URL. Read with `useSearchParams`, write with `router.replace(qs, { scroll: false })`.
- **State is data.** Anything editable (a trivia being built, a game in progress) has a serializable source-of-truth object; reducers and transforms are pure functions in `lib/` so they can be tested. The UI only renders it.
- **Skeletons mirror real layout 1:1.** Same containers, widths, and `min-h`, to avoid layout shift.
- **CSS variables for layout offsets.** Sticky stacks compose into one variable in `globals.css`, used via `top-(--var)` / `scroll-mt-(--var)`.

## 3. Data & Security

- **No database access from the browser.** The browser never holds a database URL or token. Every read and write goes through a `server-only` module, so the server code is the whole authorization layer: there is no RLS behind it.
- **Visibility rules live in one place per feature.** Public queries filter to published rows (`status = 'published'`, including through the parent row, so questions of a draft never leak). Content writes are admin-only. Players (Google or anonymous guests) write only their own plays and answers, through Server Actions that validate them.
- **Admin check:** the admin is the user whose `user.role = 'admin'`. The column is a Better Auth additional field with `input: false`, so no sign-up or profile update can set it; only the seed script (`npm run db:seed-admin`) does.
- **Auth on the server:** authorization uses `auth.api.getSession({ headers })` with the cookie cache off, so every check hits the `session` table and a revoked session fails at once. Resolve the admin with `requireAdmin()` / `getAdmin()` (`features/admin/server/auth.ts`) in the panel layout's gate, in every protected query and in every Server Action. `proxy.ts` only checks that a session cookie exists; it is not the authorization layer.
- **Session cookies:** `HttpOnly`, `Secure` in production, `SameSite=Strict`, scoped as narrowly as the routes allow. Sign-in is a Server Action (so cookies can be HttpOnly) with one generic error for every failure, throttled per visitor. Sign-out revokes every session of the user.
- **Player sessions (#7):** admin and players share one Better Auth session cookie, so its path is `/`: it must reach `/admin`, the play routes and `/api/auth/callback/google`. It stays `SameSite=Strict`; only the 5-minute signed OAuth `state` cookie is `Lax`, so it survives Google's cross-site redirect. Because a Strict cookie isn't sent at the end of that redirect chain, Google returns to `/ingresar/continuar`, which navigates on (same-site) to the destination. The only Better Auth HTTP route is `GET /api/auth/callback/google`; guest sign-in, renaming and Google start are throttled/validated Server Actions in `features/players/server/actions.ts`. Guests link Google with `linkSocial` (same user id); sign-in never links by email (`disableImplicitLinking`), and `shared/lib/auth/hooks.ts` refuses any non-password account on the admin. A player session never passes `getAdmin()` (`role` stays `player`). Google is on only when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are both set.
- **Secrets:** `DATABASE_AUTH_TOKEN` and `BETTER_AUTH_SECRET` are read only in `server-only` modules and never get a `NEXT_PUBLIC_` prefix. Throttle keys store an HMAC-SHA256 of the IP (IPv6 by its /64) keyed by `BETTER_AUTH_SECRET`, never the IP or a plain hash; sessions don't record IPs (`disableIpTracking`). Admin sign-in has a per-visitor limit and a global cap.
- **Security headers** live in `next.config.ts` (frame-ancestors/X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, HSTS, `poweredByHeader: false`).
- **Storage:** uploads go through the admin-only `uploadMedia` Server Action (images ≤ 3 MB, MP3 clips ≤ 2 MB, effect sounds ≤ 512 KB and 0.1–10 s, under the 4 MB Server Action body limit and Vercel's 4.5 MB cap). It enforces MIME type and size with the shared Zod schema, checks the file's real content (magic bytes) against the declared type, and stores it under a random path. Images are resized/converted to WebP in the browser before upload (no paid transformations); audio is cut and encoded to MP3 in the browser. A quota guard refuses uploads past 80% of `MEDIA_STORAGE_BUDGET_BYTES` (default 5 GB, Turso Free). `/media/*` responses carry `Content-Security-Policy: default-src 'none'; sandbox`. Media URLs refuse query strings (one CDN cache key per file) and are cached a year, so deleting a file removes it from storage but not from caches: anyone who already has the URL can still load it. The 4 MB body limit applies to every Server Action, public ones included (Next has no per-action limit); accepted, bounded by Vercel's 4.5 MB cap.

## 4. Domain Logic — **TBD**

The full plan (customization list, screens, data model, phases) is `docs/plan.md`. Rules settled so far:

- **Play mode:** solo and asynchronous. Anyone with the link plays a published trivia at their own pace. No live/hosted mode.
- **Creators:** one admin account. **Players:** Google sign-in or a guest nickname (remembered in `localStorage`).
- **Questions:** multiple choice only (for now). The correct option lives in its own `correct_options` table, read only by the scoring module, and never reaches the browser before the player answers. **Scoring is server-side**, with server timestamps.
- **Audio:** the admin uploads music; only a short clip (~24 s) is stored, cut in the browser. No YouTube/Spotify embeds.
- **Leaderboard:** one per trivia, shown at the end of a play. Players may replay, but only their first completed play is ranked (`plays.is_ranked`).
- **Guests** are Better Auth anonymous users, so linking Google later keeps their plays. **Audio clips** default to 24 s (5–45 s allowed).
- **Customization is data:** a trivia's `theme`, `intro` and `settings` are JSON validated by one shared Zod schema, applied by the player as CSS variables.

## 5. Locale

- **Spanish only (es-CO).** All UI copy is Spanish, kept in each feature's `copy.ts` so i18n can be added later without hunting strings. Copy should be idiomatic and concise, with verb-first CTAs, not literal translations.

## 6. Design & UI Standards

- **Visual identity — TBD.** If an `assets/inspiration/` folder is added, look at every image in it before building any new component or screen; the new work must belong to that visual world.
- **Reusable visual assets.** Any distinctive visual element is a generic, reusable component in `src/shared/components/brand/` (one folder per kind of asset), never one-off markup in a page. Kit components take content through `children`/props, never contain feature copy, use `cva` for variants, spread `...props`, merge `className` with `cn()`, have no hooks or `"use client"` (server-compatible), and are `aria-hidden` when decorative. Reuse before you build; extend with a variant instead of copying.
- **Mobile-first is the priority.** Design and build every screen for a ~375px viewport first. Desktop is a progressive enhancement (`sm:`/`md:`/`lg:` add layout, never the base). Check every screen at 375, 768 and 1024+ px, with no sideways scroll and no squeezed fields. Rows that put many controls on one line go side by side only from `lg:`. Grids of truncated text use `grid-cols-1` (`minmax(0, 1fr)`).
- **Theme:** components use the semantic shadcn tokens (`background`, `card`, `primary`, `secondary`, `accent`, `muted`, `border`), mapped to the brand palette in `globals.css`. Brand colors change only in their `--brand-*` variables.
- **Contrast:** WCAG AA, measured. Re-measure whenever a color token changes.
- **Every clickable thing shows a pointer and animates on hover.** `cursor: pointer` is set globally in `globals.css` (base layer); disabled controls get `cursor: not-allowed`. Custom clickable elements add `cursor-pointer` and a proper role. A click target with no hover feedback is a bug. Don't put `transition-all` next to a hover utility that sets its own timing.
- **Radius hierarchy:** a child surface always uses a smaller radius than its parent (`rounded-xl` top-level surfaces → `rounded-lg` nested containers → `rounded-md` form controls → `rounded-xs` icon-scale objects; `rounded-full` for avatars and dots).
- **Hover surfaces:** use `bg-muted` at full opacity. Never opacity overlays (`hover:bg-muted/40`).
- **Scrolling stays native.** No JS scroll libraries, scroll hijacking, or `wheel`/`scroll` listeners that take over scrolling.
- **Motion:** every animation falls back to its final state under `prefers-reduced-motion: reduce`. Looping ambient motion is CSS (`motion-safe:animate-*`); entrance and sequenced motion is GSAP factories in `features/<feature>/animations/`.
- **Responsiveness:** touch targets are at least 44px.
- **States:** always implement Suspense loading, skeletons, empty states, and error boundaries for data-driven screens.
- **Feedback:** use `sonner` for save confirmations and errors.

## 7. SEO

- Every public route exports `metadata` / `generateMetadata` with a Spanish title, description, and OG image (link previews on WhatsApp/Instagram matter).
- Provide `sitemap.ts` and `robots.ts`. The owner's panel is `noindex`, disallowed, and never in the sitemap.
- `dangerouslySetInnerHTML` only for JSON-LD, through a serializer that escapes `<`.

## 8. Coding Standards

- **TypeScript:** no `any`. Use `unknown` only at trust boundaries (form input, JSON, auth/database errors), and narrow it right away with Zod. DB types come from the Drizzle schema (`$inferSelect` / `$inferInsert`); derive domain types from them.
- **Naming:**
  - Components: PascalCase (`TriviaCard.tsx`)
  - Hooks: camelCase (`useAudioPlayer.ts`)
  - Server Actions: `server/actions.ts` within feature folders
- **Tailwind:** avoid arbitrary values. Use the theme's spacing and color tokens. Use `bg-linear-to-r`, not `bg-gradient-to-r`.
- **Performance:** use `useMemo` and `useCallback` for expensive calculations. Use `next/image` with pre-sized assets.
- **Accessibility:** all interactive elements are keyboard navigable and have proper ARIA labels. Media controls are keyboard-operable and labeled.
- **Formatting:** Prettier (`semi`, double quotes, `printWidth: 170`, `trailingComma: "es5"`, `endOfLine: "lf"`).

## 9. Testing & CI

- **Test the core, not everything.** There is no coverage threshold (owner decision, 2026-12-06). Tests are required, in the same change, for core logic: `lib/` helpers (scoring, derivations, reducers), Zod schemas, `server/` modules (Server Actions, auth checks, throttles, queries with visibility rules) and Route Handlers. Their branches that guard security or scoring each get a test. UI components, pages, layouts and config get a test only when they hold behavior worth guarding (a form's error state, a gate); presentational markup needs none.
- **Coverage is a report, not a gate.** `npm run test:coverage` prints it so gaps in core modules are visible; read it for the files you touched.
- **Design code for testability.** Keep logic in pure `lib/` functions and animation factories that take explicit inputs, and read browser APIs (media, `matchMedia`, storage) through small helpers that tests can stub with `vi.stubGlobal`.
- **What tests assert:** behavior and accessibility (roles, names, attributes, rendered content, called-with) over implementation details. Mock module boundaries (`vi.mock`) for side effects, and test factories separately.
- **Scripts.** `npm run test` runs the whole suite once. `npm run test:coverage` runs it with a coverage report (CI uses this one). `npm run test:affected` (`vitest run --since-last-run`) runs only tests that loaded a file modified since their last run, plus any that failed last time.
- **After each individual code change:** run `npm run test:affected` and fix every failure before moving on. Never skip a test or weaken an assertion to make it pass.
- **Run the full suite instead** when finishing a feature; when changing shared utilities, auth, providers, the database client, the database schema, test infrastructure or dependencies; and whenever you are unsure the affected selection is complete. `test:affected` misses files no test loaded last time and config/setup changes.
- **Before calling a significant task done:** run the full suite with coverage and check the core modules you touched are covered, then typecheck and lint. Report exactly which commands ran. Never say the full suite passed when only `test:affected` ran.
- **CI pipeline** (`.github/workflows/ci.yml`, on every PR and on push to `develop`/`main`) runs `npm ci` → `format:check` → `lint` → `typecheck` (`next typegen && tsc`) → `test:coverage` → `build`. Run the same steps locally before pushing:

  ```bash
  npm run format:check && npm run lint && npm run typecheck && npm run test:coverage && npm run build
  ```

## 10. Git & Workflow

- **Branches:** `main` is production and only receives releases. `develop` is the integration branch where all work lands. Work happens on short-lived branches cut from `develop`: `feat/TRV-<ISSUE>-slug`, `fix/TRV-<ISSUE>-slug`, `chore/…`. Include the issue key so `open-pr` can link it.
- **PRs:** open them into `develop` with the `/open-pr` skill. It runs the local CI gate, fills `.github/pull_request_template.md`, and keeps the body short. An opened PR is not a finished task: stay on it until every CI check passes and GitHub reports it mergeable (with the owner's OK for each push). Squash-merge `feat/* → develop`.
- **Releases:** `/release` opens `develop → main` as `chore: release vX.Y.Z` and queues auto-merge as a **merge commit**, never squash. `main` requires the CI check and no approval (one maintainer), so it merges when CI passes. Vercel deploys the merge commit to production; `release.yml` tags it and drafts the notes, which the owner publishes. A release that adds migrations needs `npm run db:migrate` against the production database first (`docs/deploy.md`).
- **Issues:** use the templates in `.github/ISSUE_TEMPLATE` (feature / bug / task), each with tasks and acceptance criteria. File them with `/create-issue` and work them with `/work-issue`. Every feature or bug gets one priority label (`P0` critical, `P1` soon, `P2` can wait, `P3` nice to have). **The next issue** is the open one with the highest priority, then the lowest number, skipping any whose `Depends on #n` has no merged PR and any that already has a PR. Owner decisions on an issue are recorded as comments on it.
- **Commits:** Conventional Commits (e.g. `feat(builder): add audio clip trimming`).
- **Ask before any git write (AI agents).** Never commit, push, or open a PR (including through `/open-pr` or `/release`) without the owner's explicit permission in chat, given for that specific action. Prepare the change, run the local gate, then stop and ask.
- **No AI co-author lines.** Commit messages and PR descriptions never include `Co-Authored-By:` trailers or "Generated with" attributions.
- **Safety:** never hardcode API keys or database strings. Use `.env.local`, and keep `.env.template` up to date when adding a variable.
- **Migrations:** every schema change edits the Drizzle schema and adds the migration `npm run db:generate` writes to `drizzle/`, in the same change. Never edit a migration that has been merged.

### 10.1 How Claude and the user split the work

Claude makes the big changes. The user then polishes them with small edits. Those edits reflect the current state of the design, so they must never be overwritten.

**Check the working tree at the start of each turn, and read before you write.**

1. At the start of each turn, run `git status --short`. This shows which files changed since the last turn.
2. Before editing a file, read its current state in this turn (`Read`, or `git diff -- <path>` for tracked files). Treat what is on disk as the truth, not what you wrote or remember writing earlier in the conversation.
3. Always read untracked files (`??`) before touching them. They have no copy in git, so overwriting one destroys it permanently.
4. Prefer `Edit` against an exact string you have read this turn. `Edit` fails if the text no longer matches, which is your signal that the file changed.
5. Use `Write` only on a file you have just read in full. It replaces the whole file.

If a value looks wrong, assume it was set on purpose. Ask the user before changing it. Editors, linters and formatters may also modify these files, so a file being "yours" from earlier in the conversation does not mean it is unchanged.
