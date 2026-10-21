// Schema tests (lane L0 acceptance A5): processMap rejects every bad case in SCORE.md §2.6 item 2 and accepts the real
// content; the hero lead must spell out its rotating words. The real content is read from content/site.ts the same
// way artifacts/audit-content.mjs reads it (site.ts itself is server-only).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { heroSchema, joinLeadWords, PROCESS_MAP_LIMITS, processMapSchema, siteSchema, STAGE_IDS } from "../content/schema.ts";

const source = readFileSync(new URL("../content/site.ts", import.meta.url), "utf8");
const site = JSON.parse(source.slice(source.indexOf("\n{") + 1, source.lastIndexOf("\n}") + 2));
const clone = (value) => structuredClone(value);
const map = () => clone(site.processMap);

function rejects(candidate, why) {
  const result = processMapSchema.safeParse(candidate);
  assert.equal(result.success, false, `should reject: ${why}`);
  return result.error.issues;
}

test("the real content parses, and processMap is the content.md map", () => {
  assert.doesNotThrow(() => siteSchema.parse(site));
  const parsed = processMapSchema.parse(site.processMap);
  assert.equal(parsed.before.length, 5);
  assert.equal(parsed.after.length, 4);
  assert.deepEqual(parsed.before.map((step) => step.absorbedBy), [null, null, null, 2, 3]);
  assert.equal(parsed.before[3].tool, undefined, "row 4 tool omitted (unconfirmed)");
  assert.deepEqual(parsed.keptHuman, []);
  assert.deepEqual(parsed.figure, { stageIndex: 3, value: "26" });
});

test("before outside 5..9 is rejected", () => {
  const four = map();
  four.before = four.before.slice(0, PROCESS_MAP_LIMITS.beforeMin - 1);
  rejects(four, "4 before steps");
  const ten = map();
  while (ten.before.length < PROCESS_MAP_LIMITS.beforeMax + 1) ten.before.push({ label: `Step ${ten.before.length + 1}`, absorbedBy: null });
  rejects(ten, "10 before steps");
  const nine = map();
  while (nine.before.length < PROCESS_MAP_LIMITS.beforeMax) nine.before.push({ label: `Step ${nine.before.length + 1}`, absorbedBy: null });
  assert.equal(processMapSchema.safeParse(nine).success, true, "9 is allowed");
});

test("after outside 3..4 is rejected", () => {
  const two = map();
  two.after = two.after.slice(0, 2);
  two.before = two.before.map((step) => ({ ...step, absorbedBy: step.absorbedBy === null ? null : 0 }));
  two.figure = { stageIndex: 1, value: "26" };
  rejects(two, "2 after stages");
  const five = map();
  five.after.push({ label: "Fifth", detail: "Extra stage." });
  rejects(five, "5 after stages");
  const three = map();
  three.after = three.after.slice(0, 3);
  three.before = three.before.map((step) => ({ ...step, absorbedBy: step.absorbedBy === null ? null : 2 }));
  three.figure = { stageIndex: 2, value: "26" };
  assert.equal(processMapSchema.safeParse(three).success, true, "3 is allowed");
});

test("absorbedBy out of range, negative or fractional is rejected", () => {
  const tooHigh = map();
  tooHigh.before[4].absorbedBy = tooHigh.after.length; // 4 with 4 stages: index out of range
  const issues = rejects(tooHigh, "absorbedBy = after.length");
  assert.deepEqual(issues[0].path, ["before", 4, "absorbedBy"]);
  const negative = map();
  negative.before[0].absorbedBy = -1;
  rejects(negative, "absorbedBy -1");
  const fraction = map();
  fraction.before[0].absorbedBy = 1.5;
  rejects(fraction, "absorbedBy 1.5");
});

test("labels over the character caps are rejected", () => {
  const longBefore = map();
  longBefore.before[0].label = "x".repeat(PROCESS_MAP_LIMITS.beforeLabelMax + 1);
  rejects(longBefore, "before label 29 chars");
  const atCap = map();
  atCap.before[0].label = "x".repeat(PROCESS_MAP_LIMITS.beforeLabelMax);
  assert.equal(processMapSchema.safeParse(atCap).success, true, "28 is allowed");
  const longAfter = map();
  longAfter.after[0].label = "x".repeat(PROCESS_MAP_LIMITS.afterLabelMax + 1);
  rejects(longAfter, "after label 21 chars");
});

test("figure: stage index in range and an integer string; keptHuman at most 3", () => {
  const badIndex = map();
  badIndex.figure = { stageIndex: 4, value: "26" };
  rejects(badIndex, "figure.stageIndex out of range");
  const badValue = map();
  badValue.figure = { stageIndex: 3, value: "26.5" };
  rejects(badValue, "figure value not an integer string");
  const noFigure = map();
  delete noFigure.figure;
  assert.equal(processMapSchema.safeParse(noFigure).success, true, "no figure, no counter");
  const kept = map();
  kept.keptHuman = ["a", "b", "c", "d"];
  rejects(kept, "4 keptHuman lines");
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

test("stages: exactly the seven stage ids, in order", () => {
  assert.deepEqual(site.stages.items.map((stage) => stage.id), [...STAGE_IDS]);
  const swapped = clone(site);
  [swapped.stages.items[1], swapped.stages.items[2]] = [swapped.stages.items[2], swapped.stages.items[1]];
  assert.equal(siteSchema.safeParse(swapped).success, false);
  const badCase = clone(site);
  badCase.processMap.caseHref = "/work/not-a-case";
  assert.equal(siteSchema.safeParse(badCase).success, false, "caseHref must target a case study");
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

test("figure value: an integer string without leading zeros, at most 9 digits (F1.5)", () => {
  const withValue = (value) => { const next = map(); next.figure = { stageIndex: 3, value }; return processMapSchema.safeParse(next).success; };
  for (const good of ["0", "26", "999999999"]) assert.equal(withValue(good), true, `should accept ${good}`);
  for (const bad of ["007", "00", "1000000000", "-1", "", " 26"]) assert.equal(withValue(bad), false, `should reject ${JSON.stringify(bad)}`);
});
