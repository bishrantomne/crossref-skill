#!/usr/bin/env node
// crossref locator — deterministic, dependency-free.
// Finds candidate files for a named feature inside a repo's src/ and ranks them.
//
// Usage:  node locate.mjs <repoPath> <query terms...> [--dim <dimension>]
//   <repoPath>   absolute path to a repo root (must contain src/)
//   <query>      one or more terms, e.g. "search bar" or "cycle count execute"
//   --dim        optional: components|ui|hooks|store|routes|styles|all (default all)
//
// Prints ranked candidate files with matched lines and exported symbols, so the
// caller can jump straight to the right file instead of grepping blind.

import fs from "node:fs";
import path from "node:path";

const argv = process.argv.slice(2);
let dim = "all";
const di = argv.indexOf("--dim");
if (di !== -1) { dim = (argv[di + 1] || "all").toLowerCase(); argv.splice(di, 2); }

const [repoArg, ...queryParts] = argv;
if (!repoArg || queryParts.length === 0) {
  console.error("Usage: node locate.mjs <repoPath> <query terms...> [--dim components|ui|hooks|store|routes|styles|all]");
  process.exit(1);
}

const repo = path.resolve(repoArg);
const src = path.join(repo, "src");
if (!fs.existsSync(src)) { console.error(`No src/ found under ${repo}`); process.exit(1); }

const query = queryParts.join(" ").toLowerCase().trim();
const terms = query.split(/[\s\-_/.]+/).filter((t) => t.length > 1);
const phraseKebab = query.replace(/\s+/g, "-");

// Restrict the walk root by dimension when it maps to a single folder.
const dimRoots = {
  components: "app/components",
  ui: "app/components/ui",
  hooks: "hooks",
  store: "store",
  styles: "styles",
};
let walkRoot = src;
if (dimRoots[dim] && fs.existsSync(path.join(src, dimRoots[dim]))) {
  walkRoot = path.join(src, dimRoots[dim]);
}

const exts = new Set([".ts", ".tsx", ".js", ".jsx", ".css"]);
const files = [];
(function walk(dir) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (e.name === "node_modules" || e.name === "dist" || e.name.startsWith(".")) continue;
    const fp = path.join(dir, e.name);
    if (e.isDirectory()) walk(fp);
    else if (exts.has(path.extname(e.name))) files.push(fp);
  }
})(walkRoot);

function score(fp) {
  const base = path.basename(fp).toLowerCase();
  let content;
  try { content = fs.readFileSync(fp, "utf8"); } catch { return null; }
  const lc = content.toLowerCase();
  let s = 0;
  for (const t of terms) {
    if (base.includes(t)) s += 10;                 // filename match — strong signal
    const occ = lc.split(t).length - 1;
    if (occ) s += Math.min(occ, 5);                // content frequency, capped
  }
  if (phraseKebab.length > 2 && base.includes(phraseKebab)) s += 15;
  if (s === 0) return null;

  const lines = content.split("\n");
  const hits = [];
  for (let i = 0; i < lines.length && hits.length < 4; i++) {
    const ll = lines[i].toLowerCase();
    if (terms.some((t) => ll.includes(t))) hits.push(`${i + 1}: ${lines[i].trim().slice(0, 120)}`);
  }
  const exports = [...content.matchAll(/export\s+(?:default\s+)?(?:async\s+)?(?:function|const|class)\s+([A-Za-z0-9_]+)/g)]
    .map((m) => m[1]);
  const isRoute = /<Route\b/.test(content);
  return { rel: path.relative(repo, fp).replace(/\\/g, "/"), score: s, hits, exports: exports.slice(0, 6), isRoute };
}

const results = files.map(score).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 12);

console.log(`\n# crossref candidates in "${path.basename(repo)}" for: "${query}"  (dim=${dim})\n`);
if (!results.length) {
  console.log("No matches. Try broader or different terms.");
  process.exit(0);
}
for (const r of results) {
  console.log(`## ${r.rel}  (score ${r.score})${r.isRoute ? "  [defines routes]" : ""}`);
  if (r.exports.length) console.log(`   exports: ${r.exports.join(", ")}`);
  for (const h of r.hits) console.log(`   ${h}`);
  console.log("");
}
