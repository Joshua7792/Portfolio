import Link from "next/link";
import { Port } from "@/components/ui/port";
import { Reveal } from "@/components/ui/reveal";
import { StatusBadge } from "@/components/ui/status-badge";
import type { StageId, WorkContent } from "@/content/schema";
import { cssVars } from "@/lib/css-vars";
import { ProjectCard } from "./project-card";
import styles from "./work-rail.module.css";
import { RailRegion } from "./work-rail.region";

const ID: StageId = "work";

type WorkRailProps = { content: WorkContent };

/**
 * Act 5, Range (SCORE.md §4.2): pinned pan, span 3.2, at ≥ 768 wide and ≥ 640 tall under html.motion (the pin gate; shorter windows get the flow grid). The track carries data-sc-pan="0.06";
 * the act runtime translates it by (track scrollWidth − window clientWidth) × 1.06 × p, and a focused panel scrolls the
 * window so it sits mid-window (runtime focusin rule; every panel is a direct child of the track). Panels: the intro,
 * the 4 featured projects, then one panel listing the other 4. Below 768 the window is a native swipe region; at ≥ 768
 * with reduced motion (or no JS) it is a two-column grid with no pin. Each panel is a Reveal, so inside the clipped
 * window it settles in as the rail brings it into view.
 */
export function WorkRail({ content }: WorkRailProps) {
  const featured = content.projects.filter((project) => project.featured);
  const more = content.projects.filter((project) => !project.featured);
  return (
    <section className={styles.act} data-sc-act="pan" id={ID} style={cssVars({ "--span": "3.2" })}>
      <RailRegion className={`section-pad ${styles.window}`} labelledBy={`${ID}-heading`}>
        <div className={styles.track} data-sc-pan="0.06">
          <Reveal className={styles.intro}>
            <h2 className="t-h2 port-anchor" id={`${ID}-heading`}><Port />{content.sectionHeading}</h2>
            <p className="t-body text-soft">{content.railIntro}</p>
          </Reveal>
          {featured.map((project, index) => (
            <Reveal className={styles.panel} index={Math.min(index + 1, 2)} key={project.slug}>
              <ProjectCard project={project} variant="rail" />
            </Reveal>
          ))}
          <Reveal className={styles.more}>
            <h3 className="t-h3">{content.moreLabel}</h3>
            <ul className={styles.list}>
              {more.map((project) => (
                <li key={project.slug}>
                  <Link className={`t-body ${styles.moreLink}`} href={`/work/${project.slug}`}>{project.title}</Link>
                  <p className={`t-small ${styles.moreLine}`}>{project.oneLine}</p>
                  <StatusBadge status={project.status} />
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </RailRegion>
    </section>
  );
}
