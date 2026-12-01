/**
 * Deterministic Mulberry32 PRNG.
 * Pure functions that return both the generated value and the next rngState
 * so GameState remains 100% serializable and deterministic.
 */

export function normalizeSeed(seed: number): number {
  return (seed >>> 0) || 1;
}

export function nextUint32(rngState: number): { value: number; nextState: number } {
  let t = (rngState + 0x6d2b79f5) | 0;
  const nextState = t >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = (t ^ (t >>> 14)) >>> 0;
  return { value, nextState };
}

export function nextFloat(rngState: number): { value: number; nextState: number } {
  const { value, nextState } = nextUint32(rngState);
  return { value: value / 4294967296, nextState };
}

export function nextInt(rngState: number, maxExclusive: number): { value: number; nextState: number } {
  if (maxExclusive <= 0) {
    return { value: 0, nextState: rngState };
  }
  const { value, nextState } = nextUint32(rngState);
  return { value: value % maxExclusive, nextState };
}

export function shuffleWithRng<T>(items: readonly T[], rngState: number): { items: T[]; nextState: number } {
  const copy = [...items];
  let state = rngState;
  for (let i = copy.length - 1; i > 0; i--) {
    const res = nextInt(state, i + 1);
    state = res.nextState;
    const j = res.value;
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return { items: copy, nextState: state };
}
