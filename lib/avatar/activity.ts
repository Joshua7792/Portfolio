/*
 * When the About avatar draws frames (WCAG 2.2.2 Pause, Stop, Hide; review p8-r3 S3) and how often (p8-r5 NIT 3).
 * Pure, unit-tested in tests/avatar-activity.test.mjs. No imports on purpose (node:test loads this file directly).
 *
 * Phases: "pose" (the poster's pose, still) -> "greet" (turn + Wave, once) -> "idle" (Idle clip for IDLE_HOLD_S) ->
 * "settle" (the clip slows to a stop over SETTLE_S) -> "still" (no frames). The motion that starts on its own therefore
 * ends by itself. Pointer follow is driven by the visitor: a pointer move wakes the loop in any phase, and it sleeps
 * again POINTER_REST_S after the last move (the look has settled by then, see LOOK_RATE in avatar-runtime.ts).
 */

export type Phase = "pose" | "greet" | "idle" | "settle" | "still";
export type Activity = {
  phase: Phase;
  /** Seconds spent in the current phase (only counted in idle and settle, where it drives a transition). */
  elapsed: number;
  /** Seconds since the last pointer event; Infinity before the first one. */
  sincePointer: number;
};

/**
 * Seconds of Idle after the wave hands over, before the clip slows down. Kept short so all automatic motion (Wave
 * 1.83 s + this + SETTLE_S) ends inside 5 s: WCAG 2.2.2 needs no pause control for motion that stops by then.
 */
export const IDLE_HOLD_S = 1.5;
/** Seconds for the Idle clip to slow from full speed to a stop. */
export const SETTLE_S = 1.2;
/** Seconds after the last pointer event before the loop sleeps again. */
export const POINTER_REST_S = 2;
/** Frame interval for the 60 fps cap, and the early slack that keeps a 60 Hz screen from skipping frames on jitter. */
export const FRAME_MS = 1000 / 60;
export const FRAME_SLACK_MS = 2;

export const initialActivity = (): Activity => ({ phase: "pose", elapsed: 0, sincePointer: Number.POSITIVE_INFINITY });

/** The greeting starts (only from the opening pose; it plays once). */
export const greet = (a: Activity): Activity => (a.phase === "pose" ? { ...a, phase: "greet", elapsed: 0 } : a);

/** The wave finished (or there is no wave clip): hand over to Idle. */
export const waveDone = (a: Activity): Activity => (a.phase === "greet" ? { ...a, phase: "idle", elapsed: 0 } : a);

/** The visitor moved the pointer (or it left the window): the head has somewhere new to look. */
export const pointerMoved = (a: Activity): Activity => ({ ...a, sincePointer: 0 });

/** Time passes by `dt` seconds (one drawn frame). Carries overflow across idle -> settle -> still. */
export function advance(a: Activity, dt: number): Activity {
  const step = dt > 0 ? dt : 0;
  const sincePointer = a.sincePointer + step;
  if (a.phase === "idle" || a.phase === "settle") {
    let phase: Phase = a.phase;
    let elapsed = a.elapsed + step;
    if (phase === "idle" && elapsed >= IDLE_HOLD_S) { phase = "settle"; elapsed -= IDLE_HOLD_S; }
    if (phase === "settle" && elapsed >= SETTLE_S) { phase = "still"; elapsed = 0; }
    return { phase, elapsed, sincePointer };
  }
  return { ...a, sincePointer };
}

/** Mixer time scale: full speed while greeting and idling, an ease down to 0 while settling, 0 once still. */
export function clipSpeed(a: Activity): number {
  if (a.phase === "still") return 0;
  if (a.phase !== "settle") return 1;
  const t = Math.min(Math.max(a.elapsed / SETTLE_S, 0), 1);
  // 1 - easeInOutCubic(t): no jerk when the slow-down starts, and the pose arrives at rest.
  return 1 - (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
}

/** Does the loop need another frame? The clip is moving, or the visitor moved the pointer recently. */
export function isAwake(a: Activity): boolean {
  if (a.phase === "greet" || a.phase === "idle" || a.phase === "settle") return true;
  return a.sincePointer < POINTER_REST_S;
}

/**
 * The 60 fps cap. `due` is the time the next frame may draw (0 = draw now). Steps by whole intervals from `due`, so a
 * 120 Hz screen draws every other frame and 144/165 Hz screens average 60; after a stall it re-syncs to `now`. A late
 * draw never pulls the next one closer than half an interval, so irregular frames do not bunch up.
 */
export function paceFrame(now: number, due: number): { draw: boolean; due: number } {
  if (due === 0) return { draw: true, due: now + FRAME_MS };
  if (now < due - FRAME_SLACK_MS) return { draw: false, due };
  const next = due + FRAME_MS;
  return { draw: true, due: next <= now ? now + FRAME_MS : Math.max(next, now + FRAME_MS / 2) };
}
