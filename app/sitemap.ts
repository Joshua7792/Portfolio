import type { MetadataRoute } from "next";
import { site } from "@/content/site";
import { siteUrl } from "@/lib/site-url";

// Every prerendered route: the landing page, the eight case studies and the synthetic demo.
export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteUrl().origin;
  const studies = site.caseStudies.map((study) => ({ url: `${origin}/work/${study.slug}`, priority: 0.8 }));
  return [{ url: `${origin}/`, priority: 1 }, ...studies, { url: `${origin}/demo/jacobs-platform`, priority: 0.5 }];
}
