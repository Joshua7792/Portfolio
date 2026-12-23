import { Port } from "@/components/ui/port";
import { Reveal } from "@/components/ui/reveal";
import type { StageId, WorkContent } from "@/content/schema";
import { cardMedia } from "@/lib/card-media";
import { ProjectCard } from "./project-card";
import styles from "./work-rail.module.css";
import { RailScroller } from "./work-rail.region";

const ID: StageId = "work";

type WorkRailProps = { content: WorkContent };

/**
 * Act 4, Portfolio (PLAN.md §2.5, D19): a flow act with four unpinned category rails, so the section scrolls like the
 * page and adds no pinned or dead scroll. Lateral travel is the visitor's: each rail is a native horizontal scroller
 * with snap, prev/next buttons and a progress line (RailScroller), swiped on phones. Cards are server-rendered;
 * only the scroller is a client island.
 */
export function WorkRail({ content }: WorkRailProps) {
  return (
    <section aria-labelledby={`${ID}-heading`} className={`section-pad ${styles.act}`} data-sc-act="flow" id={ID}>
      <Reveal className={`container ${styles.intro}`}>
        <h2 className="t-h2 port-anchor" id={`${ID}-heading`}><Port />{content.sectionHeading}</h2>
        <p className="t-body text-soft">{content.railIntro}</p>
      </Reveal>
      <div className={styles.rails}>
        {content.rails.map((rail, index) => {
          // The first rail (professional systems) leads at the largest size, and so does a pair, which then fills the row.
          // Any other rail with pictures is wide; a text rail is compact.
          const size = index === 0 || rail.cards.length === 2 ? "lead" : rail.cards.some((card) => cardMedia(card.slug)) ? "wide" : "compact";
          const headingId = `${rail.id}-heading`;
          return (
            <RailScroller size={size} headingId={headingId} key={rail.id} label={rail.heading} trackId={`${rail.id}-track`}
              header={<>
                <h3 className={`t-h3 ${styles.railHeading}`} id={headingId}>{rail.heading}</h3>
                <p className={`t-small ${styles.railIntro}`}>{rail.intro}</p>
              </>}>
              {rail.cards.map((card) => (
                <li className={styles.slot} data-links={card.actions.length > 2 ? "many" : undefined} key={card.slug}>
                  <ProjectCard card={card} />
                </li>
              ))}
            </RailScroller>
          );
        })}
      </div>
    </section>
  );
}
