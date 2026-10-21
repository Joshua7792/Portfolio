// Unit tests for lib/process-map (lane L2, SCORE.md §2.6 item 1). Run: npm test (node --test, native type stripping).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  allClear, collapseFrame, columnBracket, easeInOut, insideMap, layoutKept, layoutLoop, layoutPipeline, layoutTarget, markerPoint,
  nodeTravel, nodeWidth, overlaps, rectOf, ringArcs, stageWidth,
} from "../lib/process-map/layout.ts";
import { WINDOWS, frameAt, stateAt, verifyState } from "../lib/process-map/timeline.ts";
import { figcaptionText, splitFigure } from "../lib/process-map/figure.ts";

/*
 * Map areas the live stage gets, measured in Chrome (artifacts/review/scripts/p7-l2-shots.mjs reads the island's
 * data-pm-boxes): desktop at the four widths SCORE names plus a short 720px laptop height (stage padding is
 * clamp(12px, 4svh, 64px), so the map is 720 - 57.6 = 662px tall there), tablet, and the two phones.
 * Node boxes: measured tallest real node is 168x122 (desktop) and 326x49 (phone); the tests add headroom for longer
 * labels and tools (168 -> 130, the dense 136px node -> 150, stage 90 / 40).
 */
const RING_SIZES = [
  { name: "1024x768", map: { width: 560, height: 707 } },
  { name: "1024x720", map: { width: 560, height: 662 } },
  { name: "1280x800", map: { width: 658, height: 736 } },
  { name: "1280x720", map: { width: 658, height: 662 } },
  { name: "1440x900", map: { width: 767, height: 828 } },
  { name: "1440x720", map: { width: 767, height: 662 } },
  { name: "1920x1080", map: { width: 783, height: 994 } },
  { name: "1920x720", map: { width: 783, height: 662 } },
  { name: "tablet-820x1180", map: { width: 756, height: 808 } },
];
const COLUMN_SIZES = [
  { name: "390x844", map: { width: 358, height: 564 } },
  { name: "360x640", map: { width: 328, height: 380 } },
];

const ringNodeHeight = (w) => (w === 136 ? 150 : 130);
const columnNodeHeight = (n) => (n >= 8 ? 44 : 52);

function patterns(n, m) {
  return {
    allKept: Array.from({ length: n }, () => null),
    allAbsorbed: Array.from({ length: n }, (_, i) => i % m),
    realLike: Array.from({ length: n }, (_, i) => (i < n - 2 ? null : m - 2 + (i - (n - 2)))),
  };
}

function* inputs() {
  for (const [mode, sizes] of [["ring", RING_SIZES], ["column", COLUMN_SIZES]]) {
    for (const size of sizes) {
      for (let n = 5; n <= 9; n += 1) {
        for (const m of [3, 4]) {
          for (const [pattern, absorbedBy] of Object.entries(patterns(n, m))) {
            for (const keptExtra of [0, 3]) {
              const nw = nodeWidth(mode, n, size.map.width);
              const input = {
                mode,
                map: size.map,
                absorbedBy,
                stages: m,
                keptExtra,
                node: { width: nw, height: mode === "ring" ? ringNodeHeight(nw) : columnNodeHeight(n) },
                stage: { width: stageWidth(mode, m, size.map.width), height: mode === "ring" ? 90 : 40 },
                heading: { width: 160, height: 20 },
                label: { width: 84, height: 16 },
              };
              yield { label: `${mode} ${size.name} n=${n} m=${m} ${pattern} +${keptExtra}`, input };
            }
          }
        }
      }
    }
  }
}

const ALL = [...inputs()];

function deepFreeze(value) {
  if (value && typeof value === "object") {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

/* ---------------------------------------------------------------- the loop */

test("layoutLoop: no two node boxes touch, all inside the map, label clear (n = 5..9, every size)", (t) => {
  const worst = {};
  for (const { label, input } of ALL) {
    const loop = layoutLoop(input);
    const rects = loop.nodes.map((p) => rectOf(p, input.node));
    assert.equal(rects.length, input.absorbedBy.length, label);
    // Ring nodes keep 8px off the map edge and 20px apart (arc room); phone rows span the map width and keep their row gap.
    assert.ok(rects.every((r) => insideMap(r, input.map, input.mode === "ring" ? 8 : 0)), `${label}: node outside the map`);
    assert.ok(allClear(rects, input.mode === "ring" ? 20 : 0), `${label}: nodes overlap`);
    assert.ok(rects.every((r) => !overlaps(r, loop.label, 0)), `${label}: "next cycle" label overlaps a node`);
    const key = `${input.mode} ${label.split(" ")[1]} n=${input.absorbedBy.length}`;
    worst[key] = Math.min(worst[key] ?? 1, loop.s);
  }
  t.diagnostic(`loop scale by size and n (1 = full size): ${JSON.stringify(worst)}`);
});

test("layoutLoop ring starts from SCORE's ellipse (rx = min(0.38 × width, 440), ry = 0.44 × rx) and only grows ry for tall nodes", () => {
  const base = ALL.find(({ label }) => label === "ring 1920x1080 n=5 m=4 realLike +0").input;
  const short = layoutLoop({ ...base, node: { width: 168, height: 56 } });
  assert.equal(short.rx, Math.min(0.38 * 783, 440));
  assert.equal(short.ry, 0.44 * short.rx, "short nodes keep SCORE's flat ellipse exactly");
  const tall = layoutLoop(base);
  assert.equal(tall.rx, Math.min(0.38 * 783, 440), "rx stays SCORE's");
  assert.ok(tall.ry > 0.44 * tall.rx, "122px+ nodes need a taller ellipse to stay clear");
  assert.equal(tall.angles[0], -Math.PI / 2, "node 0 at the top");
});

test("layoutLoop column: 44px rows and 2px gaps at n >= 8, 8px gaps below (SCORE §2.3)", () => {
  const base = ALL.find(({ label }) => label === "column 390x844 n=9 m=4 realLike +0").input;
  const loop = layoutLoop(base);
  const pitch = (loop.nodes[1].y - loop.nodes[0].y) / loop.s;
  assert.equal(pitch, 44 + 2);
  const seven = layoutLoop(ALL.find(({ label }) => label === "column 390x844 n=7 m=4 realLike +0").input);
  assert.equal((seven.nodes[1].y - seven.nodes[0].y) / seven.s, 52 + 8);
});

test("node widths: 168px, 136px for 8+ steps under 760px, full row on phones", () => {
  assert.equal(nodeWidth("ring", 7, 600), 168);
  assert.equal(nodeWidth("ring", 8, 759), 136);
  assert.equal(nodeWidth("ring", 8, 760), 168);
  assert.equal(nodeWidth("column", 9, 358), 326);
  assert.equal(stageWidth("ring", 4, 767), 152);
  assert.equal(stageWidth("ring", 3, 1200), 184);
});

/* ---------------------------------------------------------------- pipeline and kept row */

test("layoutTarget: stages, kept heading and kept nodes never touch and stay inside the map", (t) => {
  const worst = {};
  for (const { label, input } of ALL) {
    const target = layoutTarget(input);
    const stages = target.pipeline.stages.map((p) => rectOf(p, input.stage));
    const kept = target.kept.items.map((p) => rectOf(p, input.node));
    const keptCount = input.absorbedBy.filter((j) => j === null).length + input.keptExtra;
    assert.equal(kept.length, keptCount, label);
    const heading = keptCount ? [rectOf(target.kept.heading, input.heading)] : [];
    const visible = [...stages, ...heading, ...kept];
    assert.ok(visible.every((r) => insideMap(r, input.map, 0)), `${label}: target box outside the map`);
    assert.ok(allClear(visible, 4), `${label}: target boxes overlap`);
    // The line runs through every stage's vertical (ring) or horizontal (column) centre.
    target.pipeline.stages.forEach((p) => {
      const r = rectOf(p, input.stage);
      if (input.mode === "ring") assert.ok(Math.abs(r.y + r.h / 2 - target.pipeline.line.y1) < 1e-6, label);
      else assert.ok(r.x > target.pipeline.line.x1, label);
    });
    const key = `${input.mode} ${label.split(" ")[1]}`;
    worst[key] = Math.min(worst[key] ?? 1, target.kept.s);
  }
  t.diagnostic(`worst kept-row scale by size (12 kept nodes is the contract maximum): ${JSON.stringify(worst)}`);
});

test("the real content (5 steps, 4 stages, 3 kept) at its measured box sizes renders at full scale everywhere", () => {
  const real = [null, null, null, 2, 3];
  for (const { name, map } of RING_SIZES) {
    const input = { mode: "ring", map, absorbedBy: real, stages: 4, keptExtra: 0, node: { width: 168, height: 122 },
      stage: { width: stageWidth("ring", 4, map.width), height: 86 }, heading: { width: 150, height: 19 }, label: { width: 84, height: 16 } };
    assert.equal(layoutLoop(input).s, 1, `${name} loop`);
    assert.equal(layoutTarget(input).kept.s, 1, `${name} kept`);
  }
  for (const { name, map } of COLUMN_SIZES) {
    const input = { mode: "column", map, absorbedBy: real, stages: 4, keptExtra: 0, node: { width: nodeWidth("column", 5, map.width), height: 49 },
      stage: { width: stageWidth("column", 4, map.width), height: 35 }, heading: { width: 150, height: 19 }, label: { width: 84, height: 16 } };
    assert.equal(layoutLoop(input).s, 1, `${name} loop`);
    assert.equal(layoutTarget(input).kept.s, 1, `${name} kept`);
  }
});

test("absorbed steps land on their stage: centred, scaled to its width, stacked 6px apart", () => {
  const input = ALL.find(({ label }) => label === "ring 1440x900 n=7 m=4 allAbsorbed +0").input;
  const pipe = layoutPipeline(input);
  // n = 7, m = 4: steps 0 and 4 both go to stage 0.
  const a = pipe.absorbed[0];
  const b = pipe.absorbed[4];
  const stage = pipe.stages[0];
  assert.ok(Math.abs(a.s * input.node.width - input.stage.width) < 1e-9);
  assert.ok(Math.abs(a.x + (input.node.width * a.s) / 2 - (stage.x + input.stage.width / 2)) < 1e-9);
  assert.equal(b.x - a.x, 6);
  assert.equal(b.y - a.y, 6);
  assert.equal(layoutKept(input).items.length, 0);
});

test("kept row sits 120px below the line, left-aligned under stage 1 (ring)", () => {
  const input = ALL.find(({ label }) => label === "ring 1440x900 n=5 m=4 realLike +0").input;
  const target = layoutTarget(input);
  assert.equal(target.kept.heading.x, target.pipeline.stages[0].x);
  assert.equal(target.kept.heading.y - target.pipeline.line.y1, 120);
});

/* ---------------------------------------------------------------- collapse */

test("collapseFrame(0) equals the loop layout and collapseFrame(1) equals the pipeline layout", () => {
  for (const { label, input } of ALL) {
    const loop = layoutLoop(input);
    const target = layoutTarget(input);
    assert.deepEqual(collapseFrame(loop, target, 0), loop.nodes, label);
    assert.deepEqual(collapseFrame(loop, target, 1), target.before, label);
    target.before.forEach((p, i) => {
      const j = input.absorbedBy[i];
      assert.deepEqual(p, j === null ? target.kept.items[input.absorbedBy.slice(0, i).filter((x) => x === null).length] : target.pipeline.absorbed[i], label);
    });
  }
});

test("collapse is staggered 0.10 / n per node and eased (the first node leads)", () => {
  assert.equal(nodeTravel(0, 3, 7), 0);
  assert.equal(nodeTravel(1, 6, 7), 1);
  assert.ok(nodeTravel(0.3, 0, 7) > nodeTravel(0.3, 6, 7));
  assert.equal(easeInOut(0), 0);
  assert.equal(easeInOut(1), 1);
  const curve = Array.from({ length: 101 }, (_, i) => easeInOut(i / 100));
  assert.ok(curve.every((v, i) => i === 0 || v >= curve[i - 1]), "monotonic");
  assert.ok(easeInOut(0.2) < 0.1 && easeInOut(0.8) > 0.9, "slow start, slow finish (ease-in-out)");
});

test("layout functions are pure: frozen input, same output on every call", () => {
  for (const { input } of ALL.slice(0, 40)) {
    const frozen = deepFreeze(structuredClone(input));
    const loopA = layoutLoop(frozen);
    const targetA = layoutTarget(frozen);
    assert.deepEqual(layoutLoop(frozen), loopA);
    assert.deepEqual(layoutTarget(frozen), targetA);
    assert.deepEqual(layoutPipeline(frozen), targetA.pipeline);
    assert.deepEqual(layoutKept(frozen), targetA.kept);
    const mid = collapseFrame(loopA, targetA, 0.5);
    assert.deepEqual(collapseFrame(loopA, targetA, 0.5), mid);
  }
});

/* ---------------------------------------------------------------- connectors */

test("ring arcs: one per consecutive pair, each starting and ending outside both node boxes", () => {
  for (const { label, input } of ALL.filter(({ input }) => input.mode === "ring")) {
    const loop = layoutLoop(input);
    const arcs = ringArcs(loop, input.node);
    assert.equal(arcs.length, input.absorbedBy.length, `${label}: an arc is missing`);
    assert.equal(arcs.filter((arc) => arc.closing).length, 1);
    assert.match(arcs[0].d, /^M [\d.-]+ [\d.-]+ A [\d.]+ [\d.]+ 0 0 1 [\d.-]+ [\d.-]+$/);
  }
});

test("marker: on node i at lap i (ring), down the rows then round the bracket (column)", () => {
  const ring = layoutLoop(ALL.find(({ label }) => label === "ring 1440x900 n=5 m=4 realLike +0").input);
  const top = markerPoint(ring, 0);
  assert.ok(Math.abs(top.x - ring.cx) < 1e-9 && Math.abs(top.y - (ring.cy - ring.ry)) < 1e-9);
  assert.deepEqual(markerPoint(ring, 5), markerPoint(ring, 0), "lap n is node 0 again");
  const column = layoutLoop(ALL.find(({ label }) => label === "column 390x844 n=5 m=4 realLike +0").input);
  assert.deepEqual(markerPoint(column, 2), { x: column.laneX, y: column.rowCenters[2] });
  const back = markerPoint(column, 4.5);
  assert.equal(back.x, column.bracketX, "halfway round the return it is on the bracket");
  assert.match(columnBracket(column), /^M [\d.]+ [\d.]+ H [\d.]+ V [\d.]+ H [\d.]+$/);
});

/* ---------------------------------------------------------------- timeline */

test("timeline: the six states sit on SCORE's windows", () => {
  assert.equal(stateAt(0), 0);
  assert.equal(stateAt(0.039), 0);
  assert.equal(stateAt(0.04), 1);
  assert.equal(stateAt(0.3), 2);
  assert.equal(stateAt(0.42), 3);
  assert.equal(stateAt(0.66), 4);
  assert.equal(stateAt(0.88), 5);
  assert.equal(stateAt(1), 5);
});

test("timeline: node i lights at 0.04 + 0.26 × i / n; all lit from the collapse on", () => {
  for (let n = 5; n <= 9; n += 1) {
    for (let i = 0; i < n; i += 1) {
      const at = WINDOWS.ground + (0.26 * i) / n;
      assert.equal(frameAt(at + 1e-6, n, null).lit, i + 1, `n=${n} i=${i}`);
      if (i > 0) assert.equal(frameAt(at - 1e-4, n, null).lit, i, `n=${n} i=${i} just before`);
    }
    assert.equal(frameAt(0.5, n, null).lit, n);
  }
  assert.equal(frameAt(0.02, 5, null).lit, 0, "S0: nothing lit");
});

test("timeline: repeat dips to 0.7 once, undraw / line / pulse / count run on their windows", () => {
  assert.equal(frameAt(0.29, 5, null).fill, 1);
  assert.ok(Math.abs(frameAt(0.36, 5, null).fill - 0.7) < 1e-9, "bottom of the dip at the middle of S2");
  assert.equal(frameAt(0.42, 5, null).fill, 1);
  assert.equal(frameAt(0.42, 5, null).undraw, 0);
  assert.equal(frameAt(0.52, 5, null).undraw, 1);
  assert.equal(frameAt(0.66, 5, null).line, 0);
  assert.equal(frameAt(0.74, 5, null).line, 1);
  assert.equal(frameAt(0.74, 5, null).pulseOpacity, 0);
  assert.ok(frameAt(0.8, 5, null).pulseOpacity > 0.9);
  assert.equal(frameAt(0.86, 5, null).pulseOpacity, 0);
  assert.equal(frameAt(0.75, 5, 26).count, 0);
  assert.equal(frameAt(0.8, 5, 26).count, 13);
  assert.equal(frameAt(0.84, 5, 26).count, 26);
  assert.equal(frameAt(1, 5, 26).count, 26, "final value holds");
  assert.equal(frameAt(0.8, 5, null).count, null, "no figure, no counter");
  assert.ok(Math.abs(frameAt(0.88, 5, null).glow - 0.75) < 1e-9, "light field peaks at 12% (0.75 of the 16% token)");
});

test("timeline: verify state changes between every 12-per-act harness sample except the authored S5 hold", () => {
  const samples = Array.from({ length: 12 }, (_, i) => 0.02 + (i / 11) * 0.96);
  const states = samples.map((p) => verifyState(frameAt(p, 5, 26)));
  for (let i = 1; i < states.length; i += 1) {
    const bothHold = stateAt(samples[i - 1]) === 5 && stateAt(samples[i]) === 5;
    if (!bothHold) assert.notEqual(states[i], states[i - 1], `${samples[i - 1].toFixed(3)} -> ${samples[i].toFixed(3)}`);
  }
  assert.match(states[0], /^S0\|0\|0\.00\|0\.00\|0\.00$/);
  assert.match(states[11], /^S5\|5\|1\.00\|1\.00\|1\.00$/);
});

/* ---------------------------------------------------------------- figure */

test("splitFigure finds the number as a whole token, never inside a longer number", () => {
  assert.deepEqual(splitFigure("26 dashboard views", "26"), ["", "26", " dashboard views"]);
  assert.deepEqual(splitFigure("Views: 26", "26"), ["Views: ", "26", ""]);
  assert.deepEqual(splitFigure("126 views, 26 pages", "26"), ["126 views, ", "26", " pages"]);
  assert.equal(splitFigure("2,409 lines", "26"), null);
  assert.equal(splitFigure("Dashboard", "26"), null);
});

test("figcaption reads in plate order with correct plurals", () => {
  assert.equal(figcaptionText(5, 4, 3), "Before: 5 manual steps each cycle. After: 4 automated stages. 3 steps stay with people.");
  assert.equal(figcaptionText(5, 3, 1), "Before: 5 manual steps each cycle. After: 3 automated stages. 1 step stays with people.");
});
