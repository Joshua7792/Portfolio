/*
 * Process map geometry (SCORE.md §2.2 and §2.3, TECH.md §3 "Process collapse", lane L2). Pure functions only: the
 * client island calls them with measured box sizes, and tests/process-map.test.mjs calls them with the same inputs,
 * so what the tests prove (no overlap for 5 to 9 steps at every target size) is what renders.
 *
 * Coordinates are map-area pixels, origin top-left. A Placement is the top-left corner of a node plus a uniform scale
 * applied from that corner (the island writes `translate3d(x, y, 0) scale(s)` with `transform-origin: 0 0`).
 *
 * Two geometries: "ring" (≥ 768: the loop is an ellipse, the pipeline a horizontal line) and "column" (< 768: the loop
 * is a stack of rows with a return bracket, the pipeline a vertical line). When content is denser than the area, the
 * layout keeps every box clear by shrinking the scale, never by letting boxes overlap.
 *
 * No imports on purpose: node:test loads this file directly with native type stripping.
 */

export type Size = { width: number; height: number };
export type Rect = { x: number; y: number; w: number; h: number };
export type Placement = { x: number; y: number; s: number };
export type Point = { x: number; y: number };
export type Mode = "ring" | "column";

export type MapInput = {
  mode: Mode;
  /** The map area. */
  map: Size;
  /** One entry per before step: index of the after stage that does it now, or null (it stays with people). */
  absorbedBy: ReadonlyArray<number | null>;
  /** after.length */
  stages: number;
  /** keptHuman.length: kept lines with no matching before step. */
  keptExtra: number;
  /** Unscaled box of a before node (kept-extra lines use the same box). */
  node: Size;
  /** Unscaled box of a pipeline stage node. */
  stage: Size;
  /** The "Still done by people" heading. */
  heading: Size;
  /** The "next cycle" label on the closing arc (ring) or bracket (column). */
  label: Size;
};

export const GEOMETRY = {
  nodeW: 168,
  nodeWDense: 136,
  denseN: 8,
  denseMapW: 760,
  rxRatio: 0.38,
  rxMax: 440,
  ryRatio: 0.44,
  /** Minimum clear space between two loop nodes on the ring (room for an arc and its arrowhead), and kept nodes. */
  gap: 20,
  /** Minimum clear space to the map edge. */
  pad: 8,
  /** "next cycle" label: tried at these fractions of the radii along the closing arc's mid angle, outermost first. */
  labelRadii: [0.62, 0.5, 0.4, 0.3, 0.2],
  pipelineSpan: 0.86,
  stageGap: 16,
  stageWMax: 184,
  keptDrop: 120,
  keptHeadingGap: 12,
  stack: 6,
  bracket: 32,
  lineGutter: 24,
  rowGap: 8,
  rowGapDense: 2,
  columnStageGap: 6,
  columnKeptDrop: 16,
  /** Gap between kept nodes: 12px on the ring, 6px in the phone column. */
  keptGap: 12,
  columnKeptGap: 6,
  minScale: 0.3,
} as const;

const G = GEOMETRY;

/* ---------------------------------------------------------------- small helpers */

export const clamp01 = (v: number): number => (v <= 0 || Number.isNaN(v) ? 0 : v >= 1 ? 1 : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth01 = (t: number): number => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

/** CSS cubic-bezier(x1, y1, x2, y2) as a function of x in [0, 1]. Bisection: robust for steep curves, exact at 0 and 1. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    let t = x;
    for (let i = 0; i < 32; i += 1) {
      t = (lo + hi) / 2;
      if (at(x1, x2, t) < x) lo = t;
      else hi = t;
    }
    return at(y1, y2, t);
  };
}

/** --ease-in-out (TOKENS §4): node travel in the collapse. */
export const easeInOut = cubicBezier(0.77, 0, 0.175, 1);

export const rectOf = (p: Placement, size: Size): Rect => ({ x: p.x, y: p.y, w: size.width * p.s, h: size.height * p.s });

/** True when the two rects come closer than `gap` on both axes. */
export function overlaps(a: Rect, b: Rect, gap = 0): boolean {
  return a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
}

export function insideMap(r: Rect, map: Size, pad = 0): boolean {
  const eps = 1e-6;
  return r.x >= pad - eps && r.y >= pad - eps && r.x + r.w <= map.width - pad + eps && r.y + r.h <= map.height - pad + eps;
}

/** Every pair of rects clear by `gap`. */
export function allClear(rects: readonly Rect[], gap: number): boolean {
  for (let i = 0; i < rects.length; i += 1) {
    for (let j = i + 1; j < rects.length; j += 1) if (overlaps(rects[i], rects[j], gap)) return false;
  }
  return true;
}

function scales(): number[] {
  const out: number[] = [];
  for (let s = 1; s >= G.minScale - 1e-9; s -= 0.02) out.push(Math.round(s * 100) / 100);
  return out;
}
const SCALES = scales();

/** from, from + step, … up to and always including `to`. */
function steps(from: number, to: number, step: number): number[] {
  const out: number[] = [];
  for (let v = from; v < to; v += step) out.push(v);
  out.push(to);
  return out;
}

/* ---------------------------------------------------------------- box widths the island applies before measuring */

/** Before-node width: 168px, 136px when 8+ steps share a map narrower than 760px (SCORE §2.2); a full row on phones. */
export function nodeWidth(mode: Mode, n: number, mapWidth: number): number {
  if (mode === "column") return Math.max(0, Math.floor(mapWidth - G.bracket));
  return n >= G.denseN && mapWidth < G.denseMapW ? G.nodeWDense : G.nodeW;
}

/** Stage-node width: m stages share 86% of the map with 16px gaps (max 184px); a full block beside the line on phones. */
export function stageWidth(mode: Mode, m: number, mapWidth: number): number {
  if (mode === "column") return Math.max(0, Math.floor(mapWidth - G.lineGutter));
  return Math.max(0, Math.floor(Math.min(G.stageWMax, (G.pipelineSpan * mapWidth - (m - 1) * G.stageGap) / m)));
}

/** Gap between loop rows on phones: 8px, 2px when 8+ steps (SCORE §2.3). */
export const rowGap = (n: number): number => (n >= G.denseN ? G.rowGapDense : G.rowGap);

/* ---------------------------------------------------------------- the loop */

export type LoopLayout = {
  mode: Mode;
  nodes: Placement[];
  /** Uniform scale shared by every node (1 unless the area is too small). */
  s: number;
  /** Ring: ellipse centre and radii, and each node's angle (radians, −π/2 is the top). */
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  angles: number[];
  /** The "next cycle" label box. */
  label: Rect;
  /** Column: right edge of the rows, x of the return bracket, row centre ys. */
  laneX: number;
  bracketX: number;
  rowCenters: number[];
  /**
   * False when the loop cannot sit clear inside the map even at G.minScale (a tiny or empty map, or no steps). The
   * island then keeps the static plate instead of drawing a broken stage.
   */
  fits: boolean;
};

const NO_RECT: Rect = { x: 0, y: 0, w: 0, h: 0 };

/** No steps: nothing to draw, and nothing for the island to run. */
const emptyLoop = (mode: Mode): LoopLayout => ({
  mode, nodes: [], s: 1, cx: 0, cy: 0, rx: 0, ry: 0, angles: [], label: NO_RECT, laneX: 0, bracketX: 0, rowCenters: [], fits: false,
});

const angleOf = (i: number, n: number): number => -Math.PI / 2 + (2 * Math.PI * i) / n;

function ringAttempt(input: MapInput, s: number, rx: number, ry: number): LoopLayout {
  const n = input.absorbedBy.length;
  const w = input.node.width * s;
  const h = input.node.height * s;
  const cx = input.map.width / 2;
  const cy = input.map.height / 2;
  const angles = Array.from({ length: n }, (_, i) => angleOf(i, n));
  const nodes = angles.map((a) => ({ x: cx + rx * Math.cos(a) - w / 2, y: cy + ry * Math.sin(a) - h / 2, s }));
  // The label sits inside the ring on the closing arc's mid angle, as far out as it stays clear of every node.
  const mid = -Math.PI / 2 - Math.PI / n;
  const rects = nodes.map((p) => ({ x: p.x, y: p.y, w, h }));
  const at = (k: number): Rect => ({
    x: cx + k * rx * Math.cos(mid) - input.label.width / 2,
    y: cy + k * ry * Math.sin(mid) - input.label.height / 2,
    w: input.label.width,
    h: input.label.height,
  });
  const label = G.labelRadii.map(at).find((r) => rects.every((node) => !overlaps(node, r, G.gap))) ?? at(G.labelRadii[0]);
  return { mode: "ring", nodes, s, cx, cy, rx, ry, angles, label, laneX: 0, bracketX: 0, rowCenters: [], fits: false };
}

function loopClear(layout: LoopLayout, input: MapInput): boolean {
  const rects = layout.nodes.map((p) => rectOf(p, input.node));
  if (!rects.every((r) => insideMap(r, input.map, G.pad))) return false;
  if (!insideMap(layout.label, input.map, 0)) return false;
  return allClear([...rects, layout.label], G.gap);
}

function layoutRing(input: MapInput): LoopLayout {
  if (input.absorbedBy.length === 0) return emptyLoop("ring");
  const W = input.map.width;
  let fallback: LoopLayout | null = null;
  for (const s of SCALES) {
    const w = input.node.width * s;
    const h = input.node.height * s;
    const rxHi = W / 2 - w / 2 - G.pad;
    const ryHi = input.map.height / 2 - h / 2 - G.pad;
    if (rxHi <= 0 || ryHi <= 0) continue;
    const rx0 = Math.min(G.rxRatio * W, G.rxMax, rxHi);
    // Keep SCORE's rx first; grow the ellipse taller before wider, then shrink the nodes as the last resort.
    for (const rx of steps(rx0, rxHi, 12)) {
      for (const ry of steps(Math.min(G.ryRatio * rx, ryHi), ryHi, 8)) {
        const attempt = ringAttempt(input, s, rx, ry);
        if (loopClear(attempt, input)) return { ...attempt, fits: true };
        fallback = attempt;
      }
    }
  }
  return fallback ?? ringAttempt(input, G.minScale, 0, 0);
}

function layoutColumn(input: MapInput): LoopLayout {
  const n = input.absorbedBy.length;
  if (n === 0) return emptyLoop("column");
  const gap = rowGap(n);
  const total = n * input.node.height + (n - 1) * gap;
  // Scale to fit, floored at G.minScale. Below the floor (a map too short for the rows) the layout says so instead of
  // returning a negative or unreadable scale.
  const fit = total > 0 ? (input.map.height - 2 * G.pad) / total : 0;
  const s = Math.max(G.minScale, Math.min(1, fit));
  const fits = fit >= G.minScale && input.map.width > 2 * G.pad;
  const y0 = (input.map.height - total * s) / 2;
  const nodes = Array.from({ length: n }, (_, i) => ({ x: 0, y: y0 + i * (input.node.height + gap) * s, s }));
  const rowCenters = nodes.map((p) => p.y + (input.node.height * s) / 2);
  const laneX = input.node.width * s;
  const bracketX = input.map.width - 10;
  // The label runs vertically between the rows and the bracket (the island rotates it); its box is the rotated one.
  const mx = (laneX + bracketX) / 2;
  const my = (rowCenters[0] + rowCenters[n - 1]) / 2;
  const label = { x: mx - input.label.height / 2, y: my - input.label.width / 2, w: input.label.height, h: input.label.width };
  return { mode: "column", nodes, s, cx: 0, cy: 0, rx: 0, ry: 0, angles: [], label, laneX, bracketX, rowCenters, fits };
}

/** The loop: before steps on an ellipse (ring) or stacked rows with a return bracket (column). */
export function layoutLoop(input: MapInput): LoopLayout {
  return input.mode === "ring" ? layoutRing(input) : layoutColumn(input);
}

/* ---------------------------------------------------------------- the pipeline and the kept row */

export type Line = { x1: number; y1: number; x2: number; y2: number };

export type PipelineLayout = {
  stages: Placement[];
  /** The accent line (drawn first to last). */
  line: Line;
  /** Pulse track: first stage centre to last stage centre. */
  pulse: Line;
  /** Per before step: its absorbed position (stacked on its stage, scaled to the stage width), or null if kept. */
  absorbed: Array<Placement | null>;
};

export type KeptLayout = {
  heading: Placement;
  /** Kept nodes in order: the null before steps (by index), then the keptHuman lines. */
  items: Placement[];
  s: number;
};

export type TargetLayout = {
  pipeline: PipelineLayout;
  kept: KeptLayout;
  /** Target of every before node: its absorbed slot or its kept slot. */
  before: Placement[];
};

type Grid = { cols: number; rows: number; height: number; iw: number; ih: number; gap: number };

type GridSpec = { count: number; node: Size; width: number; s: number; gap: number };

function keptGrid({ count, node, width, s, gap }: GridSpec): Grid {
  const iw = node.width * s;
  const ih = node.height * s;
  const cols = Math.max(1, Math.floor((width + gap) / (iw + gap)));
  const rows = count ? Math.ceil(count / cols) : 0;
  return { cols, rows, height: rows ? rows * ih + (rows - 1) * gap : 0, iw, ih, gap };
}

function absorbedSlots(input: MapInput, stages: Placement[], sw: number): Array<Placement | null> {
  const counts = new Array<number>(input.stages).fill(0);
  const s = sw / input.node.width;
  return input.absorbedBy.map((j) => {
    if (j === null) return null;
    const k = counts[j]++;
    const stage = stages[j];
    const cx = stage.x + sw / 2;
    const cy = stage.y + input.stage.height / 2;
    return { x: cx - (input.node.width * s) / 2 + G.stack * k, y: cy - (input.node.height * s) / 2 + G.stack * k, s };
  });
}

function keptCount(input: MapInput): number {
  return input.absorbedBy.filter((j) => j === null).length + input.keptExtra;
}

function finishTarget(input: MapInput, stages: Placement[], line: Line, pulse: Line, kept: KeptLayout): TargetLayout {
  const sw = input.stage.width;
  const absorbed = absorbedSlots(input, stages, sw);
  let q = 0;
  const before = input.absorbedBy.map((_, i) => absorbed[i] ?? kept.items[q++]);
  return { pipeline: { stages, line, pulse, absorbed }, kept, before };
}

function placeKept(input: MapInput, grid: Grid, left: number, top: number, s: number): KeptLayout {
  const count = keptCount(input);
  const itemsTop = top + input.heading.height + G.keptHeadingGap;
  const items = Array.from({ length: count }, (_, q) => ({
    x: left + (q % grid.cols) * (grid.iw + grid.gap),
    y: itemsTop + Math.floor(q / grid.cols) * (grid.ih + grid.gap),
    s,
  }));
  return { heading: { x: left, y: top, s: 1 }, items, s };
}

function ringTarget(input: MapInput): TargetLayout {
  const W = input.map.width;
  const H = input.map.height;
  const m = input.stages;
  const sw = input.stage.width;
  const sh = input.stage.height;
  const lineStart = ((1 - G.pipelineSpan) / 2) * W;
  const lineEnd = W - lineStart;
  const step = m > 1 ? (lineEnd - lineStart - sw) / (m - 1) : 0;
  const count = keptCount(input);
  const drop = Math.max(G.keptDrop, sh / 2 + 32);
  const left = lineStart;
  let chosen: { lineY: number; s: number; grid: Grid } | null = null;
  for (const s of SCALES) {
    const grid = keptGrid({ count, node: input.node, width: W - G.pad - left, s, gap: G.keptGap });
    const block = count ? input.heading.height + G.keptHeadingGap + grid.height : 0;
    const bottomNeed = count ? drop + block : sh / 2;
    const lineY = Math.min(H / 2, H - G.pad - bottomNeed);
    chosen = { lineY, s, grid };
    if (lineY - sh / 2 >= G.pad) break;
  }
  const { lineY, s, grid } = chosen as { lineY: number; s: number; grid: Grid };
  const stages = Array.from({ length: m }, (_, j) => ({ x: lineStart + j * step, y: lineY - sh / 2, s: 1 }));
  const line = { x1: lineStart, y1: lineY, x2: lineEnd, y2: lineY };
  const pulse = { x1: lineStart + sw / 2, y1: lineY, x2: lineStart + (m - 1) * step + sw / 2, y2: lineY };
  return finishTarget(input, stages, line, pulse, placeKept(input, grid, left, lineY + drop, s));
}

function columnTarget(input: MapInput): TargetLayout {
  const W = input.map.width;
  const H = input.map.height;
  const m = input.stages;
  const sh = input.stage.height;
  const left = G.lineGutter;
  const stagesH = m * sh + (m - 1) * G.columnStageGap;
  const count = keptCount(input);
  let chosen: { y0: number; s: number; grid: Grid } | null = null;
  for (const s of SCALES) {
    const grid = keptGrid({ count, node: input.node, width: W - left, s, gap: G.columnKeptGap });
    const block = count ? G.columnKeptDrop + input.heading.height + G.keptHeadingGap + grid.height : 0;
    const total = stagesH + block;
    chosen = { y0: Math.max(G.pad, (H - total) / 2), s, grid };
    if (total <= H - 2 * G.pad) break;
  }
  const { y0, s, grid } = chosen as { y0: number; s: number; grid: Grid };
  const stages = Array.from({ length: m }, (_, j) => ({ x: left, y: y0 + j * (sh + G.columnStageGap), s: 1 }));
  const lx = left / 2 - 2;
  const line = { x1: lx, y1: y0, x2: lx, y2: y0 + stagesH };
  const pulse = { x1: lx, y1: y0 + sh / 2, x2: lx, y2: y0 + stagesH - sh / 2 };
  return finishTarget(input, stages, line, pulse, placeKept(input, grid, left, y0 + stagesH + G.columnKeptDrop, s));
}

/** Pipeline stages, the line and the kept row together (the kept row's height decides where the line sits). */
export function layoutTarget(input: MapInput): TargetLayout {
  return input.mode === "ring" ? ringTarget(input) : columnTarget(input);
}

/** The pipeline: m stage nodes on one line, plus where each absorbed step lands. */
export const layoutPipeline = (input: MapInput): PipelineLayout => layoutTarget(input).pipeline;

/** The kept row: "Still done by people" and its nodes under stage 1. */
export const layoutKept = (input: MapInput): KeptLayout => layoutTarget(input).kept;

/* ---------------------------------------------------------------- the collapse */

/** Share of the collapse window spent on stagger: 0.10 of p out of the 0.24-wide window (SCORE §2.2 S3). */
export const STAGGER = 0.1 / 0.24;

/** Node i's own travel progress at collapse progress c (staggered, linear; easing is applied by collapseFrame). */
export function nodeTravel(c: number, i: number, n: number): number {
  return clamp01((c - (STAGGER * i) / n) / (1 - STAGGER));
}

/** Every before node at collapse progress c: c = 0 is the loop, c = 1 the target (absorbed or kept slot). */
export function collapseFrame(loop: LoopLayout, target: TargetLayout, c: number): Placement[] {
  const n = loop.nodes.length;
  return loop.nodes.map((from, i) => {
    const to = target.before[i];
    const e = easeInOut(nodeTravel(c, i, n));
    if (e === 0) return { ...from };
    if (e === 1) return { ...to };
    return { x: lerp(from.x, to.x, e), y: lerp(from.y, to.y, e), s: lerp(from.s, to.s, e) };
  });
}

/* ---------------------------------------------------------------- the choreography the island draws */

export type NodeFrame = {
  /** Where the box sits. */
  place: Placement;
  /** The whole box (card and label). */
  opacity: number;
  /** The label and tool line only. */
  text: number;
};

/** Share of a kept step's travel over which its label fades out on lift-off, and back in on landing. */
export const LABEL_FADE = 0.15;
/** Absorbed steps shrink about their centre to this scale as they dissolve (never from or to 0). */
export const DISSOLVE_SCALE = 0.94;

/** A travelling label: full at rest, hidden in flight (t in (0, 1)), so it never reads across another box. */
export function labelOpacity(t: number): number {
  if (t <= 0 || t >= 1 || Number.isNaN(t)) return 1;
  return Math.max(1 - smooth01(t / LABEL_FADE), smooth01((t - (1 - LABEL_FADE)) / LABEL_FADE));
}

/**
 * Every before node during the collapse (V review H4: no two labels may share a box at any p). Absorbed steps stay
 * where they are and dissolve (`dissolve` 0 to 1). Kept steps travel to the kept row together, on one eased clock
 * (`travel` 0 to 1): a staggered start would land one label under a card that is still in flight. Their labels are
 * hidden in flight, so crossing cards (unavoidable in the ring) never put text over text.
 */
export function nodeFrames(
  loop: LoopLayout, target: TargetLayout, input: Pick<MapInput, "absorbedBy" | "node">, travel: number, dissolve: number,
): NodeFrame[] {
  const t = clamp01(travel);
  const e = easeInOut(t);
  const text = labelOpacity(t);
  const d = clamp01(dissolve);
  return loop.nodes.map((from, i) => {
    if (input.absorbedBy[i] !== null) {
      const s = from.s * lerp(1, DISSOLVE_SCALE, d);
      const place = { x: from.x + (input.node.width * (from.s - s)) / 2, y: from.y + (input.node.height * (from.s - s)) / 2, s };
      return { place, opacity: 1 - d, text: 1 };
    }
    const to = target.before[i];
    const place = e === 0 ? { ...from } : e === 1 ? { ...to } : { x: lerp(from.x, to.x, e), y: lerp(from.y, to.y, e), s: lerp(from.s, to.s, e) };
    return { place, opacity: 1, text };
  });
}

/* ---------------------------------------------------------------- connectors (aria-hidden SVG) */

const pointOn = (loop: LoopLayout, a: number): Point => ({ x: loop.cx + loop.rx * Math.cos(a), y: loop.cy + loop.ry * Math.sin(a) });

const within = (p: Point, r: Rect, inflate: number) =>
  p.x > r.x - inflate && p.x < r.x + r.w + inflate && p.y > r.y - inflate && p.y < r.y + r.h + inflate;

const fmt = (v: number) => Math.round(v * 100) / 100;

export type Arc = { d: string; closing: boolean };

/** Ring arcs between consecutive nodes, cut where they leave one box and before they reach the next (arrow room). */
export function ringArcs(loop: LoopLayout, node: Size, startGap = 4, endGap = 5): Arc[] {
  const n = loop.nodes.length;
  const rects = loop.nodes.map((p) => rectOf(p, node));
  const out: Arc[] = [];
  for (let i = 0; i < n; i += 1) {
    const a0 = loop.angles[i];
    const a1 = i === n - 1 ? loop.angles[0] + 2 * Math.PI : loop.angles[i + 1];
    const from = rects[i];
    const to = rects[(i + 1) % n];
    const steps = 360;
    let start = Number.NaN;
    let end = Number.NaN;
    for (let k = 0; k <= steps; k += 1) {
      const a = a0 + ((a1 - a0) * k) / steps;
      const p = pointOn(loop, a);
      if (Number.isNaN(start) && !within(p, from, startGap)) start = a;
      if (!within(p, to, endGap) && !within(p, from, startGap)) end = a;
      if (within(p, to, endGap) && !Number.isNaN(end)) break;
    }
    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) continue;
    const p0 = pointOn(loop, start);
    const p1 = pointOn(loop, end);
    out.push({ d: `M ${fmt(p0.x)} ${fmt(p0.y)} A ${fmt(loop.rx)} ${fmt(loop.ry)} 0 0 1 ${fmt(p1.x)} ${fmt(p1.y)}`, closing: i === n - 1 });
  }
  return out;
}

/** Column return bracket: from the last row's right edge, up the right side, back into the first row. */
export function columnBracket(loop: LoopLayout): string {
  const n = loop.rowCenters.length;
  const first = loop.rowCenters[0];
  const last = loop.rowCenters[n - 1];
  return `M ${fmt(loop.laneX + 4)} ${fmt(last)} H ${fmt(loop.bracketX)} V ${fmt(first)} H ${fmt(loop.laneX + 8)}`;
}

/**
 * The ink marker at lap position L, in node units (L = i is node i; L = n is node 0 again). Ring: along the ellipse.
 * Column: down the rows' right edge, then round the return bracket.
 */
export function markerPoint(loop: LoopLayout, lap: number): Point {
  const n = loop.nodes.length;
  const L = ((lap % n) + n) % n;
  if (loop.mode === "ring") return pointOn(loop, angleOf(L, n));
  const ys = loop.rowCenters;
  if (L <= n - 1) {
    const i = Math.min(Math.floor(L), n - 2);
    return { x: loop.laneX, y: lerp(ys[i], ys[i + 1], L - i) };
  }
  const f = L - (n - 1);
  const across = loop.bracketX - loop.laneX;
  const up = ys[n - 1] - ys[0];
  const d = f * (2 * across + up);
  if (d <= across) return { x: loop.laneX + d, y: ys[n - 1] };
  if (d <= across + up) return { x: loop.bracketX, y: ys[n - 1] - (d - across) };
  return { x: loop.bracketX - (d - across - up), y: ys[0] };
}

export const pointOnLine = (line: Line, t: number): Point => ({ x: lerp(line.x1, line.x2, clamp01(t)), y: lerp(line.y1, line.y2, clamp01(t)) });
