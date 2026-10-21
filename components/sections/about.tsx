import { Chip } from "@/components/ui/chip";
import { ImageFrame } from "@/components/ui/image-frame";
import { Port } from "@/components/ui/port";
import type { AboutContent } from "@/content/schema";
import styles from "./about.module.css";

/**
 * Act 2, Grounding (SCORE.md §4.2): authored silence. A flow act with no Reveal and no motion of any kind, so the stage
 * after the live hero reads as a person talking. The port connector is simply drawn (it is outside a Reveal).
 */
export function About({ content: about }: { content: AboutContent }) {
  return (
    <section aria-labelledby="about-heading" className={styles.about} data-sc-act="flow" id="about">
      <div className={`container ${styles.grid}`}>
        <div className={styles.text}>
          <h2 className="t-h2 port-anchor" id="about-heading"><Port />{about.heading}</h2>
          <p className={`t-body ${styles.bio}`}>{about.bio}</p>
          <ul className={styles.chips}>
            {about.chips.map((chip) => <li key={chip}><Chip>{chip}</Chip></li>)}
          </ul>
        </div>
        <div className={styles.photo}>
          <ImageFrame alt={about.portraitAlt} className={styles.frame} required sizes="(min-width: 1024px) 24rem, 18rem" src="/images/about-portrait.webp" />
        </div>
      </div>
    </section>
  );
}
