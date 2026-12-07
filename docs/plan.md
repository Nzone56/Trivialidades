# Trivialidades — Product & Technical Plan

Status: approved by the owner (2026-12-06). Source for `/create-issue`.

## 1. Product in one paragraph

One admin (the owner's dad) builds music trivias in a private panel: songs as short audio clips, multiple-choice questions with images, a timer per question, and a fully customized look (intro screen, fonts, colors, backgrounds, sounds, transitions). When a trivia is ready he publishes it and shares the link. Anyone opens it on their phone, signs in with Google or plays as a guest with a nickname, plays at their own pace, and at the end sees their score and the trivia's leaderboard.

## 2. Decisions

| Topic         | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| :------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Play mode     | Solo, asynchronous, any time. No live mode.                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Creators      | One admin account (`user.role = 'admin'`, set only by a seed script), public email sign-ups disabled.                                                                                                                                                                                                                                                                                                                                                                                                             |
| Players       | Google sign-in, or guest with a nickname. Guest identity = Better Auth anonymous sign-in, nickname remembered in `localStorage`. A guest can later link Google and keep their scores.                                                                                                                                                                                                                                                                                                                             |
| Question type | Multiple choice, 2–6 options, exactly one correct.                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Audio         | Admin uploads any song file; the builder lets him pick the fragment (default 24 s, 5–45 s allowed), and the browser cuts and encodes it to MP3 ~128 kbps (~400 KB) before upload. Only the clip is stored, never the full song.                                                                                                                                                                                                                                                                                   |
| Leaderboard   | One per trivia, shown only at the end of a play (and on the trivia page). Players can replay as often as they like, but only each player's **first** completed play is ranked; replays show their score without changing the board.                                                                                                                                                                                                                                                                               |
| Hosting       | **Vercel Hobby** (native Next.js, free, non-commercial use fits).                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Database/Auth | **Turso Free** (libSQL/SQLite: 100 DBs, 5 GB, 500 M rows read and 10 M written per month) with Drizzle ORM, and **Better Auth** (email/password admin, Google, anonymous). Not Supabase: the owner's Supabase free quota belongs to another project (decision 2026-12-06). Turso is being acquired by Supabase (announced 2026-10-02); its billing is separate today, and the data layer stays in one module in case that changes. A daily Vercel cron touches the database so an idle free DB is never archived. |
| Media storage | **Turso**, same database (decision 2026-12-06, #3): files are rows in `media_objects`, served by `/media/[...path]` with a year-long immutable cache, so Vercel's CDN absorbs repeat plays. One server module (`features/media/server/storage.ts`) holds the bytes, so moving to Cloudflare R2 (10 GB free, free egress) later is a one-module change.                                                                                                                                                            |

Rough capacity on Turso free: a 24 s clip ≈ 400 KB, a question image ≈ 150 KB (WebP 1600 px). Uploads stop at 80% of 5 GB (4 GB) ≈ 7,000+ questions. Each file is read from the database about once; the CDN serves repeats (Vercel Hobby: 100 GB transfer/month).

If transfer or storage outgrows that, move the bytes to R2 (public `r2.dev` or a custom domain) by rewriting `storage.ts` and `mediaUrl`.

## 3. Customization (what the admin can change)

Everything is optional with sensible defaults, and the builder shows a live preview.

**Trivia basics**

- Name, description (shown on the trivia page and link previews), cover image, URL slug.
- Status: borrador / publicada. Duplicate a trivia as a starting point.

**Intro screen**

- On/off. Duration: 30 s, 60 s or custom (with "Saltar" for players, toggleable).
- Title, subtitle, up to N images (laid out as a collage/slideshow), optional background music clip.
- Its own background and entrance animation.

**Theme**

- Presets (e.g. "Vinilo", "Neón", "Fiesta", "Clásico") as a starting point, then every token editable:
- Fonts: heading font and body font from a curated list (~12 Google Fonts, loaded on demand).
- Colors: background, surface/cards, text, accent/primary, answer buttons (one color per option position or one for all), correct, wrong, timer bar, timer warning.
- Background: solid color, gradient, image (with overlay color and opacity), or animated pattern.
- Shape: corner roundness, answer layout (2×2 grid or vertical list), option labels (A/B/C/D, numbers, shapes, none).

**Questions** (unlimited; drag to reorder)

- Prompt text ("¿Qué canción es?"), optional image, audio clip (with fragment picker and waveform).
- 2–6 options, each with text and optional image; mark the correct one.
- Timer: per-question override of the trivia default (5–120 s).
- Points: per-question override of the default, plus optional speed bonus.
- Audio behavior: autoplay on show, allow replay, show options immediately or after N seconds of listening.

**Sounds**

- Countdown tick for the last 5 seconds (built-in choices or upload, volume).
- Correct / wrong / time-up / results sounds (built-ins or upload, each toggleable).

**Flow & transitions**

- Transition between screens: fade, slide, zoom, flip, curtain, none; speed.
- Shuffle questions and/or options.
- After each answer: show right/wrong immediately (with the correct option highlighted) or only at the end.
- "Prepárate" countdown (3-2-1) before each question, on/off.
- Outro / results screen: message, image, confetti on/off.

## 4. Screens

Public (Spanish URLs):

- `/` — published trivias grid (cover, name, number of questions).
- `/trivias/[slug]` — trivia page: cover, description, "Jugar", top 10 leaderboard. Share-ready OG image.
- `/trivias/[slug]/jugar` — play flow: identity (Google or nickname) → tap "Comenzar" (unlocks audio on iOS) → intro → questions → results + full leaderboard with the player highlighted.

Admin (`/admin`, noindex):

- `/admin/ingresar` — email + password sign-in (throttled, generic error).
- `/admin` — trivias list (draft/published, plays count, duplicate, delete drafts).
- `/admin/trivias/[id]` — builder with tabs: General · Intro · Tema · Preguntas · Sonidos · Flujo, and a "Vista previa" that plays the trivia without recording a score.
- `/admin/trivias/[id]/ranking` — leaderboard with the option to remove an entry (offensive nickname).

## 5. Data model (Turso / Drizzle)

SQLite has no RLS: every read and write goes through `server-only` modules, which apply the visibility rules below. JSON columns are `text` with Drizzle's `mode: "json"`. Better Auth owns `user` (plus `role`), `session`, `account` and `verification`.

- `trivias`: id, slug (unique), title, description, cover_path, status (`draft`/`published`), `theme` jsonb, `intro` jsonb, `settings` jsonb (default timer, points, speed bonus, shuffle, reveal mode, transitions, sounds), created/updated/published_at.
- `questions`: id, trivia_id, position, prompt, image_path, audio_path, audio_duration_ms, timer_seconds (null = default), points (null = default), audio settings jsonb.
- `question_options`: id, question_id, position, label, image_path.
- `correct_options`: question_id → option_id. Read only by the scoring module, never by a public query, so the answer never reaches the browser before answering.
- `media`: id, kind (`audio`/`image`), path, bytes, mime, duration_ms, created_at. Drives the quota guard and orphan cleanup.
- `plays`: id, trivia_id, user_id (Google or anonymous Better Auth user), display_name, started_at, finished_at, score, correct_count, is_ranked (first finished play per user per trivia).
- `play_answers`: play_id, question_id, option_id (null = time up), is_correct, answered_at, elapsed_ms, points.
- `leaderboard` view: ranked plays per trivia (score desc, total time asc).

`theme`, `intro` and `settings` are validated with one shared Zod schema (`features/trivia/types/`), used by the builder form, the Server Actions and the player.

## 6. Key technical rules

- **Scoring is server-side.** The player gets questions and options without the answer. `startPlay` creates the play and returns the question set; `answerQuestion` (Server Action) stores the answer with the server timestamp, checks it against `correct_options` (read only by the scoring module), and returns whether it was right (and the correct option, if reveal is immediate). Elapsed time comes from server timestamps, with a small tolerance, so a modified client can't fake speed.
- **Uploads**: browser → `uploadMedia` Server Action (re-verifies the admin) → Turso. Images resized to WebP in the browser; audio cut and encoded to MP3 in the browser (Web Audio API decode + a JS MP3 encoder in a Web Worker). Server checks size, declared type and real content, records the `media` row, and refuses past 80% of the budget.
- **Media of drafts** is unguessable (random path), and deleting a question or trivia deletes its media.
- **Audio on phones**: nothing plays until a user tap ("Comenzar"); one shared `AudioContext` handles clips, countdown and effects; preload the next question's clip during the current one.
- **Fonts**: the curated list is declared with `next/font` (`preload: false`), and the player applies the trivia's choice through CSS variables, so themes switch without layout shift.
- **Theme application**: the trivia's theme becomes CSS variables on the play container; components only use those variables.
- **Animations**: GSAP transition factories in `features/play/animations/`, all with a reduced-motion fallback.
- **Caching**: published trivia pages and the home are cached (`'use cache'` + tag `trivias`); the builder and the leaderboard after a play are dynamic.

## 7. Phases → issues

1. **[Task] Project foundation** — Tailwind via `@tailwindcss/postcss`, shadcn/ui, Prettier, ESLint import order, Vitest, folder structure, scripts, `.nvmrc`, `develop` branch, CI green.
2. **[Task] Turso & admin auth** — database client, Drizzle schema and first migration, Better Auth, admin seed, admin sign-in with throttle, `proxy.ts`, security headers, keep-alive cron, `.env.template`.
3. **[Feature] Media storage** — files in Turso behind one storage module, `uploadMedia` action, `media` table, quota guard, image resize, `/media` route, delete flow.
4. **[Feature] Trivia builder: content** — trivias CRUD, questions and options, reorder, correct answer, draft/publish validation, duplicate.
5. **[Feature] Audio clip picker** — waveform, fragment selection (default 24 s), in-browser MP3 encode, preview.
6. **[Feature] Customization: theme, intro, sounds, flow** — presets, fonts, colors, backgrounds, intro editor, sound choices, transitions, live preview.
7. **[Feature] Player identity** — Google OAuth, anonymous guest with nickname, linking a guest to Google.
8. **[Feature] Play flow & server scoring** — intro, timer with last-5 s sound, audio playback, transitions, `startPlay`/`answerQuestion`, results.
9. **[Feature] Leaderboards & public pages** — home, trivia page, leaderboard view, admin moderation, OG images, sitemap.
10. **[Task] Deploy to Vercel** — env vars, Google OAuth redirect URLs, first release.

Order: 1 → 2 → 3 → (4, 5) → 6 → 7 → 8 → 9 → 10. Issues 4 and 5 can run in parallel.

## 8. Out of scope (for now)

Live/hosted mode, other question types (free text, ordering), multiple creators, comments/likes, monetization, offline play.

## Sources (free-tier limits, checked 2026-12-06)

- Cloudflare R2 pricing (if media moves there later): https://developers.cloudflare.com/r2/platform/pricing/
- Turso pricing: https://turso.tech/pricing
- Turso joining Supabase: https://turso.tech/blog/turso-is-joining-supabase
- Vercel Blob pricing: https://vercel.com/docs/vercel-blob/usage-and-pricing
