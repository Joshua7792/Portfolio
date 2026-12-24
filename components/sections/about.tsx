import { AvatarStage } from "@/components/about/avatar-stage";
import { Chip } from "@/components/ui/chip";
import { Port } from "@/components/ui/port";
import type { AboutContent } from "@/content/schema";
import styles from "./about.module.css";

/**
 * Act 2, About (PLAN.md §2.3, D25): the page's signature moment now that the process map is gone. Copy left in four
 * beats (what he builds, where he proves it, how he builds, the demo to open), the avatar stage right. The copy holds still;
 * the stage is the one thing that moves: the robot turns toward the visitor and waves once on entry, then idles and
 * follows the pointer. A flow act, not a pin: the wave is time-based, so pinning would hold scroll while nothing tied to
 * scroll changes (dead scroll), and a one-viewport sticky frame would clip four paragraphs on short screens. On desktop
 * the stage is sticky inside the grid instead, so it stays in view while the copy is read, with no added scroll length.
 * Phones get the poster above the copy (CSS order only; the DOM keeps heading first).
 */
export function About({ content: about }: { content: AboutContent }) {
  const [lead, ...beats] = about.paragraphs;
  return (
    <section aria-labelledby="about-heading" className={styles.about} data-sc-act="flow" id="about">
      <div className={`container ${styles.grid}`}>
        <div className={styles.text}>
          <h2 className={`t-h2 port-anchor ${styles.heading}`} id="about-heading"><Port />{about.heading}</h2>
          <p className={styles.lead}>{lead}</p>
          <div className={styles.beats}>
            {beats.map((text) => <p className={`t-body ${styles.beat}`} key={text}>{text}</p>)}
          </div>
          <ul className={styles.chips}>
            {about.chips.map((chip) => <li key={chip}><Chip>{chip}</Chip></li>)}
          </ul>
        </div>
        <div className={styles.side}>
          <AvatarStage alt={about.avatar.alt} credit={about.avatar.credit} />
        </div>
      </div>
    </section>
  );
}
