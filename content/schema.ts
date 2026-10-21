import { z } from "zod";

/*
 * Content contract for the v2 site (TECH.md §5, SCORE.md §2.1). Lane L0 owns this file; every component takes its
 * slice of the parsed object through the types exported at the bottom, so lanes never edit the schema.
 * Imports stay limited to "zod": node:test loads this file with native type stripping (tests/schema.test.mjs).
 */

const nonempty = z.string().min(1);
/** Profile and repository links: https only (no javascript:, data: or plain http). */
const httpsUrl = z.url({ protocol: /^https$/ });
/** Same-site paths: one leading slash, never "//host" or "/\host" (browsers read both as another host), no backslash. */
const sitePath = z.string().regex(/^\/(?![/\\])[^\s\\]*$/, "Must be a same-site path such as /resume/file.pdf");
const caseHref = z.string().regex(/^\/work\/[a-z0-9-]+$/, "Must be a case-study path such as /work/slug");
const status = z.enum(["In production", "In progress", "Paper / sandbox", "Shipped"]);
const metric = z.strictObject({ value: nonempty, label: nonempty });
const slug = nonempty.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
/** Spec §6.13: up to 3 bullets per role; a fourth fails the build instead of vanishing. */
const MAX_BULLETS = 3;
/** The work rail shows exactly four featured projects, then one panel listing the other four. */
export const FEATURED_COUNT = 4;

/** The seven stages of the home page, in scroll order. Each id is the id of its <section> on "/". */
export const STAGE_IDS = ["intro", "about", "process-map", "how-i-work", "work", "record", "resume"] as const;

/** SCORE.md §2.1 processMap caps. Exported so layout code and tests read the same numbers. */
export const PROCESS_MAP_LIMITS = {
  beforeMin: 5,
  beforeMax: 9,
  afterMin: 3,
  afterMax: 4,
  keptMax: 3,
  beforeLabelMax: 28,
  afterLabelMax: 20,
} as const;

/** "technology, AI and automation": the three lead words as the full sentence spells them. */
export function joinLeadWords(words: readonly string[]): string {
  if (words.length < 2) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/** Content stores a stack as "a; b; c". */
export function stackItems(stack: string): string[] {
  return stack.split(";").map((item) => item.trim()).filter(Boolean);
}

const project = z.strictObject({
  slug,
  title: nonempty,
  oneLine: nonempty,
  status,
  stack: nonempty,
  featured: z.boolean(),
  coverAlt: nonempty,
  metrics: z.array(metric).length(3),
});

const caseStudy = z.strictObject({
  slug,
  title: nonempty,
  status,
  period: nonempty,
  role: nonempty,
  stack: nonempty,
  links: z.strictObject({ repo: httpsUrl.nullable(), demo: sitePath.nullable() }),
  demoNote: z.string(),
  problem: nonempty,
  built: z.array(nonempty).min(1),
  architecture: nonempty,
  evidence: z.array(z.strictObject({ file: nonempty, caption: nonempty })).min(1),
  results: z.array(metric).length(3),
  next: nonempty,
});

const stage = z.strictObject({ id: z.enum(STAGE_IDS), label: nonempty });

const L = PROCESS_MAP_LIMITS;
/**
 * SCORE.md §2.1. `absorbedBy` is the zero-based index of the `after` stage that does the step now, or null when the
 * step stays with people. `tool` is omitted when unconfirmed. `figure` is one real number shown in one stage.
 */
export const processMapSchema = z.strictObject({
  heading: nonempty,
  before: z.array(z.strictObject({
    label: nonempty.max(L.beforeLabelMax),
    tool: nonempty.optional(),
    absorbedBy: z.number().int().min(0).nullable(),
  })).min(L.beforeMin).max(L.beforeMax),
  after: z.array(z.strictObject({ label: nonempty.max(L.afterLabelMax), detail: nonempty })).min(L.afterMin).max(L.afterMax),
  keptHuman: z.array(nonempty).max(L.keptMax),
  figure: z.strictObject({ stageIndex: z.number().int().min(0), value: z.string().regex(/^(0|[1-9]\d{0,8})$/, "Must be an integer string without leading zeros") }).optional(),
  captions: z.strictObject({ cycle: nonempty, repeat: nonempty, collapse: nonempty, pipeline: nonempty }),
  caseHref,
  /** Interface labels (exempt from sourcing, listed in content.md processMap). */
  labels: z.strictObject({
    caseLink: nonempty,
    nextCycle: nonempty,
    keptHeading: nonempty,
    beforeHeading: nonempty,
    afterHeading: nonempty,
    cycleAgain: nonempty,
  }),
}).superRefine((map, context) => {
  map.before.forEach((step, index) => {
    if (step.absorbedBy !== null && step.absorbedBy >= map.after.length) {
      context.addIssue({ code: "custom", path: ["before", index, "absorbedBy"],
        message: `absorbedBy ${step.absorbedBy} is outside [0, ${map.after.length})` });
    }
  });
  if (map.figure && map.figure.stageIndex >= map.after.length) {
    context.addIssue({ code: "custom", path: ["figure", "stageIndex"],
      message: `figure.stageIndex ${map.figure.stageIndex} is outside [0, ${map.after.length})` });
  }
});

export const heroSchema = z.strictObject({
  name: nonempty,
  /** The lead sentence: `before` + one rotating slot cycling `words` + `after`; `full` is the accessible text. */
  lead: z.strictObject({ before: nonempty, words: z.array(nonempty).length(3), after: nonempty, full: nonempty }),
  sub: nonempty,
  ctaLabel: nonempty,
}).superRefine((hero, context) => {
  const expected = hero.lead.before + joinLeadWords(hero.lead.words) + hero.lead.after;
  if (hero.lead.full !== expected) {
    context.addIssue({ code: "custom", path: ["lead", "full"], message: `lead.full must equal "${expected}"` });
  }
});

export const siteSchema = z.strictObject({
  meta: z.strictObject({
    siteTitle: nonempty,
    siteDescription: nonempty.max(155),
    ogTitle: nonempty,
    ogDescription: nonempty,
    name: nonempty,
    roleLine: nonempty,
    location: nonempty,
    links: z.strictObject({ github: httpsUrl, linkedin: httpsUrl, resumePdf: sitePath }),
  }),
  stages: z.strictObject({ items: z.array(stage).length(STAGE_IDS.length), ctaLabel: nonempty }),
  hero: heroSchema,
  about: z.strictObject({ heading: nonempty, bio: nonempty, chips: z.array(nonempty).length(4), portraitAlt: nonempty }),
  processMap: processMapSchema,
  howIWork: z.strictObject({ heading: nonempty, steps: z.array(z.strictObject({ title: nonempty, body: nonempty })).length(4) }),
  proofGrid: z.strictObject({ heading: nonempty, rows: z.array(z.strictObject({ label: nonempty,
    asks: nonempty, built: nonempty, href: caseHref })).length(6) }),
  work: z.strictObject({ sectionHeading: nonempty, railIntro: nonempty, moreLabel: nonempty, projects: z.array(project).length(8) }),
  caseStudies: z.array(caseStudy).length(8),
  experience: z.strictObject({ heading: nonempty, entries: z.array(z.strictObject({ company: nonempty,
    role: nonempty, period: nonempty, location: nonempty, bullets: z.array(nonempty).min(1).max(MAX_BULLETS) })).length(5) }),
  education: z.strictObject({ heading: nonempty, entries: z.array(z.strictObject({ school: nonempty,
    credential: nonempty, period: nonempty, line: z.string() })).length(2) }),
  certifications: z.strictObject({ heading: nonempty, items: z.array(nonempty).length(4) }),
  skills: z.strictObject({ heading: nonempty, groups: z.array(z.strictObject({ label: nonempty, items: z.array(nonempty).min(1) })).min(1) }),
  cta: z.strictObject({ heading: nonempty, body: nonempty, buttonLabel: nonempty }),
  footer: z.strictObject({ line: nonempty,
    links: z.array(z.strictObject({ label: nonempty, href: z.union([httpsUrl, sitePath]) })).length(3) }),
  alsoBuilt: z.strictObject({ heading: nonempty, items: z.array(z.strictObject({ title: nonempty,
    description: z.string(), href: httpsUrl.nullable() })).length(4) }),
}).superRefine((data, context) => {
  const issue = (message: string) => context.addIssue({ code: "custom", message });
  const ids = data.stages.items.map((item) => item.id);
  if (ids.some((id, index) => id !== STAGE_IDS[index])) issue(`stages must be ${STAGE_IDS.join(", ")} in that order`);
  const projects = data.work.projects;
  const cases = data.caseStudies;
  const projectSlugs = new Set(projects.map((item) => item.slug));
  const caseSlugs = new Set(cases.map((item) => item.slug));
  if (projectSlugs.size !== 8 || caseSlugs.size !== 8 || [...projectSlugs].some((value) => !caseSlugs.has(value))) {
    issue("Project and case-study slugs must match uniquely");
  }
  // Pagination walks caseStudies; the rail walks projects. One order keeps "next" equal to the next panel.
  if (projects.some((item, index) => cases[index]?.slug !== item.slug)) issue("caseStudies must follow work.projects order");
  if (projects.filter((item) => item.featured).length !== FEATURED_COUNT) issue(`Exactly ${FEATURED_COUNT} projects must be featured`);
  for (const item of projects) {
    const study = cases.find((entry) => entry.slug === item.slug);
    if (!study) continue;
    if (study.title !== item.title) issue(`${item.slug}: card and case-study titles differ`);
    if (study.status !== item.status) issue(`${item.slug}: card and case-study statuses differ`);
    // The case-study stack is the long form; every card stack item must appear in it. A card item may join two
    // tools with "and" ("Jest and Playwright") where the long form lists them apart ("Jest; Playwright with axe").
    const caseStack = stackItems(study.stack);
    const listed = (entry: string) => caseStack.some((value) => value === entry || value.startsWith(`${entry} `));
    const missing = stackItems(item.stack).filter((entry) => !listed(entry) && !entry.split(/\s+and\s+/).every(listed));
    if (missing.length > 0) issue(`${item.slug}: card stack items missing from the case study: ${missing.join(", ")}`);
  }
  const slugOf = (href: string) => href.slice("/work/".length);
  if (data.proofGrid.rows.some((row) => !projectSlugs.has(slugOf(row.href)))) issue("Proof links must target a case study");
  if (!projectSlugs.has(slugOf(data.processMap.caseHref))) issue("processMap.caseHref must target a case study");
});

/* ---- Frozen component contract: every section takes its slice through one of these types. ---- */
export type Site = z.infer<typeof siteSchema>;
export type StageId = (typeof STAGE_IDS)[number];
export type MetaContent = Site["meta"];
export type StagesContent = Site["stages"];
export type Stage = StagesContent["items"][number];
export type HeroContent = Site["hero"];
export type AboutContent = Site["about"];
export type ProcessMapContent = Site["processMap"];
export type ProcessStep = ProcessMapContent["before"][number];
export type PipelineStage = ProcessMapContent["after"][number];
export type HowIWorkContent = Site["howIWork"];
export type ProofGridContent = Site["proofGrid"];
export type ProofRow = ProofGridContent["rows"][number];
export type WorkContent = Site["work"];
export type Project = WorkContent["projects"][number];
export type CaseStudy = Site["caseStudies"][number];
export type Status = Project["status"];
export type ExperienceContent = Site["experience"];
export type EducationContent = Site["education"];
export type CertificationsContent = Site["certifications"];
export type SkillsContent = Site["skills"];
export type CtaContent = Site["cta"];
export type FooterContent = Site["footer"];
export type FooterLink = FooterContent["links"][number];
export type AlsoBuiltContent = Site["alsoBuilt"];
