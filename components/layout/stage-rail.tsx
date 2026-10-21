"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DownloadIcon } from "@/components/ui/icon";
import type { MetaContent, StagesContent } from "@/content/schema";
import { cssVars } from "@/lib/css-vars";
import { useCurrentStage } from "./use-current-stage";
import styles from "./stage-rail.module.css";

type StageRailProps = { stages: StagesContent; meta: MetaContent };

/** "Joshua Santiago" → "JS". */
const monogram = (name: string) => name.split(/\s+/).map((part) => part[0] ?? "").join("").toUpperCase();

/**
 * Desktop nav on "/" (SCORE.md §7): a fixed, opaque column (168px at ≥ 1280, 56px at 1024 to 1279; globals.css
 * --rail-w and the .chrome-rail switch decide when it shows; port connectors run under it). Seven plain anchors
 * work without JS. With JS the current stage is the act owning the viewport middle (html[data-sc-current], published
 * by the act runtime): its link gets aria-current="step", earlier stages read as passed, and a spine fills to it.
 * Collapsed (< 1280) the labels become tooltips shown on hover and on keyboard focus.
 */
export function StageRail({ stages, meta }: StageRailProps) {
  const current = useCurrentStage();
  const index = stages.items.findIndex((stage) => stage.id === current);
  const total = stages.items.length;
  return (
    <nav aria-label="Stages" className={styles.rail}>
      <div className={styles.head}>
        {/* The accessible name starts with the visible "JS" (WCAG 2.5.3 Label in Name). */}
        <Link aria-label={`${monogram(meta.name)}, ${meta.name}`} className={styles.monogram} href="/#intro">{monogram(meta.name)}</Link>
      </div>
      <ol className={styles.list} style={cssVars({ "--i": String(Math.max(index, 0)), "--n": String(total) })}>
        <li aria-hidden="true" className={styles.spine}><span className={styles.fill} data-active={index >= 0} /></li>
        {stages.items.map((stage, i) => {
          const state = index < 0 ? "ahead" : i < index ? "passed" : i === index ? "current" : "ahead";
          return (
            <li key={stage.id}>
              <a aria-current={state === "current" ? "step" : undefined} className={styles.node} data-state={state} href={`/#${stage.id}`}>
                <span aria-hidden="true" className={styles.dot} />
                <span className={`t-rail ${styles.label}`}>{stage.label}</span>
              </a>
            </li>
          );
        })}
      </ol>
      <Button className={styles.cta} download href={meta.links.resumePdf}>
        <span className={`t-rail ${styles.label} ${styles.ctaLabel}`}>{stages.ctaLabel}</span><DownloadIcon />
      </Button>
    </nav>
  );
}
