// Unit tests for lib/scroll/acts.ts (lane L0 acceptance A3). Run: npm test (node --test, native type stripping).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  actProgress, createActsRuntime, cueVisibility, currentOfLine, flowProgress, formatProgress, getActsRuntime, ownerOfLine, panFocusProgress,
  panOffset, panTravel, parseCue, pinnedProgress, pinnedScrollY, startActs, subscribe, subscriberCount,
} from "../lib/scroll/acts.ts";
import { makeFakeWindow } from "./fake-window.mjs";

const close = (actual, expected, eps = 1e-9) => assert.ok(Math.abs(actual - expected) <= eps, `${actual} !~ ${expected}`);

/* ---------------------------------------------------------------- progress math */

test("pinned progress: (y - top) / (height - vh), clamped", () => {
  const top = 1000, height = 4.6 * 800, vh = 800; // a 4.6-viewport pin
  assert.equal(pinnedProgress(top, top, height, vh), 0);
  close(pinnedProgress(top + (height - vh) / 2, top, height, vh), 0.5);
  assert.equal(pinnedProgress(top + height - vh, top, height, vh), 1);
  assert.equal(pinnedProgress(top - 500, top, height, vh), 0, "clamps below 0 before the pin");
  assert.equal(pinnedProgress(top + height, top, height, vh), 1, "clamps at 1 after the pin");
  // An act shorter than the viewport cannot divide by zero or a negative travel.
  assert.equal(pinnedProgress(10, 0, 300, 800), 1);
  assert.equal(pinnedProgress(0, 0, 800, 800), 0);
});

test("flow progress: (y + vh - top) / (height + vh), clamped", () => {
  const top = 2000, height = 1200, vh = 800;
  assert.equal(flowProgress(top - vh, top, height, vh), 0, "0 when the top enters at the viewport bottom");
  close(flowProgress(top - vh + (height + vh) / 2, top, height, vh), 0.5);
  assert.equal(flowProgress(top + height, top, height, vh), 1, "1 when the bottom leaves at the viewport top");
  assert.equal(flowProgress(0, top, height, vh), 0);
  assert.equal(flowProgress(99999, top, height, vh), 1);
  assert.equal(actProgress(true, 1400, 1000, 1600, 800), pinnedProgress(1400, 1000, 1600, 800));
  assert.equal(actProgress(false, 1400, 1000, 1600, 800), flowProgress(1400, 1000, 1600, 800));
});

test("--sc-p is written with 4 decimals and clamped", () => {
  assert.equal(formatProgress(0.123456), "0.1235");
  assert.equal(formatProgress(-0.2), "0.0000");
  assert.equal(formatProgress(1.7), "1.0000");
});

test("pan travel is measured overflow (scrollWidth - clientWidth), plus the extra", () => {
  assert.equal(panTravel(2000, 1440), 560);
  close(panTravel(2000, 1440, 0.06), 593.6);
  assert.equal(panTravel(1200, 1440, 0.06), 0, "no overflow, no travel");
  assert.equal(panTravel(1440, 1440), 0);
  assert.equal(panTravel(2000, 1440, -1), 560, "a negative extra is ignored");
  assert.equal(panOffset(560, 0), -0);
  assert.equal(panOffset(560, 0.5), -280);
  assert.equal(panOffset(560, 2), -560, "offset clamps with p");
  close(panFocusProgress(800, 400, 1440, 560), 0.5); // panel centre 1000, window centre 720: (1000 - 720) / 560
  assert.equal(panFocusProgress(0, 400, 1440, 560), 0);
  assert.equal(panFocusProgress(5000, 400, 1440, 560), 1);
  assert.equal(panFocusProgress(900, 400, 1440, 0), 0, "zero travel never divides");
  assert.equal(pinnedScrollY(1000, 2560, 800, 0.5), 1000 + 880);
});

test("cues follow the engine grammar: ramp in, plateau, ramp out; one value enters and holds", () => {
  const hold = parseCue("0 1 0 0");
  assert.equal(cueVisibility(0, hold), 1);
  assert.equal(cueVisibility(0.5, hold), 1);
  assert.equal(cueVisibility(1, hold), 1);
  const window = parseCue("0.30 0.44");
  assert.deepEqual(window, { from: 0.3, to: 0.44, rampIn: 0.3, rampOut: 0.3, rise: 1 });
  assert.equal(cueVisibility(0.2, window), 0);
  assert.equal(cueVisibility(0.37, window), 1, "plateau in the middle of the window");
  assert.equal(cueVisibility(0.6, window), 0);
  const enter = parseCue("0.5");
  assert.equal(enter.to, null);
  assert.equal(cueVisibility(0.4, enter), 0);
  assert.equal(cueVisibility(0.9, enter), 1);
  assert.equal(parseCue("0 1", "0").rise, 0);
});

test("the act owning the viewport middle wins; the later act wins at a seam", () => {
  const boxes = [{ top: -900, bottom: 100 }, { top: 100, bottom: 1300 }, { top: 1300, bottom: 2000 }];
  assert.equal(ownerOfLine(boxes, 400), 1);
  assert.equal(ownerOfLine(boxes, 100), 1, "seam between 0 and 1");
  assert.equal(ownerOfLine(boxes, 5000), -1);
});

/* ---------------------------------------------------------------- the runtime */

function pageWithActs(options) {
  const env = makeFakeWindow(options);
  const intro = env.addAct({ id: "intro", kind: "flow", top: 0, height: 800 });
  const map = env.addAct({ id: "process-map", kind: "pin", top: 800, height: 3680, cues: ["0 0.36 0", "0.30 0.44"] });
  const work = env.addAct({ id: "work", kind: "pan", top: 800 + 3680, height: 2560, rail: { scrollWidth: 2600, windowWidth: 1440, extra: 0.06 } });
  return { env, intro, map, work };
}

test("runtime writes --sc-p per act and publishes the current act on <html>", () => {
  const { env, intro, map } = pageWithActs();
  const runtime = createActsRuntime({ root: env.root, win: env.win });
  env.flush();
  assert.equal(map.el.style.getPropertyValue("--sc-p"), "0.0000");
  assert.equal(intro.el.style.getPropertyValue("--sc-p"), formatProgress(flowProgress(0, 0, 800, 800)));
  assert.equal(env.htmlAttrs.get("data-sc-current"), "intro");

  env.win.scrollY = 800 + (3680 - 800) / 2; // halfway through the pinned map
  env.dispatch("scroll");
  env.flush();
  assert.equal(map.el.style.getPropertyValue("--sc-p"), "0.5000");
  assert.equal(env.htmlAttrs.get("data-sc-current"), "process-map");
  assert.equal(runtime.getProgress(map.el), 0.5);
  runtime.destroy();
});

test("one rAF per tick, and only when a scroll or resize asked for it", () => {
  const { env } = pageWithActs();
  const runtime = createActsRuntime({ root: env.root, win: env.win });
  env.flush();
  assert.equal(env.pendingFrames(), 0, "idle page: no frame loop");
  env.dispatch("scroll");
  env.dispatch("scroll");
  env.dispatch("scroll");
  assert.equal(env.pendingFrames(), 1, "three scroll events coalesce into one frame");
  env.flush();
  assert.equal(env.pendingFrames(), 0);
  runtime.destroy();
});

test("pan rail: translate3d(-(travel x p)) from measured scrollWidth - clientWidth", () => {
  const { env, work } = pageWithActs();
  const runtime = createActsRuntime({ root: env.root, win: env.win });
  const top = 800 + 3680, height = 2560;
  env.win.scrollY = top + (height - 800) * 0.25;
  env.flush();
  const travel = panTravel(2600, 1440, 0.06);
  assert.equal(work.rail.style.transform, `translate3d(${(-travel * 0.25).toFixed(2)}px,0,0)`);
  runtime.destroy();
  assert.equal(work.rail.style.transform, "", "teardown clears the rail");
});

test("height-only resizes on coarse pointers are ignored; width changes relayout", () => {
  const { env } = pageWithActs({ coarse: true });
  const runtime = createActsRuntime({ root: env.root, win: env.win });
  env.flush();
  const measured = env.counts.rects;
  env.win.innerHeight = 700; // the URL bar
  env.dispatch("resize");
  env.flush();
  assert.equal(env.counts.rects, measured, "no re-measure for the URL bar");
  env.win.innerWidth = 390;
  env.dispatch("resize");
  env.flush();
  assert.ok(env.counts.rects > measured, "a width change re-measures");
  runtime.destroy();
});

test("reduced-motion change toggles html.motion, clears rail and cues, keeps tracking the stage", () => {
  const { env, map, work } = pageWithActs();
  const runtime = createActsRuntime({ root: env.root, win: env.win });
  env.win.scrollY = 800 + 3680 + 400;
  env.flush();
  assert.notEqual(work.rail.style.transform, "");
  env.setReduce(true);
  // Natural flow under reduced motion: CSS unpins the stages.
  map.stage.__sticky = false;
  work.stage.__sticky = false;
  env.flush();
  assert.equal(env.html.classList.contains("motion"), false);
  assert.equal(work.rail.style.transform, "");
  map.cues.forEach((cue) => assert.equal(cue.style.opacity, ""));
  assert.equal(env.htmlAttrs.get("data-sc-current"), "work", "the rail still needs the current stage");
  env.setReduce(false);
  assert.equal(env.html.classList.contains("motion"), true);
  runtime.destroy();
});

test("subscribe works before the runtime starts, delivers changes only, and unsubscribes", () => {
  const { env, map } = pageWithActs();
  const seen = [];
  const unsubscribe = subscribe(map.el, (p) => seen.push(p));
  assert.equal(subscriberCount(), 1);
  const runtime = startActs({ root: env.root, win: env.win });
  env.flush();
  assert.deepEqual(seen, [0], "first delivery on the first tick");
  env.dispatch("scroll");
  env.flush();
  assert.deepEqual(seen, [0], "no delivery when p did not change");
  env.win.scrollY = 800 + 2880 * 0.5;
  env.dispatch("scroll");
  env.flush();
  assert.deepEqual(seen, [0, 0.5]);
  unsubscribe();
  assert.equal(subscriberCount(), 0);
  env.win.scrollY = 800 + 2880;
  env.dispatch("scroll");
  env.flush();
  assert.deepEqual(seen, [0, 0.5], "nothing after unsubscribe");
  unsubscribe(); // idempotent
  runtime.destroy();
});

test("teardown removes every listener, observer, frame and inline style", () => {
  const { env, map, work } = pageWithActs();
  const before = env.listenerCount();
  const runtime = startActs({ root: env.root, win: env.win });
  env.flush();
  env.dispatch("scroll"); // leave a frame pending on purpose
  assert.ok(env.listenerCount() > before);
  assert.equal(env.liveObservers(), 1);
  assert.equal(env.win.__sc.runtimes, 1);
  assert.equal(env.htmlAttrs.get("data-sc-acts"), "on", "the chrome switch sees a live runtime");
  assert.ok(env.html.classList.contains("sc-ready"), "the scroll-craft harness sees a live runtime");
  runtime.destroy();
  assert.equal(env.htmlAttrs.get("data-sc-acts"), "off", "and sees it leave (hidden Activity routes keep their acts)");
  assert.equal(env.html.classList.contains("sc-ready"), false, "sc-ready leaves with the runtime");
  assert.equal(env.listenerCount(), before, "scroll, resize, focusin and the media-query listener are gone");
  assert.equal(env.pendingFrames(), 0, "the pending frame was cancelled");
  assert.equal(env.liveObservers(), 0, "ResizeObserver disconnected");
  assert.equal(env.htmlAttrs.has("data-sc-current"), false);
  assert.equal(map.el.style.getPropertyValue("--sc-p"), "");
  assert.equal(work.rail.style.transform, "");
  map.cues.forEach((cue) => { assert.equal(cue.style.opacity, ""); assert.equal(cue.style.transform, ""); });
  assert.equal(env.win.__sc.runtimes, 0);
  assert.equal(getActsRuntime(), null);
  assert.equal(runtime.destroyed, true);
  runtime.destroy(); // idempotent
  assert.equal(env.win.__sc.runtimes, 0);
});

test("startActs keeps a single instance: the previous runtime is destroyed first", () => {
  const { env } = pageWithActs();
  const first = startActs({ root: env.root, win: env.win });
  const second = startActs({ root: env.root, win: env.win });
  assert.equal(first.destroyed, true);
  assert.equal(second.destroyed, false);
  assert.equal(env.win.__sc.runtimes, 1);
  assert.equal(getActsRuntime(), second);
  second.destroy();
  assert.equal(env.win.__sc.runtimes, 0);
});

/* ---------------------------------------------------------------- F1 hardening */

test("current stage: owner, else the nearest act above the line, else the first act (F1.4)", () => {
  const boxes = [{ top: 200, bottom: 1000 }, { top: 1000, bottom: 1800 }, { top: 2000, bottom: 2600 }];
  assert.equal(currentOfLine(boxes, 1400), 1, "an owner wins");
  assert.equal(currentOfLine(boxes, 100), 0, "above the first act: the first act");
  assert.equal(currentOfLine(boxes, 1900), 1, "a gap between acts: the act above");
  assert.equal(currentOfLine(boxes, 5000), 2, "below the last act (footer): the last act");
  assert.equal(currentOfLine([], 400), -1, "no acts, no stage");
});

test("runtime publishes the last act over the footer and the first above the first act (F1.4)", () => {
  const env = makeFakeWindow();
  env.addAct({ id: "intro", kind: "flow", top: 600, height: 800 }); // 600px of something above the first act
  env.addAct({ id: "about", kind: "flow", top: 1400, height: 1000 });
  env.addAct({ id: "resume", kind: "flow", top: 2400, height: 600 }); // a 900px footer follows, page ends at 3900
  const runtime = createActsRuntime({ root: env.root, win: env.win });
  env.flush();
  assert.equal(env.htmlAttrs.get("data-sc-current"), "intro", "line 400 is above the first act at y=0");
  env.win.scrollY = 3100; // bottom of the page: the footer owns the middle line
  env.dispatch("scroll");
  env.flush();
  assert.equal(env.htmlAttrs.get("data-sc-current"), "resume", "never cleared over the footer");
  runtime.destroy();
  assert.equal(env.htmlAttrs.has("data-sc-current"), false, "teardown still clears it");
});

test("a throwing subscriber does not stall other subscribers or other acts (F1.3)", (t) => {
  const errors = t.mock.method(console, "error", () => {});
  const { env, map, work } = pageWithActs();
  const mapSeen = [];
  const workSeen = [];
  const offThrow = subscribe(map.el, () => { throw new Error("island bug"); });
  const offMap = subscribe(map.el, (p) => mapSeen.push(p));
  const offWork = subscribe(work.el, (p) => workSeen.push(p));
  const runtime = startActs({ root: env.root, win: env.win });
  env.flush();
  env.win.scrollY = 800 + 2880 * 0.5;
  env.dispatch("scroll");
  env.flush();
  assert.deepEqual(mapSeen, [0, 0.5], "the second subscriber on the same act still updates");
  assert.equal(workSeen.length, 1, "the next act still gets its first delivery");
  assert.equal(work.el.style.getPropertyValue("--sc-p"), "0.0000", "and the tick finished writing --sc-p");
  assert.equal(env.htmlAttrs.get("data-sc-current"), "process-map", "and published the current stage");
  assert.equal(errors.mock.callCount(), 2, "each throw is reported once in dev");
  offThrow(); offMap(); offWork();
  runtime.destroy();
});

test("a coarse height-only resize that crosses the pin gate does relayout (F1.1)", () => {
  const { env, map } = pageWithActs({ coarse: true });
  const runtime = createActsRuntime({ root: env.root, win: env.win });
  env.win.scrollY = 800 + 2880 * 0.5;
  env.flush();
  assert.equal(runtime.getProgress(map.el), 0.5, "pinned math while the stage is sticky");
  env.win.innerHeight = 600;
  map.stage.__sticky = false; // CSS unpinned it: below min-height 640px
  map.el.box.height = 1100; // natural flow height
  env.dispatch("resize");
  env.flush();
  const expected = Number.parseFloat(formatProgress(flowProgress(800 + 2880 * 0.5, 800, 1100, 600)));
  assert.equal(Number.parseFloat(map.el.style.getPropertyValue("--sc-p")), expected, "measured as flow after the gate");
  runtime.destroy();
});

test("a pin under the gate (stage not sticky) shows its cues fully, a pinned one drives them (F1.1)", () => {
  const { env, map } = pageWithActs();
  const runtime = createActsRuntime({ root: env.root, win: env.win });
  env.win.scrollY = 800 + 2880 * 0.9; // late in the pin: the "0 0.36 0" cue is faded out
  env.flush();
  assert.equal(map.cues[0].style.opacity, "0.000", "pinned: the cue follows the pin");
  map.stage.__sticky = false;
  runtime.relayout();
  env.flush();
  map.cues.forEach((cue) => { assert.equal(cue.style.opacity, ""); assert.equal(cue.style.transform, ""); assert.equal(cue.style.pointerEvents, ""); });
  runtime.destroy();
});
