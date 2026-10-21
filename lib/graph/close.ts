import type { Graph } from "./layout";
import { round1 } from "./prng";
import { adjacency, bfsParents, farthest, routeTo } from "./routes";

/**
 * The output port (SCORE.md §6): the hero network comes back dim, each cluster moved toward the centre, and every
 * cluster gets one route that ends at the button. Routes run as schematic traces: inside the cluster along its own edges
 * to a gate node, then out to a vertical lane just beside the centred text column, then horizontally into the button.
 * The button sits on the stage's centre and is opaque, so each trace ends under it at every viewport size.
 *
 * Pure. The server renders the SVG; CSS lights the routes from the act's --sc-p (no client JS for the drawing).
 */

export type CloseSpec = {
  width: number;
  height: number;
  /** Where each cluster's centroid goes, design px (one per cluster, same order as graph.clusters). */
  anchors: ReadonlyArray<readonly [number, number]>;
  /** Cluster shrink factor around its new centroid. */
  scale: number;
  /** Lane x = centre ± (laneBase + laneStep × rank). */
  laneBase: number;
  laneStep: number;
  /** Vertical spacing of the traces where they enter the button, design px. */
  pinStep: number;
};

export type CloseRoute = { cluster: number; points: Array<[number, number]>; from: number; window: [number, number] };

export type CloseLayout = {
  width: number;
  height: number;
  centre: [number, number];
  nodes: Array<[number, number]>;
  /** Node indices that are drawn (cluster members; the hub is the button now). */
  drawn: number[];
  /** Intra-cluster edges only: bridges and hub spokes would cross the lanes and the text. */
  edges: Array<[number, number]>;
  routes: CloseRoute[];
};

/** SCORE §6: routes light one cluster at a time between p 0.10 and 0.70, then everything holds. */
export const CLOSE_LIGHT = { from: 0.1, to: 0.7 } as const;

export const CLOSE_SPECS: Record<"desktop" | "phone", CloseSpec> = {
  desktop: {
    width: 1440, height: 900, scale: 0.75, laneBase: 400, laneStep: 12, pinStep: 10,
    anchors: [[190, 190], [1260, 260], [160, 470], [1250, 650], [200, 730]],
  },
  phone: {
    width: 390, height: 760, scale: 0.5, laneBase: 183, laneStep: -10, pinStep: 10,
    anchors: [[72, 68], [318, 78], [200, 696]],
  },
};

const dedupe = (points: Array<[number, number]>): Array<[number, number]> =>
  points.filter((p, i) => i === 0 || p[0] !== points[i - 1][0] || p[1] !== points[i - 1][1]);

export function layoutClose(graph: Graph, spec: CloseSpec): CloseLayout {
  if (spec.anchors.length !== graph.clusters.length) throw new Error("layoutClose: one anchor per cluster");
  const cx = spec.width / 2, cy = spec.height / 2;
  const nodes: Array<[number, number]> = graph.nodes.map((node) => [node.x, node.y]);
  graph.clusters.forEach((members, k) => {
    const mx = members.reduce((s, i) => s + graph.nodes[i].x, 0) / members.length;
    const my = members.reduce((s, i) => s + graph.nodes[i].y, 0) / members.length;
    const [ax, ay] = spec.anchors[k];
    members.forEach((i) => {
      nodes[i] = [round1(ax + (graph.nodes[i].x - mx) * spec.scale), round1(ay + (graph.nodes[i].y - my) * spec.scale)];
    });
  });
  const inCluster = (a: number, b: number) => graph.nodes[a].cluster >= 0 && graph.nodes[a].cluster === graph.nodes[b].cluster;
  const edges = graph.edges.filter(([a, b]) => inCluster(a, b));
  const adj = adjacency(graph.nodes.length, edges);

  type Draft = { cluster: number; side: 1 | -1; above: boolean; path: number[]; gate: number };
  const drafts: Draft[] = graph.clusters.map((members, k) => {
    const side: 1 | -1 = spec.anchors[k][0] < cx ? -1 : 1;
    const doorX = cx + side * spec.laneBase;
    const gate = members.reduce((best, i) =>
      Math.hypot(nodes[i][0] - doorX, nodes[i][1] - cy) < Math.hypot(nodes[best][0] - doorX, nodes[best][1] - cy) ? i : best);
    const parents = bfsParents(adj, gate, (i) => graph.nodes[i].cluster === k);
    const from = farthest(parents, members);
    return { cluster: k, side, above: nodes[gate][1] < cy, path: routeTo(parents, from), gate };
  });

  // Lanes and pins per side: traces from above enter top-down with the topmost gate on the inner lane and the top pin;
  // traces from below mirror that. With that order no two traces cross (unit-tested).
  const lane = new Map<number, number>(), pin = new Map<number, number>();
  for (const side of [-1, 1] as const) {
    const above = drafts.filter((d) => d.side === side && d.above).sort((a, b) => nodes[a.gate][1] - nodes[b.gate][1]);
    const below = drafts.filter((d) => d.side === side && !d.above).sort((a, b) => nodes[b.gate][1] - nodes[a.gate][1]);
    const pins: Array<[number, number]> = [
      ...above.map((d, r): [number, number] => [d.cluster, cy - spec.pinStep * (above.length - r)]),
      ...below.map((d, r): [number, number] => [d.cluster, cy + spec.pinStep * (below.length - r)]),
    ];
    if (pins.length) {
      const ys = pins.map(([, y]) => y);
      const shift = (Math.min(...ys) + Math.max(...ys)) / 2 - cy;
      pins.forEach(([cluster, y]) => pin.set(cluster, y - shift));
    }
    [above, below].forEach((group) => group.forEach((d, r) => lane.set(d.cluster, cx + side * (spec.laneBase + spec.laneStep * r))));
  }

  const span = (CLOSE_LIGHT.to - CLOSE_LIGHT.from) / drafts.length;
  const routes = drafts.map((d, k): CloseRoute => {
    const laneX = round1(lane.get(d.cluster) as number), pinY = round1(pin.get(d.cluster) as number);
    const gy = nodes[d.gate][1];
    const points = dedupe([...d.path.map((i) => nodes[i]), [laneX, gy], [laneX, pinY], [cx, pinY]]);
    const start = Math.round((CLOSE_LIGHT.from + span * k) * 1000) / 1000;
    return { cluster: d.cluster, points, from: d.path[0], window: [start, Math.round(span * 1000) / 1000] };
  });

  const drawn = graph.clusters.flat().sort((a, b) => a - b);
  return { width: spec.width, height: spec.height, centre: [cx, cy], nodes, drawn, edges, routes };
}

export type CloseClasses = { svg: string; net: string; edge: string; node: string; route: string; source: string };

const pt = ([x, y]: readonly [number, number]): string => `${round1(x)} ${round1(y)}`;

/**
 * The close network as an SVG string. Each route carries pathLength="1" and its light window as --a (start) and --w
 * (length) so CSS can draw it from --sc-p; without that CSS rule the routes simply show fully lit (reduced motion,
 * phones, no JS).
 */
export function closeSvg(layout: CloseLayout, classes: CloseClasses, nodeRadius = 1.5): string {
  const edges = layout.edges.map(([a, b]) => `M${pt(layout.nodes[a])}L${pt(layout.nodes[b])}`).join("");
  const dots = layout.drawn.map((i) => `M${pt(layout.nodes[i])}h0`).join("");
  const routes = layout.routes.map((route) =>
    `<path class="${classes.route}" pathLength="1" style="--a:${route.window[0]};--w:${route.window[1]}" d="M${route.points.map(pt).join("L")}"/>`).join("");
  const sources = layout.routes.map((route) => `M${pt(layout.nodes[route.from])}h0`).join("");
  return `<svg class="${classes.svg}" viewBox="0 0 ${layout.width} ${layout.height}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">`
    + `<g class="${classes.net}"><path class="${classes.edge}" d="${edges}"/><path class="${classes.node}" stroke-width="${nodeRadius * 2}" d="${dots}"/></g>`
    + `${routes}<path class="${classes.source}" stroke-width="5" d="${sources}"/></svg>`;
}
