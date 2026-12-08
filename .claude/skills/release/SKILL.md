---
name: release
description: Cut a release in one command — open the develop→main PR and queue it to auto-merge as a merge commit. Green CI then triggers merge → Vercel production deploy → tag → draft release automatically. Never squash develop→main.
---

# Release

Promote `develop` to `main` and ship it in **one command**. You open the release PR; once CI passes, the rest is automatic:

```
/release → PR opened + auto-merge queued → (CI passes)
        → GitHub merges as a MERGE COMMIT → Vercel deploys main to production
                                          → release.yml tags vX.Y.Z + auto-drafts the notes
        → you publish the draft
```

## The one rule

> **`develop → main` must merge as a MERGE COMMIT — never squash or rebase.**

Squashing gives `main` a commit that doesn't have develop's tip as an ancestor, so the next release PR shows every develop commit and hits phantom conflicts. A merge commit keeps history shared. (Squashing `feat/* → develop` is fine — those branches are short-lived; see `open-pr`.) The `--auto --merge` in step 6 enforces this.

## How it's wired

- **Auto-merge** merges the PR as a merge commit the instant the required CI check passes.
- **`release.yml`** runs on the merged PR: reads the version from the title (`chore: release vX.Y.Z`), tags main's merge commit, **auto-generates a categorized changelog** from the commits, and creates the release **as a draft**.
- **Deploy**: Vercel's Git integration deploys every push to `main` (only release merge commits land there), so the merge itself ships production. Publishing the draft only records the version. Setup and migrations: `docs/deploy.md`.

**Prerequisites** (check these if a release misbehaves):

- `main` protection: "Require linear history" **off**; requires the CI check `Format, lint, typecheck, test, build`; **0 approvals** (one maintainer, and GitHub doesn't let an author approve their own PR).
- Repo: "Allow auto-merge" and "Allow merge commits" **on**.
- `release.yml` triggers on `pull_request: [closed]` → `main`.

## Steps

1. `git fetch origin --tags --prune`. If `git log origin/main..origin/develop --no-merges --oneline` is empty → stop: "Nothing to release."
2. If a `develop→main` PR is already open (`gh pr list --base main --head develop --state open`), report its status and stop — don't open another.
3. **Pre-flight.** Confirm develop is green (CI runs format, lint, typecheck, tests and build): `gh run list --branch develop -L 1 --json conclusion,status`. If the latest run isn't `success`, warn and ask before continuing. Then check for new migrations: `git diff --name-only origin/main origin/develop -- drizzle/`. If any, stop until the owner confirms they ran `npm run db:migrate` against the production database (`docs/deploy.md`): the merge deploys at once.
4. **Version.** Propose the next semver and have the user confirm — never guess silently:
   - Last tag: `git tag -l 'v*.*.*' --sort=-v:refname | head -1` (no tags yet → first release is `v0.1.0`).
   - Bump from the commits since that tag: `BREAKING CHANGE`/`type!:` → **major**; else `feat:` → **minor**; else → **patch**.
5. **Open the PR** (only with the owner's OK, CLAUDE.md §10). Title MUST be exactly `chore: release vX.Y.Z` — `release.yml` parses the version from it. Body: terse grouped highlights (~150 words) from real commits; skip lockfile bumps and generated files.
   ```bash
   gh pr create --base main --head develop --title "chore: release vX.Y.Z" --body "$(cat <<'EOF'
   ## Release vX.Y.Z

   <one-line summary>

   ### Highlights
   - <feat bullet>

   ### Fixes
   - <fix bullet, if notable>
   EOF
   )"
   ```
6. **Queue auto-merge as a merge commit:** `gh pr merge <num> --auto --merge`. If rejected with "merge method merge commits are not allowed", a prerequisite drifted — fix it and re-queue. Never fall back to squash or rebase.
7. **Report and stop** — don't tag, merge, or publish; those are the automation's and the user's jobs:
   > Release PR #<num> (`vX.Y.Z`) is queued to auto-merge as a merge commit. It merges when CI passes; Vercel then deploys it to production and `release.yml` tags it and drafts the notes — review the draft and **publish** it.
