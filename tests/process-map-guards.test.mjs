// Fix lane F4 (Phase 7 V review): layout guards and the collapse choreography. Run: npm test.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DISSOLVE_SCALE, GEOMETRY, LABEL_FADE, labelOpacity, layoutLoop, layoutTarget, nodeFrames, nodeWidth, overlaps, rectOf, stageWidth,
} from "../lib/process-map/layout.ts";
import { WINDOWS, frameAt } from "../lib/process-map/timeline.ts";

/* Map, node and stage boxes measured in Chrome on the live stage (data-pm-boxes, artifacts/screenshots/p7-l2). */
const MEASURED = [
  { name: "1440x900", mode: "ring", map: [767, 828], node: [168, 122], stage: [152, 64] },
  { name: "1024x768", mode: "ring", map: [560, 707], node: [168, 118], stage: [108, 84] },
  { name: "1280x800", mode: "ring", map: [658, 736], node: [168, 120], stage: [129, 86] },
  { name: "820x1180", mode: "ring", map: [756, 808], node: [168, 117], stage: [150, 61] },
  { name: "1920x1080", mode: "ring", map: [783, 994], node: [168, 122], stage: [156, 64] },
  { name: "390x844", mode: "column", map: [358, 564], node: [326, 49], stage: [334, 35] },
  { name: "360x640", mode: "column", map: [328, 380], node: [296, 49], stage: [304, 35] },
];
const REAL = [null, null, null, 2, 3];

const inputOf = ({ mode, map, node, stage }, absorbedBy = REAL, keptExtra = 0) => ({
  mode,
  map: { width: map[0], height: map[1] },
  absorbedBy,
  stages: 4,
  keptExtra,
  node: { width: node[0], height: node[1] },
  stage: { width: stage[0], height: stage[1] },
  heading: { width: 150, height: 19 },
  label: { width: 84, height: 16 },
});

const columnInput = (height, n = 5) => ({
  mode: "column",
  map: { width: 358, height },
  absorbedBy: Array.from({ length: n }, (_, i) => (i < n - 2 ? null : i - (n - 2))),
  stages: 4,
  keptExtra: 0,
  node: { width: nodeWidth("column", n, 358), height: 49 },
  stage: { width: stageWidth("column", 4, 358), height: 35 },
  heading: { width: 150, height: 19 },
  label: { width: 84, height: 16 },
});

const finite = (v) => Number.isFinite(v);

/* ---------------------------------------------------------------- F4.2 layoutColumn guard */

test("layoutColumn never returns a scale below G.minScale, at any height (0 to 900px)", () => {
  for (let h = 0; h <= 900; h += 5) {
    for (const n of [5, 7, 9]) {
      const loop = layoutLoop(columnInput(h, n));
      assert.ok(loop.s >= GEOMETRY.minScale - 1e-9, `h=${h} n=${n} s=${loop.s}`);
      assert.ok(loop.s <= 1, `h=${h} n=${n} s=${loop.s}`);
      assert.ok(loop.nodes.every((p) => finite(p.x) && finite(p.y) && finite(p.s)), `h=${h} n=${n} finite`);
    }
  }
});

test("layoutColumn bails (fits: false) when the map is too short for the rows, and fits at every real size", () => {
  for (const h of [0, 1, 10, 40, 80]) assert.equal(layoutLoop(columnInput(h)).fits, false, `h=${h}`);
  // 5 rows of 49px + 4 gaps of 8px = 277px; the floor scale 0.3 needs 83.1 + 16 padding.
  assert.equal(layoutLoop(columnInput(99)).fits, false, "just under the floor");
  assert.equal(layoutLoop(columnInput(100)).fits, true, "at the floor");
  for (const size of MEASURED) assert.equal(layoutLoop(inputOf(size)).fits, true, size.name);
});

test("layoutRing reports fits: false when no clear ellipse exists, true at every real size", () => {
  const tiny = inputOf({ mode: "ring", map: [120, 90], node: [168, 122], stage: [40, 30] });
  assert.equal(layoutLoop(tiny).fits, false);
  assert.equal(layoutLoop({ ...tiny, map: { width: 0, height: 0 } }).fits, false);
});

test("empty step list: both modes return an empty, finite layout with fits: false (no -Infinity, no NaN)", () => {
  for (const mode of ["ring", "column"]) {
    const input = { ...inputOf(MEASURED[mode === "ring" ? 0 : 5]), absorbedBy: [] };
    const loop = layoutLoop(input);
    assert.equal(loop.fits, false, mode);
    assert.deepEqual(loop.nodes, [], mode);
    assert.ok(loop.s >= GEOMETRY.minScale, mode);
    assert.ok([loop.label.x, loop.label.y, loop.label.w, loop.label.h].every(finite), `${mode} label`);
    assert.deepEqual(nodeFrames(loop, layoutTarget(input), input, 0.5, 0.5), [], `${mode} frames`);
  }
});

/* ---------------------------------------------------------------- F4.1 choreography */

test("labelOpacity: full at rest, below 0.1 for the whole flight between the fades", () => {
  assert.equal(labelOpacity(0), 1);
  assert.equal(labelOpacity(1), 1);
  assert.equal(labelOpacity(Number.NaN), 1);
  for (let t = LABEL_FADE; t <= 1 - LABEL_FADE + 1e-9; t += 0.01) assert.ok(labelOpacity(t) < 0.1, `t=${t.toFixed(2)}`);
  assert.ok(labelOpacity(0.05) > 0.5 && labelOpacity(0.95) > 0.5, "fades, not cuts");
});

test("absorbed steps dissolve in place: shrink about their centre to DISSOLVE_SCALE, never to 0", () => {
  const input = inputOf(MEASURED[0]);
  const loop = layoutLoop(input);
  const target = layoutTarget(input);
  for (const d of [0, 0.5, 1]) {
    const frames = nodeFrames(loop, target, input, 0, d);
    [3, 4].forEach((i) => {
      const from = loop.nodes[i];
      const { place, opacity } = frames[i];
      assert.ok(Math.abs(opacity - (1 - d)) < 1e-9);
      assert.ok(place.s >= DISSOLVE_SCALE - 1e-9 && place.s > 0);
      const cx = (p) => p.x + (input.node.width * p.s) / 2;
      const cy = (p) => p.y + (input.node.height * p.s) / 2;
      assert.ok(Math.abs(cx(place) - cx(from)) < 1e-9 && Math.abs(cy(place) - cy(from)) < 1e-9, "centre holds");
    });
  }
  // Kept steps travel on one clock and land exactly on their kept slots.
  const end = nodeFrames(loop, target, input, 1, 1);
  [0, 1, 2].forEach((i) => assert.deepEqual(end[i].place, target.before[i]));
});

test("the windows are sequenced: absorbed gone before the kept steps move, heading after they land", () => {
  const W = WINDOWS;
  assert.ok(1 - frameAt(W.travelStart, 5, 26).dissolve < 0.1, "absorbed under 0.1 when travel starts");
  assert.equal(frameAt(W.travelEnd, 5, 26).collapse, 1, "kept steps landed");
  assert.equal(frameAt(W.travelEnd, 5, 26).heading, 0, "heading starts only once they have landed");
  assert.ok(frameAt(W.fadeStart, 5, 26).collapse >= 0.9, "stages fade in only over the last tenth of travel");
  assert.equal(frameAt(W.collapseEnd, 5, 26).handoff, 1);
  assert.equal(frameAt(W.collapseEnd, 5, 26).heading, 1);
});

/**
 * Every box that carries readable text, with its effective text opacity, at progress p. Boxes are the node cards
 * (strictly larger than the text inside them), so a clear card pair is a clear text pair.
 */
function textBoxes(input, loop, target, p) {
  const f = frameAt(p, input.absorbedBy.length, 26);
  const frames = nodeFrames(loop, target, input, f.collapse, f.dissolve);
  const boxes = frames.map((fr, i) => ({ id: `before ${i}`, r: rectOf(fr.place, input.node), o: fr.opacity * fr.text }));
  target.pipeline.stages.forEach((pl, j) => boxes.push({ id: `stage ${j}`, r: rectOf(pl, input.stage), o: f.handoff }));
  const keptBase = input.absorbedBy.filter((j) => j === null).length;
  for (let k = 0; k < input.keptExtra; k += 1) {
    boxes.push({ id: `extra ${k}`, r: rectOf(target.kept.items[keptBase + k], input.node), o: f.heading });
  }
  boxes.push({ id: "kept heading", r: rectOf(target.kept.heading, input.heading), o: f.heading });
  return boxes;
}

function collisions(input) {
  const loop = layoutLoop(input);
  const target = layoutTarget(input);
  const found = [];
  for (let k = 0; k <= 1000; k += 1) {
    const p = WINDOWS.repeatEnd - 0.02 + (k / 1000) * (WINDOWS.collapseEnd - WINDOWS.repeatEnd + 0.04);
    const boxes = textBoxes(input, loop, target, p).filter((b) => b.o > 0.1);
    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        if (overlaps(boxes[i].r, boxes[j].r)) found.push(`p=${p.toFixed(4)} ${boxes[i].id} x ${boxes[j].id}`);
      }
    }
  }
  return found;
}

test("real content at the measured sizes: no two readable boxes intersect at any p of the collapse (V review H4)", () => {
  for (const size of MEASURED) {
    const found = collisions(inputOf(size));
    assert.deepEqual(found.slice(0, 3), [], size.name);
  }
});

test("also holds with three kept-only lines and for 7 or 9 steps at the measured sizes", () => {
  for (const size of MEASURED) {
    for (const absorbedBy of [REAL, [null, null, null, null, null, 2, 3], [null, null, null, null, null, null, null, 2, 3]]) {
      for (const keptExtra of [0, 3]) {
        const input = inputOf(size, absorbedBy, keptExtra);
        if (!layoutLoop(input).fits) continue;
        const found = collisions(input);
        assert.deepEqual(found.slice(0, 3), [], `${size.name} n=${absorbedBy.length} +${keptExtra}`);
      }
    }
  }
});
