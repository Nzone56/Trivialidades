---
name: work-issue
description: Pick the next GitHub issue (or the one named), read it and everything it links, branch from develop, build it following CLAUDE.md with tests, then hand off to /open-pr. Use when asked to solve, work on, start, continue or pick up an issue, or "the next issue".
---

# Work issue

## Goal

Ship one issue as one PR, from a session that remembers nothing. The issue is the spec: its Overview, Design notes, Tasks and Acceptance criteria were written (with `/create-issue`) so nobody has to redo the research. CLAUDE.md is the law; this skill only puts its rules in order.

## Steps

1. **Pick the issue.**
   - If the user named one (`#12`, "the audio upload one"), use it.
   - Otherwise take the **next** one: open issues with a priority label, highest first (`P0` → `P3`), then the lowest number. Skip an issue when:
     - its Overview says `Depends on #n` and `#n` has no merged PR yet;
     - it already has an open or merged PR: `gh pr list --state all --search "Closes #<n> in:body"` (a PR merged into `develop` doesn't close the issue: GitHub only auto-closes from `main`, so issues stay open until the release);
     - it's the user's own task or labeled `wontfix`.
   - List open issues with `gh issue list --state open --limit 50 --json number,title,labels,body`. Say in one line which issue you picked and why, then go on (don't wait for a reply unless the choice is ambiguous).

2. **Read before building**, in parallel:
   - `gh issue view <n> --comments`: the comments can carry owner decisions that override the body.
   - Every doc section it links and every file it names, plus the CLAUDE.md sections that govern that area.
   - The issues it links (`Depends on`, `Related`), for shared decisions.
   - Run `git status --short` (CLAUDE.md §10.1) and read any file you'll touch in its current state.

3. **Stop and ask** when:
   - a task starts with "Owner decision:" and no comment records the answer;
   - the issue contradicts CLAUDE.md and doesn't say it changes that rule;
   - the code no longer matches what the issue describes in a way that changes the plan.
     Everything else that the issue's Design notes or sensible defaults settle, decide and note it in the PR.

4. **Branch**: `git switch develop && git pull --ff-only`, then `git switch -c <type>/TRV-<n>-<slug>`, with `feat` for features, `fix` for bugs and `chore` for tasks (CLAUDE.md §10). Never a worktree.

5. **Plan**: turn the issue's Tasks into the session's task list, in a buildable order (schema and types → `lib/` and `server/` → components → docs), plus a last "Run the full gate" step.

6. **Build**, one task at a time:
   - Follow CLAUDE.md: server-first, `features/<feature>/` layout, pure helpers in `lib/`, Spanish copy in `copy.ts`, shared visual components before new markup, mobile first, Zod-validated Server Actions that re-check the user and call `updateTag(...)`, schema changes with their generated Drizzle migration, and visibility rules enforced in the server queries (there is no RLS).
   - Read the relevant guide in `node_modules/next/dist/docs/` before using a Next API (AGENTS.md).
   - After each change: write its tests, run `npm run test:affected`, fix every failure before moving on.
   - When a task is done, tick it on the issue: edit the body's checkbox (`gh issue view <n> --json body`, flip `- [ ]` to `- [x]`, `gh issue edit <n> --body-file <scratchpad file>`).
   - If the change is visible in the browser, check it at 375, 768 and 1024 px through the dev server (`.claude/launch.json`).
   - After touching migrations, server modules, auth, storage or uploads, run the `security-reviewer` subagent and fix its findings.

7. **Verify against the issue**: walk every acceptance criterion and check it (screen, command, network log). Then run the full gate:

   ```bash
   npm run format:check && npm run lint && npm run typecheck && npm run test:coverage && npm run build
   ```

   Core logic the issue touched (CLAUDE.md §9: `lib/`, schemas, `server/`, Route Handlers) must have tests; coverage is a report, not a threshold. Never weaken a test or the gate.

8. **Ask before committing** (CLAUDE.md §10): show the commit message (Conventional Commits, no co-author line) and the files, and wait for the owner's OK.

9. **Open the PR** with `/open-pr` (it writes `Closes #<n>`). Stay with it until every check passes and it can merge.

10. **Report**: the PR link, what was built, any criterion left unverified and why, and any decision you took that the owner should know about.

## Rules

- One issue, one branch, one PR. If the work turns out bigger than the issue, finish what it describes and file the rest with `/create-issue`.
- The issue's Scope "Out of scope" is binding: don't grow the PR.
- Never paste secrets or personal data into the issue, the PR or commit messages.
