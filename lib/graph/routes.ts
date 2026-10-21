import type { Graph } from "./layout";

/**
 * Routes through the graph (SCORE.md §5.2: "Parent pointers to the hub precomputed by BFS"). Pure. A route is the list
 * of node indices from a source to the target, following BFS parent pointers (fewest hops; ties broken by index, so
 * the same graph always gives the same route).
 */

/** BFS parents toward the hub for the whole graph. */
export const hubParents = (graph: Graph): Int32Array => bfsParents(adjacency(graph.nodes.length, graph.edges), graph.hub);

/** The one route the poster draws lit (reduced motion): from the node farthest from the hub, to the hub. */
export function litRoute(graph: Graph, parents: Int32Array = hubParents(graph)): number[] {
  return routeTo(parents, farthest(parents));
}

/** Neighbour lists, each sorted ascending. */
export function adjacency(count: number, edges: ReadonlyArray<readonly [number, number]>): number[][] {
  const lists: number[][] = Array.from({ length: count }, () => []);
  for (const [a, b] of edges) {
    lists[a].push(b);
    lists[b].push(a);
  }
  lists.forEach((list) => list.sort((x, y) => x - y));
  return lists;
}

export const UNREACHABLE = -2;
export const TARGET = -1;

/**
 * BFS from `target`. parents[i] is the next hop from i toward the target, TARGET (-1) for the target itself and
 * UNREACHABLE (-2) where no path exists. `allow` restricts the walk to a node subset (the close routes inside one cluster).
 */
export function bfsParents(adj: ReadonlyArray<ReadonlyArray<number>>, target: number, allow?: (node: number) => boolean): Int32Array {
  const parents = new Int32Array(adj.length).fill(UNREACHABLE);
  parents[target] = TARGET;
  const queue = [target];
  for (let head = 0; head < queue.length; head += 1) {
    const node = queue[head];
    for (const next of adj[node]) {
      if (parents[next] !== UNREACHABLE || (allow && !allow(next))) continue;
      parents[next] = node;
      queue.push(next);
    }
  }
  return parents;
}

/**
 * Node indices from `from` to the target, or [] when `from` is not a node index, cannot reach the target, or the parent
 * chain is malformed (a hop out of range, or a cycle: the walk is capped at one hop per node).
 */
export function routeTo(parents: Int32Array, from: number): number[] {
  const count = parents.length;
  const valid = (node: number) => Number.isInteger(node) && node >= 0 && node < count;
  if (!valid(from) || parents[from] === UNREACHABLE) return [];
  const route = [from];
  for (let node = from; parents[node] !== TARGET; node = parents[node]) {
    const next = parents[node];
    if (!valid(next) || route.length >= count) return [];
    route.push(next);
  }
  return route;
}

/** Hop count to the target (0 for the target, -1 when unreachable). */
export const depthOf = (parents: Int32Array, from: number): number => routeTo(parents, from).length - 1;

/** The node with the longest route to the target (smallest index on ties). Seeds the poster's one lit route. */
export function farthest(parents: Int32Array, among?: ReadonlyArray<number>): number {
  const pool = among ?? Array.from(parents, (_, i) => i);
  let best = pool[0], bestDepth = -1;
  for (const node of pool) {
    const depth = depthOf(parents, node);
    if (depth > bestDepth) [best, bestDepth] = [node, depth];
  }
  return best;
}

/**
 * Walk a polyline given as interleaved x,y pairs in `points` (first `count` points). Writes the point at arc length `s`
 * into out[0], out[1] and returns the total length. No allocation, so the render loop can call it every frame.
 * Guards: `count` is clamped to the points present; no points writes 0,0 and returns 0; a non-finite `s` counts as 0;
 * a segment touching a non-finite point counts as 0 long and is skipped, so one bad point never yields NaN.
 */
export function pointAlong(points: ArrayLike<number>, count: number, s: number, out: Float32Array | number[]): number {
  const n = Math.max(0, Math.min(Math.floor(count) || 0, Math.floor(points.length / 2)));
  if (n === 0) {
    out[0] = 0;
    out[1] = 0;
    return 0;
  }
  const segment = (i: number) => {
    const length = Math.hypot(points[2 * i] - points[2 * i - 2], points[2 * i + 1] - points[2 * i - 1]);
    return Number.isFinite(length) ? length : 0;
  };
  let total = 0;
  for (let i = 1; i < n; i += 1) total += segment(i);
  let left = Math.max(0, Math.min(Number.isFinite(s) ? s : 0, total));
  const ok = (i: number) => Number.isFinite(points[2 * i]) && Number.isFinite(points[2 * i + 1]);
  let first = 0;
  while (first < n - 1 && !ok(first)) first += 1;
  out[0] = ok(first) ? points[2 * first] : 0;
  out[1] = ok(first) ? points[2 * first + 1] : 0;
  for (let i = 1; i < n; i += 1) {
    const seg = segment(i);
    if (seg > 0 && left <= seg) {
      const t = left / seg;
      out[0] = points[2 * i - 2] + (points[2 * i] - points[2 * i - 2]) * t;
      out[1] = points[2 * i - 1] + (points[2 * i + 1] - points[2 * i - 1]) * t;
      return total;
    }
    left -= seg;
    if (ok(i)) {
      out[0] = points[2 * i];
      out[1] = points[2 * i + 1];
    }
  }
  return total;
}
