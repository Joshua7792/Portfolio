// Unit tests for lib/graph (lane P7-L1 acceptance 1 and 8): prng, layout, routes, scene, poster.
// Run: npm test (node --test, native type stripping). lib/graph modules import each other without extensions, as
// the bundler resolves them; this resolve hook does the same for Node, for this file only.
import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith(".") && !/\.[cm]?[jt]s$/.test(specifier) && context.parentURL?.endsWith(".ts")) return next(`${specifier}.ts`, context);
    return next(specifier, context);
  },
});

const { mulberry32, shuffle, round1, GRAPH_SEED } = await import("../lib/graph/prng.ts");
const { layoutGraph, buildGraph, nodeCount, clusterSizes, VARIANTS, NODE_RADIUS } = await import("../lib/graph/layout.ts");
const { adjacency, bfsParents, routeTo, depthOf, farthest, pointAlong, TARGET, UNREACHABLE } = await import("../lib/graph/routes.ts");
const { fitSlice, writeFrame, stepPointer, nearestNode, edgeGroups, nodeGroups, SCROLL_OFFSET } = await import("../lib/graph/scene.ts");
const { posterSvg, posterPoints } = await import("../lib/graph/poster.ts");
const { IDLE, ambientAllowed, shouldRest, clockStep } = await import("../lib/graph/idle.ts");

const CLASSES = { svg: "s", edgeFar: "ef", edgeNear: "en", nodeFar: "nf", nodeNear: "nn", hub: "h", route: "r" };
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} !~ ${b}`);

/* ---------------------------------------------------------------- prng */

test("mulberry32: same seed gives the same sequence, values in [0, 1)", () => {
  const a = mulberry32(GRAPH_SEED), b = mulberry32(GRAPH_SEED), c = mulberry32(GRAPH_SEED + 1);
  const sa = Array.from({ length: 1000 }, a), sb = Array.from({ length: 1000 }, b), sc = Array.from({ length: 1000 }, c);
  assert.deepEqual(sa, sb);
  assert.notDeepEqual(sa, sc);
  assert.ok(sa.every((v) => v >= 0 && v < 1));
  const mean = sa.reduce((s, v) => s + v, 0) / sa.length;
  assert.ok(Math.abs(mean - 0.5) < 0.05, `mean ${mean}`);
  // Pinned first values: a change to the generator would silently move every node on the live site.
  assert.deepEqual(Array.from({ length: 3 }, mulberry32(1)).map((v) => v.toFixed(6)), ["0.627074", "0.002736", "0.527447"]);
});

test("shuffle is a seeded permutation; round1 keeps one decimal", () => {
  const items = Array.from({ length: 20 }, (_, i) => i);
  const once = shuffle(mulberry32(7), [...items]);
  assert.deepEqual(shuffle(mulberry32(7), [...items]), once);
  assert.deepEqual([...once].sort((x, y) => x - y), items);
  assert.equal(round1(12.345), 12.3);
  assert.equal(round1(12.35), 12.4);
});

/* ---------------------------------------------------------------- layout */

test("node count follows SCORE §5.2: clamp(28, round(area / 22000), 64), 59 at 1440 × 900", () => {
  assert.equal(nodeCount(1440, 900), 59);
  assert.equal(nodeCount(390, 844), 28);
  assert.equal(nodeCount(3840, 2160), 64);
  assert.equal(nodeCount(1440, 900, 44), 44);
  assert.equal(VARIANTS.desktop.nodes, 59);
  assert.equal(VARIANTS.phone.nodes, 26);
});

test("cluster sizes sum to the total and stay within 8..14", () => {
  for (let seed = 1; seed < 200; seed += 1) {
    const sizes = clusterSizes(mulberry32(seed), 58, 5);
    assert.equal(sizes.reduce((s, v) => s + v, 0), 58);
    assert.ok(sizes.every((v) => v >= 8 && v <= 14), sizes.join());
  }
});

for (const id of ["desktop", "phone"]) {
  test(`layout (${id}): deterministic, structure per SCORE §5.2`, () => {
    const v = VARIANTS[id];
    const g = buildGraph(id);
    assert.deepEqual(layoutGraph(v, mulberry32(GRAPH_SEED)), g, "same seed, same graph");
    assert.notDeepEqual(layoutGraph(v, mulberry32(GRAPH_SEED + 1)).nodes, g.nodes, "other seed, other graph");
    assert.equal(g.nodes.length, v.nodes);
    assert.equal(g.clusters.length, v.clusters);
    assert.equal(g.nodes[g.hub].cluster, -1);
    assert.equal(g.nodes[g.hub].r, NODE_RADIUS.hub);
    if (id === "desktop") assert.ok(g.clusters.every((c) => c.length >= 8 && c.length <= 14));
    // Inside the design space, one decimal, minimum spacing honoured by (nearly) every pair.
    for (const n of g.nodes) {
      assert.ok(n.x >= 0 && n.x <= v.width && n.y >= 0 && n.y <= v.height, `${n.x},${n.y}`);
      assert.equal(round1(n.x), n.x);
      assert.equal(round1(n.y), n.y);
    }
    let tooClose = 0;
    for (let a = 0; a < g.nodes.length; a += 1) for (let b = a + 1; b < g.nodes.length; b += 1) {
      if (Math.hypot(g.nodes[a].x - g.nodes[b].x, g.nodes[a].y - g.nodes[b].y) < v.spacing) tooClose += 1;
    }
    assert.ok(tooClose <= 1, `${tooClose} pairs closer than ${v.spacing}`);
    // Tiers: 40% near on desktop (hub excluded), one tier on phones; radii per tier.
    const others = g.nodes.filter((_, i) => i !== g.hub);
    const near = others.filter((n) => n.tier === 1).length;
    assert.equal(near, id === "desktop" ? Math.round(0.4 * others.length) : others.length);
    for (const n of others) {
      if (n.tier === 0) assert.equal(n.r, NODE_RADIUS.far);
      else assert.ok(n.r >= NODE_RADIUS.nearMin && n.r <= NODE_RADIUS.nearMax);
      assert.ok(n.ax >= v.drift[0] && n.ax <= v.drift[1] && n.ay >= v.drift[0] && n.ay <= v.drift[1]);
      const period = (2 * Math.PI) / n.omega;
      assert.ok(period >= 9 && period <= 15, `period ${period}`);
    }
    // Cluster centres avoid the copy box (graph weighted away from the text).
    for (const members of g.clusters) {
      const cx = members.reduce((s, i) => s + g.nodes[i].x, 0) / members.length / v.width;
      const cy = members.reduce((s, i) => s + g.nodes[i].y, 0) / members.length / v.height;
      assert.ok(!(cx > v.copy.x0 + 0.06 && cx < v.copy.x1 - 0.06 && cy > v.copy.y0 + 0.06 && cy < v.copy.y1 - 0.06), `centroid ${cx},${cy} in copy box`);
    }
  });

  test(`layout (${id}): edges = 2-nearest in cluster + bridges + one hub spoke per cluster; all reach the hub`, () => {
    const g = buildGraph(id);
    const keys = new Set(g.edges.map(([a, b]) => `${a}-${b}`));
    assert.equal(keys.size, g.edges.length, "no duplicate edges");
    assert.ok(g.edges.every(([a, b]) => a < b));
    const hubEdges = g.edges.filter(([a]) => a === g.hub);
    assert.equal(hubEdges.length, g.clusters.length);
    assert.deepEqual(new Set(hubEdges.map(([, b]) => g.nodes[b].cluster)).size, g.clusters.length);
    const bridges = g.edges.filter(([a, b]) => a !== g.hub && g.nodes[a].cluster !== g.nodes[b].cluster);
    assert.equal(bridges.length, g.variant.bridges);
    // Every node links to its two nearest cluster neighbours.
    const adj = adjacency(g.nodes.length, g.edges);
    for (const members of g.clusters) for (const i of members) {
      const d = (j) => Math.hypot(g.nodes[i].x - g.nodes[j].x, g.nodes[i].y - g.nodes[j].y);
      const nearest = members.filter((j) => j !== i).sort((a, b) => d(a) - d(b) || a - b).slice(0, 2);
      nearest.forEach((j) => assert.ok(adj[i].includes(j), `${i} misses neighbour ${j}`));
    }
    const parents = bfsParents(adj, g.hub);
    assert.ok([...parents].every((p) => p !== UNREACHABLE), "every node reaches the hub");
  });
}

/* ---------------------------------------------------------------- routes */

test("BFS routes: fewest hops, ties by index, unreachable handled", () => {
  //   0 - 1 - 2        5 (isolated)
  //   |       |
  //   3 ----- 4
  const adj = adjacency(6, [[0, 1], [1, 2], [0, 3], [3, 4], [2, 4]]);
  const parents = bfsParents(adj, 0);
  assert.equal(parents[0], TARGET);
  assert.deepEqual(routeTo(parents, 2), [2, 1, 0]);
  assert.deepEqual(routeTo(parents, 4), [4, 3, 0]);
  assert.deepEqual(routeTo(parents, 5), []);
  assert.equal(depthOf(parents, 4), 2);
  assert.equal(depthOf(parents, 5), -1);
  assert.equal(farthest(parents), 2, "depth 2 at nodes 2 and 4: smallest index wins");
  const restricted = bfsParents(adj, 0, (n) => n !== 1);
  assert.deepEqual(routeTo(restricted, 2), [2, 4, 3, 0], "allow() keeps the walk off node 1");
});

test("routes on the real graph end at the hub along edges", () => {
  const g = buildGraph("desktop");
  const adj = adjacency(g.nodes.length, g.edges);
  const parents = bfsParents(adj, g.hub);
  for (let i = 0; i < g.nodes.length; i += 1) {
    const route = routeTo(parents, i);
    assert.equal(route[0], i);
    assert.equal(route.at(-1), g.hub);
    for (let k = 1; k < route.length; k += 1) assert.ok(adj[route[k - 1]].includes(route[k]));
  }
});

test("pointAlong walks a polyline by arc length without allocating", () => {
  const pts = new Float32Array([0, 0, 30, 0, 30, 40]);
  const out = new Float32Array(2);
  assert.equal(pointAlong(pts, 3, 0, out), 70);
  assert.deepEqual([...out], [0, 0]);
  pointAlong(pts, 3, 15, out);
  assert.deepEqual([...out], [15, 0]);
  pointAlong(pts, 3, 50, out);
  assert.deepEqual([...out], [30, 20]);
  pointAlong(pts, 3, 999, out);
  assert.deepEqual([...out], [30, 40]);
});

test("routeTo guards: out-of-range, non-integer, unreachable and malformed chains return []", () => {
  const adj = adjacency(4, [[0, 1], [1, 2]]);
  const parents = bfsParents(adj, 0);
  for (const bad of [-1, 4, 99, 1.5, Number.NaN, Infinity]) assert.deepEqual(routeTo(parents, bad), [], `from=${bad}`);
  assert.deepEqual(routeTo(parents, 3), [], "node 3 is isolated");
  assert.deepEqual(routeTo(parents, 0), [0], "the target itself is a one-node route");
  assert.deepEqual(routeTo(Int32Array.from([TARGET, 7]), 1), [], "a hop out of range");
  assert.deepEqual(routeTo(Int32Array.from([TARGET, 2, 1]), 1), [], "a cycle is capped, not followed forever");
  assert.deepEqual(routeTo(Int32Array.from([TARGET, UNREACHABLE, 1]), 2), [], "an unreachable hop mid-chain");
  assert.deepEqual(routeTo(new Int32Array(0), 0), [], "empty parents");
});

test("pointAlong guards: empty, short buffers, NaN distance and NaN points", () => {
  const out = new Float32Array([9, 9]);
  assert.equal(pointAlong(new Float32Array(0), 3, 10, out), 0);
  assert.deepEqual([...out], [0, 0], "no points writes 0,0");
  assert.equal(pointAlong([5, 6], 0, 10, out), 0);
  assert.deepEqual([...out], [0, 0], "count 0 writes 0,0");
  assert.equal(pointAlong([5, 6], 1, 10, out), 0);
  assert.deepEqual([...out], [5, 6], "one point is its own position");
  const pts = [0, 0, 30, 0, 30, 40];
  assert.equal(pointAlong(pts, 10, 15, out), 70, "count clamped to the points present");
  assert.deepEqual([...out], [15, 0]);
  pointAlong(pts, 3, Number.NaN, out);
  assert.deepEqual([...out], [0, 0], "NaN distance counts as 0");
  const total = pointAlong([0, 0, Number.NaN, 0, 30, 40], 3, 999, out);
  assert.ok(Number.isFinite(total) && Number.isFinite(out[0]) && Number.isFinite(out[1]), "a NaN point never yields NaN");
});

test("idle rules: ambient window, rest after quiet, clock frozen while resting", () => {
  assert.ok(IDLE.ambientWindowMs < IDLE.restMs && IDLE.restMs <= 5000, "rests inside the 5s of WCAG 2.2.2");
  assert.equal(ambientAllowed(0), true);
  assert.equal(ambientAllowed(IDLE.ambientWindowMs), false);
  assert.equal(shouldRest(IDLE.restMs, false, false), true);
  assert.equal(shouldRest(IDLE.restMs - 1, false, false), false, "too soon");
  assert.equal(shouldRest(IDLE.restMs, true, false), false, "pointer easing still moving");
  assert.equal(shouldRest(IDLE.restMs, false, true), false, "a pulse is in flight");
  assert.equal(clockStep(0, 16), 0.016);
  assert.equal(clockStep(0, 5000), IDLE.maxStepMs / 1000, "a long gap (hidden tab, rest) never jumps the drift");
  assert.equal(clockStep(0, -5), 0);
  assert.equal(clockStep(IDLE.restMs, 16), 0, "drift is frozen once the quiet window has passed");
});

/* ---------------------------------------------------------------- scene */

test("fitSlice matches preserveAspectRatio xMidYMid slice", () => {
  assert.deepEqual(fitSlice(1440, 900, 1440, 900), { s: 1, ox: 0, oy: 0 });
  const wide = fitSlice(1440, 900, 1272, 900); // 1440 viewport minus the 168px rail
  close(wide.s, 1);
  close(wide.ox, -84);
  const tall = fitSlice(1440, 900, 768, 968);
  close(tall.s, 968 / 900);
  close(tall.oy, 0);
  close(tall.ox, (768 - 1440 * tall.s) / 2);
});

test("writeFrame: t = 0 is the layout; drift stays inside its ellipse; scroll moves the tiers at their rates", () => {
  const g = buildGraph("desktop");
  const fit = fitSlice(1440, 900, 1272, 900);
  const f0 = writeFrame(g, fit, 0, 0, new Float32Array(g.nodes.length * 2));
  g.nodes.forEach((n, i) => {
    close(f0[2 * i], fit.ox + fit.s * n.x, 1e-3);
    close(f0[2 * i + 1], fit.oy + fit.s * n.y, 1e-3);
  });
  const f7 = writeFrame(g, fit, 7.3, 0, new Float32Array(g.nodes.length * 2));
  let moved = 0;
  g.nodes.forEach((n, i) => {
    const dx = f7[2 * i] - f0[2 * i], dy = f7[2 * i + 1] - f0[2 * i + 1];
    assert.ok(Math.abs(dx) <= 2 * n.ax * fit.s + 1e-3 && Math.abs(dy) <= 2 * n.ay * fit.s + 1e-3);
    if (Math.hypot(dx, dy) > 0.5) moved += 1;
  });
  assert.ok(moved > g.nodes.length / 2, "most nodes drift");
  const fs = writeFrame(g, fit, 0, 200, new Float32Array(g.nodes.length * 2));
  g.nodes.forEach((n, i) => close(fs[2 * i + 1] - f0[2 * i + 1], SCROLL_OFFSET[n.tier] * 200, 1e-3));
  assert.ok(SCROLL_OFFSET[0] > 0 && SCROLL_OFFSET[1] < 0, "far lags (0.85×), near leads (1.1×)");
});

test("stepPointer leans nodes toward the pointer (max 10 near / 4 far) and eases home", () => {
  const g = buildGraph("desktop");
  const fit = fitSlice(1440, 900, 1440, 900);
  const frame = writeFrame(g, fit, 0, 0, new Float32Array(g.nodes.length * 2));
  const disp = new Float32Array(g.nodes.length * 2);
  const target = g.nodes.findIndex((n, i) => i !== g.hub && n.tier === 1);
  const px = frame[2 * target] + 60, py = frame[2 * target + 1];
  for (let k = 0; k < 200; k += 1) stepPointer(g, frame, disp, px, py, true);
  const d = Math.hypot(disp[2 * target], disp[2 * target + 1]);
  close(d, 10 * (1 - 60 / 180), 0.06);
  assert.ok(disp[2 * target] > 0, "toward the pointer");
  g.nodes.forEach((n, i) => assert.ok(Math.hypot(disp[2 * i], disp[2 * i + 1]) <= (n.tier ? 10 : 4) + 1e-6));
  let moving = true;
  for (let k = 0; k < 400 && moving; k += 1) moving = stepPointer(g, frame, disp, px, py, false);
  assert.equal(moving, false, "settles");
  assert.ok([...disp].every((v) => v === 0), "home exactly");
  assert.equal(nearestNode(frame, g.nodes.length, px - 60, py, 220), target);
  assert.equal(nearestNode(frame, g.nodes.length, -5000, -5000, 220), -1);
});

test("edge groups: every edge once, at most 4 buckets per tier; node groups cover every node once", () => {
  for (const id of ["desktop", "phone"]) {
    const g = buildGraph(id);
    const groups = edgeGroups(g);
    assert.equal(groups.reduce((s, grp) => s + grp.edges.length / 2, 0), g.edges.length);
    for (const tier of [0, 1]) assert.ok(groups.filter((grp) => grp.tier === tier).length <= 4);
    const nodes = nodeGroups(g).flatMap((grp) => grp.nodes).sort((a, b) => a - b);
    assert.deepEqual(nodes, g.nodes.map((_, i) => i));
    assert.ok(nodeGroups(g).at(-1).hub, "hub drawn last (on top)");
  }
});

/* ---------------------------------------------------------------- poster + first-frame parity (acceptance 1) */

for (const id of ["desktop", "phone"]) {
  test(`poster (${id}): every node drawn once, ≤ 8KB, and the canvas first frame lands on it (< 1px)`, () => {
    const g = buildGraph(id);
    const adj = adjacency(g.nodes.length, g.edges);
    const parents = bfsParents(adj, g.hub);
    const route = routeTo(parents, farthest(parents));
    const svg = posterSvg(g, route, CLASSES);
    assert.ok(svg.startsWith("<svg") && svg.endsWith("</svg>"));
    assert.match(svg, /preserveAspectRatio="xMidYMid slice"/);
    assert.match(svg, /aria-hidden="true"/);
    assert.equal(posterSvg(g, route, CLASSES), svg, "deterministic");
    const bytes = Buffer.byteLength(svg);
    console.log(`  poster ${id}: ${bytes} B, ${g.nodes.length} nodes, ${g.edges.length} edges, lit route ${route.length} nodes`);
    assert.ok(bytes <= 8192, `${bytes} B`);
    const points = posterPoints(svg);
    assert.equal(points.length, g.nodes.length);
    // Parity at several box sizes: map poster coords through the slice fit, compare with writeFrame(t = 0).
    for (const [w, h] of [[1440, 900], [1272, 900], [1752, 1080], [968, 768], [390, 788], [360, 584]]) {
      const fit = fitSlice(g.variant.width, g.variant.height, w, h);
      const frame = writeFrame(g, fit, 0, 0, new Float32Array(g.nodes.length * 2));
      let worst = 0;
      for (const [x, y] of points) {
        const sx = fit.ox + fit.s * x, sy = fit.oy + fit.s * y;
        let best = Infinity;
        for (let i = 0; i < g.nodes.length; i += 1) best = Math.min(best, Math.hypot(frame[2 * i] - sx, frame[2 * i + 1] - sy));
        worst = Math.max(worst, best);
      }
      assert.ok(worst < 1, `${w}x${h}: worst ${worst}px`);
      assert.ok(worst < 1e-3, `${w}x${h}: same numbers, worst ${worst}px`);
    }
    // The lit route is drawn in node order, from the farthest node to the hub.
    const routeD = svg.match(/class="r" d="([^"]+)"/)[1];
    assert.equal(routeD.split("L").length, route.length);
  });
}
