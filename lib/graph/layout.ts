import { between, mulberry32, round1, shuffle, GRAPH_SEED, type Rand } from "./prng";

/**
 * Seeded layout of the hero's systems graph (SCORE.md §5.2). Pure: same variant + same seed gives the same graph on the
 * server (poster SVG) and in the browser (canvas). Coordinates live in the variant's design space and are mapped to
 * the screen with a "slice" fit (lib/graph/scene.ts), exactly like the poster's preserveAspectRatio="xMidYMid slice".
 */

export type Box = { x0: number; y0: number; x1: number; y1: number };

export type GraphVariant = {
  id: "desktop" | "phone";
  /** Design space, CSS px at fit scale 1. */
  width: number;
  height: number;
  /** Total node count including the hub. */
  nodes: number;
  clusters: number;
  bridges: number;
  /** false: one tier (phones). */
  tiers: boolean;
  /** Where the copy sits, as fractions of the design space. Cluster centres stay out of it. */
  copy: Box;
  /** Hub position as fractions of the design space. */
  hub: { x: number; y: number };
  /** Cluster radius as a fraction of the design width. */
  clusterRadius: number;
  /** Minimum distance between any two nodes, design px. */
  spacing: number;
  /** Idle drift amplitude range, design px (SCORE: 2 to 4px desktop, 2px phones). */
  drift: [number, number];
};

/** Tier 0 = far (small, dim, lags the scroll), 1 = near (larger, leads the scroll). The hub is near. */
export type Tier = 0 | 1;

export type GraphNode = {
  x: number;
  y: number;
  r: number;
  tier: Tier;
  /** Cluster index, -1 for the hub. */
  cluster: number;
  /** Idle drift ellipse: amplitudes (design px), angular speed (rad/s) and phase. */
  ax: number;
  ay: number;
  omega: number;
  phase: number;
};

export type Graph = {
  variant: GraphVariant;
  nodes: GraphNode[];
  /** Undirected edges as [a, b] with a < b, sorted. */
  edges: Array<[number, number]>;
  hub: number;
  /** Node indices per cluster. */
  clusters: number[][];
};

/** SCORE.md §5.2 node count: clamp(28, round(area / 22000), max). 59 at 1440 × 900. */
export function nodeCount(width: number, height: number, max = 64): number {
  return Math.min(max, Math.max(28, Math.round((width * height) / 22000)));
}

export const NODE_RADIUS = { far: 1.5, nearMin: 2.5, nearMax: 3.5, hub: 6 } as const;

export const VARIANTS: Record<GraphVariant["id"], GraphVariant> = {
  desktop: {
    id: "desktop", width: 1440, height: 900, nodes: nodeCount(1440, 900), clusters: 5, bridges: 6, tiers: true,
    copy: { x0: 0, y0: 0.44, x1: 0.62, y1: 1 }, hub: { x: 0.7, y: 0.36 }, clusterRadius: 0.072, spacing: 22, drift: [2, 4],
  },
  phone: {
    id: "phone", width: 390, height: 844, nodes: 26, clusters: 3, bridges: 2, tiers: false,
    copy: { x0: 0, y0: 0.42, x1: 1, y1: 1 }, hub: { x: 0.64, y: 0.2 }, clusterRadius: 0.2, spacing: 20, drift: [2, 2],
  },
};

const DRIFT_PERIOD: [number, number] = [9, 15];
const NEAR_SHARE = 0.4;

const dist2 = (ax: number, ay: number, bx: number, by: number): number => (ax - bx) ** 2 + (ay - by) ** 2;
const inBox = (x: number, y: number, box: Box, w: number, h: number): boolean =>
  x >= box.x0 * w && x <= box.x1 * w && y >= box.y0 * h && y <= box.y1 * h;

/** Split `total` nodes into `count` clusters, each between 8 and 14 where the total allows, with some seeded variety. */
export function clusterSizes(rand: Rand, total: number, count: number): number[] {
  const base = Math.floor(total / count);
  const sizes = Array.from({ length: count }, (_, i) => base + (i < total % count ? 1 : 0));
  for (let step = 0; step < count; step += 1) {
    const from = Math.floor(rand() * count);
    const to = Math.floor(rand() * count);
    if (from !== to && sizes[from] > 9 && sizes[to] < 13) {
      sizes[from] -= 1;
      sizes[to] += 1;
    }
  }
  return sizes;
}

function clusterCentres(rand: Rand, v: GraphVariant, hub: { x: number; y: number }): Array<{ x: number; y: number }> {
  const { width: w, height: h } = v;
  const margin = v.clusterRadius * w * 0.7;
  let separation = 0.2 * Math.max(w, h);
  for (let round = 0; round < 12; round += 1) {
    const centres: Array<{ x: number; y: number }> = [];
    for (let attempt = 0; attempt < 400 && centres.length < v.clusters; attempt += 1) {
      const x = between(rand, margin, w - margin);
      const y = between(rand, margin, h - margin);
      if (inBox(x, y, v.copy, w, h)) continue;
      if (dist2(x, y, hub.x, hub.y) < (0.6 * separation) ** 2) continue;
      if (centres.some((c) => dist2(x, y, c.x, c.y) < separation ** 2)) continue;
      centres.push({ x, y });
    }
    if (centres.length === v.clusters) return centres;
    separation *= 0.9;
  }
  throw new Error(`layoutGraph: could not place ${v.clusters} clusters for ${v.id}`);
}

class UnionFind {
  private parent: number[];
  constructor(size: number) { this.parent = Array.from({ length: size }, (_, i) => i); }
  find(i: number): number {
    while (this.parent[i] !== i) i = this.parent[i] = this.parent[this.parent[i]];
    return i;
  }
  union(a: number, b: number): boolean {
    const ra = this.find(a), rb = this.find(b);
    if (ra === rb) return false;
    this.parent[ra] = rb;
    return true;
  }
}

/** Edges: 2 nearest in-cluster neighbours, then join any split pieces of a cluster, then bridges, then hub spokes. */
function buildEdges(nodes: GraphNode[], clusters: number[][], hub: number, bridges: number): Array<[number, number]> {
  const keys = new Set<number>();
  const add = (a: number, b: number) => { if (a !== b) keys.add(Math.min(a, b) * 4096 + Math.max(a, b)); };
  const d = (a: number, b: number) => dist2(nodes[a].x, nodes[a].y, nodes[b].x, nodes[b].y);
  const closestPair = (as: number[], bs: number[]): [number, number] => {
    let best: [number, number] = [as[0], bs[0]];
    for (const a of as) for (const b of bs) if (d(a, b) < d(best[0], best[1])) best = [a, b];
    return best;
  };

  for (const members of clusters) {
    for (const i of members) {
      const near = members.filter((j) => j !== i).sort((a, b) => d(i, a) - d(i, b) || a - b).slice(0, 2);
      near.forEach((j) => add(i, j));
    }
    // Two-nearest links can leave a cluster in pieces; join pieces by their shortest gap so every node reaches the hub.
    const uf = new UnionFind(nodes.length);
    keys.forEach((key) => uf.union(Math.floor(key / 4096), key % 4096));
    for (;;) {
      const groups = new Map<number, number[]>();
      members.forEach((i) => groups.set(uf.find(i), [...(groups.get(uf.find(i)) ?? []), i]));
      if (groups.size < 2) break;
      const [first, ...rest] = [...groups.values()];
      const [a, b] = closestPair(first, rest.flat());
      add(a, b);
      uf.union(a, b);
    }
  }

  const centroid = (members: number[]) => ({
    x: members.reduce((s, i) => s + nodes[i].x, 0) / members.length,
    y: members.reduce((s, i) => s + nodes[i].y, 0) / members.length,
  });
  const centres = clusters.map(centroid);
  const pairs: Array<[number, number]> = [];
  for (let a = 0; a < clusters.length; a += 1) for (let b = a + 1; b < clusters.length; b += 1) pairs.push([a, b]);
  pairs.sort(([a1, b1], [a2, b2]) => dist2(centres[a1].x, centres[a1].y, centres[b1].x, centres[b1].y)
    - dist2(centres[a2].x, centres[a2].y, centres[b2].x, centres[b2].y));
  pairs.slice(0, bridges).forEach(([a, b]) => add(...closestPair(clusters[a], clusters[b])));

  clusters.forEach((members) => add(hub, closestPair([hub], members)[1]));

  return [...keys].sort((a, b) => a - b).map((key) => [Math.floor(key / 4096), key % 4096]);
}

/** Build the graph for `variant` from `rand` (pass mulberry32(GRAPH_SEED) for the shared network). */
export function layoutGraph(variant: GraphVariant, rand: Rand): Graph {
  const { width: w, height: h } = variant;
  const hubPoint = {
    x: round1((variant.hub.x + between(rand, -0.03, 0.03)) * w),
    y: round1((variant.hub.y + between(rand, -0.03, 0.03)) * h),
  };
  const nodes: GraphNode[] = [{ ...hubPoint, r: NODE_RADIUS.hub, tier: 1, cluster: -1, ax: 0, ay: 0, omega: 0, phase: 0 }];
  const centres = clusterCentres(rand, variant, hubPoint);
  const sizes = clusterSizes(rand, variant.nodes - 1, variant.clusters);
  const radius = variant.clusterRadius * w;
  const edge = 14;
  const clusters: number[][] = centres.map((centre, k) => {
    const members: number[] = [];
    for (let n = 0; n < sizes[k]; n += 1) {
      let x = centre.x, y = centre.y;
      for (let attempt = 0; attempt < 60; attempt += 1) {
        const angle = rand() * Math.PI * 2;
        const reach = radius * Math.sqrt(rand());
        x = round1(Math.min(w - edge, Math.max(edge, centre.x + Math.cos(angle) * reach)));
        y = round1(Math.min(h - edge, Math.max(edge, centre.y + Math.sin(angle) * reach)));
        if (nodes.every((node) => dist2(x, y, node.x, node.y) >= variant.spacing ** 2)) break;
      }
      const period = between(rand, DRIFT_PERIOD[0], DRIFT_PERIOD[1]);
      members.push(nodes.length);
      nodes.push({
        x, y, r: NODE_RADIUS.far, tier: 0, cluster: k,
        ax: round1(between(rand, variant.drift[0], variant.drift[1])),
        ay: round1(between(rand, variant.drift[0], variant.drift[1])),
        omega: (Math.PI * 2) / period, phase: rand() * Math.PI * 2,
      });
    }
    return members;
  });

  // Tiers: exactly 40% of the non-hub nodes are near on desktop; phones have one tier (drawn as near).
  const others = nodes.slice(1).map((_, i) => i + 1);
  const nearCount = variant.tiers ? Math.round(NEAR_SHARE * others.length) : others.length;
  shuffle(rand, others).slice(0, nearCount).forEach((i) => {
    nodes[i].tier = 1;
    nodes[i].r = round1(between(rand, NODE_RADIUS.nearMin, NODE_RADIUS.nearMax));
  });

  return { variant, nodes, edges: buildEdges(nodes, clusters, 0, variant.bridges), hub: 0, clusters };
}

/** The shared network for a variant: one seed, everywhere. */
export const buildGraph = (id: GraphVariant["id"]): Graph => layoutGraph(VARIANTS[id], mulberry32(GRAPH_SEED));
