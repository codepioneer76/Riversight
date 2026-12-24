/**
 * Deterministic pseudo-random numbers for demonstration data.
 * The same key always gives the same value, so simulated output is reproducible
 * and identical on the server and in the browser. Not for cryptographic use.
 */
export function hashToUnit(key: string): number {
  let h = 0x811c9dc5; // FNV-1a
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  // Final avalanche so that keys differing in one digit are uncorrelated.
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function seededInRange(key: string, min: number, max: number): number {
  return min + hashToUnit(key) * (max - min);
}
