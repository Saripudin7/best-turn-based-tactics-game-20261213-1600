// render.js — all canvas drawing: terrain with texture, readable range
// overlays that never hide the board, and a distinct silhouette per class.

import { COLS, ROWS, TILE } from './data.js';
import { tileHash, key } from './board.js';

const GRASS_A = '#4a6b3f', GRASS_B = '#426238';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPine(ctx, cx, cy, s, tone) {
  ctx.fillStyle = '#5a4030';
  ctx.fillRect(cx - 2 * s, cy + 8 * s, 4 * s, 7 * s);
  for (let i = 0; i < 3; i++) {
    const w = (15 - i * 3.6) * s, top = cy - (16 - i * 8) * s, bot = cy + (10 - i * 8) * s;
    ctx.fillStyle = tone[i];
    ctx.beginPath();
    ctx.moveTo(cx, top); ctx.lineTo(cx + w, bot); ctx.lineTo(cx - w, bot);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,170,80,.85)';
  ctx.beginPath(); ctx.arc(cx, cy - 16 * s, 1.8 * s, 0, 7); ctx.fill();
}

function drawTerrainTile(ctx, map, x, y, time) {
  const px = x * TILE, py = y * TILE;
  const kind = map.rows[y][x];
  ctx.fillStyle = (x + y) % 2 ? GRASS_A : GRASS_B;
  if (kind === '~') ctx.fillStyle = '#2e5f7a';
  if (kind === '#') ctx.fillStyle = '#3c3a44';
  if (kind === 'H') ctx.fillStyle = (x + y) % 2 ? '#7a6a42' : '#71613c';
  if (kind === 'R') ctx.fillStyle = (x + y) % 2 ? '#6b6257' : '#625a4f';
  ctx.fillRect(px, py, TILE, TILE);

  // Deterministic speckle texture.
  for (let i = 0; i < 7; i++) {
    const sx = px + 6 + tileHash(x, y, i) * (TILE - 12);
    const sy = py + 6 + tileHash(x, y, i + 40) * (TILE - 12);
    ctx.fillStyle = kind === '~' ? 'rgba(180,230,255,.25)' : 'rgba(0,0,0,.13)';
    ctx.fillRect(sx, sy, 3, 2);
  }
  if (kind === '.' || kind === 'F') {
    ctx.strokeStyle = 'rgba(190,230,150,.35)'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) {
      const gx = px + 10 + tileHash(x, y, i + 80) * (TILE - 20);
      const gy = py + TILE - 8 - tileHash(x, y, i + 90) * 14;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 2, gy - 6);
      ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 7); ctx.stroke();
    }
  }
  if (kind === 'F') {
    const tones = ['#2c5230', '#35653a', '#407a44'];
    drawPine(ctx, px + 20, py + 40, 1.05, tones);
    drawPine(ctx, px + 50, py + 34, 0.85, tones);
    drawPine(ctx, px + 36, py + 54, 0.95, tones);
  } else if (kind === 'H') {
    ctx.fillStyle = '#8a7a4e';
    ctx.beginPath(); ctx.ellipse(px + 36, py + 46, 27, 15, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#97865a';
    ctx.beginPath(); ctx.ellipse(px + 36, py + 42, 18, 10, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(60,45,20,.5)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(px + 36, py + 47, 27, 15, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.fillStyle = '#e8d9a8';
    ctx.beginPath(); ctx.moveTo(px + 36, py + 18); ctx.lineTo(px + 42, py + 28); ctx.lineTo(px + 30, py + 28);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'R') {
    ctx.fillStyle = '#9a9184';
    ctx.fillRect(px + 12, py + 22, 9, 34); ctx.fillRect(px + 51, py + 18, 9, 38);
    ctx.fillStyle = '#b3aa9c';
    ctx.fillRect(px + 9, py + 17, 15, 7); ctx.fillRect(px + 48, py + 13, 15, 7);
    ctx.fillStyle = '#847c6f';
    ctx.fillRect(px + 26, py + 48, 20, 9);
    ctx.strokeStyle = 'rgba(40,35,28,.55)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(px + 16, py + 26); ctx.lineTo(px + 15, py + 44);
    ctx.moveTo(px + 55, py + 24); ctx.lineTo(px + 57, py + 40); ctx.stroke();
  } else if (kind === '~') {
    ctx.strokeStyle = 'rgba(190,235,255,.75)'; ctx.lineWidth = 2.2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 20 + Math.sin(time / 700 + x + i) * 1.6;
      ctx.beginPath();
      for (let wx = 0; wx <= TILE; wx += 6) {
        const yy = wy + Math.sin((wx + x * TILE) / 11 + time / 500) * 2.4;
        if (wx === 0) ctx.moveTo(px + wx, yy); else ctx.lineTo(px + wx, yy);
      }
      ctx.stroke();
    }
  } else if (kind === '#') {
    ctx.fillStyle = '#4c4a58';
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 62); ctx.lineTo(px + 16, py + 22); ctx.lineTo(px + 34, py + 10);
    ctx.lineTo(px + 54, py + 20); ctx.lineTo(px + 64, py + 62); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5d5a6e';
    ctx.beginPath();
    ctx.moveTo(px + 16, py + 22); ctx.lineTo(px + 34, py + 10); ctx.lineTo(px + 40, py + 62);
    ctx.lineTo(px + 24, py + 62); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,140,70,.8)';
    ctx.fillRect(px + 33, py + 30, 2.4, 16);
  }
  ctx.strokeStyle = 'rgba(20,26,18,.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawOverlays(ctx, state, time) {
  const ui = state.ui;
  // Enemy threat zone: faint red wash, board stays readable underneath.
  if (ui.threat) {
    ctx.fillStyle = 'rgba(255,60,80,.24)';
    for (const k of ui.threat) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillRect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4);
    }
  }
  // Movement range: blue tiles with bright rims.
  if (ui.moveTiles) {
    for (const node of ui.moveTiles.values()) {
      if (state.selected && node.x === state.selected.x && node.y === state.selected.y) continue;
      const px = node.x * TILE, py = node.y * TILE;
      ctx.fillStyle = 'rgba(70,170,255,.30)';
      rr(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 9); ctx.fill();
      ctx.strokeStyle = 'rgba(150,220,255,.9)'; ctx.lineWidth = 1.8;
      rr(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 9); ctx.stroke();
      ctx.fillStyle = 'rgba(230,248,255,.95)';
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 3.2, 0, 7); ctx.fill();
    }
  }
  // Attack range from current position while an ability is armed.
  if (ui.rangeTiles) {
    ctx.strokeStyle = 'rgba(255,90,90,.95)'; ctx.lineWidth = 2.4;
    for (const k of ui.rangeTiles) {
      const [x, y] = k.split(',').map(Number);
      const px = x * TILE, py = y * TILE, c = 13;
      ctx.fillStyle = 'rgba(255,70,70,.09)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      for (const [cx, cy, sx, sy] of [[px + 4, py + 4, 1, 1], [px + TILE - 4, py + 4, -1, 1],
                                      [px + 4, py + TILE - 4, 1, -1], [px + TILE - 4, py + TILE - 4, -1, -1]]) {
        ctx.beginPath();
        ctx.moveTo(cx + sx * c, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * c);
        ctx.stroke();
      }
    }
  }
  // Previewed path dots.
  if (ui.path && ui.path.length > 1) {
    ctx.fillStyle = '#ffe9a8';
    for (const step of ui.path.slice(1)) {
      ctx.beginPath();
      ctx.arc(step.x * TILE + TILE / 2, step.y * TILE + TILE / 2, 5, 0, 7);
      ctx.fill();
      ctx.strokeStyle = '#8a5a1e'; ctx.lineWidth = 1.6; ctx.stroke();
    }
  }
  // Hover + keyboard cursor.
  if (ui.hover) {
    ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 2.6;
    rr(ctx, ui.hover.x * TILE + 2, ui.hover.y * TILE + 2, TILE - 4, TILE - 4, 9); ctx.stroke();
  }
  if (ui.cursor) {
    const px = ui.cursor.x * TILE, py = ui.cursor.y * TILE;
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3;
    const c = 15;
    for (const [cx, cy, sx, sy] of [[px + 3, py + 3, 1, 1], [px + TILE - 3, py + 3, -1, 1],
                                    [px + 3, py + TILE - 3, 1, -1], [px + TILE - 3, py + TILE - 3, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * c, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * c);
      ctx.stroke();
    }
  }
  void time;
}

function drawClassGear(ctx, unit, cx, cy, s, facing) {
  const cls = unit.cls;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(facing * s, s);
  ctx.lineCap = 'round';
  if (cls === 'knight') {
    ctx.fillStyle = '#c8ccd8'; // shield
    ctx.beginPath();
    ctx.moveTo(-17, -4); ctx.lineTo(-6, -8); ctx.lineTo(-6, 8);
    ctx.quadraticCurveTo(-11, 16, -17, 18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b8452e'; ctx.fillRect(-14.5, -5, 4.5, 17);
    ctx.strokeStyle = '#e8ecf4'; ctx.lineWidth = 3.4; // sword
    ctx.beginPath(); ctx.moveTo(11, 2); ctx.lineTo(21, -14); ctx.stroke();
    ctx.strokeStyle = '#8a5a1e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(8, 5); ctx.lineTo(13, -1); ctx.stroke();
    ctx.fillStyle = '#e8ecf4'; // helm + plume
    ctx.beginPath(); ctx.arc(0, -15, 8.5, Math.PI, 0); ctx.fill();
    ctx.fillRect(-8.5, -15, 17, 4);
    ctx.fillStyle = '#ff7a3c';
    ctx.beginPath(); ctx.ellipse(-2, -25, 7, 3.4, -0.5, 0, 7); ctx.fill();
  } else if (cls === 'archer') {
    ctx.strokeStyle = '#7a4a22'; ctx.lineWidth = 3.2; // bow
    ctx.beginPath(); ctx.arc(12, -4, 15, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.2;
    const bx = 12 + Math.cos(1.25) * 15, by = Math.sin(1.25) * 15;
    ctx.beginPath(); ctx.moveTo(bx, -4 - by); ctx.lineTo(bx, -4 + by); ctx.stroke();
    ctx.strokeStyle = '#d8c9a0'; ctx.lineWidth = 2; // arrow
    ctx.beginPath(); ctx.moveTo(2, -4); ctx.lineTo(24, -4); ctx.stroke();
    ctx.fillStyle = '#3e6b34'; // hood
    ctx.beginPath(); ctx.arc(0, -14, 9.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-9, -14); ctx.lineTo(0, -27); ctx.lineTo(9, -14); ctx.closePath(); ctx.fill();
  } else if (cls === 'mage' || cls === 'hexer') {
    const hat = cls === 'mage' ? '#6b2d8f' : '#3a2158';
    ctx.fillStyle = hat; // pointed hat, tip flops back
    ctx.beginPath();
    ctx.moveTo(-11, -14); ctx.quadraticCurveTo(-2, -34, 7, -33);
    ctx.quadraticCurveTo(2, -26, 10, -14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = unit.color; ctx.fillRect(-12, -16, 24, 4.4);
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3.4; // staff
    ctx.beginPath(); ctx.moveTo(14, 16); ctx.lineTo(17, -20); ctx.stroke();
    const glow = ctx.createRadialGradient(17, -24, 1, 17, -24, 11);
    glow.addColorStop(0, '#fff3d0'); glow.addColorStop(0.4, unit.color);
    glow.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(17, -24, 11, 0, 7); ctx.fill();
    ctx.fillStyle = unit.color;
    ctx.beginPath(); ctx.arc(17, -24, 4.4, 0, 7); ctx.fill();
  } else if (cls === 'cleric') {
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2.6; // halo
    ctx.beginPath(); ctx.ellipse(0, -26, 8, 3, 0, 0, 7); ctx.stroke();
    ctx.strokeStyle = '#c9a84c'; ctx.lineWidth = 3.4; // cross staff
    ctx.beginPath(); ctx.moveTo(14, 16); ctx.lineTo(14, -18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -11); ctx.lineTo(20, -11); ctx.stroke();
    ctx.fillStyle = '#fff6da';
    ctx.beginPath(); ctx.arc(0, -14, 8.5, Math.PI, 0); ctx.fill();
  } else if (cls === 'rogue') {
    ctx.fillStyle = '#22314f'; // deep hood + mask
    ctx.beginPath(); ctx.arc(0, -13, 10, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-10, -13); ctx.lineTo(0, -26); ctx.lineTo(10, -13); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#dfe9f5'; ctx.lineWidth = 2.8; // twin daggers
    ctx.beginPath(); ctx.moveTo(10, 4); ctx.lineTo(20, -6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-10, 6); ctx.lineTo(-19, -3); ctx.stroke();
  } else if (cls === 'brute') {
    ctx.strokeStyle = '#e8dcc8'; ctx.lineWidth = 4; // horns
    ctx.beginPath(); ctx.arc(-11, -19, 7, Math.PI * 0.4, Math.PI * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(11, -19, 7, Math.PI * 1.5, Math.PI * 0.6, true); ctx.stroke();
    ctx.fillStyle = '#5a4a42'; // slag maul
    ctx.fillRect(13, -22, 13, 15);
    ctx.strokeStyle = '#4a3525'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(16, 14); ctx.lineTo(19, -8); ctx.stroke();
    ctx.fillStyle = 'rgba(255,110,50,.9)'; ctx.fillRect(17, -18, 3, 8);
  } else if (cls === 'stinger') {
    ctx.strokeStyle = '#e8e2d0'; ctx.lineWidth = 3; // back spikes
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-6 - i * 3, -8 + i * 7); ctx.lineTo(-17 - i * 2, -16 + i * 7);
      ctx.stroke();
    }
    ctx.strokeStyle = '#dfe9f5'; ctx.lineWidth = 3; // sting blade
    ctx.beginPath(); ctx.moveTo(10, 2); ctx.lineTo(23, -8); ctx.stroke();
    ctx.fillStyle = '#8f2d4e';
    ctx.beginPath(); ctx.arc(0, -14, 8.5, Math.PI, 0); ctx.fill();
  } else if (cls === 'lancer') {
    ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 3.6; // long lance
    ctx.beginPath(); ctx.moveTo(-8, 14); ctx.lineTo(26, -16); ctx.stroke();
    ctx.fillStyle = '#e8ecf4';
    ctx.beginPath(); ctx.moveTo(26, -16); ctx.lineTo(31, -21); ctx.lineTo(24, -11); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c22e4a'; // pennant
    ctx.beginPath(); ctx.moveTo(20, -12); ctx.lineTo(8, -8); ctx.lineTo(19, -5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d8c9a0';
    ctx.beginPath(); ctx.arc(0, -15, 8.5, Math.PI, 0); ctx.fill();
  }
  ctx.restore();
}

function drawUnit(ctx, state, unit, time) {
  const bob = Math.sin(time / 480 + unit.x * 1.7 + unit.y) * 1.6;
  const cx = unit.px + TILE / 2, cy = unit.py + TILE / 2 + 4 + bob;
  const facing = unit.side === 'player' ? 1 : -1;
  const scale = unit.cls === 'brute' ? 1.22 : 1;
  const spent = unit.side === 'player' && unit.acted && state.phase === 'player';

  // Ground ring: gold = selected, ember = hero, cinder = foe.
  const ringColor = state.selected === unit ? '#ffd94d'
    : unit.side === 'player' ? 'rgba(255,170,80,.95)' : 'rgba(255,84,112,.95)';
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = state.selected === unit ? 4 : 2.6;
  ctx.beginPath(); ctx.ellipse(cx, unit.py + TILE - 9, 24, 8.5, 0, 0, 7); ctx.stroke();
  if (state.ui.targets && state.ui.targets.has(unit.id)) {
    const pulse = 27 + Math.sin(time / 160) * 3.5;
    ctx.strokeStyle = '#ff3355'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.ellipse(cx, unit.py + TILE - 9, pulse, pulse * 0.36, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#ff3355';
    ctx.beginPath();
    ctx.moveTo(cx, unit.py - 2 + Math.sin(time / 160) * 2.5);
    ctx.lineTo(cx - 7, unit.py - 13 + Math.sin(time / 160) * 2.5);
    ctx.lineTo(cx + 7, unit.py - 13 + Math.sin(time / 160) * 2.5);
    ctx.closePath(); ctx.fill();
  }
  if (state.ui.healTargets && state.ui.healTargets.has(unit.id)) {
    ctx.strokeStyle = '#7ee08a'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.ellipse(cx, unit.py + TILE - 9, 28, 10, 0, 0, 7); ctx.stroke();
  }

  // Shadow + cloak body.
  ctx.fillStyle = 'rgba(0,0,0,.32)';
  ctx.beginPath(); ctx.ellipse(cx, unit.py + TILE - 9, 20 * scale, 7, 0, 0, 7); ctx.fill();
  ctx.save();
  if (spent) ctx.globalAlpha = 0.55;
  const bodyGrad = ctx.createLinearGradient(cx, cy - 22 * scale, cx, cy + 24 * scale);
  bodyGrad.addColorStop(0, unit.color);
  bodyGrad.addColorStop(0.45, unit.cloak);
  bodyGrad.addColorStop(1, '#241d2e');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(cx - 15 * scale, cy + 24 * scale);
  ctx.quadraticCurveTo(cx - 16 * scale, cy - 6 * scale, cx - 8 * scale, cy - 13 * scale);
  ctx.lineTo(cx + 8 * scale, cy - 13 * scale);
  ctx.quadraticCurveTo(cx + 16 * scale, cy - 6 * scale, cx + 15 * scale, cy + 24 * scale);
  ctx.quadraticCurveTo(cx, cy + 29 * scale, cx - 15 * scale, cy + 24 * scale);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 1.6; ctx.stroke();
  // Belt + chest emblem.
  ctx.fillStyle = 'rgba(20,14,8,.65)';
  ctx.fillRect(cx - 12 * scale, cy + 7 * scale, 24 * scale, 4.4 * scale);
  ctx.fillStyle = unit.side === 'player' ? '#ffd94d' : '#ff5470';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 7 * scale); ctx.lineTo(cx + 4.6 * scale, cy - 1 * scale);
  ctx.lineTo(cx, cy + 5 * scale); ctx.lineTo(cx - 4.6 * scale, cy - 1 * scale);
  ctx.closePath(); ctx.fill();
  // Head.
  ctx.fillStyle = unit.side === 'player' ? '#f2c79b' : '#c9a189';
  ctx.beginPath(); ctx.arc(cx, cy - 16 * scale, 8.6 * scale, 0, 7); ctx.fill();
  ctx.fillStyle = '#241d2e';
  ctx.beginPath(); ctx.arc(cx + facing * 3.4 * scale, cy - 16.5 * scale, 1.5 * scale, 0, 7); ctx.fill();
  drawClassGear(ctx, unit, cx, cy, scale, facing);
  ctx.restore();

  // Name plate.
  ctx.font = '700 11.5px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  const label = unit.name + (unit.stunned ? ' 💫' : unit.rooted ? ' 🌿' : '');
  const w = ctx.measureText(label).width + 10;
  ctx.fillStyle = 'rgba(14,11,22,.78)';
  rr(ctx, cx - w / 2, unit.py + 1, w, 15, 7); ctx.fill();
  ctx.fillStyle = unit.side === 'player' ? '#ffe6b0' : '#ffc2cd';
  ctx.fillText(label, cx, unit.py + 12.5);

  // HP bar with numbers.
  const bw = 46, bx = cx - bw / 2, by = unit.py + TILE - 21;
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(10,8,16,.85)';
  rr(ctx, bx - 1.5, by - 1.5, bw + 3, 10, 5); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#7ee08a' : frac > 0.25 ? '#ffb347' : '#ff5470';
  if (frac > 0) { rr(ctx, bx, by, bw * frac, 7, 3.5); ctx.fill(); }
  ctx.font = '700 9.5px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(`${unit.hp}/${unit.maxHp}`, cx, by + 7.5);
  // Action pips for heroes: move + action.
  if (unit.side === 'player' && state.phase === 'player') {
    for (let i = 0; i < 2; i++) {
      const ready = i === 0 ? unit.moveLeft > 0 : !unit.acted;
      ctx.fillStyle = ready ? '#57c7ff' : 'rgba(255,255,255,.22)';
      ctx.beginPath(); ctx.arc(cx - 7 + i * 14, by + 16, 3.6, 0, 7); ctx.fill();
    }
  }
}

export function drawBoard(ctx, state, time) {
  ctx.clearRect(0, 0, COLS * TILE, ROWS * TILE);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, state.map, x, y, time);
  }
  drawOverlays(ctx, state, time);
  const sorted = state.units.filter(u => u.alive).sort((a, b) => a.py - b.py);
  for (const unit of sorted) drawUnit(ctx, state, unit, time);

  // Floating combat text.
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    const age = (time - f.born) / 1300;
    if (age > 1) continue;
    ctx.globalAlpha = 1 - age * age;
    ctx.font = `900 ${f.size || 21}px "Trebuchet MS", sans-serif`;
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(10,8,16,.9)';
    const fy = f.y - age * 44;
    ctx.strokeText(f.text, f.x, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, fy);
  }
  ctx.globalAlpha = 1;

  // Soft vignette so the board sits in the page.
  const vg = ctx.createRadialGradient(
    COLS * TILE / 2, ROWS * TILE / 2, ROWS * TILE * 0.42,
    COLS * TILE / 2, ROWS * TILE / 2, COLS * TILE * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(8,6,14,.34)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
}

export { key };
