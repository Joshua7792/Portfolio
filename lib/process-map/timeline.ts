/*
 * Process map timeline (SCORE.md §2.2 states S0 to S5, lane L2). Maps the act's progress p (0 to 1, from the act
 * runtime's subscribe()) to every scalar the stage draws. Pure; no imports, so node:test loads it directly.
 *
 *   S0 Ground    0.00–0.04  loop drawn at rest, nodes dim
 *   S1 Loop runs 0.04–0.30  the marker travels; node i lights at 0.04 + 0.26 × i / n
 *   S2 Repeat    0.30–0.42  second lap; every node dims to 70% and back once
 *   S3 Collapse  0.42–0.66  sequenced so no two labels ever share a box (V review H4):
 *                           arcs undraw (0.42–0.52) while the absorbed steps dissolve in place (0.42–0.50);
 *                           the kept steps travel together (0.49–0.60), labels hidden while in flight;
 *                           the stages fade in (0.59–0.66) and "Still done by people" once the kept row has settled (0.60–0.66)
 *   S4 Pipeline  0.66–0.88  line draws (0.66–0.74); pulse runs (0.74–0.86); figure counts (0.76–0.84); glow rises
 *   S5 Settle    0.88–1.00  nothing moves (an authored hold: the stage declares data-sc-verify-hold)
 */

export const WINDOWS = {
  ground: 0.04,
  loopEnd: 0.3,
  repeatEnd: 0.42,
  undrawEnd: 0.52,
  dissolveEnd: 0.5,
  travelStart: 0.49,
  travelEnd: 0.6,
  fadeStart: 0.59,
  headingStart: 0.6,
  collapseEnd: 0.66,
  lineEnd: 0.74,
  pulseStart: 0.74,
  pulseEnd: 0.86,
  countStart: 0.76,
  countEnd: 0.84,
  pipelineEnd: 0.88,
} as const;

const W = WINDOWS;

/** Node fill at rest (S0) and at the bottom of the S2 dip. */
export const DIM = { rest: 0.45, repeat: 0.7 } as const;
/** The radial light field peaks at 12% (TOKENS: --glow is 16%, so the layer runs to 0.75 opacity). */
export const GLOW_PEAK = 0.12 / 0.16;

const clamp01 = (v: number): number => (v <= 0 || Number.isNaN(v) ? 0 : v >= 1 ? 1 : v);
const span = (p: number, from: number, to: number): number => clamp01((p - from) / (to - from));
/** smoothstep, for the opacity ramps that are not node travel. */
const smooth = (t: number): number => t * t * (3 - 2 * t);

export type Frame = {
  state: 0 | 1 | 2 | 3 | 4 | 5;
  /** Nodes lit so far (node i is lit when i < lit). */
  lit: number;
  /** Fill opacity of lit nodes (1, dipping to 0.7 in S2). Unlit nodes sit at DIM.rest. */
  fill: number;
  /** Marker position in node units (L = i at node i) and its opacity. */
  lap: number;
  markerOpacity: number;
  /** Arc undraw 0..1 (0 drawn, 1 gone); the "next cycle" label fades with it. */
  undraw: number;
  /** Absorbed steps dissolving in place: 0 whole, 1 gone. */
  dissolve: number;
  /** Travel of the kept steps (0 loop, 1 kept row), linear; layout eases it. */
  collapse: number;
  /** Stage nodes fade in. */
  handoff: number;
  /** "Still done by people" and the kept-only lines fade in, after the kept steps have landed. */
  heading: number;
  /** Pipeline line draw 0..1. */
  line: number;
  /** Pulse position 0..1 along the stages, and its opacity. */
  pulse: number;
  pulseOpacity: number;
  /** Light field opacity 0..GLOW_PEAK. */
  glow: number;
  /** The figure's displayed integer (null when there is no figure). */
  count: number | null;
};

export function stateAt(p: number): Frame["state"] {
  if (p < W.ground) return 0;
  if (p < W.loopEnd) return 1;
  if (p < W.repeatEnd) return 2;
  if (p < W.collapseEnd) return 3;
  if (p < W.pipelineEnd) return 4;
  return 5;
}

/** Everything the stage draws at progress p, for n before steps and an optional real figure. */
export function frameAt(pIn: number, n: number, figure: number | null): Frame {
  const p = clamp01(pIn);
  const state = stateAt(p);
  const perNode = (W.loopEnd - W.ground) / n;
  const lit = state === 0 ? 0 : state >= 3 ? n : Math.min(n, Math.floor((p - W.ground) / perNode + 1e-9) + 1);
  const dip = state === 2 ? Math.sin(Math.PI * span(p, W.loopEnd, W.repeatEnd)) : 0;
  const lap = state === 0 ? 0 : (Math.min(p, W.repeatEnd + 0.04) - W.ground) / perNode;
  const markerOpacity = smooth(span(p, W.ground, W.ground + 0.02)) * (1 - smooth(span(p, W.repeatEnd, W.repeatEnd + 0.04)));
  const pulseT = span(p, W.pulseStart, W.pulseEnd);
  const pulseOpacity = p <= W.pulseStart || p >= W.pulseEnd ? 0 : Math.min(1, pulseT / 0.12, (1 - pulseT) / 0.12);
  return {
    state,
    lit,
    fill: 1 - (1 - DIM.repeat) * dip,
    lap,
    markerOpacity,
    undraw: smooth(span(p, W.repeatEnd, W.undrawEnd)),
    dissolve: smooth(span(p, W.repeatEnd, W.dissolveEnd)),
    collapse: span(p, W.travelStart, W.travelEnd),
    handoff: smooth(span(p, W.fadeStart, W.collapseEnd)),
    heading: smooth(span(p, W.headingStart, W.collapseEnd)),
    line: span(p, W.collapseEnd, W.lineEnd),
    pulse: pulseT,
    pulseOpacity,
    glow: GLOW_PEAK * smooth(span(p, W.collapseEnd, W.pipelineEnd)),
    count: figure === null ? null : Math.round(figure * span(p, W.countStart, W.countEnd)),
  };
}

const dp2 = (v: number): string => v.toFixed(2);

/** data-sc-verify-state: `S{state}|{litCount}|{collapse}|{line}|{pulse}` (SCORE §2.2), read by the scroll-craft harness. */
export const verifyState = (f: Frame): string => `S${f.state}|${f.lit}|${dp2(f.collapse)}|${dp2(f.line)}|${dp2(f.pulse)}`;
