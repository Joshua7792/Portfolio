import type { Metadata } from "next";
import { ClosePort } from "@/components/close/close-port";
import { Hero } from "@/components/hero/hero";
import { ProcessMap } from "@/components/process-map/process-map";
import { About } from "@/components/sections/about";
import { HowIWork } from "@/components/sections/how-i-work";
import { ProofGrid } from "@/components/sections/proof-grid";
import { Record } from "@/components/sections/record";
import { WorkRail } from "@/components/sections/work-rail";
import { site } from "@/content/site";
import { ScrollActs } from "@/lib/scroll/scroll-acts";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/**
 * Home, seven acts in stage order (SCORE.md §4.2): intro, about, process-map, how-i-work (+ fit ledger), work, record,
 * resume. Lane L0 owns this file and it is frozen: each lane fills its component behind the same props.
 */
export default function HomePage() {
  const resumeHref = site.meta.links.resumePdf;
  return <>
    <Hero content={site.hero} resumeHref={resumeHref} />
    <About content={site.about} />
    <ProcessMap content={site.processMap} />
    <HowIWork content={site.howIWork}>
      <ProofGrid content={site.proofGrid} projects={site.work.projects} />
    </HowIWork>
    <WorkRail content={site.work} />
    <Record certifications={site.certifications} education={site.education} experience={site.experience} skills={site.skills} />
    <ClosePort content={site.cta} links={site.footer.links} resumeHref={resumeHref} />
    <ScrollActs />
  </>;
}
