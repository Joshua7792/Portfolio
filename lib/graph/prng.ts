/**
 * Seeded randomness for the systems graph (SCORE.md §5.2: "Seeded (mulberry32, fixed seed)"). The server poster and the
 * canvas island both build the graph from the same seed, so they draw the same network. Pure, no imports.
 */
export type Rand = () => number;

/** The one seed every surface uses (hero poster, hero canvas, close). Changing it changes the whole network. */
export const GRAPH_SEED = 0x51a7e5;

/** mulberry32: a tiny 32-bit PRNG. Same seed, same sequence, on Node and in every browser. Returns [0, 1). */
export function mulberry32(seed: number): Rand {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Uniform in [min, max). */
export const between = (rand: Rand, min: number, max: number): number => min + (max - min) * rand();

/** In-place Fisher-Yates shuffle driven by `rand`; returns the same array. */
export function shuffle<T>(rand: Rand, items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/** Round to one decimal: layout coordinates are stored this way so the SVG poster and the canvas use identical numbers. */
export const round1 = (value: number): number => Math.round(value * 10) / 10;
