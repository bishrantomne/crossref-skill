---
name: crossref
description: Cross-project reference & reuse between local repos in your workspace (any repos listed in repos.json). Like Lovable's cross-project referencing but bound to LOCAL repos. Use whenever the user points at one app and says a feature should look, behave, or work like ANOTHER app's, however they phrase it, and usually with a screenshot attached: "make it exactly like the admin repo", "same toggle UI as in the other app", "this button like this from @design-system", "the heading needs to match exactly", "use the location column pattern from that repo". Also fires for "add this repo so I can crossref from it". Locates the source implementation, extracts it precisely enough to mirror without reopening the source, applies it to the target repo, and verifies with a side-by-side screenshot. Keeps an optional local store of past cases and reusable extracts, so the second lookup of the same pattern is nearly free. Referenced repos are never modified.
---

# crossref

Reference and reuse implementations across the **local** repos in your workspace: code, styling,
behavior, assets, design tokens, and the intent behind a feature, so features stay consistent and
are not rebuilt from scratch. This mirrors Lovable's cross-project referencing, but every repo is a
local checkout and verification runs against local dev servers.

The mental model the user works in:

> "I want the **<feature>** to be exactly like **<source repo>**'s, in terms of **<dimension>**, and
> that's it."

Every request decomposes into: **feature** + **source repo** + **dimension(s)** + (usually) **target
repo to apply it to**.

## How these requests actually arrive

Rarely as tidy `@mentions`. Overwhelmingly as **a screenshot plus a sentence**, with the repo named
loosely:

- "[screenshot] add a location column next to item, exactly like the inventory repo, the thumbnail
  interaction and the +n more hover UI. **Make it exact.**"
- "[screenshot] use the same toggle UI as the other app, in the creation modal."
- "[screenshot] have the heading section like this, and the button in settings like this **from the
  admin repo**."
- "the heading needs to match exactly, icon, font size, font weight and spacing. **Make sure it's
  exact.**"

Read the screenshot as part of the spec: it tells you *which* instance of the feature and *which
states* matter. Then treat "exact" literally. It is the acceptance test, and the user will re-open
any gap ("the location UI is not matching").

## Script paths (resolve per-OS)

The helper scripts live in this skill's own `scripts/` folder. Invoke them with the absolute path
for the current OS:

- **Windows (PowerShell):** `node "$env:USERPROFILE\.claude\skills\crossref\scripts\locate.mjs" ...`
- **macOS / Linux:** `node "$HOME/.claude/skills/crossref/scripts/locate.mjs" ...`

Below, the scripts are referred to by name (`locate.mjs`, `verify.mjs`); prefix with the path above.

## Guardrails (always)

- **Local only.** Operate exclusively on local checkouts listed in `repos.json`. Never fetch from or
  push to remotes as part of a reference (cloning a not-yet-local repo on request is the one
  exception).
- **Source repos are read-only.** Read, quote, and copy assets OUT of them; never edit, move or
  delete inside a source repo. Only the **current/target** repo is written to.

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

## Step 0: Resolve the repos

Read `repos.json` (it sits next to this file in the skill folder). Match the user's words against
`name` or any `aliases` entry. Users write `@<repo>`, plain names, aliases, ports ("8080"), or just
"the same X as our other app". Resolve all of these.

**Conventions are per-repo.** Each repo MAY carry a `conventions` block; merge it over the top-level
defaults and use the merged result for THAT repo. Read the repo's `$comment` first: it holds
hard-won facts such as which entry file is live versus dead scaffolding, where the real feature code
lives, the canonical style-reference file if there is one, and the styling mechanism if it is not
plain Tailwind. Never assume one repo's layout applies to another.

If a needed repo's `path` is empty, STOP and offer to clone it (`git clone <url>` from `repos.json`)
or take a path the user provides, then write that path back into `repos.json`.

## Step 1: Parse the request

- **feature**: the thing, as the user sees it on screen.
- **source repo**: the repo of truth.
- **dimension(s)**: one or more of `function/logic`, `styling`, `behavior/interaction`,
  `hooks/data`, `routes`, `structure`, `assets`, `tokens`, `intent`, or `full`. **Combinations are
  normal** ("structure + styling + behavior"). Extract everything asked for and nothing beyond it.
  If the user narrows ("function only, that's it"), respect the narrowing absolutely.
- **target repo**: usually the repo you are working in. A pure lookup has none.

Multiple references in one prompt are common ("heading like repo A, button like repo B"). Resolve
and dispatch each independently.

## Step 2: Locate, search the literal string you can SEE

If the store has an `extracts/` entry for this pattern, stop here and use it.

Otherwise the fastest, most reliable locator is an exact-substring search for copy visible in the
screenshot: a heading, button label, column header, or empty-state sentence.

```
node "<locate.mjs path>" <repo-name-or-alias> --text "Track stock levels"
```

This accepts a **name or alias**, not just a path. Fall back to ranked term search when there is no
stable visible string:

```
node "<locate.mjs path>" <repo-name-or-alias> location column --dim components
```

`--dim` roots come from that repo's merged `conventions`, so the same flag correctly searches a
different folder in each repo. Dimension to `--dim`: function/behavior/structure to `components`,
hooks/data to `hooks`, routes to `routes`, styling to `styles` or `components`, tokens to `tokens`.
For `assets`, grep the feature's component for `@/assets` or `src="…"` instead. For `intent`, read
the source's `history` path from its conventions.

**A literal search can rank a dead file first.** Mock tables, style-reference blueprints and
orphaned prototypes repeat the very copy you searched for, and often score higher than the live page
because they repeat it more. Confirm a top hit is actually imported and reachable before quoting
from it.

## Step 3: Dispatch the `cross-ref` subagent

Use the Agent tool with `subagent_type: "cross-ref"`. It runs in the **background**, so while it
works, map the *target* side yourself: where the feature will land, and what tokens and primitives
the target already has. That parallelism is the point.

- **Lookup only**: one subagent on the source repo.
- **Mirror**: dispatch source and target subagents **in one message** when the target's current
  implementation is non-trivial. For a greenfield addition, explore the target inline.

Dispatch template (fill the brackets; keep the closing rules verbatim):

```
Repo: <name or absolute path>   (resolve via repos.json if the path is wrong)
Feature: <what the user sees, described the way it looks on screen. Include
         distinguishing copy, icons, and the states visible in the screenshot>
Dimension: <the requested dimension(s), and nothing else>

Extract:
1. <numbered, specific asks: the exact labels/keys/order, the layout, the
   sizes, the states, the data shape, whatever this dimension needs>

Rules:
- Quote code VERBATIM with file:line. Do not paraphrase user-facing strings,
  class names, keys, or column order. These get copied literally.
- Report the styling MECHANISM you actually find (Tailwind classes, inline
  style objects, injected <style>, CSS modules). Do not assume Tailwind.
- Resolve every CSS variable / token to its concrete value from the repo's
  own stylesheet, and give BOTH (token name + resolved value).
- Cover every state: default, hover, active/pressed, focus, selected,
  disabled, loading, empty, error, whichever exist.
- Include animations/transitions: durations, easings, keyframes, and what
  triggers them, quoted verbatim and with the file they live in.
- Make it complete enough to mirror without opening this repo again.
- Do not modify anything.
```

Those rules are not boilerplate. Each was added after the corresponding gap bit. The "do not assume
Tailwind" rule exists because one repo's palette extraction came back with *"Critical up-front
correction: this app does not use Tailwind for this UI"*, having styled its whole builder with
inline style objects and an injected stylesheet.

## Step 4: Report or apply

- **Lookup:** present the extract concisely, `file:line`, the requested dimension, dependencies. No
  padding.
- **Mirror (writes only to the target repo):** diff source against target on the requested dimension
  only, then make the target match, touching only that dimension. For "function only", port
  handlers, logic and hooks, and leave the target's styling and markup intact.

**Translate tokens, do not transplant them.** Repos have different token systems, and a target app
may be on a completely different brand colour. Take the source's *resolved concrete values*, then
re-express them in the **target's own token names**, reusing tokens the target already has. Copying
source token names produces silent misses.

**Match the target's conventions, not the source's.** If the target styles with inline objects, port
the recipe as inline objects. Adapt shadcn primitives to whatever primitive the target already uses.
And if the target has a design-discipline lint or test, a copy-pasted raw value will fail it, so
translate before you paste.

Also: **assets**, copy the file from the source's assets or public folder into the target and rewire
imports. **tokens**, port theme keys and CSS vars, reusing existing target names. **intent**, use the
source's plan or memory file to reproduce the requirement and the decisions, not just the code shape.

After mirroring, check the change against the **target's own** neighbouring UI. Past mirrors have
landed correct against the source and still looked wrong on the page they landed on, because a
sibling control in the target followed a different pattern. If a mirrored pattern should become
shared, say so. Users often ask for exactly that ("I want that to be a global component").

## Step 5: Verify side by side (default for mirrors, not optional)

"Exact" is a visual claim, so close it with a visual check. Screenshot the **source** route and the
**target** route at the same viewport, compare, then report the comparison:

```
node "<verify.mjs path>" "<repoPath>" <baseURL> <route> --expect "Some Text" --click "<selector>" --shot ./out.png
```

- `baseURL` is that repo's `dev` port from `repos.json`, but **ports drift** when an app is moved
  because a port was taken. Confirm what is actually listening before trusting the registry.
- If a dev server is not running, ask the user to start it (`npm run dev`). In Claude Code, suggest
  the `! ` prefix so the output lands in the session.
- Use `--click` to reach states behind an interaction (hover cards, modals, tabs). Those are usually
  where "exact" fails.
- The first run in a repo may pause to install Playwright's chromium (about 280MB, one time). Let it
  finish.
- On Windows, run from PowerShell. From a Git Bash tool, prefix `MSYS_NO_PATHCONV=1` so a leading
  `/` route is not mangled into a Windows path.
- Report PASS or FAIL plus any console and page errors, and say plainly what still differs rather
  than declaring a match you did not see.

## Dimension boundaries (respect these)

| dimension | include | exclude |
|---|---|---|
| function / logic | handlers, computation, data flow, control flow | className strings, visual markup |
| styling | classes/inline styles/CSS, layout, variants, responsive, **all states**, transitions | business logic, data fetching |
| behavior / interaction | events, state transitions, loading/empty/error, debounce/optimistic, hover and click affordances | static layout, unrelated logic |
| hooks / data | custom hooks, react-query, backend calls, store slices, **the record type/shape** | presentation |
| routes | path, params, nesting, rendered component | component internals |
| structure | JSX/component tree, composition, exact labels and column order | styling details, logic bodies |
| assets | image/SVG/font files plus their import refs | logic, layout |
| tokens | theme entries and CSS vars (colors, fonts, spacing), token name **and** resolved value | component code |
| intent | requirement and decisions from the repo's plan/memory file | unrelated entries |

## Adding a repo to the registry

Often the flow is a downloaded zip rather than a clone: *"run this repo locally only so I can
crossref from it."* Unpack it somewhere sensible, install, confirm it boots, then add an entry
(`name`, `path`, `url`, empty for local-only, `dev`, `aliases`).

After the first real extraction from a new repo, **write a `conventions` block back into
`repos.json`**, including a `$comment` naming: the live entry and routing file (and any dead
scaffolding that looks live), where the real feature code lives, the canonical style-reference file
if there is one, and the styling mechanism if it is not plain Tailwind. That block is what makes the
second lookup cheap. The existing entries are worth reading before you write a new one.

## Notes

- These repos are often Vite + React + TS + Tailwind + shadcn, but not always: one may be a
  different framework with a legacy prototype, another may be on a different Tailwind major with no
  config file at all. Verify per repo, never assume.
- A source repo does not have to be in the registry to be referenced (an open-source repo checked
  out locally works too), but registering it pays for itself on the second use.
