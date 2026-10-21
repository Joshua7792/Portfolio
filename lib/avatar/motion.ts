/*
 * Avatar motion math (PLAN.md §2.3): pointer-to-look angles with clamps, frame-rate independent damping, the greeting
 * turn. Pure, unit-tested in tests/avatar.test.mjs. No imports on purpose (node:test loads this file directly).
 */

export const DEG = Math.PI / 180;

export const clamp = (value: number, min: number, max: number): number =>
  Number.isNaN(value) ? min : value < min ? min : value > max ? max : value;

/**
 * Exponential approach of `current` toward `target`. `lambda` is the rate per second (higher is snappier); the result
 * is the same for one 32ms step as for two 16ms steps, so 60Hz and 120Hz screens feel identical.
 */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  if (!(dt > 0) || !(lambda > 0)) return current;
  return target + (current - target) * Math.exp(-lambda * dt);
}

export type Look = { yaw: number; pitch: number };

/**
 * Where the head should look, in radians, for a pointer at (px, py) relative to the stage centre (cx, cy). The offset is
 * normalised by `reachX` / `reachY` (px from the centre at which the angle saturates), then clamped to the limits.
 * Positive yaw turns toward screen right, positive pitch looks down (rotation about the model's +Y and +X axes for a
 * model facing the camera along +Z).
 */
export function lookAt(px: number, py: number, cx: number, cy: number, reachX: number, reachY: number,
  maxYawDeg: number, maxPitchDeg: number): Look {
  const nx = clamp((px - cx) / Math.max(reachX, 1), -1, 1);
  const ny = clamp((py - cy) / Math.max(reachY, 1), -1, 1);
  return { yaw: nx * maxYawDeg * DEG, pitch: ny * maxPitchDeg * DEG };
}

/** Split one look between the neck and the head so the turn reads as a neck, not a swivelling helmet. */
export function splitLook(look: Look, neckShare: number): { neck: Look; head: Look } {
  const share = clamp(neckShare, 0, 1);
  return {
    neck: { yaw: look.yaw * share, pitch: look.pitch * share },
    head: { yaw: look.yaw * (1 - share), pitch: look.pitch * (1 - share) },
  };
}

/** Strong ease-in-out for on-screen movement, the curve of --ease-in-out in spirit (cubic, symmetric). */
export function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

/** Body yaw during the greeting turn: `from` at elapsed 0, `to` from `duration` on. */
export function turnYaw(elapsed: number, duration: number, from: number, to: number): number {
  const t = duration > 0 ? elapsed / duration : 1;
  return from + (to - from) * easeInOutCubic(t);
}

/** Seconds to step the mixer: real frame time, capped so a frame after a long pause (tab switch, breakpoint) does not jump. */
export const frameDelta = (nowMs: number, lastMs: number, maxS = 0.1): number => clamp((nowMs - lastMs) / 1000, 0, maxS);
