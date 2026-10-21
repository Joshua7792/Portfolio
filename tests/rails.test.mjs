// Portfolio rails (lane P8-L3): card data against routes, repos, the demo build and the naming rules. The real content
// is read from content/site.ts by scripts/lib/site-data.mjs (site.ts itself is server-only).
import { createHash } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { REPO_NAME_PATTERN } from "../content/schema.ts";
import { cardRepos, DEMO_FILES, languageShares, repoName, visibleActions } from "../lib/rails.ts";
import { readSiteData } from "../scripts/lib/site-data.mjs";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const site = readSiteData(root);
const repoStats = JSON.parse(read("content/repo-stats.json"));
const cards = site.work.rails.flatMap((rail) => rail.cards);
const actions = cards.flatMap((card) => card.actions.map((action) => ({ card: card.slug, ...action })));
const caseSlugs = new Set(site.caseStudies.map((study) => study.slug));

function strings(value, into = []) {
  if (typeof value === "string") into.push(value);
  else if (Array.isArray(value)) value.forEach((item) => strings(item, into));
  else if (value && typeof value === "object") Object.values(value).forEach((item) => strings(item, into));
  return into;
}

test("every action URL resolves to an existing route or a public repo with stats", () => {
  assert.ok(existsSync(new URL("app/work/[slug]/page.tsx", root)), "the case-study route exists");
  for (const action of actions) {
    if (action.kind === "open") {
      assert.ok(caseSlugs.has(action.href.slice("/work/".length)), `${action.card}: ${action.href} has a case study`);
    } else if (action.kind === "demo") {
      assert.ok(action.href in DEMO_FILES, `${action.card}: ${action.href} is a known demo`);
      assert.ok(existsSync(new URL(`app${action.href}/page.tsx`, root)), `${action.card}: ${action.href} has a page`);
    } else if (action.kind === "code") {
      assert.match(action.href, new RegExp(`^https://github\\.com/Joshua7792/${REPO_NAME_PATTERN}$`), `${action.card}: exact repo URL`);
      assert.ok(repoName(action.href) in repoStats.repos, `${action.card}: ${action.href} is in repo-stats.json (public, fetched)`);
    } else {
      assert.equal(action.kind, "private");
    }
  }
});

test("a demo action renders only when its build output exists (both states)", () => {
  const reporting = cards.find((card) => card.slug === "jacobs-reporting-platform");
  const kinds = (exists) => visibleActions(reporting.actions, exists).map((action) => action.kind);
  assert.deepEqual(kinds(() => true), ["open", "demo", "private"], "with the build: Open project, Run demo, code note");
  assert.deepEqual(kinds(() => false), ["open", "private"], "without the build: no Run demo, code note stays");
  assert.deepEqual(kinds((path) => path !== DEMO_FILES["/demo/jacobs-platform"]), ["open", "private"], "its own file decides");
  assert.ok(visibleActions(reporting.actions, (path) => existsSync(new URL(`public${path}`, root))).some((action) => action.kind === "demo"),
    "the reporting platform's demo build is in public/");
  assert.equal(visibleActions([{ kind: "demo", href: "/demo/unknown" }], () => true).length, 0, "an unknown demo never renders");
});

test("the job hazard analysis app has no live demo (Joshua 2026-10-21): case page media instead, old link redirects", () => {
  const ejha = cards.find((card) => card.slug === "ejha-process");
  assert.deepEqual(ejha.actions.map((action) => action.kind), ["open", "private"], "no Run demo action");
  assert.ok(!("/demo/ejha-process" in DEMO_FILES), "not a known demo");
  assert.equal(existsSync(new URL("app/demo/ejha-process", root)), false, "no demo route");
  assert.equal(existsSync(new URL("public/demo-apps", root)), false, "no compiled app under public/ (it never ships)");
  assert.doesNotMatch(read("next.config.ts"), /demo-apps/, "no header for the removed build");
  assert.match(read("next.config.ts"), /source: "\/demo\/ejha-process", destination: "\/work\/ejha-process", permanent: true/, "old links redirect");
  assert.match(read("scripts/check-links.mjs"), /from: "\/demo\/ejha-process", to: "\/work\/ejha-process"/, "check-links verifies the redirect");
  const study = site.caseStudies.find((entry) => entry.slug === "ejha-process");
  assert.equal(study.links.demo, null);
  assert.equal(study.demoNote, "");
  // Every evidence file the case page uses is on disk: the video, its fallback and poster, and the three stills.
  const files = study.evidence.map((entry) => entry.file);
  for (const file of ["walkthrough.webm", "01.webp", "02.webp", "03.webp"]) assert.ok(files.includes(file), `evidence lists ${file}`);
  for (const file of [...files, "walkthrough.mp4", "walkthrough-poster.webp"]) {
    assert.ok(existsSync(new URL(`public/work/ejha-process/${file}`, root)), `public/work/ejha-process/${file} exists`);
  }
  const video = study.evidence.find((entry) => entry.file === "walkthrough.webm");
  assert.match(video.label, /synthetic data/, "the video's accessible name says synthetic data");
  assert.match(video.label, /no audio/);
  for (const entry of study.evidence) assert.doesNotMatch(entry.caption, /rebuil|trac(e|ing)|[–—]/i, `${entry.file}: wording`);
});

test("the reporting platform demo is unchanged: route, build and card action", () => {
  assert.ok(existsSync(new URL("app/demo/jacobs-platform/page.tsx", root)));
  assert.ok(existsSync(new URL("public/demo/jacobs-platform/index.html", root)));
  assert.equal(DEMO_FILES["/demo/jacobs-platform"], "/demo/jacobs-platform/index.html");
  const reporting = cards.find((card) => card.slug === "jacobs-reporting-platform");
  assert.ok(reporting.actions.some((action) => action.kind === "demo" && action.href === "/demo/jacobs-platform"));
  assert.match(read("app/demo/demo-shell.tsx"), /sandbox="allow-scripts"/, "the frame keeps scripts-only sandboxing");
});

test("work-system cards keep their source private and say so (Joshua 2026-10-21: demo cards name the synthetic data)", () => {
  const work = site.work.rails.find((rail) => rail.id === "work-systems");
  for (const card of work.cards) {
    assert.equal(card.actions.some((action) => action.kind === "code"), false, `${card.slug}: no code link`);
    const note = card.actions.some((action) => action.kind === "demo")
      ? "Source private · demo runs on synthetic data" : "Code private (employer)";
    assert.ok(card.actions.some((action) => action.kind === "private" && action.label === note), `${card.slug}: code note`);
  }
});

test("no banned names, and the field app is gone from the site", () => {
  const text = strings(site).join("\n");
  // Client, project, vendor and classmate names are checked by SHA-256 of lowercase words and word pairs, so this
  // public file never spells them out. The plain list lives in the private repo (tasks/todo.md hard rules, research notes).
  const words = text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ");
  const grams = new Set([...words, ...words.slice(1).map((word, i) => `${words[i]} ${word}`)]);
  const hashed = new Set([...grams].map((gram) => createHash("sha256").update(gram).digest("hex")));
  const bannedHashes = [
    "202bd009f816aa8a69e24c98a91ac0740899df316c88d06bad37f5db032de33f",
    "b3bf1c536ecd947181c3e68fdd7ff6df6f1487b91e1990beea853a4b21af5ea3",
    "a88d32a6f58cc98b560b1e28cc385f89a7579da6ab75c6853a38880e436daf7a",
    "977c50801fc2db2fa419d4c62e3ee039013284898daa5d5c511e2ced7859694b",
    "30c8cfcca6ec15a9f987eddc8b850d46931be62636893ca059c521fb2acacf56",
    "3ef22e1d63349d5bf7d52287478cd82e72bbc11fd52c4eddbc8224ec7f5e28dd",
    "8b7cd4579e89864a7ac8451021f5d1fae0c698e13b4556fbe6fe1d7ac8088c13",
    "3ecc1251daf37ffc919129d230b701755e865252d36d92368c0b40d41da4d14d",
    "cd550276aa7a8d934587d14b6ece97cbe27a9e10fce847b1e2ddd75a20bfaea7",
    "809cea1a55b380209076b6ac5b6d6c5d2c358d338900285b395c442b526292eb",
    "03105d508afac3108f115aef7a1c685b848f06631b81f2345535458c5937631f",
    "8acddd11f00dc98c54500eee594632c711751d8d938d27514355a73539799fcb",
    "6d160d162ae6269a99da9ec2e70dc7b4499aa1dfdca29319ca00105f7830f610",
  ];
  for (const hash of bannedHashes) assert.equal(hashed.has(hash), false, `content contains a banned name (sha256 ${hash.slice(0, 12)})`);
  const banned = [/field app/i, /jacobs-field-app/, /github\.com\/(?!Joshua7792(?![\w-]))/i];
  for (const pattern of banned) assert.equal(pattern.test(text), false, `content matches ${pattern}`);
  assert.equal(existsSync(new URL("public/work/jacobs-field-app", root)), false, "its assets are deleted");
  assert.match(read("next.config.ts"), /source: "\/work\/jacobs-field-app", destination: "\/#work", permanent: true/, "old links redirect");
});

test("repo stats: one entry per linked repo, bytes only, nothing secret", () => {
  const linked = new Set(cards.flatMap((card) => cardRepos(card.actions)));
  assert.deepEqual(Object.keys(repoStats.repos).sort(), [...linked].sort());
  for (const [repo, bytes] of Object.entries(repoStats.repos)) {
    for (const value of Object.values(bytes)) assert.ok(Number.isInteger(value) && value > 0, `${repo}: byte counts`);
  }
  assert.doesNotMatch(JSON.stringify(repoStats), /gh[opsu]_|github_pat_|token/i);
});

test("language shares: largest first, top three then Other, empty repos add nothing", () => {
  const stats = { a: { C: 600, Shell: 100 }, b: { Python: 200, Ruby: 50, Go: 50 }, empty: {} };
  assert.deepEqual(languageShares(stats, ["a", "b", "empty"]), [
    { language: "C", percent: 60 }, { language: "Python", percent: 20 }, { language: "Shell", percent: 10 }, { language: "Other", percent: 10 },
  ]);
  assert.deepEqual(languageShares(stats, ["empty", "missing"]), []);
  assert.deepEqual(languageShares(stats, ["a"]), [{ language: "C", percent: 85.7 }, { language: "Shell", percent: 14.3 }]);
  assert.deepEqual(cardRepos([{ kind: "open", href: "/work/x" }, { kind: "code", href: "https://github.com/Joshua7792/blog-poster" }]), ["blog-poster"]);
});
