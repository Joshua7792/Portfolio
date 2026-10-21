import type { MetadataRoute } from "next";
import { site } from "@/content/site";
import { availableDemos } from "@/lib/demos";
import { siteUrl } from "@/lib/site-url";

// Every prerendered route: the landing page, each case study and each demo whose build output exists.
export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteUrl().origin;
  const studies = site.caseStudies.map((study) => ({ url: `${origin}/work/${study.slug}`, priority: 0.8 }));
  const demos = availableDemos().map((path) => ({ url: `${origin}${path}`, priority: 0.5 }));
  return [{ url: `${origin}/`, priority: 1 }, ...studies, ...demos];
}
