/**
 * Pyramid row sizes (PLAN.md §2.4): widest row first, shrinking to a narrow last row, like an inverted pyramid.
 * Row count ~ sqrt(1.15 n); sizes are the linear weights r..1 scaled to n with largest remainder, so the sum is exactly n.
 * `maxPerRow` adds rows until the widest row fits.
 */
export function pyramidRows(count: number, maxPerRow = Number.POSITIVE_INFINITY): number[] {
  if (!Number.isInteger(count) || count < 0) throw new RangeError("count must be a non-negative integer");
  if (count === 0) return [];
  let rows = Math.min(count, Math.max(1, Math.round(Math.sqrt(count * 1.15))));
  for (;;) {
    const sizes = distribute(count, rows);
    if (sizes[0] <= maxPerRow || rows >= count) return sizes;
    rows += 1;
  }
}

function distribute(count: number, rows: number): number[] {
  const weightSum = (rows * (rows + 1)) / 2;
  const exact = Array.from({ length: rows }, (_, index) => ((rows - index) * count) / weightSum);
  const sizes = exact.map((value) => Math.max(1, Math.floor(value)));
  let missing = count - sizes.reduce((total, size) => total + size, 0);
  const byRemainder = exact.map((value, index) => ({ index, remainder: value - Math.floor(value) })).sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (let i = 0; missing > 0; i = (i + 1) % rows) {
    sizes[byRemainder[i].index] += 1;
    missing -= 1;
  }
  return sizes.sort((a, b) => b - a);
}

/**
 * A shallow inverted pyramid with a fixed row count: each row is two tiles shorter than the one above, so every row
 * stays centred on the same column rhythm and the last row is never a lone tile (32 tiles in 4 rows: 11, 9, 7, 5).
 * Tiles that do not divide evenly go to the widest rows. Too few tiles for that shape: the default pyramid.
 */
export function shallowRows(count: number, rows: number): number[] {
  const rest = count - rows * (rows - 1);
  if (rest < rows) return pyramidRows(count);
  const last = Math.floor(rest / rows);
  return Array.from({ length: rows }, (_, index) => last + 2 * (rows - 1 - index) + (index < rest % rows ? 1 : 0));
}

/** Splits `items` into the rows `pyramidRows` computes. */
export function toRows<T>(items: readonly T[], maxPerRow = Number.POSITIVE_INFINITY): T[][] {
  let start = 0;
  return pyramidRows(items.length, maxPerRow).map((size) => items.slice(start, (start += size)));
}
