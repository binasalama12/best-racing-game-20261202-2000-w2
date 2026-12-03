// Coastline GP — Sunset Cliffs: entry point and state machine.
// One job: own the game state, run the fixed-step 60 Hz loop through
// TITLE -> countdown -> PLAY -> FINISH, and hand each frame to the renderer.

import { TOTAL_LAPS } from './config.js';
import { mulberry32 } from './random.js';
import { buildRoad } from './road.js';
import { createPlayer, resetPlayer } from './car.js';
import { createRivals, computePosition } from './rivals.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stepPhysics } from './physics.js';
import { render } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 12) || 12;

const road = buildRoad(seed);
const G = {
  ctx, road, seed,
  player: createPlayer(),
  rivals: createRivals(seed, road.trackLength),
  input: createInput(),
  audio: createAudio(),
  rng: mulberry32(seed * 97 + 1),
  particles: { skid: false, dust: false, sparks: 0 },
  mode: 'title',
  countdown: 0,
  paused: false,
  position: 8,
  skyX: 0,
  helpers: { computePosition },
  stepCount: 0,
};
window.__game = G;

function startRace() {
  resetPlayer(G.player, 0);
  G.rivals = createRivals(seed, road.trackLength);
  G.mode = 'countdown';
  G.countdown = 3.2;
  G.paused = false;
  G.position = 8;
}

const shotName = params.get('shot');
if (shotName) {
  resetPlayer(G.player, 0);
  applyShot(G, shotName);
} else {
  G.mode = 'title';
}

const STEP = 1 / 60;
let accumulator = 0;
let lastStamp = null;

function frame(stamp) {
  requestAnimationFrame(frame);
  if (lastStamp === null) lastStamp = stamp;
  let elapsed = (stamp - lastStamp) / 1000;
  lastStamp = stamp;
  if (elapsed > 0.25) elapsed = 0.25;
  accumulator += elapsed;

  const events = G.input.consume();
  if (events.pause && (G.mode === 'play' || G.paused)) G.paused = !G.paused;
  if (events.enter) {
    G.audio.unlock();
    if (G.mode === 'title') startRace();
    else if (G.mode === 'finish') startRace();
  }
  if (events.restart && G.mode === 'finish') startRace();
  if (G.input.anyKey) G.audio.unlock();

  while (accumulator >= STEP) {
    accumulator -= STEP;
    if (shotName) break; // staged scenes are frozen; render only
    G.input.poll();
    if (G.mode === 'countdown' && !G.paused) {
      const before = Math.ceil(G.countdown);
      G.countdown -= STEP;
      const after = Math.ceil(G.countdown);
      if (after !== before && after >= 0) G.audio.countBeep(after === 0);
      if (G.countdown <= 0) G.mode = 'play';
      // The field rolls off the grid during the countdown.
      for (const r of G.rivals) { r.totalProgress += 4200 * STEP; r.position = r.totalProgress % road.trackLength; }
    } else if (G.mode === 'play' && !G.paused) {
      stepPhysics(G, STEP);
      if (G.player.finished) { G.mode = 'finish'; }
    }
    G.stepCount++;
  }
  render(G);
}
requestAnimationFrame(frame);
