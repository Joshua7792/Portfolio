import Link from "next/link";
import { Port } from "@/components/ui/port";
import type { ProcessMapContent, StageId } from "@/content/schema";
import { figcaptionText, splitFigure } from "@/lib/process-map/figure";
import { ProcessCollapse } from "./process-collapse";
import styles from "./process-map.module.css";

const ID: StageId = "process-map";

/**
 * Caption windows on the act's progress (SCORE §2.2). The four share one grid cell, so each window starts where the
 * last one ends (both at 0 opacity there): two captions are never legible on top of each other (R-3 NIT 2).
 * `pipeline` holds to the end of the pin (no ramp out).
 */
const CUES = { cycle: "0 0.32 0", repeat: "0.32 0.44", collapse: "0.44 0.68", pipeline: "0.68 1 0.3 0" } as const;

type ProcessMapProps = { content: ProcessMapContent };

/**
 * Act 3, the PEAK: "the loop collapses" (SCORE.md §2). The server renders the static plate (§2.4), which is the whole
 * page for no-JS and reduced-motion visitors. The ProcessCollapse island turns the same <li> nodes into the pinned
 * stage with transforms only, so reading order and the screen-reader text never change (§2.5).
 * Props are frozen: page.tsx passes site.processMap.
 */
export function ProcessMap({ content }: ProcessMapProps) {
  const { labels } = content;
  const keptSteps = content.before.filter((step) => step.absorbedBy === null);
  const keptTotal = keptSteps.length + content.keptHuman.length;
  const figure = content.figure && content.figure.stageIndex < content.after.length ? content.figure : null;
  const captions = [
    ["cycle", content.captions.cycle],
    ["repeat", content.captions.repeat],
    ["collapse", content.captions.collapse],
    ["pipeline", content.captions.pipeline],
  ] as const;

  return <>
    <section aria-labelledby={`${ID}-heading`} className={styles.act} data-sc-act="pin" id={ID}>
      <div className={`container ${styles.stage}`} data-sc-stage="">
        <div className={styles.copy}>
          <h2 className={`t-h2 port-anchor ${styles.heading}`} id={`${ID}-heading`}><Port />{content.heading}</h2>
          <div className={styles.captions}>
            {captions.map(([key, text]) => (
              <p className={`t-lead text-soft ${styles.caption}`} data-sc-cue={CUES[key]} key={key}>{text}</p>
            ))}
          </div>
        </div>
        <figure className={styles.map}>
          <ProcessCollapse
            absorbedBy={content.before.map((step) => step.absorbedBy)}
            figure={figure ? Number(figure.value) : null}
            keptExtra={content.keptHuman.length}
            nextCycle={labels.nextCycle}
            stageCount={content.after.length}
          />
          <div className={styles.before}>
            <h3 className={`t-h3 ${styles.colHeading}`}>{labels.beforeHeading}</h3>
            <ol className={styles.steps} data-pm="before">
              {content.before.map((step, index) => (
                <li className={styles.node} key={`${index}-${step.label}`}>
                  <span className={`t-body ${styles.label}`}>{step.label}</span>
                  {/* The space keeps label and tool apart for screen readers that join inline runs. */}
                  {step.tool ? <>{" "}<span className={`t-label ${styles.tool}`}>{step.tool}</span></> : null}
                </li>
              ))}
            </ol>
            <p className={`t-small ${styles.again}`}>{labels.cycleAgain}</p>
          </div>
          <svg aria-hidden="true" className={styles.arrow} focusable="false" viewBox="0 0 48 24">
            <path d="M2 12H44M34 4l10 8-10 8" />
          </svg>
          <div className={styles.after}>
            <h3 className={`t-h3 ${styles.colHeading}`}>{labels.afterHeading}</h3>
            <ol className={styles.steps} data-pm="after">
              {content.after.map((stage, index) => (
                <li className={styles.stageNode} key={`${index}-${stage.label}`}>
                  <span className={`t-body ${styles.stageLabel}`}>
                    {figure?.stageIndex === index ? <StageLabel label={stage.label} value={figure.value} /> : stage.label}
                  </span>{" "}
                  <span className={`t-small ${styles.detail}`}>{stage.detail}</span>
                </li>
              ))}
            </ol>
          </div>
          {keptTotal > 0 ? (
            <div className={styles.kept}>
              <h3 className={`t-h3 ${styles.keptHeading}`} data-pm="kept-heading">{labels.keptHeading}</h3>
              <ul className={styles.keptList} data-pm="kept">
                {/* The before steps that stay with people. The live stage moves the before nodes themselves here, so
                    these copies are visual only in the plate; screen readers read them in both modes. */}
                {keptSteps.map((step, index) => (
                  <li className={`t-body ${styles.keptItem}`} data-pm-dup="" key={`${index}-${step.label}`}>{step.label}</li>
                ))}
                {content.keptHuman.map((line, index) => (
                  <li className={`${styles.node} ${styles.keptItem}`} data-pm-extra="" key={`${index}-${line}`}>
                    <span className={`t-body ${styles.label}`}>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <figcaption className="sr-only">{figcaptionText(content.before.length, content.after.length, keptTotal)}</figcaption>
        </figure>
      </div>
    </section>
    {/* In flow directly after the act, so focus never lands inside the pinned stage (SCORE §2.5). */}
    <p className={`container ${styles.caseLink}`}>
      <Link className="text-link t-body" href={content.caseHref}>{labels.caseLink}</Link>
    </p>
  </>;
}

/**
 * The figure, at its final value in the server HTML. When the label states the number, the count runs in place;
 * otherwise it sits after the label. The visible digits are aria-hidden while they count; the sr-only copy is final.
 */
function StageLabel({ label, value }: { label: string; value: string }) {
  const split = splitFigure(label, value);
  const count = (
    <span className={styles.count}>
      <span aria-hidden="true" data-pm-count="" style={{ minWidth: `${value.length}ch` }}>{value}</span>
      <span className="sr-only">{value}</span>
    </span>
  );
  if (!split) return <>{label} {count}</>;
  return <>{split[0]}{count}{split[2]}</>;
}
