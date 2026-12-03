// Screenshot staging. One job: freeze deterministic scenes for the four shots
// using the game's own state and renderer — ?shot=<name>&seed=12 places the
// player, rivals, boost and banners exactly where each scene needs them.

import { SEG_LEN, MAX_SPEED, BOOST_SPEED, TOTAL_LAPS } from './config.js';
import { setBanner } from './physics.js';

function place(G, { lapProgress, lap, speed, boost }) {
  const p = G.player;
  const tl = G.road.trackLength;
  p.totalProgress = (lap - 1) * tl + lapProgress * tl;
  p.position = lapProgress * tl;
  p.lap = lap;
  p.lapsDone = lap - 1;
  p.speed = speed;
  p.boost = boost;
  p.raceTime = 38.412 * (lap - 1) + lapProgress * 41.7;
  p.lapTime = lapProgress * 41.7;
  p.lastLap = lap > 1 ? 41.208 : null;
  p.bestLap = lap > 1 ? 40.955 : null;
}

function rivalsAround(G, ahead, behind) {
  // ahead/behind: arrays of gaps in segments relative to the player.
  const p = G.player;
  let i = 0;
  for (const gap of ahead) {
    const r = G.rivals[i++];
    r.totalProgress = p.totalProgress + gap * SEG_LEN;
    r.position = ((r.totalProgress % G.road.trackLength) + G.road.trackLength) % G.road.trackLength;
    r.speed = MAX_SPEED * r.skill;
  }
  for (const gap of behind) {
    if (i >= G.rivals.length) break;
    const r = G.rivals[i++];
    r.totalProgress = p.totalProgress - gap * SEG_LEN;
    r.position = ((r.totalProgress % G.road.trackLength) + G.road.trackLength) % G.road.trackLength;
    r.speed = MAX_SPEED * r.skill;
  }
  // Lane offsets so the visible rivals sit on readable parts of the road.
  const lanes = [-0.45, 0.4, -0.1, 0.65, -0.65, 0.15, -0.3];
  G.rivals.forEach((r, j) => { r.offset = lanes[j % lanes.length]; });
}

export function applyShot(G, name) {
  const p = G.player;
  G.mode = 'play';
  if (name === 'cover') {
    // Rolling start just before the line: gantry overhead, field ahead, speed up.
    place(G, { lapProgress: 0.982, lap: 1, speed: MAX_SPEED * 0.46, boost: 45 });
    p.raceTime = 2.35; // rolling start: the clock has only just started
    p.lapTime = 2.35;
    p.playerX = 0.05;
    rivalsAround(G, [3, 6, 10, 15], [4, 8, 13]);
  } else if (name === 'action') {
    // The cliff hairpin (a hard bend, ~47% round the lap): drifting through it.
    place(G, { lapProgress: 0.47, lap: 2, speed: MAX_SPEED * 0.82, boost: 78 });
    p.playerX = -0.3;
    p.drifting = true; p.driftVisual = -0.85; p.boosting = true;
    G.particles.skid = true;
    setBanner(p, 'DRIFT!', 30);
    rivalsAround(G, [2.5, 7, 13], [3, 6, 10, 16]);
  } else if (name === 'escalation') {
    place(G, { lapProgress: 0.9, lap: 3, speed: BOOST_SPEED * 0.97, boost: 55 });
    p.playerX = 0.12;
    p.boosting = true; p.slipstream = true;
    setBanner(p, 'FINAL LAP!', 30);
    rivalsAround(G, [3.5], [2, 5, 8, 12, 17, 23]);
  } else if (name === 'finish') {
    place(G, { lapProgress: 0.995, lap: 3, speed: MAX_SPEED * 0.6, boost: 20 });
    rivalsAround(G, [4], [3, 7, 11, 16, 22, 30]);
    p.finished = true;
    p.finalPosition = 2;
    p.raceTime = 124.386;
    p.bestLap = 40.955;
    p.lastLap = 41.208;
    G.mode = 'finish';
  }
  const { computePosition } = G.helpers;
  G.position = p.finalPosition && G.mode === 'finish' ? p.finalPosition : computePosition(p, G.rivals);
  return name;
}
