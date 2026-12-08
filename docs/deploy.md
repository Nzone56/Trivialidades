# Deploy (Vercel Hobby + Turso)

Production runs on the free Vercel subdomain (`https://<project>.vercel.app`) with a Turso Free database. Vercel builds and deploys `main` only (`ignoreCommand` in `vercel.json`); every other branch is skipped, because CI already builds each PR and a preview would need its own database and auth URL. `main` only receives release merge commits (`/release`), so each release is one production deploy.

Owner decisions: #10 (2026-12-08). Media stays in Turso (#3), so there is no media domain or CORS to set up.

Never paste a token, secret or password into an issue, PR, commit or chat. Each value lives only in the dashboard it belongs to (and, for a one-off command, in your shell).

## 1. Turso production database

1. Create the database (Turso dashboard, or `turso db create trivialidades`). Pick the region closest to Vercel's (`iad1`, US East) unless you move the Vercel function region.
2. Copy its URL (`libsql://trivialidades-<org>.turso.io`) and create a token (`turso db tokens create trivialidades`).
3. Apply the migrations and create the admin from your machine. The variables you set in the shell win over `.env.local` for these runs:

   ```powershell
   $env:DATABASE_URL = "libsql://trivialidades-<org>.turso.io"; $env:DATABASE_AUTH_TOKEN = "<token>"
   npm run db:migrate
   $env:ADMIN_EMAIL = "<admin email>"; $env:ADMIN_NAME = "<name>"; $env:ADMIN_PASSWORD = "<12+ characters>"
   npm run db:seed-admin
   Remove-Item Env:DATABASE_URL, Env:DATABASE_AUTH_TOKEN, Env:ADMIN_EMAIL, Env:ADMIN_NAME, Env:ADMIN_PASSWORD
   ```

   Close that terminal afterwards so the token and password don't stay in its history buffer.

## 2. Vercel project

1. Vercel → Add New → Project → import `Nzone56/Trivialidades`. Framework: Next.js (detected). Keep the default build command; Node comes from `package.json` `engines` (24).
2. Project name decides the domain: `trivialidades` → `https://trivialidades.vercel.app` (or what Vercel assigns if taken). Use that origin below as `<origin>`.
3. Settings → Git → Production Branch: `main`.
4. Settings → Environment Variables, scope **Production** only (mark the secrets Sensitive):

   | Variable                     | Value                                                                     |
   | ---------------------------- | ------------------------------------------------------------------------- |
   | `NEXT_PUBLIC_SITE_URL`       | `<origin>`                                                                |
   | `BETTER_AUTH_URL`            | `<origin>`                                                                |
   | `BETTER_AUTH_SECRET`         | new 32+ random characters (`openssl rand -base64 32`), not the local one  |
   | `DATABASE_URL`               | the Turso URL from step 1                                                 |
   | `DATABASE_AUTH_TOKEN`        | the Turso token from step 1                                               |
   | `CRON_SECRET`                | new 16+ random characters (Vercel sends it to the cron as a Bearer token) |
   | `GOOGLE_CLIENT_ID`           | from step 3 (or leave both Google variables out: guests still play)       |
   | `GOOGLE_CLIENT_SECRET`       | from step 3                                                               |
   | `MEDIA_STORAGE_BUDGET_BYTES` | leave unset (defaults to 5 GB, Turso Free)                                |

   Never set `ADMIN_EMAIL` / `ADMIN_PASSWORD` in Vercel: the dev sign-in button only works with a `file:` database, and the seed runs from your machine.

5. Changing a variable needs a redeploy (Deployments → … → Redeploy) to take effect.
6. From the CLI, back up `.env.local` before `vercel link` or `vercel env pull`: both **replace** it with Vercel's development variables. Sensitive variables never come back from `vercel env pull`, so Vercel is not a backup of your values.

## 3. Google sign-in

Google Cloud Console → APIs & Services → Credentials → your OAuth client (Web application):

- Authorized JavaScript origins: add `<origin>`.
- Authorized redirect URIs: add `<origin>/api/auth/callback/google` (keep the `http://localhost:3000/...` one for development).
- OAuth consent screen: publish it (In production) so any Google account can sign in, not only test users. The app asks only for the basic profile scopes, so no verification review is needed.

## 4. GitHub (release flow)

Set by the agent with `gh` (with the owner's OK) or by hand under Settings:

- General → Pull Requests: "Allow merge commits" on, "Allow auto-merge" on.
- Branches → rule for `main`: require a pull request and the CI check `Format, lint, typecheck, test, build`; "Require linear history" off. With one maintainer, required approvals stay at 0 (GitHub doesn't let an author approve their own PR), so auto-merge merges as soon as CI passes.

## 5. First release and checks

1. `/release` → `chore: release v0.1.0`, auto-merged as a merge commit once CI passes. Vercel deploys the merge commit; `release.yml` tags `v0.1.0` and drafts the notes. Publish the draft.
2. Check, on a phone:
   - `<origin>` loads at 375 px; `/admin` signs in with the seeded admin.
   - Create and publish a trivia with an image and an audio clip; both load from `<origin>/media/...`.
   - Play it end to end as a guest and as a Google user; the leaderboard shows both.
3. The keep-alive cron (`vercel.json`, daily at 12:00 UTC; Hobby runs it once within that hour): Vercel → project → Settings → Cron Jobs → `/api/cron/keep-alive` → View Logs shows a `200` the next day. "Run" triggers it at once.

## Every later release

1. If the release adds files under `drizzle/`, apply them to production first (step 1.3, `npm run db:migrate` only). Migrations only add to the schema, so the old deploy keeps working until the new one is live.
2. `/release`. The merge to `main` deploys; publish the drafted release notes.
