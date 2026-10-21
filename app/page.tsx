import type { Metadata } from "next";
import { ClosePort } from "@/components/close/close-port";
import { Hero } from "@/components/hero/hero";
import { About } from "@/components/sections/about";
import { Record } from "@/components/sections/record";
import { TechStack } from "@/components/sections/tech-stack";
import { WorkRail } from "@/components/sections/work-rail";
import { site } from "@/content/site";
import { ScrollActs } from "@/lib/scroll/scroll-acts";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/**
 * Home, six acts in stage order (D25, PLAN.md §2.0, §2.4): intro, about, stack, work, record (experience,
 * education), resume. The process map, How I work and the fit ledger came off the home page on 2026-10-21. Each act fills its
 * component behind the same props.
 */
export default function HomePage() {
  const resumeHref = site.meta.links.resumePdf;
  return <>
    <Hero content={site.hero} resumeHref={resumeHref} />
    <About content={site.about} />
    <TechStack />
    <WorkRail content={site.work} />
    <Record certifications={site.certifications} education={site.education} experience={site.experience} />
    <ClosePort content={site.cta} links={site.footer.links} resumeHref={resumeHref} />
    <ScrollActs />
  </>;
}
