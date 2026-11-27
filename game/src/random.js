// Seeded randomness and the terrain height field for Aurora Flight: Ring Run.
// Everything procedural in the game derives from one seed so a given seed
// always builds the same valley, the same ring course and the same screenshots.

'use strict';

// mulberry32: a tiny, fast, deterministic PRNG.
function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Integer lattice hash -> [0,1). Deterministic in the seed and the cell.
function latticeHash(seed, ix, iz) {
  let h = seed >>> 0;
  h = Math.imul(h ^ Math.imul(ix + 0x9e3779b9, 0x85ebca6b), 0xc2b2ae35);
  h = Math.imul(h ^ Math.imul(iz + 0x27d4eb2f, 0x85ebca6b), 0x27d4eb2d);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

function smoothStep(t) {
  return t * t * (3 - 2 * t);
}

// Bilinear value noise over the integer lattice, one octave.
function valueNoise(seed, x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smoothStep(x - ix);
  const fz = smoothStep(z - iz);
  const a = latticeHash(seed, ix, iz);
  const b = latticeHash(seed, ix + 1, iz);
  const c = latticeHash(seed, ix, iz + 1);
  const d = latticeHash(seed, ix + 1, iz + 1);
  return (a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz) * 2 - 1;
}

// Fractal noise: a few octaves of value noise summed.
function fbmNoise(seed, x, z) {
  let sum = 0;
  let amp = 1;
  let freq = 1;
  let norm = 0;
  for (let octave = 0; octave < 4; octave++) {
    sum += amp * valueNoise(seed + octave * 101, x * freq, z * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.1;
  }
  return sum / norm;
}

// The runway corridor: a flat strip along the Z axis where the ground is
// pressed to height 0 so the strip can sit on it. Returns 0 inside the
// corridor, 1 far away, smooth in between.
function runwayFlattenFactor(x, z) {
  const halfWidth = 26;
  const endZ = 620;
  const startZ = -260;
  const dx = Math.max(0, Math.abs(x) - halfWidth) / 90;
  const dz = Math.max(0, Math.max(startZ - z, z - endZ)) / 90;
  const d = Math.min(1, Math.hypot(dx, dz));
  return smoothStep(Math.min(1, d));
}

// Ground height at a world position. Rolling fields near the runway,
// rising hills and mountains further out, one lake basin to the west.
function terrainHeight(seed, x, z) {
  const flat = runwayFlattenFactor(x, z);
  if (flat <= 0) return 0;
  const rolling = fbmNoise(seed, x * 0.004, z * 0.004) * 16 + 10;
  const hills = Math.max(0, fbmNoise(seed + 7, x * 0.0016 + 40, z * 0.0016)) * 95;
  const ridge = Math.pow(Math.abs(fbmNoise(seed + 13, x * 0.0009, z * 0.0009 + 90)), 2.2) * 150;
  let height = rolling + hills + ridge;
  // A lake basin west of the runway dips below the water line.
  const lake = Math.exp(-((x + 420) * (x + 420) + (z - 120) * (z - 120)) / (2 * 190 * 190));
  height = height * (1 - lake) + (-6) * lake;
  // Keep a gentle apron around the airfield.
  const dist = Math.hypot(x, z - 180);
  const apron = smoothStep(Math.min(1, Math.max(0, (dist - 240) / 500)));
  height = height * (0.25 + 0.75 * apron);
  // Blend to the airfield's base elevation inside the runway corridor, so
  // the strip sits on dry ground above the water line.
  return height * flat + 3 * (1 - flat);
}
