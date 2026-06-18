#!/usr/bin/env node
// crossref verifier — drives a repo's LOCAL Playwright install against its running dev server
// to confirm a mirrored feature actually renders/behaves. Read-only against the browser.
//
// Usage:
//   node verify.mjs <repoPath> <baseURL> <route> [--expect "txt" "txt2"] [--click "selector"] [--shot out.png]
//
//   <repoPath>  repo whose node_modules/playwright to borrow (the TARGET repo you mirrored into)
//   <baseURL>   e.g. http://localhost:8081
//   <route>     e.g. /count/123456
//   --expect    one or more substrings that must appear in the rendered body text
//   --click     optional CSS selector to click before asserting (tests interaction)
//   --shot      optional path to save a PNG screenshot for visual comparison
//
// Exit code 0 = all expectations met, 1 = failure. Console errors/pageerrors are reported.

import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import path from "node:path";

const argv = process.argv.slice(2);
function takeFlag(name) {
  const i = argv.indexOf(name);
  if (i === -1) return null;
  const vals = [];
  let j = i + 1;
  while (j < argv.length && !argv[j].startsWith("--")) vals.push(argv[j++]);
  argv.splice(i, vals.length + 1);
  return vals;
}
const expect = takeFlag("--expect") || [];
const clickSel = (takeFlag("--click") || [])[0] || null;
const shot = (takeFlag("--shot") || [])[0] || null;

const [repoArg, baseURL, route] = argv;
if (!repoArg || !baseURL || !route) {
  console.error('Usage: node verify.mjs <repoPath> <baseURL> <route> [--expect "txt"...] [--click "sel"] [--shot out.png]');
  process.exit(2);
}

// Borrow Playwright from the target repo's node_modules (the skill dir has none).
const require = createRequire(path.resolve(repoArg) + path.sep + "package.json");
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  console.error(`Could not load playwright from ${repoArg}. Run \`bun install\`/\`npm i\` there, or ensure playwright is a dep.`);
  process.exit(2);
}

// Launch chromium; if the browser binary is missing, auto-install the version
// pinned by THIS repo's playwright (one-time) and retry once.
async function launchChromium() {
  try {
    return await chromium.launch();
  } catch (e) {
    if (!/Executable doesn't exist|playwright install/i.test(e.message)) throw e;
    console.log("Playwright browser not found — installing chromium for this repo (one-time, ~280MB)...");
    try {
      execSync("npx --yes playwright install chromium", { cwd: path.resolve(repoArg), stdio: "inherit" });
    } catch {
      console.error(`Auto-install failed. Run manually: cd "${repoArg}" && npx playwright install chromium`);
      throw e;
    }
    return await chromium.launch();
  }
}

const errors = [];
const browser = await launchChromium();
const page = await browser.newPage();
page.on("console", (m) => { if (m.type() === "error") errors.push(`console.error: ${m.text()}`); });
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));

let ok = true;
try {
  await page.goto(`${baseURL}${route}`, { waitUntil: "networkidle", timeout: 20000 });
  await page.waitForTimeout(500);
  if (clickSel) {
    await page.click(clickSel, { timeout: 5000 });
    await page.waitForTimeout(400);
  }
  const body = await page.evaluate(() => document.body.innerText);
  for (const t of expect) {
    const found = body.includes(t);
    console.log(`${found ? "PASS" : "FAIL"}  expect "${t}"`);
    ok = ok && found;
  }
  if (!expect.length) console.log(`(loaded ${baseURL}${route} — no --expect assertions given)`);
  if (shot) { await page.screenshot({ path: shot, fullPage: true }); console.log(`screenshot: ${shot}`); }
  if (!ok) console.log(`body sample: ${body.slice(0, 240).replace(/\n/g, " ")}`);
} catch (e) {
  ok = false;
  console.log(`FAIL  navigation/interaction error: ${e.message}`);
  console.log(`(is the dev server running at ${baseURL}? start it with \`bun dev\` / \`npm run dev\`)`);
} finally {
  await browser.close();
}

if (errors.length) { console.log("\nBrowser errors:"); for (const e of errors) console.log("  " + e); }
process.exit(ok ? 0 : 1);
