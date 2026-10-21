/*
 * When the About avatar may download three.js (PLAN.md §2.3). Pure, so the decision is unit-tested; the island in
 * components/about/avatar-stage.tsx feeds it live media queries, an IntersectionObserver and a WebGL2 probe.
 * No imports on purpose (node:test loads this file directly).
 */

/** Desktop only. Phones and tablets keep the poster and never request the three chunk. */
export const WIDE_QUERY = "(min-width: 1024px)";
/** Pointer follow needs a mouse or trackpad; touch "hover" fires on tap. */
export const FINE_POINTER_QUERY = "(hover: hover) and (pointer: fine)";
/**
 * "Near" = the stage itself enters the viewport. At 1440x900 the stage starts 128px (14% of a viewport) below the fold,
 * so any margin above that fetched three + the GLB (~480 KB) on page load with no scroll (review p8-r5 NIT 2). The
 * poster shows the opening pose meanwhile, and the greeting waits for half the stage anyway (GREET_THRESHOLD).
 */
export const NEAR_ROOT_MARGIN = "0px";
/** The greeting plays once, the first time this share of the stage is on screen. */
export const GREET_THRESHOLD = 0.5;
/** requestIdleCallback timeout, and the setTimeout delay where it does not exist (Safari). */
export const IDLE_TIMEOUT_MS = 1500;
export const IDLE_FALLBACK_MS = 400;

export type GateInput = {
  wide: boolean;
  reducedMotion: boolean;
  /** navigator.connection.saveData; a visitor saving data keeps the poster. */
  saveData: boolean;
  near: boolean;
  /** null until probed. The probe creates a context, so it runs only once everything else already says yes. */
  webgl2: boolean | null;
};

/**
 * "poster": stop, the poster is the final state (also the no-JS and server state).
 * "wait":   not near yet; keep observing.
 * "probe":  near and allowed; check WebGL2 next.
 * "load":   import the runtime after the page is idle.
 */
export type GateDecision = "poster" | "wait" | "probe" | "load";

export function avatarGate(input: GateInput): GateDecision {
  if (!input.wide || input.reducedMotion || input.saveData) return "poster";
  if (!input.near) return "wait";
  if (input.webgl2 === null) return "probe";
  return input.webgl2 ? "load" : "poster";
}
