import { Port } from "@/components/ui/port";
import { Reveal } from "@/components/ui/reveal";
import type { ExperienceContent } from "@/content/schema";
import styles from "./experience.module.css";

/**
 * The timeline inside the record act (flow + draw). Each role owns the line segment that runs from its node down to the
 * next node, and each segment draws as the viewport's middle line crosses it (experience.module.css), so the line is
 * complete exactly when the last role is mid-viewport. The schema caps bullets at 3, so every bullet in content renders.
 * The heading labels the whole Record section (record.tsx); this is a plain block, not a second landmark.
 */
export function Experience({ content }: { content: ExperienceContent }) {
  const { heading, entries } = content;
  return (
    <div className={`container ${styles.section}`}>
      <Reveal>
        <h2 className="t-h2 port-anchor" id="experience-heading"><Port />{heading}</h2>
      </Reveal>
      <ol className={styles.timeline}>
        {entries.map((entry, index) => (
          <li key={`${entry.company}-${entry.role}`}>
            <Reveal className={styles.item} index={Math.min(index, 1)}>
              <p className={`t-label text-soft ${styles.date}`}>{entry.period}</p>
              <div aria-hidden="true" className={styles.rail}>
                <span className={styles.segment} />
                <span className={styles.node} />
              </div>
              <div className={styles.content}>
                <h3 className="t-h3">{entry.role}</h3>
                <p className={`t-body ${styles.company}`}>{entry.company}, {entry.location}</p>
                <ul className={styles.bullets}>
                  {entry.bullets.map((bullet) => <li className="t-body" key={bullet}>{bullet}</li>)}
                </ul>
              </div>
            </Reveal>
          </li>
        ))}
      </ol>
    </div>
  );
}
