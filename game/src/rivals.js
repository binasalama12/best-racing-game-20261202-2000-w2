// The seven AI rivals. One job: own each rival's pace, lane and overtaking so the
// field stays bunched and readable, and compute the player's live position.

import { RIVAL_DEFS, MAX_SPEED, SEG_LEN, clamp } from './config.js';
import { mulberry32 } from './random.js';

export function createRivals(seed, trackLength) {
  const rng = mulberry32(seed * 31337 + 5);
  return RIVAL_DEFS.map((def, i) => ({
    name: def.name,
    color: def.color,
    skill: def.skill,
    // Grid: rivals start ahead of the player in two loose columns.
    totalProgress: (i + 1) * SEG_LEN * 4 + (i % 2) * SEG_LEN * 1.5,
    position: 0,
    offset: (i % 2 === 0 ? -0.42 : 0.42) + (rng() - 0.5) * 0.2,
    laneTarget: 0,
    speed: 0,
    wobble: rng() * Math.PI * 2,
    trackLength,
  }));
}

// Advance one rival for a fixed step. Rubber-banding is gentle: a rival far ahead
// of the player eases off a touch, one far behind gains a touch, so the pack
// stays in sight of the camera until the final lap.
export function stepRival(rival, dt, playerProgress, curveAhead, rng) {
  const gap = rival.totalProgress - playerProgress;
  let rubber = 1;
  if (gap > 2600) rubber = 0.965;
  else if (gap < -2600) rubber = 1.03;
  const target = MAX_SPEED * rival.skill * rubber * (1 - Math.min(0.16, Math.abs(curveAhead) * 0.028));
  rival.speed += clamp(target - rival.speed, -MAX_SPEED * dt * 0.8, MAX_SPEED * dt * 0.45);
  rival.totalProgress += rival.speed * dt;
  rival.position = ((rival.totalProgress % rival.trackLength) + rival.trackLength) % rival.trackLength;

  // Lane behaviour: drift toward a slowly wandering target lane, sidestep when
  // another car is close ahead (handled by the caller passing laneTarget nudges).
  rival.wobble += dt * 0.35;
  rival.laneTarget = Math.sin(rival.wobble) * 0.55;
  rival.offset += clamp(rival.laneTarget - rival.offset, -dt * 0.5, dt * 0.5);
  rival.offset = clamp(rival.offset, -0.82, 0.82);
  return rival;
}

// Player's live race position: 1 + number of rivals whose total progress is ahead.
export function computePosition(player, rivals) {
  let pos = 1;
  for (const r of rivals) if (r.totalProgress > player.totalProgress) pos++;
  return pos;
}
