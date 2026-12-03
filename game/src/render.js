// Rendering. One job: draw the whole game — sky, sea, cliffs, projected road,
// chequered gantry, cars, particles, HUD and title/countdown/finish screens.

import {
  TITLE, SUBTITLE, TOTAL_LAPS, SEG_LEN, ROAD_WIDTH, CAMERA_HEIGHT, CAMERA_DEPTH,
  DRAW_DISTANCE, PALETTE, formatTime, kmh, clamp, lerp,
} from './config.js';
import { findSegment, ROAD_COLORS } from './road.js';

const W = 1280, H = 720;

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}
function text(ctx, str, x, y, size, color, align = 'left', weight = 900, stroke = true) {
  ctx.font = `${weight} ${size}px 'Arial Black', Arial, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'top';
  if (stroke) { ctx.lineWidth = Math.max(3, size / 9); ctx.strokeStyle = 'rgba(20,8,24,0.85)'; ctx.strokeText(str, x, y); }
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}
function project(p, cameraX, cameraY, cameraZ, width, height) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = CAMERA_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(width / 2 + (p.screen.scale * p.camera.x * width) / 2);
  p.screen.y = Math.round(height / 2 - (p.screen.scale * p.camera.y * height) / 2);
  p.screen.w = Math.round((p.screen.scale * ROAD_WIDTH * width) / 2);
  // Clamp to the rasteriser's safe range: on steep hills a far segment can
  // project to y in the millions, which some canvas backends wrap on-screen.
  p.screen.x = clamp(p.screen.x, -6000, 7000);
  p.screen.y = clamp(p.screen.y, -3000, 3000);
  p.screen.w = clamp(p.screen.w, 0, 9000);
}

function drawSky(ctx, skyX, playerY) {
  const horizon = H / 2 - clamp(playerY * 0.02, -30, 60);
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, PALETTE.skyTop); g.addColorStop(0.55, PALETTE.skyMid); g.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.62 + 40);
  // Sun, low over the sea.
  const sunX = W * 0.72 - skyX * 0.4, sunY = horizon - 120;
  ctx.fillStyle = PALETTE.sun; ctx.beginPath(); ctx.arc(sunX, sunY, 64, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.sunCore; ctx.beginPath(); ctx.arc(sunX, sunY, 44, 0, Math.PI * 2); ctx.fill();
  // Cliff silhouette on the left, headland on the right horizon.
  ctx.fillStyle = PALETTE.cliffDark;
  ctx.beginPath();
  ctx.moveTo(0, horizon + 6);
  for (let x = 0; x <= W * 0.42; x += 40) ctx.lineTo(x, horizon - 60 - Math.sin((x + skyX * 3) * 0.01) * 26 - x * 0.05);
  ctx.lineTo(W * 0.42, horizon + 6); ctx.closePath(); ctx.fill();
  // Sea to the right of the cliffs.
  const seaG = ctx.createLinearGradient(0, horizon - 40, 0, H * 0.66);
  seaG.addColorStop(0, '#e2703a'); seaG.addColorStop(0.25, PALETTE.sea); seaG.addColorStop(1, '#14425e');
  ctx.fillStyle = seaG; ctx.fillRect(W * 0.42, horizon - 6, W * 0.58, H * 0.66 - horizon + 20);
  ctx.fillStyle = PALETTE.seaSparkle;
  for (let i = 0; i < 26; i++) {
    const sx = W * 0.5 + ((i * 173 + Math.floor(skyX * 2)) % 560);
    const sy = horizon + 8 + (i * 37) % 90;
    ctx.globalAlpha = 0.25 + (i % 5) * 0.1;
    ctx.fillRect(sx, sy, 16 + (i % 4) * 8, 2);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.sand; ctx.fillRect(0, H * 0.6, W, H * 0.4);
}

function drawSpriteShape(ctx, type, x, y, w, h) {
  if (type === 'palm') {
    ctx.strokeStyle = PALETTE.palmTrunk; ctx.lineWidth = Math.max(2, w * 0.09);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + w * 0.1, y - h * 0.6, x + w * 0.24, y - h); ctx.stroke();
    ctx.strokeStyle = PALETTE.palmLeaf; ctx.lineWidth = Math.max(2, w * 0.07);
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * (0.08 + i * 0.17);
      ctx.beginPath(); ctx.moveTo(x + w * 0.24, y - h);
      ctx.quadraticCurveTo(x + w * 0.24 + Math.cos(a) * w * 0.5, y - h + Math.sin(a) * h * 0.3 - h * 0.12,
        x + w * 0.24 + Math.cos(a) * w * 0.85, y - h + Math.sin(a) * h * 0.42);
      ctx.stroke();
    }
  } else if (type === 'rock') {
    poly(ctx, x - w / 2, y, x - w * 0.2, y - h, x + w * 0.3, y - h * 0.8, x + w / 2, y, PALETTE.cliff);
    poly(ctx, x - w * 0.2, y - h, x + w * 0.3, y - h * 0.8, x + w * 0.18, y - h * 0.4, x - w * 0.08, y - h * 0.45, PALETTE.cliffDark);
  } else if (type === 'lamp') {
    ctx.strokeStyle = '#2c2c38'; ctx.lineWidth = Math.max(2, w * 0.1);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.lineTo(x - w * 0.5, y - h); ctx.stroke();
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(x - w * 0.55, y - h, Math.max(3, w * 0.16), 0, Math.PI * 2); ctx.fill();
  } else if (type === 'bush') {
    ctx.fillStyle = PALETTE.palmLeaf;
    ctx.beginPath(); ctx.arc(x, y - h * 0.4, w * 0.4, 0, Math.PI * 2); ctx.arc(x + w * 0.3, y - h * 0.25, w * 0.3, 0, Math.PI * 2); ctx.fill();
  } else { // signs
    ctx.fillStyle = '#2c2c38'; ctx.fillRect(x - w * 0.04, y - h, w * 0.08, h);
    ctx.fillStyle = type === 'sign-wind' ? '#39b6ff' : '#ffd23f';
    ctx.fillRect(x - w / 2, y - h * 1.5, w, h * 0.55);
    ctx.fillStyle = '#14141c';
    ctx.font = `900 ${Math.max(8, h * 0.3)}px Arial`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(type === 'sign-wind' ? 'WIND' : '!', x, y - h * 1.22);
  }
}

// A rear-view arcade car, drawn with plain shapes at any size.
export function drawCar(ctx, x, yBase, w, color, opts = {}) {
  const h = w * 0.52;
  const tilt = (opts.tilt || 0) * w * 0.05;
  ctx.save();
  ctx.translate(x, yBase);
  ctx.transform(1, 0, (opts.tilt || 0) * 0.12, 1, 0, 0);
  // shadow + tyres
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.52, h * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#15151c';
  ctx.fillRect(-w * 0.5, -h * 0.3, w * 0.16, h * 0.3);
  ctx.fillRect(w * 0.34, -h * 0.3, w * 0.16, h * 0.3);
  // body
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-w * 0.46, 0); ctx.lineTo(-w * 0.42, -h * 0.52); ctx.lineTo(-w * 0.26, -h * 0.58);
  ctx.lineTo(w * 0.26, -h * 0.58); ctx.lineTo(w * 0.42, -h * 0.52); ctx.lineTo(w * 0.46, 0); ctx.closePath(); ctx.fill();
  // cabin / rear window
  ctx.fillStyle = '#1b2436';
  ctx.beginPath();
  ctx.moveTo(-w * 0.27, -h * 0.58); ctx.lineTo(-w * 0.2, -h * 0.92); ctx.lineTo(w * 0.2, -h * 0.92); ctx.lineTo(w * 0.27, -h * 0.58); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(160,220,255,0.5)'; ctx.fillRect(-w * 0.17, -h * 0.88, w * 0.34, h * 0.1);
  // spoiler
  ctx.fillStyle = '#20202c'; ctx.fillRect(-w * 0.48, -h * 1.02, w * 0.96, h * 0.09);
  ctx.fillRect(-w * 0.4, -h * 0.92, w * 0.07, h * 0.12); ctx.fillRect(w * 0.33, -h * 0.92, w * 0.07, h * 0.12);
  // lights + plate + exhausts
  ctx.fillStyle = '#ff3b30'; ctx.fillRect(-w * 0.4, -h * 0.42, w * 0.2, h * 0.12); ctx.fillRect(w * 0.2, -h * 0.42, w * 0.2, h * 0.12);
  ctx.fillStyle = '#f4f1e6'; ctx.fillRect(-w * 0.11, -h * 0.4, w * 0.22, h * 0.16);
  ctx.fillStyle = '#14141c'; ctx.font = `900 ${Math.max(6, h * 0.13)}px Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (opts.label) ctx.fillText(opts.label, 0, -h * 0.32);
  ctx.fillStyle = '#888'; ctx.beginPath(); ctx.arc(-w * 0.18, -h * 0.06, w * 0.045, 0, Math.PI * 2); ctx.arc(w * 0.18, -h * 0.06, w * 0.045, 0, Math.PI * 2); ctx.fill();
  // nitro flames (length flickers deterministically via opts.flame, no RNG)
  if (opts.boost) {
    const fl = w * 0.3 + (opts.flame || 0) * w * 0.12;
    for (const ex of [-0.18, 0.18]) {
      const grad = ctx.createLinearGradient(0, 0, 0, fl);
      grad.addColorStop(0, '#7fe3ff'); grad.addColorStop(0.5, '#ff9a3d'); grad.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ex * w - w * 0.05, -h * 0.02); ctx.lineTo(ex * w + w * 0.05, -h * 0.02); ctx.lineTo(ex * w, fl); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
  void tilt;
}

function gantryBanner(gate) {
  const { x, y, w } = gate;
  const postH = w * 1.15, postW = Math.max(4, w * 0.07);
  const bw = w * 2 + postW * 2, bh = Math.max(16, w * 0.24);
  return { postH, postW, bw, bh, bx: x - w - postW, by: y - postH - bh };
}

function drawGantryBanner(ctx, gate) {
  const { bw, bh, bx, by } = gantryBanner(gate);
  const cell = bh / 2;
  for (let cx = 0; cx < Math.floor(bw / cell); cx++) for (let cy = 0; cy < 2; cy++) {
    ctx.fillStyle = (cx + cy) % 2 === 0 ? '#111' : '#fff';
    ctx.fillRect(bx + cx * cell, by + cy * cell, cell, cell);
  }
  ctx.fillStyle = 'rgba(16,10,20,0.88)';
  const tw = Math.min(bw * 0.72, 560);
  ctx.fillRect(gate.x - tw / 2, by + bh * 0.08, tw, bh * 0.84);
  text(ctx, TITLE, gate.x, by + bh * 0.16, Math.max(13, bh * 0.52), '#ffd97a', 'center');
}

function drawGantry(ctx, gate) {
  if (!gate) return;
  const { x, y, w } = gate; // x,y = centre of the road at the line, w = road half width there
  const { postH, postW } = gantryBanner(gate);
  ctx.fillStyle = '#20202c';
  ctx.fillRect(x - w - postW, y - postH, postW, postH);
  ctx.fillRect(x + w, y - postH, postW, postH);
  drawGantryBanner(ctx, gate);
}

export function render(G) {
  const { ctx, road, player } = G;
  const segments = road.segments;
  const baseSeg = findSegment(segments, player.position);
  const basePct = (player.position % SEG_LEN) / SEG_LEN;
  const playerSeg = findSegment(segments, player.position + SEG_LEN * 2);
  const playerPct = ((player.position + SEG_LEN * 2) % SEG_LEN) / SEG_LEN;
  const playerY = lerp(playerSeg.p1.world.y, playerSeg.p2.world.y, playerPct);
  G.skyX = (G.skyX || 0) + playerSeg.curve * (player.speed / 12000) * 2.2;
  drawSky(ctx, G.skyX, playerY);

  const maxY = H;
  // Camera sits CAMERA_HEIGHT * CAMERA_DEPTH behind the player's point, so the
  // nearest drawn segment is never at z~0 (which would blow up its scale).
  const cameraZ = player.position - CAMERA_HEIGHT * CAMERA_DEPTH;
  let x = 0, dx = -(baseSeg.curve * basePct);
  const drawn = [];
  let gate = null;
  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const seg = segments[(baseSeg.index + n) % segments.length];
    seg.looped = seg.index < baseSeg.index;
    const camZ = cameraZ - (seg.looped ? road.trackLength : 0);
    project(seg.p1, player.playerX * ROAD_WIDTH - x, playerY + CAMERA_HEIGHT, camZ, W, H);
    project(seg.p2, player.playerX * ROAD_WIDTH - x - dx, playerY + CAMERA_HEIGHT, camZ, W, H);
    x += dx; dx += seg.curve;
    seg.clip = maxY;
    if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    drawn.push(seg);
  }
  // Paint far-to-near: road, then sprites/cars per segment in the same pass back.
  let clipBottom = H;
  for (let i = drawn.length - 1; i >= 0; i--) {
    const seg = drawn[i];
    const c = ROAD_COLORS[seg.color];
    const p1 = seg.p1.screen, p2 = seg.p2.screen;
    ctx.fillStyle = c.ground; ctx.fillRect(0, p2.y, W, p1.y - p2.y);
    const r1 = p1.w / Math.max(6, 2 * 6), r2 = p2.w / Math.max(6, 2 * 6);
    poly(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, c.rumble);
    poly(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, c.rumble);
    poly(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, c.road);
    if (c.lane) {
      const l1 = p1.w / 32, l2 = p2.w / 32;
      for (const f of [-0.33, 0.33]) {
        poly(ctx, p1.x + f * p1.w - l1, p1.y, p1.x + f * p1.w + l1, p1.y, p2.x + f * p2.w + l2, p2.y, p2.x + f * p2.w - l2, p2.y, c.lane);
      }
    }
    // Chequered start/finish line painted on the tarmac at segment 0.
    if (seg.index === 0) {
      const rows = 3;
      for (let rI = 0; rI < rows; rI++) {
        const ya = lerp(p1.y, p2.y, rI / rows), yb = lerp(p1.y, p2.y, (rI + 1) / rows);
        const xa = lerp(p1.x, p2.x, rI / rows), xb = lerp(p1.x, p2.x, (rI + 1) / rows);
        const wa = lerp(p1.w, p2.w, rI / rows), wb = lerp(p1.w, p2.w, (rI + 1) / rows);
        const cols = 10;
        for (let cI = 0; cI < cols; cI++) {
          ctx.fillStyle = (cI + rI) % 2 === 0 ? '#f8f8f8' : '#101014';
          const fx1 = xa - wa + (2 * wa * cI) / cols, fx2 = xa - wa + (2 * wa * (cI + 1)) / cols;
          const fx3 = xb - wb + (2 * wb * (cI + 1)) / cols, fx4 = xb - wb + (2 * wb * cI) / cols;
          poly(ctx, fx1, ya, fx2, ya, fx3, yb, fx4, yb, ctx.fillStyle);
        }
      }
      gate = { x: p1.x, y: p1.y, w: p1.w };
    }
    seg.clip = clipBottom;
    clipBottom = p1.y;
  }
  // Sprites and rival cars, far-to-near, clipped by nearer hills.
  for (let i = drawn.length - 1; i >= 0; i--) {
    const seg = drawn[i];
    for (const sp of seg.sprites) {
      const scale = seg.p1.screen.scale;
      const rawW = (sp.type === 'palm' ? 950 : sp.type === 'rock' ? 1200 : 560) * scale * W / 2;
      const destW = Math.min(rawW, 400);
      const destX = seg.p1.screen.x + (scale * sp.offset * ROAD_WIDTH * W) / 2;
      const destY = seg.p1.screen.y;
      if (destW > 4 && destY < seg.clip - destW * 0.4) drawSpriteShape(ctx, sp.type, destX, destY, destW, destW * 1.15);
    }
    for (const r of G.rivals) {
      const rSegIdx = Math.floor((((r.position % road.trackLength) + road.trackLength) % road.trackLength) / SEG_LEN);
      if (rSegIdx !== seg.index) continue;
      const scale = seg.p1.screen.scale;
      // Same world width as the player's car (~520), so rivals shrink with distance.
      const carW = Math.min(520 * scale * W / 2, 300);
      if (carW < 6) continue;
      const carX = seg.p1.screen.x + (scale * r.offset * ROAD_WIDTH * W) / 2;
      drawCar(ctx, carX, seg.p1.screen.y, carW, r.color, { label: r.name.slice(0, 2) });
    }
  }
  drawGantry(ctx, gate);

  drawParticles(G);
  drawPlayerCar(G);
  drawHUD(G);
  // A near gantry banner passes in front of the HUD, keeping its name readable.
  if (gate && gate.w >= 200 && G.mode !== 'title') drawGantryBanner(ctx, gate);
  if (G.mode === 'title') drawTitle(G);
  if (G.mode === 'countdown') drawCountdown(G);
  if (G.mode === 'finish') drawFinish(G);
  if (G.paused) drawPaused(G);
}

function drawParticles(G) {
  const { ctx, player, particles } = G;
  const cx = W / 2 + player.playerX * 40;
  if (particles.skid && player.speed > 1000) {
    ctx.strokeStyle = 'rgba(20,20,26,0.55)'; ctx.lineWidth = 7;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 88 - player.driftVisual * 30, H - 62);
      ctx.lineTo(cx + s * 108 - player.driftVisual * 90, H - 6);
      ctx.stroke();
    }
  }
  if (particles.dust && player.speed > 1000) {
    ctx.fillStyle = 'rgba(201,141,95,0.5)';
    for (let i = 0; i < 8; i++) {
      const px = cx + Math.sin(i * 37.3 + player.totalProgress * 0.01) * 130;
      ctx.beginPath(); ctx.arc(px, H - 30 - (i % 4) * 16, 12 + (i % 3) * 8, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (particles.sparks > 0) {
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3;
    for (let i = 0; i < particles.sparks; i++) {
      const a = i * 1.7 + player.totalProgress * 0.02;
      ctx.beginPath();
      ctx.moveTo(cx, H - 120);
      ctx.lineTo(cx + Math.cos(a) * 70, H - 120 + Math.sin(a) * 50);
      ctx.stroke();
    }
    particles.sparks = 0;
  }
  if (player.boosting) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      const y = 90 + ((i * 97 + Math.floor(player.totalProgress * 0.05)) % 480);
      const len = 70 + (i % 3) * 40;
      ctx.beginPath(); ctx.moveTo(i % 2 ? 30 : W - 30 - len, y); ctx.lineTo(i % 2 ? 30 + len : W - 30, y); ctx.stroke();
    }
  }
}

function drawPlayerCar(G) {
  if (G.mode === 'title') return;
  const { ctx, player } = G;
  const cx = W / 2 + player.steerVisual * 26 - player.driftVisual * 34;
  const bob = Math.sin(player.totalProgress * 0.02) * (player.speed / 12000) * 2;
  drawCar(ctx, cx, H - 26 + bob, 300, '#ff7847', {
    tilt: player.driftVisual + player.steerVisual * 0.4,
    boost: player.boosting,
    flame: (Math.floor(player.totalProgress / 300) % 3),
    label: 'YOU',
  });
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(18,8,26,0.62)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
}

function drawHUD(G) {
  if (G.mode === 'title') return;
  const { ctx, player } = G;
  panel(ctx, 18, 16, 252, 128);
  text(ctx, `LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 34, 26, 44, '#ffffff');
  text(ctx, `POS ${G.position}/8`, 34, 78, 44, G.position <= 3 ? '#ffd23f' : '#ffffff');
  panel(ctx, W - 356, 16, 338, 128);
  text(ctx, `TIME ${formatTime(player.raceTime)}`, W - 340, 24, 30, '#ffffff');
  text(ctx, `LAST ${formatTime(player.lastLap)}`, W - 340, 60, 30, '#bfe9ff');
  text(ctx, `BEST ${formatTime(player.bestLap)}`, W - 340, 96, 30, '#ffd97a');
  // Giant speed, bottom right.
  panel(ctx, W - 256, H - 148, 238, 130);
  text(ctx, String(kmh(player.speed)), W - 128, H - 140, 84, '#ffffff', 'center');
  text(ctx, 'KM/H', W - 128, H - 52, 26, '#ffd97a', 'center');
  // Boost meter, bottom left.
  panel(ctx, 18, H - 118, 330, 100);
  text(ctx, 'BOOST [SHIFT]', 32, H - 108, 26, '#7fe3ff');
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(32, H - 72, 300, 24);
  const bg = ctx.createLinearGradient(32, 0, 332, 0);
  bg.addColorStop(0, '#39b6ff'); bg.addColorStop(1, '#ff9a3d');
  ctx.fillStyle = bg; ctx.fillRect(32, H - 72, 300 * (player.boost / 100), 24);
  text(ctx, 'DRIFT / SLIPSTREAM TO CHARGE', 32, H - 44, 15, '#e8dff2', 'left', 700, false);
  // Track progress bar, top centre: one lap, player + rival markers.
  panel(ctx, W / 2 - 210, 16, 420, 56);
  text(ctx, 'TRACK', W / 2, 20, 18, '#ffffff', 'center', 900, false);
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(W / 2 - 190, 50, 380, 8);
  for (const r of G.rivals) {
    const f = (r.totalProgress % G.road.trackLength) / G.road.trackLength;
    ctx.fillStyle = r.color; ctx.fillRect(W / 2 - 190 + f * 380 - 3, 47, 6, 14);
  }
  const pf = (player.totalProgress % G.road.trackLength) / G.road.trackLength;
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(W / 2 - 190 + pf * 380, 54, 8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#14141c'; ctx.lineWidth = 2; ctx.stroke();
  // Crosswind warning: arrow showing where the gust pushes, so the counter-steer reads.
  if (player.crosswind !== 0 && Math.abs(player.crosswind) > 0.2 && G.mode === 'play') {
    const dir = player.windDir;
    const ax = W / 2 + dir * 150, ay = 118;
    ctx.fillStyle = 'rgba(57,182,255,0.9)';
    ctx.beginPath();
    ctx.moveTo(ax + dir * 60, ay);
    ctx.lineTo(ax - dir * 30, ay - 22); ctx.lineTo(ax - dir * 30, ay - 8);
    ctx.lineTo(ax - dir * 90, ay - 8); ctx.lineTo(ax - dir * 90, ay + 8); ctx.lineTo(ax - dir * 30, ay + 8);
    ctx.lineTo(ax - dir * 30, ay + 22); ctx.closePath(); ctx.fill();
    text(ctx, 'WIND', ax, ay + 30, 20, '#bfe9ff', 'center');
  }
  // Moment banner.
  if (player.bannerTimer > 0 && player.banner) {
    text(ctx, player.banner, W / 2, 168, 58, player.banner.includes('WIND') ? '#7fe3ff' : '#ffd23f', 'center');
  }
}

function drawTitle(G) {
  const { ctx } = G;
  ctx.fillStyle = 'rgba(24,8,30,0.45)'; ctx.fillRect(0, 0, W, H);
  text(ctx, TITLE, W / 2, 120, 96, '#ffd97a', 'center');
  text(ctx, SUBTITLE, W / 2, 228, 44, '#ffffff', 'center');
  drawCar(ctx, W / 2, 520, 380, '#ff7847', { label: 'YOU' });
  text(ctx, 'PRESS ENTER', W / 2, 556, 40, '#7fe3ff', 'center');
  text(ctx, 'ARROWS / WASD DRIVE · SHIFT BOOST · DRIFT WITH BRAKE + STEER', W / 2, 612, 22, '#ffffff', 'center', 700);
  text(ctx, 'BEWARE THE CROSSWIND ON THE STRAIGHTS', W / 2, 644, 22, '#ffb37f', 'center', 700);
}

function drawCountdown(G) {
  const { ctx } = G;
  const n = Math.ceil(G.countdown);
  text(ctx, n > 0 ? String(n) : 'GO!', W / 2, 240, 150, n > 0 ? '#ffffff' : '#7dff8a', 'center');
}

function drawFinish(G) {
  const { ctx, player } = G;
  ctx.fillStyle = 'rgba(18,8,26,0.72)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'FINISH!', W / 2, 120, 84, '#ffd97a', 'center');
  text(ctx, `FINAL POSITION ${player.finalPosition || G.position}/8`, W / 2, 226, 64, '#ffffff', 'center');
  text(ctx, `FINAL TIME ${formatTime(player.raceTime)}`, W / 2, 312, 56, '#7fe3ff', 'center');
  text(ctx, `BEST LAP ${formatTime(player.bestLap)}`, W / 2, 386, 40, '#ffd97a', 'center');
  text(ctx, 'PRESS ENTER TO RACE AGAIN', W / 2, 470, 36, '#ffffff', 'center');
}

function drawPaused(G) {
  const { ctx } = G;
  ctx.fillStyle = 'rgba(18,8,26,0.6)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'PAUSED', W / 2, 300, 72, '#ffffff', 'center');
}
