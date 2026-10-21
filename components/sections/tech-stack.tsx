import type { StageId } from "@/content/schema";
import { techStack } from "@/content/tech-stack";
import { Reveal } from "@/components/ui/reveal";
import { TechStackBoard } from "./tech-stack-board";
import { toRows } from "./tech-stack-rows";
import styles from "./tech-stack.module.css";

const ID: StageId = "stack";

/**
 * Act 3, Tech stack (PLAN.md §2.4, D17): glass tiles in an inverted pyramid plus group chips. The data is validated in
 * content/tech-stack.ts and the row sizes are computed here on the server, so the markup is identical on every visit
 * and the interactive part (TechStackBoard) is the only client code. Takes no props.
 */
export function TechStack() {
  const rows = toRows(techStack.tiles).map((row) => row.length);
  return (
    <section aria-labelledby="stack-heading" className={styles.section} data-sc-act="flow" id={ID}>
      <div className={`container ${styles.inner}`}>
        <Reveal>
          <h2 className="t-h2" id="stack-heading">{techStack.heading}</h2>
        </Reveal>
        <Reveal className={styles.boardWrap} index={1}>
          <TechStackBoard allLabel={techStack.allLabel} groups={techStack.groups} groupsLabel={techStack.groupsLabel} rows={rows} tiles={techStack.tiles} />
        </Reveal>
      </div>
    </section>
  );
}
