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
echo ""
echo "Next: edit $skill_dst/repos.json to set your local repo paths, then restart Claude Code and type /crossref"
