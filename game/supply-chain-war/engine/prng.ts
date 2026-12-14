/** Deterministic Mulberry32 PRNG */
export function nextRandom(state: number): { value: number; nextState: number } {
  let t = (state + 0x6d2b79f5) | 0;
  let r = Math.imul(t ^ (t >>> 15), 1 | t);
  r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
  const value = ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  return { value, nextState: t >>> 0 };
}

export function rangeRandom(state: number, min: number, max: number): { value: number; nextState: number } {
  const { value, nextState } = nextRandom(state);
  return { value: min + value * (max - min), nextState };
}
