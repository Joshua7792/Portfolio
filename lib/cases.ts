import type { CaseStudy } from "@/content/schema";
import { site } from "@/content/site";

export type CaseEntry = { study: CaseStudy; previous: CaseStudy; next: CaseStudy };

/**
 * One lookup for the case and demo pages. Returns null for an unknown slug (the route 404s). Previous and next wrap
 * through caseStudies, which the schema keeps in rail order.
 */
export function getCase(slug: string): CaseEntry | null {
  const studies = site.caseStudies;
  const index = studies.findIndex((entry) => entry.slug === slug);
  if (index === -1) return null;
  const count = studies.length;
  return { study: studies[index], previous: studies[(index - 1 + count) % count], next: studies[(index + 1) % count] };
}
