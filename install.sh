#!/usr/bin/env bash
# crossref installer (macOS / Linux)
# Copies the skill to ~/.claude/skills/crossref and the agent to ~/.claude/agents.
# Preserves an existing repos.json so your local repo paths survive updates.

set -euo pipefail
repo="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
claude="$HOME/.claude"
skill_dst="$claude/skills/crossref"
agent_dst="$claude/agents"

mkdir -p "$skill_dst/scripts" "$agent_dst"

# Preserve an existing repos.json
backup=""
if [ -f "$skill_dst/repos.json" ]; then
  backup="$(mktemp)"
  cp "$skill_dst/repos.json" "$backup"
  echo "Preserving your existing repos.json"
fi

cp -R "$repo/skills/crossref/." "$skill_dst/"
cp "$repo/agents/cross-ref.md" "$agent_dst/"

if [ -n "$backup" ]; then cp "$backup" "$skill_dst/repos.json"; fi

echo ""
echo "Installed crossref skill -> $skill_dst"
echo "Installed cross-ref agent -> $agent_dst"

# Optional: pre-install the Playwright chromium browser used by verify.mjs.
# (By default the browser auto-installs the first time you run a verification.)
if [ "${1:-}" = "--with-browsers" ]; then
  echo ""
  echo "Pre-installing Playwright chromium (~280MB)..."
  npx --yes playwright install chromium
fi

echo ""
echo "Next: edit $skill_dst/repos.json to set your local repo paths, then restart Claude Code and type /crossref"
echo "Playwright: the browser auto-installs on first verify. To pre-install now, re-run: ./install.sh --with-browsers"
