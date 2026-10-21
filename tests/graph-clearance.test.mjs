// Pulse-dot clearance rule (lane B8-L4): pure function in lib/graph/clearance.ts.
import { test } from "node:test";
import assert from "node:assert/strict";

const { distanceToBoxes, dotClearance, CLEARANCE_PAD, CLEARANCE_RAMP } = await import("../lib/graph/clearance.ts");

const BOX = [100, 100, 200, 120]; // left, top, right, bottom

test("distanceToBoxes: 0 inside, edge distance outside, corner distance diagonally, Infinity with no boxes", () => {
  assert.equal(distanceToBoxes(BOX, 1, 150, 110), 0);
  assert.equal(distanceToBoxes(BOX, 1, 90, 110), 10);
  assert.equal(distanceToBoxes(BOX, 1, 150, 130), 10);
  assert.equal(distanceToBoxes(BOX, 1, 203, 124), 5);
  assert.equal(distanceToBoxes(BOX, 0, 150, 110), Infinity);
  assert.equal(distanceToBoxes([], 3, 1, 1), Infinity);
});

test("distanceToBoxes: nearest of several boxes", () => {
  const two = [0, 0, 10, 10, 100, 100, 110, 110];
  assert.equal(distanceToBoxes(two, 2, 105, 90), 10);
  assert.equal(distanceToBoxes(two, 2, 20, 5), 10);
});

test("dotClearance: invisible inside the pad, full beyond pad + ramp, linear in between, 1 with no boxes", () => {
  const r = 2.5;
  assert.equal(dotClearance(BOX, 1, 150, 110, r), 0);
  assert.equal(dotClearance(BOX, 1, 100 - (r + CLEARANCE_PAD), 110, r), 0);
  assert.equal(dotClearance(BOX, 1, 100 - (r + CLEARANCE_PAD + CLEARANCE_RAMP), 110, r), 1);
  assert.equal(dotClearance(BOX, 1, 0, 0, r), 1);
  const mid = dotClearance(BOX, 1, 100 - (r + CLEARANCE_PAD + CLEARANCE_RAMP / 2), 110, r);
  assert.ok(Math.abs(mid - 0.5) < 1e-9, `${mid}`);
  assert.equal(dotClearance(BOX, 0, 150, 110, r), 1);
});

test("dotClearance: a dot sweeping across a box never has opacity > 0 while its disc touches the box", () => {
  const r = 2.5;
  for (let x = 0; x <= 300; x += 0.25) {
    for (const y of [95, 100, 110, 120, 125]) {
      const touching = distanceToBoxes(BOX, 1, x, y) <= r;
      if (touching) assert.equal(dotClearance(BOX, 1, x, y, r), 0, `x=${x} y=${y}`);
    }
  }
});
