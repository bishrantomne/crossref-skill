#!/usr/bin/env pwsh
# crossref installer (Windows / PowerShell)
# Copies the skill to ~/.claude/skills/crossref and the agent to ~/.claude/agents.
# Preserves an existing repos.json so your local repo paths survive updates.

$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $MyInvocation.MyCommand.Path
$claude = Join-Path $env:USERPROFILE ".claude"
$skillDst = Join-Path $claude "skills\crossref"
$agentDst = Join-Path $claude "agents"

New-Item -ItemType Directory -Force -Path $skillDst, (Join-Path $skillDst "scripts"), $agentDst | Out-Null

# Preserve an existing repos.json
$reposDst = Join-Path $skillDst "repos.json"
$backup = $null
if (Test-Path $reposDst) {
  $backup = Join-Path $env:TEMP "crossref-repos-backup.json"
  Copy-Item $reposDst $backup -Force
  Write-Host "Preserving your existing repos.json"
}

Copy-Item (Join-Path $repo "skills\crossref\*") $skillDst -Recurse -Force
Copy-Item (Join-Path $repo "agents\cross-ref.md") $agentDst -Force

if ($backup) { Copy-Item $backup $reposDst -Force }

Write-Host ""
Write-Host "Installed crossref skill -> $skillDst"
Write-Host "Installed cross-ref agent -> $agentDst"
Write-Host ""
Write-Host "Next: edit $reposDst to set your local repo paths, then restart Claude Code and type /crossref"
