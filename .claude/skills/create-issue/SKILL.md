---
name: create-issue
description: Turn a feature, enhancement, task or bug into a polished GitHub issue (or a small set of grouped issues) using .github/ISSUE_TEMPLATE, grounded in the real code and docs, then create it with `gh`. Use when asked to create, file, write or plan issues, features, enhancements, tasks or bugs.
---

# Create issue

## Goal

An issue another developer (or a later session with no memory of this one) can pick up and ship **without redoing the research**. One issue = one PR = one branch (`feat/TRV-<number>-slug`, see CLAUDE.md §10). Optimise for **precision and completeness**, then trim anything that isn't actionable.

## Steps

1. **Gather context** in parallel before writing a word:
   - Read the matching template in `.github/ISSUE_TEMPLATE/` (`feature.md`, `task.md`, `bug.md`) and keep its section headers exactly.
   - Read the code the issue touches (feature folder, its `lib/`, `server/`, `types/`, `copy.ts`) and the CLAUDE.md sections that govern it. Name real files, functions and rules; never invent a path. Mark anything new as new (`new: src/features/<feature>/...`).
   - Read any analysis or doc the request comes from (e.g. `docs/*.md`) and link it by path and section.
   - Check for duplicates: `gh issue list --state all --search "<keywords>" --limit 20`. If one exists, propose updating it instead.
   - Check labels: `gh label list`. The templates use `feature`, `task` and `bug`, plus priorities `P0`–`P3`; create a missing one once with `gh label create <name> --color <hex> --description "<text>"`.

2. **Pick the shape.**
   - New functionality → **Feature** template, title `[Feature] …`, label `feature` (add `enhancement` when it improves something that already exists).
   - Setup, refactor, docs, CI, chore → **Task**, `[Task] …`, label `task`.
   - Something broken → **Bug**, `[Bug] …`, label `bug` (fill "Steps to reproduce").
   - Add `accessibility` or `documentation` when they apply.
   - Add exactly one priority label to every feature and bug (`P0` critical, `P1` soon, `P2` can wait, `P3` nice to have), from the source analysis when it has one. `/work-issue` picks the next issue by it.

3. **Size it.** An issue should fit one reviewable PR (roughly up to 10–12 tasks). If it's bigger, split it:
   - **Group by what ships together and what a user would notice together**, not by file type. 2–4 issues per analysis is typical.
   - Each issue must stand alone: its own context, tasks and criteria. Cross-reference with `Depends on #n` / `Related: #n` in the Overview once the numbers exist (create in dependency order, then edit earlier bodies with `gh issue edit <n> --body-file` if needed).
   - Put owner decisions that block work as the **first task** ("Owner decision: …"), not as a buried note.

4. **Write the body** following the template, with these sections filled (extra bold sub-labels inside Overview are fine, extra `##` sections are not, except `## Steps to reproduce` for bugs):

   ```md
   ## Overview

   <2–4 sentences: what we're building and why, from the user's point of view.>

   **Context**: <where this comes from: doc path + section, the problem in numbers or observed behavior.>

   **Scope**: <what's in. Then "Out of scope:" what's explicitly not, so the PR doesn't grow.>

   **Design notes**: <the decisions already made: data model, statuses, limits, file locations, CLAUDE.md rules it must respect or change. Only facts a developer needs.>

   ## Tasks

   - [ ] <one concrete, verifiable step, naming the file or area>
   - [ ] …

   ## Acceptance criteria

   - [ ] <an observable outcome, phrased so a reviewer can check it, mobile first (375 px)>
   - [ ] …
   ```

5. **Project rules every issue carries** (add the ones that apply as tasks or criteria, don't restate CLAUDE.md wholesale):
   - Core logic (`lib/`, schemas, `server/`, Route Handlers) ships with its tests (CLAUDE.md §9); `npm run test:coverage` passes.
   - Schema changes: the Drizzle schema plus the migration `npm run db:generate` writes to `drizzle/`, and the queries that enforce visibility.
   - UI copy in Spanish in the feature's `copy.ts`; shared visual components before new markup; checked at 375, 768 and 1024+ px.
   - Server Actions validate with the form's Zod schema, re-verify the user, write through the cookie-bound client and call `updateTag(...)`.
   - When a rule in CLAUDE.md changes, a task updates that doc in the same PR.

6. **Show the draft(s)** to the user as fenced markdown blocks with the title and labels, unless the user's request already asked you to create them now. Wait for approval otherwise.

7. **Create** each issue with a body file (keeps backticks and checkboxes intact):

   ```bash
   gh issue create --title "<title>" --label "<label>[,<label>]" --body-file <scratchpad>/issue-<slug>.md
   ```

   Write the body files in the scratchpad directory, never in the repo.

8. **Report** each issue as a markdown link with its number and title, the suggested branch name (`feat/TRV-<n>-<slug>`), and the order to tackle them in.

## Output rules

- **Overview: under ~150 words** before the bold sub-labels; the sub-labels carry the detail.
- **Tasks: 5–12**, each one line, starting with a verb, naming the file, table, route or component. No nested bullets.
- **Acceptance criteria: 4–10**, each observable (a screen, a status, a number, a command that passes). No "works well", no "is clean".
- English for the issue text; Spanish only for quoted UI copy.
- No emoji, no preamble ("This issue…"), no closing summary.
- Numbers beat adjectives: limits, sizes, time windows, priorities (P0–P3).
- Never paste secrets, keys or personal data into an issue.

## When to ask before drafting

- The request mixes unrelated themes and the grouping isn't obvious.
- A blocking product decision has no owner answer yet and changes the scope (write it as the first task only if the work can still be planned around it).
- The issue would duplicate an open one.
