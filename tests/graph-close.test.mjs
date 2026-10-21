// Unit tests for lib/graph/close.ts (lane P7-L1, SCORE.md §6 output port). Run: npm test.
import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith(".") && !/\.[cm]?[jt]s$/.test(specifier) && context.parentURL?.endsWith(".ts")) return next(`${specifier}.ts`, context);
    return next(specifier, context);
  },
});

const { buildGraph } = await import("../lib/graph/layout.ts");
const { layoutClose, closeSvg, CLOSE_SPECS, CLOSE_LIGHT } = await import("../lib/graph/close.ts");

const CLASSES = { svg: "s", net: "n", edge: "e", node: "d", route: "r", source: "o" };

/** Proper crossing or collinear overlap of two segments (touching at a shared endpoint does not count). */
function segmentsMeet([a, b], [c, d]) {
  const cross = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = cross(c, d, a), d2 = cross(c, d, b), d3 = cross(a, b, c), d4 = cross(a, b, d);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
  if (d1 === 0 && d2 === 0 && d3 === 0 && d4 === 0) {
    const axis = a[0] === b[0] ? 1 : 0;
    const [lo1, hi1] = [Math.min(a[axis], b[axis]), Math.max(a[axis], b[axis])];
    const [lo2, hi2] = [Math.min(c[axis], d[axis]), Math.max(c[axis], d[axis])];
    return Math.min(hi1, hi2) - Math.max(lo1, lo2) > 0;
  }
  return false;
}
const segments = (points) => points.slice(1).map((p, i) => [points[i], p]);

for (const id of ["desktop", "phone"]) {
  const spec = CLOSE_SPECS[id];
  const graph = buildGraph(id);
  const layout = layoutClose(graph, spec);
  const [cx, cy] = layout.centre;

  test(`close (${id}): one route per cluster, lit one at a time from 0.10 to 0.70`, () => {
    assert.deepEqual(layoutClose(graph, spec), layout, "deterministic");
    assert.equal(layout.routes.length, graph.clusters.length);
    assert.deepEqual(layout.routes.map((r) => r.cluster).sort(), graph.clusters.map((_, k) => k));
    let at = CLOSE_LIGHT.from;
    for (const route of layout.routes) {
      assert.ok(Math.abs(route.window[0] - at) < 0.002, `window starts ${route.window[0]} vs ${at}`);
      at += route.window[1];
    }
    assert.ok(Math.abs(at - CLOSE_LIGHT.to) < 0.003, `last window ends ${at}`);
  });

  test(`close (${id}): every route ends under the button at the stage centre`, () => {
    const pins = new Set();
    for (const route of layout.routes) {
      const [x, y] = route.points.at(-1);
      assert.equal(x, cx);
      // The button is 56px tall: a pin within ±20 design px stays under it at fit scales up to 1.4.
      assert.ok(Math.abs(y - cy) <= 20, `pin ${y} vs centre ${cy}`);
      pins.add(y);
      // The route starts at its cluster's source node and its intra-cluster hops follow real edges.
      assert.equal(graph.nodes[route.from].cluster, route.cluster);
      assert.deepEqual(route.points[0], layout.nodes[route.from]);
    }
    assert.equal(pins.size, layout.routes.length, "each trace enters at its own height");
  });

  test(`close (${id}): traces never cross or overlap each other`, () => {
    for (let a = 0; a < layout.routes.length; a += 1) {
      for (let b = a + 1; b < layout.routes.length; b += 1) {
        for (const s1 of segments(layout.routes[a].points)) for (const s2 of segments(layout.routes[b].points)) {
          assert.equal(segmentsMeet(s1, s2), false, `routes ${a} and ${b} meet at ${JSON.stringify(s1)} / ${JSON.stringify(s2)}`);
        }
      }
    }
  });

  test(`close (${id}): only the last segment of each trace enters the text column`, () => {
    // Desktop: the heading is at most ~700px wide at 1440, so a column of ±390 design px around the centre holds the
    // copy. Phone: the copy spans the width, so traces must stay above it or below it until the button row.
    const half = id === "desktop" ? 390 : spec.width / 2 - 12;
    const band = id === "desktop" ? [cy - 240, cy + 130] : [cy - 250, cy + 110];
    for (const route of layout.routes) {
      const segs = segments(route.points);
      segs.slice(0, -1).forEach(([p, q]) => {
        const inColumn = (pt) => Math.abs(pt[0] - cx) < half && pt[1] > band[0] && pt[1] < band[1];
        assert.ok(!inColumn(p) && !inColumn(q), `segment ${JSON.stringify([p, q])} inside the text column`);
        if (p[1] === q[1] && p[1] > band[0] && p[1] < band[1]) {
          assert.ok(Math.max(Math.abs(p[0] - cx), Math.abs(q[0] - cx)) >= half && Math.min(Math.abs(p[0] - cx), Math.abs(q[0] - cx)) >= half, "horizontal run crosses the column");
        }
      });
      const [last0, last1] = segs.at(-1);
      assert.equal(last0[1], last1[1], "the last segment is horizontal (the button row)");
    }
  });

  test(`close (${id}): SVG carries the light windows and stays small`, () => {
    const svg = closeSvg(layout, CLASSES);
    assert.match(svg, /preserveAspectRatio="xMidYMid slice"/);
    assert.match(svg, /aria-hidden="true"/);
    const routes = [...svg.matchAll(/class="r" pathLength="1" style="--a:([\d.]+);--w:([\d.]+)"/g)];
    assert.equal(routes.length, layout.routes.length);
    routes.forEach((m, k) => assert.equal(Number(m[1]), layout.routes[k].window[0]));
    console.log(`  close ${id}: ${Buffer.byteLength(svg)} B, ${layout.drawn.length} nodes, ${layout.edges.length} edges`);
    assert.ok(Buffer.byteLength(svg) <= 6144);
    // Nodes stay inside the design space after the move toward the centre.
    for (const i of layout.drawn) {
      const [x, y] = layout.nodes[i];
      assert.ok(x >= 0 && x <= spec.width && y >= 0 && y <= spec.height, `${x},${y}`);
    }
  });
}
