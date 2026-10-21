import type { ReactNode } from "react";
import { Port } from "@/components/ui/port";
import { Reveal } from "@/components/ui/reveal";
import type { HowIWorkContent, StageId } from "@/content/schema";
import styles from "./how-i-work.module.css";

const ID: StageId = "how-i-work";

type HowIWorkProps = { content: HowIWorkContent; children?: ReactNode };

/**
 * Act 4, Method + fit (SCORE.md §4.2): flow + in, one act. The four steps as stages on a routed line, then `children`
 * (the fit ledger, <ProofGrid />, passed by page.tsx) inside the same section. Plain reveals only: a per-row effect
 * would repeat v1's signature. The step numbers are a CSS counter (the order is information), not copy.
 */
export function HowIWork({ content, children }: HowIWorkProps) {
  return (
    <section aria-labelledby={`${ID}-heading`} className={`container ${styles.section}`} data-sc-act="flow" id={ID}>
      <Reveal>
        <h2 className="t-h2 port-anchor" id={`${ID}-heading`}><Port />{content.heading}</h2>
      </Reveal>
      <ol className={styles.steps}>
        {content.steps.map((step, index) => (
          <li key={step.title}>
            <Reveal className={styles.step} index={index}>
              <span aria-hidden="true" className={`t-label ${styles.num}`} />
              <h3 className="t-h3">{step.title}</h3>
              <p className="t-body text-soft measure">{step.body}</p>
            </Reveal>
          </li>
        ))}
      </ol>
      {children}
    </section>
  );
}
