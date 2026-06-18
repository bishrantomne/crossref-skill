# crossref — cross-project reference & reuse for Claude Code

A Claude Code **skill** (`/crossref`) + **subagent** (`cross-ref`) that lets Claude reference and reuse implementations across the **local** repos in your workspace — code, assets, design tokens, and the *intent* behind a feature — so features stay consistent and you don't rebuild the same thing twice.

It's modeled on Lovable's cross-project referencing, but bound to **local checkouts** and **Playwright-verified** against your local dev servers.

> "I want the **search** to be exactly like **@render-companion**'s, in terms of **function** — and that's it."

Every request decomposes into: **feature** + **source repo** + **dimension** + (optional) **target repo to apply it to**.

---

## What it can reference

| Dimension | What gets reused |
|---|---|
| `function / logic` | handlers, computation, data flow, control flow |
| `styling` | Tailwind/CSS, layout, variants, responsive |
| `behavior / interaction` | events, state transitions, loading/empty/error |
| `hooks / data` | custom hooks, react-query, Supabase calls, store slices |
| `routes` | path, params, nesting, rendered component |
| `structure` | JSX/component tree, composition |
| `assets` | image/SVG/font files **+** their import refs (logo, palette images) |
| `tokens` | Tailwind theme + CSS vars (colors, fonts, spacing) |
| `intent` | the *why* — pulled from the repo's chat-history file (e.g. `.lovable/plan.md`) |

**Guardrails:** local repos only, and **source repos are never modified** — only the current/target repo is written to.

---

## What's in the box

```
skills/crossref/
  SKILL.md            the /crossref workflow
  repos.json          your local repo registry (paths, aliases, conventions)
  scripts/locate.mjs  deterministic ranked file locator (no deps)
  scripts/verify.mjs  drives a repo's own Playwright against its dev server
agents/cross-ref.md   read-only per-repo extractor
install.ps1           Windows installer
install.sh            macOS / Linux installer
```

---

## Requirements

- **Claude Code** (CLI, desktop, or IDE extension).
- **Node.js** 18+ (for the helper scripts).
- **git** (only if you let it clone a not-yet-local repo).
- **Playwright** is used from each *target repo's own* `node_modules` — no global install needed. (These Lovable apps already ship it.)

---

## Install

### Windows (PowerShell)

```powershell
git clone https://github.com/bishrantomne/crossref-skill.git
cd crossref-skill
./install.ps1
```

### macOS / Linux

```bash
git clone https://github.com/bishrantomne/crossref-skill.git
cd crossref-skill
chmod +x install.sh && ./install.sh
```

The installer copies the skill to `~/.claude/skills/crossref` and the agent to `~/.claude/agents/cross-ref.md`. It **preserves an existing `repos.json`**, so your machine-specific paths survive re-installs and updates.

Then restart Claude Code (or start a new session) and type `/crossref`.

---

## Configure your repos

Edit `~/.claude/skills/crossref/repos.json` and fill in the local `path` for each repo:

```jsonc
{
  "repos": {
    "render-companion": {
      "path": "C:\\Users\\you\\render-companion",   // Windows
      "url":  "https://github.com/ahtisham-omne/render-companion.git",
      "dev":  "http://localhost:8080/",
      "aliases": ["render", "companion", "rc", "cycle count", "8080"]
    },
    "Inventory-Movement-Web": {
      "path": "/Users/you/Inventory-Movement-Web",   // macOS/Linux
      "url":  "https://github.com/ahtisham-omne/Inventory-Movement-Web.git",
      "dev":  "http://localhost:8081/",
      "aliases": ["inventory", "movement", "inventory movement", "imw", "8081"],
      "conventions": {                               // per-repo override (layout differs)
        "routes":  "src/app/routes.tsx",
        "history": ".lovable/memory",
        "styles":  ["src/index.css"],
        "store":   ""
      }
    }
  }
}
```

- Add as many repos as you like — the skill isn't hard-coded to any.
- `aliases` let you say `@render`, `8080`, or a friendly name like `cycle count`.
- Leave `path` empty and the skill will offer to clone it on first reference.
- `conventions` (top-level) tells the skill where components/hooks/assets/tokens/history live.
- **Per-repo `conventions`:** any repo can include its own `conventions` block — it's *merged over* the top-level defaults. Use it when a repo's layout differs (different routes file, history location, no store, etc.), so each repo is searched correctly.

### Already have the repo cloned locally? Just register its path

The skill only needs to know **where each repo lives on disk** — that's the `path` field. Two ways to set it:

**A. Just tell Claude (easiest).** In any Claude Code session:
> add my local render-companion — it's at `C:\Users\me\render-companion`

or simply reference it and let the skill offer to save the path the first time:
> `/crossref` use the logo from @render-companion

**B. Edit `repos.json` by hand.** Open it:
- **Windows:** `notepad $env:USERPROFILE\.claude\skills\crossref\repos.json`
- **macOS / Linux:** `nano ~/.claude/skills/crossref/repos.json`

and set the `path` for each repo to its folder on disk.

**Finding a repo's absolute path** — open a terminal *inside the repo folder* and run:
- **Windows (PowerShell):** `(Get-Location).Path`
- **macOS / Linux:** `pwd`

> **JSON path gotcha (Windows):** backslashes must be doubled — `"C:\\Users\\me\\repo"` — or just use forward slashes — `"C:/Users/me/repo"`. macOS/Linux paths are plain: `"/Users/me/repo"`.

That's the whole setup — no per-repo install step. The skill reads `repos.json` each time it runs, so a saved path works immediately in every session and every project.

---

## Usage

In any Claude Code session:

```
/crossref find the cycle count execution in render-companion — function only
/crossref make radiant's assignee selector behave exactly like render-companion's
/crossref use the logo and color palette from @render-companion
/crossref build this onboarding using the same auth setup as @render-companion
```

For a **mirror**, Claude runs two `cross-ref` agents in parallel (source + target), diffs only the requested dimension, applies it to the target, then verifies in the browser:

```
node "<skill>/scripts/verify.mjs" "<targetRepoPath>" http://localhost:8081 /your/route --expect "Expected text" --shot ./out.png
```

(Start the target's dev server first: `bun dev` / `npm run dev`.)

---

## Updating

Pull the latest and re-run the installer — your `repos.json` is preserved.

### Windows
```powershell
cd crossref-skill
git pull
./install.ps1
```

### macOS / Linux
```bash
cd crossref-skill
git pull
./install.sh
```

If you tweak the skill locally and want to push improvements upstream:

```bash
# copy your live edits back into the repo, then commit
cp -R ~/.claude/skills/crossref/SKILL.md ~/.claude/skills/crossref/scripts ./skills/crossref/
cp ~/.claude/agents/cross-ref.md ./agents/
git add -A && git commit -m "Improve crossref" && git push
```

---

## Uninstall

```bash
rm -rf ~/.claude/skills/crossref ~/.claude/agents/cross-ref.md      # macOS/Linux
```
```powershell
Remove-Item -Recurse -Force "$env:USERPROFILE\.claude\skills\crossref","$env:USERPROFILE\.claude\agents\cross-ref.md"   # Windows
```

---

## How it works

1. **Resolve** the `@mention` / name / alias against `repos.json`.
2. **Locate** candidate files with `locate.mjs` (ranks by filename + content match, lists exports and routes).
3. **Extract** the requested dimension via the read-only `cross-ref` subagent (one per repo; two in parallel for a mirror).
4. **Apply** to the target repo only — touching just that dimension.
5. **Verify** with `verify.mjs`, which borrows the target repo's own Playwright and drives its dev server (text assertions, clicks, screenshots).

## License

MIT — see [LICENSE](LICENSE).
