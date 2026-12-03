// Arcade physics. One job: advance the player (and, through rivals.js, the field)
// one fixed step — throttle, steering, centrifugal push, drift-to-boost,
// slipstream, crosswind gusts, off-road drag, rival collisions and lap timing.

import {
  SEG_LEN, MAX_SPEED, BOOST_SPEED, ACCEL, BRAKE, DECEL, OFFROAD_DECEL, OFFROAD_LIMIT,
  CENTRIFUGAL, BOOST_MAX, BOOST_DRAIN, DRIFT_CHARGE, SLIP_CHARGE,
  WIND_PUSH, WIND_MIN_SPEED, TOTAL_LAPS, clamp, overlap, increase,
} from './config.js';
import { findSegment } from './road.js';
import { stepRival, computePosition } from './rivals.js';

export function setBanner(player, text, seconds = 1.6) {
  player.banner = text;
  player.bannerTimer = seconds;
}

// Deterministic gust pattern: a slow sine over track position plus a per-straight
// direction, so the same seed always blows the same way at the same corner.
export function gustAt(segment, position) {
  if (!segment.wind) return 0;
  const phase = Math.sin(position / 2600 + segment.index * 0.05);
  const dir = Math.sin(segment.index * 0.013) >= 0 ? 1 : -1;
  return dir * Math.max(0, phase) * (0.55 + 0.45 * Math.sin(position / 977));
}

export function stepPhysics(G, dt) {
  const { player, road, input, audio } = G;
  const segments = road.segments;
  const seg = findSegment(segments, player.position);
  const speedPct = player.speed / MAX_SPEED;
  const dx = dt * 2.2 * speedPct;

  // --- steering & centrifugal force ---
  let steer = 0;
  if (input.left) steer = -1;
  if (input.right) steer = 1;
  player.playerX += dx * steer * 1.15;
  player.playerX -= dx * seg.curve * CENTRIFUGAL * speedPct;
  player.steerVisual += (steer - player.steerVisual) * Math.min(1, dt * 10);

  // --- crosswind: gusts on the straights shove the car; steer against them ---
  const gust = gustAt(seg, player.totalProgress);
  player.crosswind = gust;
  player.windDir = gust >= 0 ? 1 : -1;
  if (gust !== 0 && speedPct > WIND_MIN_SPEED) {
    player.playerX += gust * WIND_PUSH * dt * speedPct;
    if (Math.abs(gust) > 0.45 && player.bannerTimer <= 0) setBanner(player, 'CROSSWIND!', 1.1);
  }

  // --- drift: steering hard under braking lays the car sideways and charges boost ---
  const wantDrift = steer !== 0 && input.down && speedPct > 0.42;
  player.drifting = wantDrift;
  player.driftVisual += ((wantDrift ? steer : 0) - player.driftVisual) * Math.min(1, dt * 7);
  if (wantDrift) {
    player.boost = clamp(player.boost + DRIFT_CHARGE * dt, 0, BOOST_MAX);
    player.playerX += dx * steer * 0.55; // drift carries the car further out
    if (player.bannerTimer <= 0) setBanner(player, 'DRIFT!', 0.9);
    G.particles.skid = true;
  } else G.particles.skid = false;

  // --- slipstream: sit close behind a rival and the tow charges boost too ---
  player.slipstream = false;
  for (const r of G.rivals) {
    const dz = r.totalProgress - player.totalProgress;
    if (dz > SEG_LEN * 0.6 && dz < SEG_LEN * 5.5 && Math.abs(r.offset - player.playerX) < 0.34 && speedPct > 0.4) {
      player.slipstream = true;
      player.boost = clamp(player.boost + SLIP_CHARGE * dt, 0, BOOST_MAX);
      if (player.bannerTimer <= 0) setBanner(player, 'SLIPSTREAM +BOOST', 1.0);
      break;
    }
  }

  // --- boost ---
  player.boosting = !!(input.boost && player.boost > 1 && speedPct > 0.15);
  if (player.boosting) {
    player.boost = clamp(player.boost - BOOST_DRAIN * dt, 0, BOOST_MAX);
    if (player.bannerTimer <= 0) setBanner(player, 'BOOST!', 0.8);
  }
  const ceiling = player.boosting ? BOOST_SPEED : MAX_SPEED;

  // --- throttle / brake / drag ---
  if (input.up) player.speed += ACCEL * dt;
  else if (input.down && !wantDrift) player.speed += BRAKE * dt;
  else if (input.down && wantDrift) player.speed += DECEL * dt * 0.6;
  else player.speed += DECEL * dt;

  // --- off-road: sand and grass bite hard ---
  player.offRoad = Math.abs(player.playerX) > 1;
  if (player.offRoad && player.speed > OFFROAD_LIMIT) {
    player.speed += OFFROAD_DECEL * dt;
    G.particles.dust = true;
  } else G.particles.dust = false;
  player.speed = clamp(player.speed, 0, ceiling);
  player.playerX = clamp(player.playerX, -2.4, 2.4);

  // --- advance ---
  const prevProgress = player.totalProgress;
  player.position = increase(player.position, dt * player.speed, road.trackLength);
  player.totalProgress += dt * player.speed;
  player.raceTime += dt;
  player.lapTime += dt;
  if (player.bannerTimer > 0) player.bannerTimer -= dt;
  if (player.sparkTimer > 0) player.sparkTimer -= dt;

  // --- lap line ---
  if (Math.floor(prevProgress / road.trackLength) < Math.floor(player.totalProgress / road.trackLength)) {
    player.lastLap = player.lapTime;
    if (player.bestLap === null || player.lapTime < player.bestLap) player.bestLap = player.lapTime;
    player.lapTime = 0;
    player.lapsDone++;
    if (player.lapsDone >= TOTAL_LAPS) {
      player.finished = true;
      player.finalPosition = computePosition(player, G.rivals);
      audio.finishJingle();
    } else {
      player.lap = player.lapsDone + 1;
      if (player.lap === TOTAL_LAPS) setBanner(player, 'FINAL LAP!', 2.2);
      audio.lapBeep();
    }
  }

  // --- rivals ---
  for (const r of G.rivals) {
    const rSeg = findSegment(segments, r.position);
    stepRival(r, dt, player.totalProgress, rSeg.curve, G.rng);
    // Collision: same stretch of road, overlapping lanes -> both slow, sparks fly.
    const dz = r.totalProgress - player.totalProgress;
    if (Math.abs(dz) < SEG_LEN * 0.9 && overlap(player.playerX, 0.5, r.offset, 0.5, 0.8)) {
      if (player.speed > r.speed) {
        player.speed = Math.min(player.speed, r.speed * 0.92);
        if (player.sparkTimer <= 0) { player.sparkTimer = 0.35; audio.bump(); }
        G.particles.sparks = 6;
      }
    }
  }
  G.position = computePosition(player, G.rivals);
  audio.update(speedPct, player.drifting, player.boosting);
}
