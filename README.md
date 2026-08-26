# 🔗 crossref

**Reuse what you've already built, across your projects.**

Point Claude at another local repo and say *"do it like that one."*
It finds the feature and copies just the part you want (the **code**, the **styling**, a **logo**, the **colors**, the **behavior**) into the project you're working on, then checks it actually works in the browser.

> 🔒 Your other projects are only ever *read*. crossref never changes them.

---

## ✨ Example

> **You:** `/crossref` use the logo and color palette from @render-companion
>
> **Claude:** finds the logo and theme colors in render-companion, copies the image and color tokens into your current project, fixes the imports, and confirms it renders. Done.

Other things you can say:

```
/crossref make this search work exactly like render-companion's, just the logic
/crossref build this page using the same layout as @inventory-movement
/crossref what colors does render-companion use for buttons?
```

---

## 🚀 Quick start (3 steps)

### 1️⃣ Install

<details open>
<summary><b>Windows</b></summary>

```powershell
git clone https://github.com/bishrantomne/crossref-skill.git
cd crossref-skill
./install.ps1
```
</details>

<details>
<summary><b>macOS / Linux</b></summary>

```bash
git clone https://github.com/bishrantomne/crossref-skill.git
cd crossref-skill
chmod +x install.sh && ./install.sh
```
</details>

Then restart Claude Code. Type `/crossref` to check it's there.

### 2️⃣ Tell it where your repos are

crossref just needs the **folder path** of each project you want to reuse from.

**Easiest, ask Claude:**
> add my local render-companion, it's at `C:\Users\me\render-companion`

**Or edit the file** `~/.claude/skills/crossref/repos.json` and fill in each `path`. See [Configuring repos](#%EF%B8%8F-configuring-repos) below.

### 3️⃣ Use it

In any Claude Code session, in any project:

```
/crossref use the logo and colors from @render-companion
```

That's it. 🎉

---

## 🧩 What you can copy between projects

| Say this... | ...and it copies |
|---|---|
| "the same **logic / function**" | handlers, data flow, calculations |
| "the **styling** / look" | Tailwind classes, layout, spacing |
| "the **behavior**" | clicks, loading/empty states, animations |
| "the **data hooks**" | react-query / Supabase calls |
| "the **routes**" | page URLs and params |
| "the **logo / images / fonts**" | the actual asset files plus their imports |
| "the **colors / palette**" | design tokens (theme colors, fonts) |
| "build it the way it was **intended**" | the *why*, from the repo's notes/plan |

You can ask for **just one** ("only the logic, not the styling") and it stays in that lane.

---

## 🧠 Optional: give it a memory

By default crossref works out the answer fresh every time. On a big codebase the same question comes
back a lot ("make the table header match X", again), and re-deriving it is the slow part.

Point it at a folder and it starts remembering:

1. Make a folder anywhere, say `~/crossref-store`.
2. Set `"store": "/absolute/path/to/crossref-store"` at the top of `repos.json`.

From then on, crossref reads that folder before it searches and writes back to it when it finishes.
It builds up:

| File | What it saves you |
|---|---|
| `extracts/<repo>/<pattern>.md` | the full spec of a pattern, so the next mirror needs no searching at all |
| `CASES.md` | what was already mirrored, where it landed, what went wrong first time |
| `DOSSIERS.md` | how well each repo is understood, and which file to open first |
| `SHARED-COMPONENTS.md` | components an earlier mirror created, so you reuse instead of duplicating |
| `PATTERNS.md` | the mistakes worth not repeating |
| `context/<repo>/` | the screenshots that came with each request, which nothing else keeps |

Leave `store` empty and none of this happens. Nothing else about the skill changes.

> 🔒 Keep the store outside this repo. It fills up with your own product screenshots and analysis.

---

## 🧭 While you're working: reference another module

You don't switch projects or copy files by hand. Stay in the project you're building and pull from any other registered repo in one line.

- **Your current project is always the target.** Whatever repo you're working in is where changes land.
- **Reference the source with `@`.** Use `@render-companion`, a nickname (`@cycle-count`), or just the name.
- **Be as specific as you want.** Point at a feature, a component, a hook, a page, or a whole module:

```
/crossref bring @render-companion's PlanAssigneeModal behavior into this form
/crossref reference @inventory-movement's CreateMovementPage layout for this screen
/crossref reuse the useEmployees hook from @render-companion here
```

- **Mix more than one source in a single prompt:**

```
/crossref build this using the auth from @render-companion and the table layout from @inventory-movement
```

crossref locates it in the source, copies only what you asked for into your current project, wires up the imports, and verifies it in the browser. The source repo is never touched.

---

<details>
<summary><h2>⚙️ Configuring repos</h2></summary>

Open `~/.claude/skills/crossref/repos.json` and set the `path` for each repo:

```jsonc
{
  "repos": {
    "render-companion": {
      "path": "C:\\Users\\me\\render-companion",     // your folder
      "dev":  "http://localhost:8080/",
      "aliases": ["render", "cycle count", "8080"]    // nicknames you can @mention
    }
  }
}
```

**Finding a repo's path:** open a terminal *inside the repo folder* and run:
- Windows (PowerShell): `(Get-Location).Path`
- macOS / Linux: `pwd`

**Windows JSON tip:** double the backslashes (`C:\\Users\\me\\repo`) or use forward slashes (`C:/Users/me/repo`).

**Different folder layout?** A repo can add its own `conventions` block (merged over the defaults) so crossref searches it correctly:

```jsonc
"Inventory-Movement-Web": {
  "path": "/Users/me/Inventory-Movement-Web",
  "conventions": {
    "routes":  "src/app/routes.tsx",
    "history": ".lovable/memory"
  }
}
```

Add as many repos as you like. Nothing is hard-coded.
</details>

<details>
<summary><h2>🔄 Updating</h2></summary>

Pull the latest and re-run the installer. **Your `repos.json` is preserved.**

```bash
cd crossref-skill
git pull
./install.ps1     # Windows
./install.sh      # macOS / Linux
```
</details>

<details>
<summary><h2>🩺 Requirements & how it works</h2></summary>

**Requirements**
- Claude Code (CLI, desktop, or IDE)
- Node.js 18+
- git (only if you let it clone a repo for you)

**Playwright (automatic)**
Verification uses each target repo's own Playwright. The chromium browser it needs is **installed automatically the first time you run a verification** (a one-time ~280MB download into a shared cache, reused by every repo on the same Playwright version). You don't have to do anything.

Want to pre-install it during setup instead? Re-run the installer with a flag:
```powershell
./install.ps1 --with-browsers     # Windows
```
```bash
./install.sh --with-browsers      # macOS / Linux
```
Or manually, from inside a target repo: `npx playwright install chromium`.

**Under the hood**
1. **Resolve** the `@mention` against `repos.json`.
2. **Locate** the feature (`scripts/locate.mjs` ranks candidate files).
3. **Extract** just the requested part via the read-only `cross-ref` subagent.
4. **Apply** it to your current project only.
5. **Verify** in the browser (`scripts/verify.mjs` drives the repo's own Playwright).

**What's in the box**
```
skills/crossref/SKILL.md     the /crossref workflow
skills/crossref/repos.json   your repo list
skills/crossref/scripts/     locate.mjs, verify.mjs
agents/cross-ref.md          the read-only extractor
install.ps1, install.sh      installers
```
</details>

<details>
<summary><h2>🗑️ Uninstall</h2></summary>

```bash
rm -rf ~/.claude/skills/crossref ~/.claude/agents/cross-ref.md        # macOS/Linux
```
```powershell
Remove-Item -Recurse -Force "$env:USERPROFILE\.claude\skills\crossref","$env:USERPROFILE\.claude\agents\cross-ref.md"   # Windows
```
</details>

---

<sub>MIT licensed · built for [Claude Code](https://claude.com/claude-code)</sub>
