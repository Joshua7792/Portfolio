"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { CLOSE_LIGHT } from "@/lib/graph/close";
import { subscribe } from "@/lib/scroll/acts";

type CloseStageProps = { className: string; routes: number; children: ReactNode };

/** Routes fully lit at progress p: route k's window ends at 0.10 + (k + 1) × 0.60 / routes. */
export function litCount(p: number, routes: number): number {
  const span = (CLOSE_LIGHT.to - CLOSE_LIGHT.from) / routes;
  return Math.max(0, Math.min(routes, Math.floor((p - CLOSE_LIGHT.from) / span + 1e-6)));
}

const STATE = "data-sc-verify-state";
const HOLD = "data-sc-verify-hold";

/**
 * The close's sticky stage. Reads the act's progress from the act runtime (no listener of its own) and publishes what
 * the harness reads: data-sc-verify-state "C|{lit routes}|{p}" and data-sc-verify-hold="true" from p 0.70 on, when every
 * route is lit and nothing moves (SCORE.md §6). When the stage is not pinned (phones, short viewports under the pin
 * gate, reduced motion) the network is drawn fully lit by CSS, so the state reports "all" and the hold is on.
 *
 * Whether the stage is pinned is a layout fact, so it is read once per layout (first delivery and whenever the act or
 * the stage resizes, which is what the pin gate flipping does), never per scroll tick. Attributes are written only when
 * their text changes, and removed on unmount.
 */
export function CloseStage({ className, routes, children }: CloseStageProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = ref.current;
    const act = stage?.parentElement;
    if (!stage || !act) return;
    let pinned: boolean | null = null, p = 0, state = "", hold = "";

    const publish = () => {
      if (pinned === null) pinned = getComputedStyle(stage).position === "sticky";
      const nextState = `C|${pinned ? litCount(p, routes) : "all"}|${p.toFixed(2)}`;
      const nextHold = String(!pinned || p >= CLOSE_LIGHT.to);
      if (nextState !== state) stage.setAttribute(STATE, (state = nextState));
      if (nextHold !== hold) stage.setAttribute(HOLD, (hold = nextHold));
    };
    const relayout = new ResizeObserver(() => {
      pinned = null;
      publish();
    });
    relayout.observe(act);
    relayout.observe(stage);
    const unsubscribe = subscribe(act, (next) => {
      p = next;
      publish();
    });
    return () => {
      unsubscribe();
      relayout.disconnect();
      stage.removeAttribute(STATE);
      stage.removeAttribute(HOLD);
    };
  }, [routes]);

  return <div className={className} data-sc-stage="" ref={ref}>{children}</div>;
}
