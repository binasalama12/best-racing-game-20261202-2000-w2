// The player's car. One job: hold the driver-controlled car's state and reset it
// on the Sunset Cliffs grid. Movement rules live in physics.js; looks in render.js.

import { TOTAL_LAPS } from './config.js';

export function createPlayer() {
  return {
    position: 0,        // z distance into the current lap (wraps at trackLength)
    totalProgress: 0,   // z distance since the start, never wraps (lap/pos maths)
    playerX: 0,         // lateral offset, -1 = left edge of the road, +1 = right
    speed: 0,
    lap: 1,
    lapTime: 0,
    lastLap: null,
    bestLap: null,
    raceTime: 0,
    boost: 35,
    boosting: false,
    drifting: false,
    slipstream: false,
    crosswind: 0,       // -1..1 current gust strength pushing the car sideways
    windDir: 1,
    offRoad: false,
    steerVisual: 0,     // -1..1 smoothed steering for the sprite tilt
    driftVisual: 0,     // smoothed drift angle for the sprite
    sparkTimer: 0,
    banner: '',
    bannerTimer: 0,
    finished: false,
    finalPosition: null,
    lapsDone: 0,
    totalLaps: TOTAL_LAPS,
  };
}

export function resetPlayer(player, startZ) {
  Object.assign(player, createPlayer(), { position: startZ, totalProgress: startZ });
}
