import type { Graph, Tier } from "./layout";

/**
 * What both renderers draw, as pure functions (SCORE.md §5.1 layer contract, §5.2 spec). The poster SVG and the canvas
 * use the same fit, the same edge groups and, at t = 0 with no pointer and no scroll, the same node positions.
 */

/** Design space → layer px, identical to SVG preserveAspectRatio="xMidYMid slice" (cover, centred). */
export type Fit = { s: number; ox: number; oy: number };

export function fitSlice(designW: number, designH: number, boxW: number, boxH: number): Fit {
  const s = Math.max(boxW / designW, boxH / designH);
  return { s, ox: (boxW - designW * s) / 2, oy: (boxH - designH * s) / 2 };
}

/** Scroll rates relative to the page (SCORE §5.1): far lags at 0.85×, near leads at 1.1×. Offsets are relative to the hero. */
export const SCROLL_OFFSET: Record<Tier, number> = { 0: 0.15, 1: -0.1 };

/** Pointer reaction (SCORE §5.2): nodes within 180px lean toward the pointer, lerp 0.12, max 10px near / 4px far. */
export const POINTER = { reach: 180, lerp: 0.12, max: { 0: 4, 1: 10 } as Record<Tier, number>, sourceReach: 220, minGapMs: 350 };

/**
 * Node positions in layer px at time t (seconds) and page scroll `scrollY`, written into `out` as x,y pairs. Idle drift
 * is an ellipse offset that is exactly 0 at t = 0, so the first frame is the layout. No pointer displacement (the canvas
 * adds its eased displacement on top). No allocation.
 */
export function writeFrame(graph: Graph, fit: Fit, t: number, scrollY: number, out: Float32Array): Float32Array {
  const { nodes } = graph;
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    const angle = node.omega * t + node.phase;
    const dx = node.ax * (Math.cos(angle) - Math.cos(node.phase));
    const dy = node.ay * (Math.sin(angle) - Math.sin(node.phase));
    out[2 * i] = fit.ox + fit.s * (node.x + dx);
    out[2 * i + 1] = fit.oy + fit.s * (node.y + dy) + SCROLL_OFFSET[node.tier] * scrollY;
  }
  return out;
}

/**
 * One pointer step: ease every node's displacement toward its target (lean toward the pointer inside the reach, home
 * outside it or when `active` is false). Returns true while anything is still moving.
 */
export function stepPointer(graph: Graph, frame: Float32Array, disp: Float32Array, px: number, py: number, active: boolean): boolean {
  let moving = false;
  for (let i = 0; i < graph.nodes.length; i += 1) {
    let tx = 0, ty = 0;
    if (active) {
      const dx = px - frame[2 * i], dy = py - frame[2 * i + 1];
      const d = Math.hypot(dx, dy);
      if (d > 0.001 && d < POINTER.reach) {
        const mag = POINTER.max[graph.nodes[i].tier] * (1 - d / POINTER.reach);
        tx = (dx / d) * mag;
        ty = (dy / d) * mag;
      }
    }
    const nx = disp[2 * i] + (tx - disp[2 * i]) * POINTER.lerp;
    const ny = disp[2 * i + 1] + (ty - disp[2 * i + 1]) * POINTER.lerp;
    if (Math.abs(nx - tx) > 0.05 || Math.abs(ny - ty) > 0.05) moving = true;
    disp[2 * i] = Math.abs(nx - tx) > 0.05 ? nx : tx;
    disp[2 * i + 1] = Math.abs(ny - ty) > 0.05 ? ny : ty;
  }
  return moving;
}

/** Index of the node nearest (px, py) within `reach`, or -1. */
export function nearestNode(frame: Float32Array, count: number, px: number, py: number, reach = Infinity): number {
  let best = -1, bestD = reach * reach;
  for (let i = 0; i < count; i += 1) {
    const d = (frame[2 * i] - px) ** 2 + (frame[2 * i + 1] - py) ** 2;
    if (d < bestD) [best, bestD] = [i, d];
  }
  return best;
}

export type EdgeGroup = { tier: Tier; alpha: number; edges: number[] };

const EDGE_ALPHA: Record<Tier, number> = { 0: 0.42, 1: 0.78 };
/** Length thresholds as fractions of the design width; longer edges read dimmer (4 buckets per tier, SCORE §5.3). */
const BUCKETS = [0.035, 0.065, 0.1, Infinity];
const BUCKET_ALPHA = [1, 0.78, 0.58, 0.4];

/** Edges batched into at most 4 alpha buckets per tier: one SVG path / one canvas stroke each. Empty groups dropped. */
export function edgeGroups(graph: Graph): EdgeGroup[] {
  const { nodes, variant } = graph;
  const groups: EdgeGroup[] = [];
  for (const tier of [0, 1] as Tier[]) {
    BUCKETS.forEach((limit, b) => {
      const lower = b === 0 ? 0 : BUCKETS[b - 1];
      const edges: number[] = [];
      for (const [a, c] of graph.edges) {
        const edgeTier: Tier = nodes[a].tier === 1 && nodes[c].tier === 1 ? 1 : 0;
        const length = Math.hypot(nodes[a].x - nodes[c].x, nodes[a].y - nodes[c].y) / variant.width;
        if (edgeTier === tier && length >= lower && length < limit) edges.push(a, c);
      }
      if (edges.length) groups.push({ tier, alpha: Math.round(EDGE_ALPHA[tier] * BUCKET_ALPHA[b] * 100) / 100, edges });
    });
  }
  return groups;
}

export type NodeGroup = { tier: Tier; r: number; hub: boolean; nodes: number[] };

/** Nodes grouped by tier and radius (the poster draws each group as one path of round dots). Hub last, on top. */
export function nodeGroups(graph: Graph): NodeGroup[] {
  const map = new Map<string, NodeGroup>();
  graph.nodes.forEach((node, i) => {
    const hub = i === graph.hub;
    const key = `${hub ? "h" : node.tier}:${node.r}`;
    const group = map.get(key) ?? { tier: node.tier, r: node.r, hub, nodes: [] };
    group.nodes.push(i);
    map.set(key, group);
  });
  return [...map.values()].sort((a, b) => Number(a.hub) - Number(b.hub) || a.tier - b.tier || a.r - b.r);
}
