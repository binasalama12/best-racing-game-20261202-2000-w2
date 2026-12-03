// Coastline GP — Sunset Cliffs: tuning constants and palette. One job only.

export const TITLE = 'COASTLINE GP';
export const SUBTITLE = 'SUNSET CLIFFS';
export const TOTAL_LAPS = 3;
export const FIELD_SIZE = 8;

export const SEG_LEN = 200;            // world units per road segment
export const RUMBLE = 3;               // segments per colour band
export const ROAD_WIDTH = 2100;        // half-width of the tarmac in world units
export const CAMERA_HEIGHT = 1050;
export const CAMERA_DEPTH = 0.84;      // 1 / tan(fov/2), projection constant
export const DRAW_DISTANCE = 170;      // segments drawn ahead
export const FOG_DENSITY = 5;

export const MAX_SPEED = SEG_LEN * 60;         // 12000 u/s at full throttle
export const BOOST_SPEED = SEG_LEN * 78;       // nitro ceiling
export const ACCEL = MAX_SPEED / 4.2;
export const BRAKE = -MAX_SPEED * 0.9;
export const DECEL = -MAX_SPEED / 6;
export const OFFROAD_DECEL = -MAX_SPEED * 0.75;
export const OFFROAD_LIMIT = MAX_SPEED / 4;
export const CENTRIFUGAL = 0.32;
export const BOOST_MAX = 100;
export const BOOST_DRAIN = 34;         // per second while boosting
export const DRIFT_CHARGE = 30;        // boost per second of clean drift
export const SLIP_CHARGE = 22;         // boost per second in a slipstream

// Crosswind: gusts live on the long straights (segments flagged wind in road.js).
export const WIND_PUSH = 0.85;         // lateral shove per second at full gust
export const WIND_MIN_SPEED = 0.45;    // fraction of max speed before gusts bite

// Sunset palette: orange-to-purple sky, sea on the right, cliffs and palms left.
export const PALETTE = {
  skyTop: '#3b1d5e',
  skyMid: '#b83a6b',
  skyLow: '#ff8c42',
  sun: '#ffd97a',
  sunCore: '#fff3b0',
  sea: '#1d6f8e',
  seaSparkle: '#7fe3ff',
  cliff: '#6e3b2e',
  cliffDark: '#532b21',
  sand: '#c98d5f',
  grass: '#7a9a4d',
  palmTrunk: '#5d4028',
  palmLeaf: '#2e7d46',
  roadLight: '#5a5a66',
  roadDark: '#4c4c58',
  rumbleLight: '#f4f1e6',
  rumbleDark: '#d43a2f',
  lane: '#ffe9a8',
  fog: '#e8906f',
};

export const RIVAL_DEFS = [
  { name: 'MARINA', color: '#ffcf3f', skill: 0.985 },
  { name: 'DUARTE', color: '#37c978', skill: 0.972 },
  { name: 'SOLANA', color: '#ff5d8f', skill: 0.962 },
  { name: 'KAIRO',  color: '#39b6ff', skill: 0.951 },
  { name: 'PALOMA', color: '#b78bff', skill: 0.940 },
  { name: 'TOMAS',  color: '#ff8a3d', skill: 0.928 },
  { name: 'INES',   color: '#e8e8f2', skill: 0.915 },
];

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds * 1000) % 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

export function kmh(speed) {
  return Math.round((speed / MAX_SPEED) * 262);
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function easeIn(a, b, t) { return a + (b - a) * t * t; }
export function easeInOut(a, b, t) { return a + (b - a) * ((-Math.cos(t * Math.PI) / 2) + 0.5); }
export function percentRemaining(n, total) { return (n % total) / total; }
export function increase(start, inc, max) {
  let r = start + inc;
  while (r >= max) r -= max;
  while (r < 0) r += max;
  return r;
}
export function overlap(x1, w1, x2, w2, pct = 1) {
  const h1 = (w1 * pct) / 2, h2 = (w2 * pct) / 2;
  return !(x1 + h1 < x2 - h2 || x1 - h1 > x2 + h2);
}
