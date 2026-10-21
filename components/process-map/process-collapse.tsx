"use client";

import { useEffect, useId, useRef } from "react";
import { useReducedMotion } from "@/lib/scroll/use-reduced-motion";
import { startCollapse } from "./collapse-driver";
import styles from "./process-map.module.css";

export type ProcessCollapseProps = {
  absorbedBy: Array<number | null>;
  stageCount: number;
  keptExtra: number;
  /** The one real figure (integer), or null: no figure, no counter. */
  figure: number | null;
  nextCycle: string;
};

/**
 * The live stage of act 3 (TECH.md §3 "Process collapse"). Renders only decoration (the light field and one aria-hidden
 * SVG for arcs, marker, line and pulse); after hydration, and only with motion allowed, it hands the server-rendered
 * plate to the driver, which marks the stage `data-stage="live"` and moves the same <li> nodes with transforms.
 */
export function ProcessCollapse({ absorbedBy, stageCount, keptExtra, figure, nextCycle }: ProcessCollapseProps) {
  const reduced = useReducedMotion();
  const svgRef = useRef<SVGSVGElement>(null);
  const id = useId().replace(/[^\w-]/g, "");
  const absorbedKey = JSON.stringify(absorbedBy);

  useEffect(() => {
    const svg = svgRef.current;
    if (reduced || !svg) return;
    const driver = startCollapse(svg, { absorbedBy: JSON.parse(absorbedKey) as Array<number | null>, stageCount, keptExtra, figure });
    return () => driver?.destroy();
  }, [reduced, absorbedKey, stageCount, keptExtra, figure]);

  return <>
    <div aria-hidden="true" className={styles.glow} data-pm-glow="" />
    <svg aria-hidden="true" className={styles.wires} focusable="false" ref={svgRef}>
      <defs>
        <marker className={styles.arrowHead} id={`${id}-arrow`} markerHeight="7" markerWidth="7" orient="auto" refX="6" refY="3.5" viewBox="0 0 7 7">
          <path d="M0 0L7 3.5L0 7z" />
        </marker>
        <mask height="100%" id={`${id}-undraw`} maskUnits="userSpaceOnUse" width="100%" x="0" y="0">
          <g data-pm-mask="" fill="none" stroke="#fff" strokeDasharray="1 1" strokeWidth="14" />
        </mask>
      </defs>
      <g className={styles.arcs} data-pm-arcs="" data-pm-arrow={`url(#${id}-arrow)`} mask={`url(#${id}-undraw)`} />
      <text className={styles.cycleLabel} data-pm-label="" dominantBaseline="central" textAnchor="middle">{nextCycle}</text>
      <path className={styles.line} data-pm-line="" pathLength={1} />
      <circle className={styles.marker} data-pm-marker="" r="4" />
      <circle className={styles.pulse} data-pm-pulse="" r="5" />
    </svg>
  </>;
}
