/**
 * Motion values from artifacts/scrollcraft/builds/v2/TOKENS.md §4. app/globals.css mirrors the CSS ones as
 * --ease-* / --dur-* tokens; this module is for client code that needs them as numbers or strings.
 */
export const motion = {
  easing: {
    /** Every entrance and UI response. */
    out: "cubic-bezier(0.23, 1, 0.32, 1)",
    /** Node travel in the process collapse, rotating-word swap out. */
    inOut: "cubic-bezier(0.77, 0, 0.175, 1)",
  },
  duration: {
    press: "120ms",
    hover: "160ms",
    ui: "240ms",
    in: "620ms",
    port: "500ms",
    name: "700ms",
    word: "450ms",
    fadeReduced: "200ms",
  },
  /** Numeric twins for timers and WAAPI (ms). */
  ms: {
    press: 120,
    hover: 160,
    ui: 240,
    in: 620,
    port: 500,
    name: 700,
    word: 450,
    wordDwell: 3200,
    fadeReduced: 200,
  },
  distance: {
    /** `flow + in` reveal rise. */
    inRise: "14px",
    /** Hero name chars rise from 0.6em. */
    nameRise: "0.6em",
    /** Rotating word slides up 0.4em on swap. */
    wordSlide: "0.4em",
  },
  delay: {
    /** `flow + in` stagger per sibling, capped at staggerMaxSteps. */
    staggerStep: 60,
    staggerMaxSteps: 5,
    /** Hero name per-char stagger. */
    nameStep: 22,
  },
  /** Lenis, desktop wheel smoothing only (created under html.motion and (pointer: fine)). */
  lenis: { lerp: 0.1, wheelMultiplier: 1, smoothWheel: true, syncTouch: false, anchors: true },
  /** Hero and close systems graph. */
  graph: { pulsePxPerSecond: 900, ambientMs: 2800, ambientMsPhone: 4000 },
  /** The one magnetic CTA (the close). */
  magnet: { strength: 0.28, radius: 120, lerp: 0.15 },
} as const;
