/** A tiny seeded PRNG (mulberry32) so a plant's geometry is stable across reloads. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministically derives a second seed from a base one — e.g. one per leaf. */
export function derive(seed: number, salt: number): number {
  return (seed * 2654435761 + salt * 40503) >>> 0;
}
