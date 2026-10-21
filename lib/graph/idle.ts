/**
 * When the hero graph rests (WCAG 2.2.2 Pause, Stop, Hide; R-3 B1). Pure, so the canvas loop and the tests share it.
 *
 * The idle drift and the ambient pulses start on their own, so they must end inside 5s of the last interaction
 * (pointer, tap, scroll, tab shown, hero entering the viewport). Ambient pulses may start only in the first
 * `ambientWindowMs` of a quiet period; a pulse takes about 1.3s (900px/s plus a 600ms fade), so the last one lands
 * before `restMs`. After `restMs` with nothing moving and no pulse in flight, the loop stops requesting frames.
 * The drift clock advances only inside the quiet window and by at most `maxStepMs` per frame, so a resumed graph
 * continues from where it stopped instead of jumping.
 */
export const IDLE = { restMs: 4500, ambientWindowMs: 3000, maxStepMs: 50 } as const;

/** May an ambient pulse start, `idleMs` after the last interaction? */
export const ambientAllowed = (idleMs: number): boolean => idleMs < IDLE.ambientWindowMs;

/** Should the loop stop requesting frames? */
export const shouldRest = (idleMs: number, moving: boolean, pulseLive: boolean): boolean =>
  !moving && !pulseLive && idleMs >= IDLE.restMs;

/** Seconds to advance the drift clock for a frame `dtMs` after the previous one. */
export const clockStep = (idleMs: number, dtMs: number): number =>
  idleMs < IDLE.restMs ? Math.min(Math.max(dtMs, 0), IDLE.maxStepMs) / 1000 : 0;
