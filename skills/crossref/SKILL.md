---
name: crossref
description: Cross-project reference & reuse between local repos in your workspace (any repos listed in repos.json). Like Lovable's cross-project referencing but bound to LOCAL repos. Use when the user names a feature and a repo (often via @mention, e.g. "@render-companion") and wants to find or reuse some dimension of it: code/function, styling, behavior, hooks/data, routes, assets (logo/images/fonts), design tokens (colors/palette), or the intent/chat-history behind it. Examples: "use the logo and color palette from @render-companion", "make radiant's count execution behave exactly like render-companion's, function only", "build this using the same auth setup as render-companion", "what styling does render use for the assignee selector". Locates, then optionally mirrors into the current/target repo and Playwright-verifies it. Keeps an optional local store of past cases and reusable extracts, so the second lookup of the same pattern is nearly free. Referenced repos are never modified.
---

# crossref

Reference and reuse implementations across the **local** repos in your workspace — code, assets, design tokens, and the intent behind a feature — so features stay consistent and aren't rebuilt from scratch. This mirrors Lovable's cross-project referencing, but every repo is a local checkout and verification runs against the local dev servers.

The mental model the user works in:

> "I want the **<feature>** to be exactly like **<source repo>**'s, in terms of **<dimension>** — and that's it."

So every request decomposes into: **feature** + **source repo** + **dimension** + (optional) **target repo to apply it to**.

## Script paths (resolve per-OS)
The helper scripts live in this skill's own `scripts/` folder. Invoke them with the absolute path for the current OS:
- **Windows (PowerShell):** `node "$env:USERPROFILE\.claude\skills\crossref\scripts\locate.mjs" ...`
- **macOS / Linux:** `node "$HOME/.claude/skills/crossref/scripts/locate.mjs" ...`

Below, the scripts are referred to by name (`locate.mjs`, `verify.mjs`); prefix with the path above.

## Guardrails (always)
- **Local only.** Operate exclusively on local checkouts listed in `repos.json`. Never fetch from or push to remotes as part of a reference (cloning a not-yet-local repo on request is the one exception).
- **Source repos are read-only.** Referenced projects remain unchanged — exactly like Lovable. Read, quote, and copy assets OUT of them, but never edit/move/delete inside a source repo. Only the **current/target** repo is written to.

## The local knowledge store (optional)

Crossref gets expensive when the same pattern is re-derived job after job. If `repos.json` has a
top-level `store` path and that folder exists, treat it as this machine's crossref memory: read it
**before** Step 2 and write to it **after** Step 5. If `store` is empty or missing, skip this whole
section, nothing else changes.

A store is just a folder of Markdown:

```
<store>/
  README.md              what this is, and the read/write order
  extracts/<repo>/<pattern>.md   verbatim, token-resolved, all-states specs
  CASES.md + cases/      one entry per crossref job, newest first
  DOSSIERS.md            per-repo analysis coverage, and which file to read first
  SHARED-COMPONENTS.md   components a past mirror created, so you reuse them
  PATTERNS.md            rules that each cost a correction last time
  context/<repo>/        the screenshots that came with each request
```

**Before locating anything**, in this order: `extracts/` (a hit there is the whole answer and skips
Step 2 and Step 3), then `DOSSIERS.md`, then `CASES.md`, then `SHARED-COMPONENTS.md`, then
`PATTERNS.md`.

**After finishing:** add a row to `CASES.md` recording the target with a `file:line`; save any
expensive extraction to `extracts/<source-repo>/<pattern>.md`, dated; drop the request screenshots
into `context/<repo>/`, because nothing else keeps them; register any new shared component; and add
anything that bit you to `PATTERNS.md`. If you learned something structural about the source repo,
write that into the repo's own `conventions.$comment` too. The store remembers the job, the
`$comment` remembers the repo.

To start one: create the folder, then set `"store": "<absolute path>"` at the top level of
`repos.json`.

## Resolving `@mentions` and references
The user may write `@<repo>`, plain names, aliases, or ports ("8080"), or just say "the same X as our existing app". Resolve all of these against `repos.json` (match `name` or any `aliases` entry). Multiple references in one prompt are allowed ("auth from @repoA and the form pattern from @repoB") — resolve each independently.

## Step 0 — Load the registry
Read `repos.json` (sits next to this file in the skill folder). It maps repo names + aliases → local paths and records folder conventions. Resolve the repo(s) the user named.

**Conventions are per-repo.** Each repo MAY carry its own `conventions` block; merge it over the top-level `conventions` defaults and use the merged result for THAT repo. Repos with different layouts (different routes file, history location, styles path, no store, etc.) rely on this. Never assume one repo's layout for another — read the merged conventions first.

If a needed repo's `path` is empty, STOP and tell the user, offering to either clone it (`git clone <url>` from `repos.json`) or take a path they provide. Then write that path back into `repos.json` so it's remembered.

## Step 1 — Parse the request into the four parts
- **feature** — the thing ("search", "cycle count execution", "assignee selector", "employees page").
- **source repo** — the repo of truth ("like render-companion's…").
- **dimension** — one of: `function/logic`, `styling`, `behavior/interaction`, `hooks/data`, `routes`, `structure`, `assets`, `tokens` (design tokens / colors / fonts), `intent` (the why, from chat history), or `full`. If the user said "in terms of function and that's it", dimension = function/logic only — respect the narrowing, do not drag in styling. "logo / color palette / images / fonts" → `assets` (+ `tokens` for palette).
- **target repo** — present only if they want to apply/mirror ("make repoB's … like repoA's …"). A pure lookup has no target.

If feature, repo, or dimension is genuinely ambiguous, ask one concise clarifying question — otherwise proceed.

## Step 2 — Locate (fast, deterministic)

If the store has an `extracts/` entry for this pattern, stop here and use it. Also note that a
literal-string search can rank a **dead file first**: mock tables, style-reference blueprints and
orphaned prototypes often repeat the very copy you searched for. Confirm a top hit is actually
imported and reachable before quoting from it.
Run the locator to rank candidate files before reading anything:
```
node "<scripts path>/locate.mjs" "<repoPath>" <feature terms> --dim <dimension-folder|all>
```
Map dimension → `--dim`: function/behavior/structure → `components` (or `all`), hooks/data → `hooks`, routes → `routes`, styling → `styles` or `components`. For `assets` (hash-named files), don't rely on the locator — instead grep the feature's component for `import ... from "@/assets/..."` / `src="..."` to find which files it uses. For `tokens`, read `tailwind.config.ts` + `src/styles`. For `intent`, read the source repo's chat-history file (see `conventions.history` in `repos.json`, e.g. `.lovable/plan.md`).

## Step 3 — Extract via the cross-ref subagent
Dispatch the **`cross-ref`** subagent (Agent tool, `subagent_type: "cross-ref"`) with `repoPath`, `feature`, and `dimension`. It returns a structured extract (entry file:line, supporting files, quoted code, dependencies to replicate).

- **Lookup only** → one subagent (source repo). Relay its findings.
- **Mirror request** → dispatch **two subagents in parallel, in one message** (source repo + target repo, same feature + dimension) so you get both the source-of-truth extract and the target's current state to diff against.

## Step 4 — Report or apply
- **Lookup:** present the extract concisely — where it lives (`file:line`), the requested dimension quoted, and dependencies. Don't pad with adjacent concerns the user didn't ask for.
- **Mirror (writes only to the target repo):** diff source vs. target on that dimension only, list precisely what differs, then make the target match — touching only that dimension (e.g. for "function only", port handlers/logic/hooks but leave the target's styling and markup intact). Note any dependency the target lacks (a missing hook, package, Supabase table, design token) and add or flag it. Verify imports resolve. Report what changed as `file:line`.
  - **assets:** copy the actual file(s) from `<source>/src/assets` or `<source>/public` into the matching target folder (keep or sensibly rename the hash filename), then update the target's import/`src` references to point at the copied file. Confirm the file landed.
  - **tokens:** port the relevant `tailwind.config.ts` theme keys and `src/styles` CSS vars; reuse existing target token names where they already exist rather than duplicating.
  - **intent:** use the source's chat-history file to reproduce the *requirement and decisions*, not just the code shape — so behavior matches what was actually intended.

## Step 5 — Verify with Playwright (for mirrors, and lookups when behavior is in question)
Confirm the result actually renders/behaves in the **running local app**, not just in source. Use the target repo's own Playwright via the helper (it borrows `node_modules/playwright` from the repo):
```
node "<scripts path>/verify.mjs" "<targetRepoPath>" <baseURL> <route> --expect "Some Text" --shot ./out.png
```
- `baseURL` = the repo's dev URL from `repos.json` (e.g. `http://localhost:8080`).
- If the dev server isn't running, tell the user to start it (`bun dev` / `npm run dev`) — on Claude Code, suggest the `! ` prefix so its output lands in the session.
- The first verification in a given repo may pause to auto-install the Playwright chromium browser (~280MB, one-time per Playwright version). `verify.mjs` handles this itself; just let it finish.
- Use `--expect` for text that should appear, `--click "<selector>"` to exercise an interaction, `--shot` to capture a screenshot you can compare against the source app's same route. Report PASS/FAIL and any console/page errors the verifier surfaces.
- Run from PowerShell on Windows. If you must use git-bash, prefix with `MSYS_NO_PATHCONV=1` so a leading-`/` route argument isn't mangled into a Windows path.

## Dimension boundaries (respect these)
| dimension | include | exclude |
|---|---|---|
| function / logic | handlers, computation, data flow, control flow | className strings, visual markup |
| styling | Tailwind/CSS, layout, variants, responsive | business logic, data fetching |
| behavior / interaction | events, state transitions, loading/empty/error, debounce/optimistic | static layout, unrelated logic |
| hooks / data | custom hooks, react-query, Supabase calls, store slices | presentation |
| routes | path, params, nesting, rendered component | component internals |
| structure | JSX/component tree, composition | styling details, logic bodies |
| assets | image/SVG/font files + their import refs | logic, layout |
| tokens | Tailwind theme + CSS vars (colors, fonts, spacing) | component code |
| intent | requirement & decisions from the chat-history file | unrelated entries |

## Notes
- Tuned for Vite + React + TS + Tailwind + shadcn + Supabase apps (Lovable-style): components are kebab-case files in `src/app/components` with PascalCase exports, routes in `src/app/App.tsx`, data in `src/hooks`, state in `src/store`. Adjust `conventions` in `repos.json` for other layouts.
- To add a repo: add an entry (name, path, url, aliases) to `repos.json`. The skill is not hard-coded to any specific repos.
