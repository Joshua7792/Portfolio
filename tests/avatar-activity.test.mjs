// Unit tests for lib/avatar/activity.ts (fix lane B8-V F1): the frame state machine that stops the avatar after the
// greeting (WCAG 2.2.2), wakes it for pointer follow, and the 60 fps pacer.
// Run: npm test (node --test, native type stripping; the file has no imports).
import { test } from "node:test";
import assert from "node:assert/strict";

const {
  IDLE_HOLD_S, SETTLE_S, POINTER_REST_S, FRAME_MS, FRAME_SLACK_MS,
  initialActivity, greet, waveDone, pointerMoved, advance, clipSpeed, isAwake, paceFrame,
} = await import("../lib/avatar/activity.ts");

const run = (a, seconds, dt = 1 / 60) => {
  let s = a;
  for (let t = 0; t < seconds - 1e-9; t += dt) s = advance(s, dt);
  return s;
};

test("activity: the opening pose is still and asleep until the greeting", () => {
  const a = initialActivity();
  assert.equal(a.phase, "pose");
  assert.equal(isAwake(a), false);
  assert.equal(isAwake(run(a, 30)), false, "time alone never wakes the pose");
  assert.equal(run(a, 30).phase, "pose");
});

test("activity: greet -> wave plays at full speed until it finishes, however long that takes", () => {
  const g = greet(initialActivity());
  assert.equal(g.phase, "greet");
  assert.equal(isAwake(g), true);
  assert.equal(clipSpeed(g), 1);
  const later = run(g, 60);
  assert.equal(later.phase, "greet", "only the wave's finished event ends the greeting");
  assert.equal(isAwake(later), true);
});

test("activity: the greeting plays once (greet is a no-op after the pose)", () => {
  const idle = waveDone(greet(initialActivity()));
  assert.equal(greet(idle), idle);
  const still = run(idle, IDLE_HOLD_S + SETTLE_S + 1);
  assert.equal(greet(still).phase, "still");
});

test("activity: idles for IDLE_HOLD_S, settles over SETTLE_S, then stops drawing", () => {
  const idle = waveDone(greet(initialActivity()));
  assert.equal(idle.phase, "idle");
  const beforeSettle = run(idle, IDLE_HOLD_S - 0.1);
  assert.equal(beforeSettle.phase, "idle");
  assert.equal(clipSpeed(beforeSettle), 1);
  assert.equal(isAwake(beforeSettle), true);

  const settling = run(idle, IDLE_HOLD_S + SETTLE_S / 2);
  assert.equal(settling.phase, "settle");
  assert.ok(clipSpeed(settling) > 0 && clipSpeed(settling) < 1);
  assert.equal(isAwake(settling), true);

  const still = run(idle, IDLE_HOLD_S + SETTLE_S + 0.05);
  assert.equal(still.phase, "still");
  assert.equal(clipSpeed(still), 0);
  assert.equal(isAwake(still), false, "no frames once the pose is still");
});

test("activity: the whole automatic sequence ends within IDLE_HOLD_S + SETTLE_S of the wave finishing, at any frame rate", () => {
  for (const hz of [30, 60, 120, 165]) {
    const s = run(waveDone(greet(initialActivity())), IDLE_HOLD_S + SETTLE_S + 1 / hz, 1 / hz);
    assert.equal(s.phase, "still", `${hz} Hz`);
  }
  // One long frame (tab switch) carries the overflow through both transitions.
  assert.equal(advance(waveDone(greet(initialActivity())), IDLE_HOLD_S + SETTLE_S).phase, "still");
});

test("activity: the settle speed eases monotonically from 1 to 0", () => {
  let prev = 1;
  const settle = { phase: "settle", elapsed: 0, sincePointer: Infinity };
  assert.equal(clipSpeed(settle), 1);
  for (let i = 1; i <= 100; i++) {
    const v = clipSpeed({ ...settle, elapsed: (i / 100) * SETTLE_S });
    assert.ok(v <= prev + 1e-12 && v >= 0, `step ${i}: ${v}`);
    prev = v;
  }
  assert.ok(Math.abs(clipSpeed({ ...settle, elapsed: SETTLE_S })) < 1e-12);
  assert.ok(Math.abs(clipSpeed({ ...settle, elapsed: SETTLE_S / 2 }) - 0.5) < 1e-12);
});

test("activity: a pointer move wakes a still or posed avatar for POINTER_REST_S, then it sleeps again", () => {
  const still = run(waveDone(greet(initialActivity())), IDLE_HOLD_S + SETTLE_S + 0.1);
  for (const base of [initialActivity(), still]) {
    const moved = pointerMoved(base);
    assert.equal(isAwake(moved), true);
    assert.equal(moved.phase, base.phase, "pointer follow does not restart the clip");
    assert.equal(isAwake(run(moved, POINTER_REST_S - 0.1)), true);
    assert.equal(isAwake(run(moved, POINTER_REST_S + 0.05)), false);
    assert.equal(clipSpeed(run(moved, 1)), clipSpeed(base));
  }
  // Repeated moves keep it awake; the clock restarts from the last one.
  let s = pointerMoved(still);
  for (let i = 0; i < 10; i++) s = pointerMoved(run(s, 1.5));
  assert.equal(isAwake(run(s, POINTER_REST_S - 0.1)), true);
});

test("activity: pointer moves do not extend the automatic idle", () => {
  let s = waveDone(greet(initialActivity()));
  for (let i = 0; i < 20; i++) s = pointerMoved(advance(s, 0.5));
  assert.notEqual(s.phase, "idle");
});

test("activity: transitions are immutable and ignore negative time", () => {
  const a = initialActivity();
  const g = greet(a);
  assert.notEqual(g, a);
  assert.equal(a.phase, "pose");
  const idle = waveDone(g);
  assert.deepEqual(advance(idle, -5), idle);
  assert.equal(waveDone(a), a, "waveDone outside the greeting is a no-op");
});

/* ---------------------------------------------------------------- 60 fps cap */

const drawsPerSecond = (hz, seconds = 10) => {
  let due = 0, draws = 0;
  const frames = Math.round(hz * seconds);
  for (let i = 0; i < frames; i++) {
    const p = paceFrame(i * (1000 / hz), due);
    due = p.due;
    if (p.draw) draws++;
  }
  return draws / seconds;
};

test("paceFrame: the first frame always draws", () => {
  assert.deepEqual(paceFrame(1234, 0), { draw: true, due: 1234 + FRAME_MS });
});

test("paceFrame: 60 Hz draws every frame; 120, 144 and 165 Hz average 60 fps", () => {
  assert.ok(Math.abs(drawsPerSecond(60) - 60) <= 0.2, `60: ${drawsPerSecond(60)}`);
  for (const hz of [120, 144, 165, 240]) {
    const fps = drawsPerSecond(hz);
    assert.ok(fps >= 59 && fps <= 61, `${hz} Hz -> ${fps} fps`);
  }
  // Below 60 Hz nothing is skipped.
  assert.ok(Math.abs(drawsPerSecond(30) - 30) <= 0.2);
});

test("paceFrame: 60 Hz jitter inside the slack does not drop frames", () => {
  let due = 0, draws = 0;
  for (let i = 0; i < 600; i++) {
    const jitter = i % 2 ? FRAME_SLACK_MS - 0.5 : -(FRAME_SLACK_MS - 0.5);
    const p = paceFrame(i * FRAME_MS + jitter, due);
    due = p.due;
    if (p.draw) draws++;
  }
  assert.equal(draws, 600);
});

test("paceFrame: irregular frame delivery never bunches two draws closer than half an interval, and stays near 60 fps", () => {
  // Deterministic pseudo-random frame gaps between 1 and 12 ms (an unsynced or janky frame source).
  let seed = 7;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  let now = 0, due = 0, last = -Infinity, minGap = Infinity, draws = 0;
  while (now < 10_000) {
    now += 1 + rand() * 11;
    const p = paceFrame(now, due);
    due = p.due;
    if (p.draw) { minGap = Math.min(minGap, now - last); last = now; draws++; }
  }
  assert.ok(minGap >= FRAME_MS / 2 - FRAME_SLACK_MS, `min gap ${minGap.toFixed(2)} ms`);
  assert.ok(draws / 10 >= 54 && draws / 10 <= 61, `${draws / 10} fps`);
});

test("paceFrame: after a stall it re-syncs instead of bursting to catch up", () => {
  let p = paceFrame(0, 0);
  p = paceFrame(5000, p.due);
  assert.equal(p.draw, true);
  assert.equal(p.due, 5000 + FRAME_MS);
  assert.equal(paceFrame(5001, p.due).draw, false);
});

test("activity: wave + idle hold + settle stays under 5 s (WCAG 2.2.2, no pause control needed)", () => {
  const WAVE_CLIP_S = 1.83; // RobotExpressive "Wave" (artifacts/v3/avatar/avatar.config.json); update when the avatar is swapped
  assert.ok(WAVE_CLIP_S + IDLE_HOLD_S + SETTLE_S < 5, `automatic motion lasts ${WAVE_CLIP_S + IDLE_HOLD_S + SETTLE_S} s`);
});
