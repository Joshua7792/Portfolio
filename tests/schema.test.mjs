// Schema tests (lane L0 acceptance A5): the real content parses, the hero lead must spell out its rotating words, the
// stages follow STAGE_IDS and site paths stay same-site. The real content is read from content/site.ts by
// scripts/lib/site-data.mjs (site.ts itself is server-only).
import { test } from "node:test";
import assert from "node:assert/strict";
import { heroSchema, joinLeadWords, RAIL_IDS, siteSchema, STAGE_IDS } from "../content/schema.ts";
import { extractSiteJson, readSiteData } from "../scripts/lib/site-data.mjs";

const site = readSiteData();
const clone = (value) => structuredClone(value);

test("the real content parses, with no removed section left in it (D25, P8-L3)", () => {
  assert.doesNotThrow(() => siteSchema.parse(site));
  for (const key of ["processMap", "howIWork", "proofGrid", "alsoBuilt", "skills"]) assert.equal(key in site, false, `${key} was removed`);
  assert.equal("portraitAlt" in site.about, false, "about.portraitAlt was removed (B8-V F3)");
  assert.equal("projects" in site.work, false, "work.projects became work.rails");
  const withRemoved = clone(site);
  withRemoved.howIWork = { heading: "How I work", steps: [] };
  assert.equal(siteSchema.safeParse(withRemoved).success, false, "the strict schema rejects a removed key");
});

test("hero: lead.full must equal before + 'technology, AI and automation' + after", () => {
  assert.equal(joinLeadWords(["technology", "AI", "automation"]), "technology, AI and automation");
  assert.equal(heroSchema.safeParse(site.hero).success, true);
  assert.equal(site.hero.lead.full, `${site.hero.lead.before}technology, AI and automation${site.hero.lead.after}`);
  const drift = clone(site.hero);
  drift.lead.full = "I run technology and AI for a construction office in Puerto Rico.";
  assert.equal(heroSchema.safeParse(drift).success, false);
  const words = clone(site.hero);
  words.lead.words = ["technology", "AI"];
  assert.equal(heroSchema.safeParse(words).success, false, "exactly three words");
});

test("stages: exactly the six stage ids, in order", () => {
  assert.deepEqual([...STAGE_IDS], ["intro", "about", "stack", "work", "record", "resume"]);
  assert.deepEqual(site.stages.items.map((stage) => stage.id), [...STAGE_IDS]);
  const swapped = clone(site);
  [swapped.stages.items[1], swapped.stages.items[2]] = [swapped.stages.items[2], swapped.stages.items[1]];
  assert.equal(siteSchema.safeParse(swapped).success, false);
});

test("site paths: one leading slash, never //host, /\\host or a backslash (F1.5)", () => {
  const withResume = (value) => { const next = clone(site); next.meta.links.resumePdf = value; return siteSchema.safeParse(next).success; };
  assert.equal(withResume(site.meta.links.resumePdf), true, "the real resume path is accepted");
  assert.equal(withResume("/resume/file.pdf"), true);
  const backslash = String.fromCharCode(92);
  assert.equal(`/${backslash}evil.com`.length, 10, "the probe really holds a backslash");
  for (const bad of [`/${backslash}evil.com`, "//evil.com", `/a${backslash}b`, "evil.com", "/a b", "https://evil.com"]) {
    assert.equal(withResume(bad), false, `should reject ${JSON.stringify(bad)}`);
  }
  const demoIndex = site.caseStudies.findIndex((entry) => entry.links.demo !== null);
  assert.ok(demoIndex >= 0, "the real content has a demo path");
  const badDemo = clone(site);
  badDemo.caseStudies[demoIndex].links.demo = `/${backslash}evil.com`;
  assert.equal(siteSchema.safeParse(badDemo).success, false, "demo links use the same rule");
});

test("rails: four in order, unique card slugs, and every case study opened from a card in rail order", () => {
  assert.deepEqual(site.work.rails.map((rail) => rail.id), [...RAIL_IDS]);
  const swapped = clone(site);
  [swapped.work.rails[0], swapped.work.rails[1]] = [swapped.work.rails[1], swapped.work.rails[0]];
  assert.equal(siteSchema.safeParse(swapped).success, false, "rail order is fixed");
  const duplicate = clone(site);
  duplicate.work.rails[1].cards.push(clone(duplicate.work.rails[0].cards[0]));
  assert.equal(siteSchema.safeParse(duplicate).success, false, "card slugs are unique");
  const orphan = clone(site);
  orphan.work.rails[0].cards[0].actions[0] = { kind: "open", href: "/work/no-such-case" };
  assert.equal(siteSchema.safeParse(orphan).success, false, "an Open action needs a case study");
  const unopened = clone(site);
  unopened.caseStudies.push({ ...clone(site.caseStudies[0]), slug: "never-opened" });
  assert.equal(siteSchema.safeParse(unopened).success, false, "a case study no card opens fails");
  const reordered = clone(site);
  reordered.caseStudies.reverse();
  assert.equal(siteSchema.safeParse(reordered).success, false, "case studies follow rail order");
});

test("card actions: kinds and URL shapes are enforced", () => {
  // The portfolio card opens no case study, so swapping its actions tests the action rules alone.
  const withAction = (action) => {
    const next = clone(site);
    next.work.rails.flatMap((rail) => rail.cards).find((card) => card.slug === "portfolio").actions = [action];
    return siteSchema.safeParse(next).success;
  };
  assert.equal(withAction({ kind: "code", href: "https://github.com/Joshua7792/blog-poster" }), true);
  assert.equal(withAction({ kind: "code", href: "https://github.com/someone-else/repo" }), false, "only the owner's repos");
  assert.equal(withAction({ kind: "code", href: "http://github.com/Joshua7792/blog-poster" }), false, "https only");
  for (const repo of ["holbertonschool-AirBnB_clone_v2", "a.b", "x"]) {
    assert.equal(withAction({ kind: "code", href: `https://github.com/Joshua7792/${repo}` }), true, repo);
  }
  for (const repo of [".", "..", "Portfolio.git", "a/b", ""]) {
    assert.equal(withAction({ kind: "code", href: `https://github.com/Joshua7792/${repo}` }), false, `rejects ${JSON.stringify(repo)}`);
  }
  assert.equal(withAction({ kind: "demo", href: "https://evil.com" }), false, "demos are same-site /demo/<slug>");
  assert.equal(withAction({ kind: "private", label: "Code private (employer)" }), false, "a note alone is not enough");
  assert.equal(withAction({ kind: "open", href: "//evil.com" }), false);
});

test("site-data reads the content object through reformatting, braces in strings and trailing code", () => {
  const file = (body, tail = "") => `import "server-only";\nexport const site = siteSchema.parse(\n  ${body}\n);\n${tail}`;
  assert.deepEqual(JSON.parse(extractSiteJson(file('{ "a": { "b": "x } { y" } }', "export const other = {};\n"))), { a: { b: "x } { y" } });
  assert.deepEqual(JSON.parse(extractSiteJson(file(String.raw`{"q": "say \"}\" ok"}`))), { q: 'say "}" ok' });
  assert.throws(() => extractSiteJson("export const site = {};"), /not found/);
  assert.throws(() => extractSiteJson(file('{ "a": 1')), /never closes/);
});
