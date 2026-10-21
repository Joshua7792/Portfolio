/**
 * Pulse-dot clearance (B8-L4). The hero copy sits over the graph; a travelling pulse dot must never touch a text box.
 * Pure and allocation-free so the render loop can call it per frame. Boxes are flat [left, top, right, bottom] quads in
 * the same coordinate space as the dot (the graph field).
 */

/** Gap kept between the dot's edge and any text box. */
export const CLEARANCE_PAD = 8;
/** Distance over which the dot fades back in once it is clear of the pad. */
export const CLEARANCE_RAMP = 14;

/** Distance from (x, y) to the nearest box, 0 when inside one. Infinity when there are no boxes. */
export function distanceToBoxes(boxes: ArrayLike<number>, count: number, x: number, y: number): number {
  const n = Math.min(Math.max(0, Math.floor(count) || 0), Math.floor(boxes.length / 4));
  let best = Infinity;
  for (let i = 0; i < n; i += 1) {
    const dx = Math.max(boxes[4 * i] - x, 0, x - boxes[4 * i + 2]);
    const dy = Math.max(boxes[4 * i + 1] - y, 0, y - boxes[4 * i + 3]);
    const d = Math.hypot(dx, dy);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Opacity multiplier for a dot of `radius` at (x, y): 0 while its edge is within `pad` of a text box (so it never
 * overlaps one), rising linearly to 1 over `ramp` beyond that. 1 when there are no boxes.
 */
export function dotClearance(boxes: ArrayLike<number>, count: number, x: number, y: number, radius: number, pad = CLEARANCE_PAD, ramp = CLEARANCE_RAMP): number {
  const d = distanceToBoxes(boxes, count, x, y);
  if (!Number.isFinite(d)) return 1;
  return Math.min(1, Math.max(0, (d - radius - pad) / ramp));
}
