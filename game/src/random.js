// Seeded RNG (mulberry32). One job: deterministic randomness for a given seed,
// so every run, rival and screenshot scene is reproducible. No Math.random here.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randRange(rng, lo, hi) { return lo + rng() * (hi - lo); }
export function randPick(rng, arr) { return arr[Math.floor(rng() * arr.length) % arr.length]; }
