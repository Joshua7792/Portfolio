import { z } from "zod";

/*
 * Content contract for the site (TECH.md §5; v3 work rails per PLAN.md §2.5, lane P8-L3). One lane owns this file per
 * wave; every component takes its slice of the parsed object through the types exported at the bottom.
 * Imports stay limited to "zod": node:test loads this file with native type stripping (tests/schema.test.mjs).
 */

const nonempty = z.string().min(1);
/** Profile and repository links: https only (no javascript:, data: or plain http). */
const httpsUrl = z.url({ protocol: /^https$/ });
/** Same-site paths: one leading slash, never "//host" or "/\host" (browsers read both as another host), no backslash. */
const sitePath = z.string().regex(/^\/(?![/\\])[^\s\\]*$/, "Must be a same-site path such as /resume/file.pdf");
const slugPattern = "[a-z0-9]+(?:-[a-z0-9]+)*";
const slug = nonempty.regex(new RegExp(`^${slugPattern}$`));
/**
 * Card and case statuses. StatusBadge (components/ui/status-badge.tsx) maps each one to a glyph, so a new status is a
 * type error there. "Past project, prototype" is the job hazard analysis app (Joshua, 2026-12-23: it stays
 * on the site as a past project); "In use" is a tool I run but did not write.
 */
const status = z.enum(["In production", "In progress", "Paper / sandbox", "Shipped", "Past project, prototype", "In use"]);
const metric = z.strictObject({ value: nonempty, label: nonempty });
/** Spec §6.13: up to 3 bullets per role; a fourth fails the build instead of vanishing. */
const MAX_BULLETS = 3;

/** The owner of every public repository a card links to. */
export const GITHUB_OWNER = "Joshua7792";
/** A repo name in GitHub's character set, but never "." or ".." and never a ".git" suffix (a clone URL, not the page). */
export const REPO_NAME_PATTERN = String.raw`(?!\.{1,2}$)(?!.*\.git$)[A-Za-z0-9._-]+`;

/** The home page's four portfolio rails, in order (PLAN.md §2.5, D19). Each id prefixes the rail's DOM ids. */
export const RAIL_IDS = ["work-systems", "software", "schoolwork", "labs"] as const;

/** The six stages of the home page, in scroll order (D25). Each id is the id of its <section> on "/". */
export const STAGE_IDS = ["intro", "about", "stack", "work", "record", "resume"] as const;

/** "technology, AI and automation": the three lead words as the full sentence spells them. */
export function joinLeadWords(words: readonly string[]): string {
  if (words.length < 2) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/** Content stores a stack as "a; b; c". */
export function stackItems(stack: string): string[] {
  return stack.split(";").map((item) => item.trim()).filter(Boolean);
}

/**
 * A card action. open: a case study (/work/<slug>); demo: a synthetic-data demo page (/demo/<slug>), rendered only
 * when its build output exists (lib/demos.ts); code: a public repository of GITHUB_OWNER; private: a plain note in the
 * code slot ("Code private (employer)"). open and code take a label when one card holds several of them.
 */
const action = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("open"), href: z.string().regex(new RegExp(`^/work/${slugPattern}$`)), label: nonempty.optional() }),
  z.strictObject({ kind: z.literal("demo"), href: z.string().regex(new RegExp(`^/demo/${slugPattern}$`)) }),
  z.strictObject({ kind: z.literal("code"), href: httpsUrl.regex(new RegExp(`^https://github\\.com/${GITHUB_OWNER}/${REPO_NAME_PATTERN}$`)),
    label: nonempty.optional() }),
  z.strictObject({ kind: z.literal("private"), label: nonempty }),
]);

/** One portfolio card (dryd3n ledger §3 shape): rails never branch on category, only the data differs. */
const card = z.strictObject({
  slug,
  name: nonempty,
  summary: nonempty,
  status: status.optional(),
  tags: z.array(nonempty).min(1).max(6),
  /** Sourced non-language numbers. Cards with public code also get language shares from content/repo-stats.json. */
  stats: z.array(metric).max(3),
  actions: z.array(action).min(1),
});

const rail = z.strictObject({ id: z.enum(RAIL_IDS), heading: nonempty, intro: nonempty, cards: z.array(card).min(1) });

const caseStudy = z.strictObject({
  slug,
  title: nonempty,
  status,
  /** The case page lead, also its social description. */
  oneLine: nonempty,
  coverAlt: nonempty,
  period: nonempty,
  role: nonempty,
  stack: nonempty,
  links: z.strictObject({ repo: httpsUrl.nullable(), demo: sitePath.nullable() }),
  demoNote: z.string(),
  problem: nonempty,
  built: z.array(nonempty).min(1),
  architecture: nonempty,
  /** `label` is the accessible name of a walkthrough video (walkthrough.webm); images use their caption. */
  evidence: z.array(z.strictObject({ file: nonempty, caption: nonempty, label: nonempty.optional() })).min(1),
  results: z.array(metric).length(3),
  next: nonempty,
});

const stage = z.strictObject({ id: z.enum(STAGE_IDS), label: nonempty });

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
  about: z.strictObject({ heading: nonempty, paragraphs: z.array(nonempty).length(4), chips: z.array(nonempty).length(4),
    avatar: z.strictObject({ alt: nonempty, credit: nonempty }) }),
  work: z.strictObject({ sectionHeading: nonempty, railIntro: nonempty, rails: z.array(rail).length(RAIL_IDS.length) }),
  caseStudies: z.array(caseStudy).min(1),
  experience: z.strictObject({ heading: nonempty, entries: z.array(z.strictObject({ company: nonempty,
    role: nonempty, period: nonempty, location: nonempty, bullets: z.array(nonempty).min(1).max(MAX_BULLETS) })).length(5) }),
  education: z.strictObject({ heading: nonempty, entries: z.array(z.strictObject({ school: nonempty,
    credential: nonempty, period: nonempty, line: z.string() })).length(3) }),
  certifications: z.strictObject({ heading: nonempty, items: z.array(nonempty).length(3) }),
  cta: z.strictObject({ heading: nonempty, body: nonempty, buttonLabel: nonempty }),
  footer: z.strictObject({ line: nonempty,
    links: z.array(z.strictObject({ label: nonempty, href: z.union([httpsUrl, sitePath]) })).length(3) }),
}).superRefine((data, context) => {
  const issue = (message: string) => context.addIssue({ code: "custom", message });
  const ids = data.stages.items.map((item) => item.id);
  if (ids.some((id, index) => id !== STAGE_IDS[index])) issue(`stages must be ${STAGE_IDS.join(", ")} in that order`);
  const rails = data.work.rails;
  if (rails.some((item, index) => item.id !== RAIL_IDS[index])) issue(`rails must be ${RAIL_IDS.join(", ")} in that order`);
  const cards = rails.flatMap((item) => item.cards);
  const cardSlugs = cards.map((item) => item.slug);
  if (new Set(cardSlugs).size !== cardSlugs.length) issue("Card slugs must be unique");
  const caseSlugs = data.caseStudies.map((item) => item.slug);
  if (new Set(caseSlugs).size !== caseSlugs.length) issue("Case-study slugs must be unique");
  for (const item of cards) {
    const notes = item.actions.filter((entry) => entry.kind === "private").length;
    if (notes === item.actions.length) issue(`${item.slug}: a card needs one action besides the note`);
    if (notes > 1) issue(`${item.slug}: one private note at most`);
  }
  // Pagination walks caseStudies; keep them in the order a visitor meets them on the rails (each first Open action).
  // This also fails an Open action without a case study, and a case study no card opens.
  const opened = [...new Set(cards.flatMap((item) => item.actions.flatMap((entry) => (entry.kind === "open" ? [entry.href.slice("/work/".length)] : []))))];
  if (opened.join() !== caseSlugs.join()) issue(`caseStudies must be exactly the opened cases, in rail order: ${opened.join(", ")}`);
});

/* ---- Component contract: every section takes its slice through one of these types. ---- */
export type Site = z.infer<typeof siteSchema>;
export type StageId = (typeof STAGE_IDS)[number];
export type MetaContent = Site["meta"];
export type StagesContent = Site["stages"];
export type Stage = StagesContent["items"][number];
export type HeroContent = Site["hero"];
export type AboutContent = Site["about"];
export type WorkContent = Site["work"];
export type Rail = WorkContent["rails"][number];
export type RailId = (typeof RAIL_IDS)[number];
export type Card = Rail["cards"][number];
export type CardAction = Card["actions"][number];
export type CaseStudy = Site["caseStudies"][number];
export type Status = z.infer<typeof status>;
export type ExperienceContent = Site["experience"];
export type EducationContent = Site["education"];
export type CertificationsContent = Site["certifications"];
export type CtaContent = Site["cta"];
export type FooterContent = Site["footer"];
export type FooterLink = FooterContent["links"][number];
