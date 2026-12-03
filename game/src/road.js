// Road building for the Sunset Cliffs loop. One job: turn the seed into a closed
// circuit of segments (curve + elevation + sprites + crosswind flags) whose end
// meets its start with no seam: start straight, palm climb, cliff hairpins, a
// long windy ocean straight, an S-curve descent and a final sweeping bend.

import { SEG_LEN, RUMBLE, PALETTE, easeIn, easeInOut } from './config.js';
import { mulberry32 } from './random.js';

export const LENGTH = { NONE: 0, SHORT: 25, MEDIUM: 50, LONG: 100 };
export const CURVE = { NONE: 0, EASY: 2, MEDIUM: 4, HARD: 6 };
export const HILL = { NONE: 0, LOW: 20, MEDIUM: 40, HIGH: 60 };

export function buildRoad(seed) {
  const rng = mulberry32(seed * 7919 + 13);
  const segments = [];

  function addSegment(curve, y) {
    const n = segments.length;
    segments.push({
      index: n,
      curve,
      wind: false,
      sprites: [],
      cars: [],
      p1: { world: { y: lastY(), z: n * SEG_LEN }, camera: {}, screen: {} },
      p2: { world: { y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
      color: Math.floor(n / RUMBLE) % 2 === 0 ? 'light' : 'dark',
    });
  }
  function lastY() { return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y; }

  function addRoad(enter, hold, leave, curve, dy) {
    const startY = lastY();
    const endY = startY + dy * SEG_LEN / 100 * 10;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }

  function addSprite(segIndex, type, offset) {
    if (segIndex >= 0 && segIndex < segments.length) segments[segIndex].sprites.push({ type, offset });
  }
  function decorate(from, to, step, fn) { for (let n = from; n < to; n += step) fn(n); }

  // --- The Sunset Cliffs lap (order and sizes are this variant's layout) ---
  addRoad(25, 50, 25, CURVE.NONE, HILL.NONE);      // start straight (wind)
  addRoad(25, 30, 25, CURVE.EASY, HILL.LOW);       // palm climb, left
  addRoad(25, 20, 25, -CURVE.MEDIUM, HILL.MEDIUM); // cliff bend right
  addRoad(25, 30, 25, CURVE.NONE, HILL.LOW);       // ocean straight (wind)
  addRoad(20, 30, 20, -CURVE.HARD, -HILL.MEDIUM);  // hairpin down
  addRoad(18, 19, 18, CURVE.MEDIUM, HILL.NONE);    // S in
  addRoad(18, 19, 18, -CURVE.MEDIUM, HILL.LOW);    // S out
  addRoad(40, 45, 25, CURVE.NONE, -HILL.LOW);      // longest windy straight
  addRoad(25, 30, 25, CURVE.EASY, HILL.MEDIUM);    // lighthouse climb
  addRoad(20, 20, 20, -CURVE.EASY, -HILL.HIGH);    // descent to the line

  // Smooth the loop seam: ease the final elevation back to zero over the last stretch.
  const total = segments.length;
  const seam = 40;
  for (let n = 0; n < seam; n++) {
    const seg = segments[total - seam + n];
    const t = n / seam;
    seg.p1.world.y *= (1 - t);
    seg.p2.world.y *= (1 - t * 0.999);
  }
  segments[total - 1].p2.world.y = 0;

  // Crosswind lives on the straights: any run of >=18 flat-curve segments gets gusts.
  let run = 0;
  for (const seg of segments) {
    if (Math.abs(seg.curve) < 0.05) { run++; if (run >= 18) seg.wind = true; }
    else run = 0;
  }
  for (const seg of segments) if (seg.wind && seg.index < 12) seg.wind = false; // calm at the grid

  // Roadside dressing: palms and cliff rocks on the left, lamps and signs right
  // (the sea itself is the right-hand backdrop, drawn by the renderer).
  decorate(6, total - 4, 7, (n) => addSprite(n, rng() < 0.72 ? 'palm' : 'rock', -2.1 - rng() * 0.9));
  decorate(10, total - 4, 11, (n) => addSprite(n, 'lamp', 1.9 + rng() * 0.5));
  decorate(30, total - 20, 53, (n) => addSprite(n, rng() < 0.5 ? 'sign-wind' : 'sign-curve', 2.0));
  decorate(4, total - 4, 29, (n) => addSprite(n, 'bush', -1.7 - rng() * 0.6));

  return { segments, trackLength: total * SEG_LEN, totalSegments: total };
}

export function findSegment(segments, z) {
  const idx = Math.floor(z / SEG_LEN) % segments.length;
  return segments[(idx + segments.length) % segments.length];
}

export const ROAD_COLORS = {
  light: { road: PALETTE.roadLight, ground: PALETTE.sand, rumble: PALETTE.rumbleLight, lane: PALETTE.lane },
  dark: { road: PALETTE.roadDark, ground: PALETTE.grass, rumble: PALETTE.rumbleDark, lane: null },
};
