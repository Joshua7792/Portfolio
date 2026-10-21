import type { Graph } from "./layout";
import { edgeGroups, nodeGroups } from "./scene";

/**
 * The static poster (SCORE.md §5.2 "No JS / first paint", "Reduced motion"): the seeded layout as an inline SVG string,
 * server-rendered, in the variant's design space with preserveAspectRatio="xMidYMid slice". The canvas island draws the
 * same groups from the same numbers, so its first frame lands on the poster (lib/graph/scene.ts fitSlice).
 *
 * Nodes are round-capped zero-length strokes ("M x yh0", stroke-width = 2r): about 15 bytes a node against 40 for a
 * <circle>, which keeps both posters inside the 8KB HTML budget (SCORE §5.3). Colours come from the caller's classes.
 */

export type PosterClasses = {
  svg: string;
  edgeFar: string;
  edgeNear: string;
  nodeFar: string;
  nodeNear: string;
  hub: string;
  route: string;
};

const num = (value: number): string => String(Math.round(value * 10) / 10);
const point = (graph: Graph, i: number): string => `${num(graph.nodes[i].x)} ${num(graph.nodes[i].y)}`;

/** One lit route (node indices) is drawn in the accent; pass [] for none. */
export function posterSvg(graph: Graph, route: ReadonlyArray<number>, classes: PosterClasses): string {
  const { width, height, id } = graph.variant;
  const parts: string[] = [];
  for (const group of edgeGroups(graph)) {
    let d = "";
    for (let k = 0; k < group.edges.length; k += 2) d += `M${point(graph, group.edges[k])}L${point(graph, group.edges[k + 1])}`;
    parts.push(`<path class="${group.tier ? classes.edgeNear : classes.edgeFar}" stroke-opacity="${group.alpha}" d="${d}"/>`);
  }
  if (route.length > 1) parts.push(`<path class="${classes.route}" d="M${route.map((i) => point(graph, i)).join("L")}"/>`);
  for (const group of nodeGroups(graph)) {
    const cls = group.hub ? classes.hub : group.tier ? classes.nodeNear : classes.nodeFar;
    parts.push(`<path class="${cls}" stroke-width="${num(group.r * 2)}" d="${group.nodes.map((i) => `M${point(graph, i)}h0`).join("")}"/>`);
  }
  return `<svg class="${classes.svg}" data-variant="${id}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${parts.join("")}</svg>`;
}

/** Node centres the poster draws, parsed back from its markup (tests and the browser parity check use this). */
export function posterPoints(svg: string): Array<[number, number]> {
  const points: Array<[number, number]> = [];
  for (const match of svg.matchAll(/M(-?[\d.]+) (-?[\d.]+)h0/g)) points.push([Number(match[1]), Number(match[2])]);
  return points;
}
