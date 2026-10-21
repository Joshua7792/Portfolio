// Case and demo lookups (lib/cases.ts, lib/demos.ts) against the real content and the real public/ folder (r1-code
// NIT 7, lane B8-V F3). Run from code/ (npm test): lib/assets.ts resolves public/ from the working directory.
// The lib files use the bundler's "@/" alias, extensionless imports and the "server-only" marker; this resolve hook
// gives Node the same three, for this file only.
import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

const root = new URL("../", import.meta.url);
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "server-only") return { url: "data:text/javascript,export {};", shortCircuit: true };
    const aliased = specifier.startsWith("@/") ? new URL(specifier.slice(2), root).href : specifier;
    const local = aliased.startsWith(".") || aliased.startsWith("file:");
    if (local && !/\.[cm]?[jt]sx?$|\.json$/.test(aliased) && context.parentURL?.endsWith(".ts")) return next(`${aliased}.ts`, context);
    return next(aliased, context);
  },
});

const { getCase } = await import("../lib/cases.ts");
const { availableDemos, demoAvailable, demoFile } = await import("../lib/demos.ts");
const { site } = await import("../content/site.ts");
const { DEMO_FILES } = await import("../lib/rails.ts");

const studies = site.caseStudies;

test("getCase: unknown slugs return null (the route 404s)", () => {
  for (const slug of ["", "no-such-case", "jacobs-field-app", "EJHA-PROCESS", "../ejha-process"]) assert.equal(getCase(slug), null, JSON.stringify(slug));
});

test("getCase: previous and next wrap through caseStudies in order", () => {
  assert.ok(studies.length >= 3, "enough studies to test a middle entry");
  const first = getCase(studies[0].slug);
  assert.equal(first.study.slug, studies[0].slug);
  assert.equal(first.previous.slug, studies.at(-1).slug, "the first wraps back to the last");
  assert.equal(first.next.slug, studies[1].slug);
  const last = getCase(studies.at(-1).slug);
  assert.equal(last.previous.slug, studies.at(-2).slug);
  assert.equal(last.next.slug, studies[0].slug, "the last wraps forward to the first");
  const middle = getCase(studies[1].slug);
  assert.deepEqual([middle.previous.slug, middle.next.slug], [studies[0].slug, studies[2].slug]);
});

test("demoFile: known demo pages map to their build, anything else is null", () => {
  assert.equal(demoFile("/demo/jacobs-platform"), "/demo/jacobs-platform/index.html");
  // The job hazard analysis app has no live demo (Joshua, 2026-10-21; it redirects to its case page).
  for (const href of ["/demo/ejha-process", "/demo/nope", "/demo-apps/ejha-process/index.html", "", "toString", "__proto__"]) assert.equal(demoFile(href), null, href);
});

test("demoAvailable: true only for a known demo whose build is in public/", () => {
  assert.equal(demoAvailable(null), false);
  assert.equal(demoAvailable("/demo/nope"), false);
  for (const href of Object.keys(DEMO_FILES)) assert.equal(demoAvailable(href), true, `${href}: build present in public/`);
  assert.deepEqual(availableDemos(), Object.keys(DEMO_FILES), "the sitemap lists every built demo");
});
