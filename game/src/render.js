// Lantern Wardens: canvas rendering. Terrain, overlays, unit silhouettes,
// floating combat text and the turn-order ribbon all draw here.

import { COLS, ROWS, TERRAIN, CLASSES } from './data.js';
import { aliveUnits, turnOrder } from './engine.js';

export const TILE = 64;
export const BOARD_W = COLS * TILE;
export const BOARD_H = ROWS * TILE;

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (n & 255) + amount));
  return `rgb(${r},${g},${b})`;
}

function drawTerrain(ctx, state, time) {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const code = state.map[y][x];
      const terrain = TERRAIN[code];
      const px = x * TILE;
      const py = y * TILE;
      const checker = (x + y) % 2 === 0 ? 0 : -9;
      ctx.fillStyle = shade(terrain.tint, checker);
      ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = 'rgba(10,14,10,0.35)';
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
      if (code === 'f') drawPines(ctx, px, py);
      if (code === 'h') drawHill(ctx, px, py);
      if (code === 'r') drawRuin(ctx, px, py);
      if (code === 'w') drawRiver(ctx, px, py, time);
      if (code === 'b') drawBridge(ctx, px, py);
      if (code === 's') drawShrine(ctx, px, py, time);
      if (code === '.') drawGrass(ctx, px, py, x * 7 + y * 13);
    }
  }
}

function drawPines(ctx, px, py) {
  ctx.fillStyle = '#173d22';
  for (const [ox, oy, s] of [[18, 40, 26], [42, 34, 32], [30, 48, 20]]) {
    ctx.beginPath();
    ctx.moveTo(px + ox, py + oy - s);
    ctx.lineTo(px + ox - s * 0.42, py + oy);
    ctx.lineTo(px + ox + s * 0.42, py + oy);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#4a3520';
  ctx.fillRect(px + 28, py + 46, 7, 10);
}

function drawHill(ctx, px, py) {
  ctx.strokeStyle = 'rgba(60,48,24,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(px + 8, py + 48);
  ctx.lineTo(px + 32, py + 20);
  ctx.lineTo(px + 56, py + 48);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(px + 20, py + 48);
  ctx.lineTo(px + 32, py + 32);
  ctx.lineTo(px + 44, py + 48);
  ctx.stroke();
  ctx.lineWidth = 1;
}

function drawRuin(ctx, px, py) {
  ctx.fillStyle = '#45424e';
  ctx.fillRect(px + 8, py + 14, 48, 40);
  ctx.fillStyle = '#6a6675';
  ctx.fillRect(px + 8, py + 14, 48, 8);
  ctx.fillRect(px + 14, py + 30, 12, 8);
  ctx.fillRect(px + 36, py + 42, 14, 8);
  ctx.fillStyle = '#2e2c36';
  ctx.fillRect(px + 28, py + 34, 9, 20);
}

function drawRiver(ctx, px, py, time) {
  ctx.strokeStyle = 'rgba(190,230,255,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const yy = py + 14 + i * 18;
    const wave = Math.sin(time / 500 + i * 2 + px / 40) * 3;
    ctx.beginPath();
    ctx.moveTo(px + 6, yy + wave);
    ctx.quadraticCurveTo(px + 32, yy - 6 + wave, px + 58, yy + wave);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
}

function drawBridge(ctx, px, py) {
  ctx.fillStyle = '#2e5f7a';
  ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = '#9a764e';
  ctx.fillRect(px, py + 10, TILE, 44);
  ctx.strokeStyle = '#6e5233';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(px + 6 + i * 13, py + 10);
    ctx.lineTo(px + 6 + i * 13, py + 54);
    ctx.stroke();
  }
  ctx.fillStyle = '#7c5c39';
  ctx.fillRect(px, py + 8, TILE, 5);
  ctx.fillRect(px, py + 51, TILE, 5);
}

function drawShrine(ctx, px, py, time) {
  const glow = 0.55 + Math.sin(time / 420) * 0.2;
  ctx.fillStyle = `rgba(255,214,120,${glow})`;
  ctx.beginPath();
  ctx.arc(px + 32, py + 32, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✦', px + 32, py + 33);
}

function drawGrass(ctx, px, py, seed) {
  ctx.strokeStyle = 'rgba(20,46,20,0.5)';
  for (let i = 0; i < 4; i++) {
    const gx = px + 10 + ((seed * (i + 3)) % 44);
    const gy = py + 44 + ((seed + i * 7) % 14);
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + 3, gy - 9);
    ctx.stroke();
  }
}

function drawOverlays(ctx, view) {
  if (view.threatTiles) {
    ctx.fillStyle = 'rgba(255,70,70,0.10)';
    for (const tile of view.threatTiles) {
      ctx.fillRect(tile.x * TILE + 1, tile.y * TILE + 1, TILE - 2, TILE - 2);
    }
  }
  if (view.moveTiles) {
    for (const node of view.moveTiles.values()) {
      ctx.fillStyle = 'rgba(110,195,255,0.20)';
      ctx.fillRect(node.x * TILE + 3, node.y * TILE + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = 'rgba(190,230,255,0.8)';
      ctx.strokeRect(node.x * TILE + 3.5, node.y * TILE + 3.5, TILE - 7, TILE - 7);
    }
  }
  if (view.targets) {
    for (const target of view.targets) {
      ctx.strokeStyle = target.side === 'foe' ? '#ff5c5c' : '#8aff9a';
      ctx.lineWidth = 3;
      ctx.strokeRect(target.x * TILE + 4, target.y * TILE + 4, TILE - 8, TILE - 8);
      ctx.lineWidth = 1;
    }
  }
  if (view.hover) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.strokeRect(view.hover.x * TILE + 1, view.hover.y * TILE + 1, TILE - 2, TILE - 2);
    ctx.lineWidth = 1;
  }
  if (view.path && view.path.length > 1) {
    ctx.strokeStyle = 'rgba(255,240,180,0.95)';
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    view.path.forEach((step, i) => {
      const cx = step.x * TILE + TILE / 2;
      const cy = step.y * TILE + TILE / 2;
      if (i === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
  }
}

function drawSilhouette(ctx, unit, cx, cy) {
  const base = CLASSES[unit.cls];
  ctx.fillStyle = base.color;
  ctx.strokeStyle = 'rgba(12,12,18,0.85)';
  ctx.lineWidth = 2;
  const body = (points) => {
    ctx.beginPath();
    points.forEach(([dx, dy], i) => {
      if (i === 0) ctx.moveTo(cx + dx, cy + dy);
      else ctx.lineTo(cx + dx, cy + dy);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  if (unit.cls === 'warden') body([[-15, 16], [-15, -8], [0, -20], [15, -8], [15, 16], [0, 22]]);
  else if (unit.cls === 'archer') body([[0, -22], [13, 14], [4, 14], [4, 20], [-4, 20], [-4, 14], [-13, 14]]);
  else if (unit.cls === 'mage') body([[0, -24], [16, 18], [-16, 18]]);
  else if (unit.cls === 'cleric') body([[-11, -14], [11, -14], [14, 18], [-14, 18]]);
  else if (unit.cls === 'lancer') body([[16, -18], [6, 4], [14, 18], [-12, 18], [-6, -2], [-16, -10]]);
  else if (unit.cls === 'golem') body([[-19, 18], [-19, -14], [-8, -22], [10, -22], [19, -10], [19, 18]]);
  else if (unit.cls === 'wraith') body([[0, -24], [14, -6], [9, 18], [3, 10], [-3, 20], [-9, 10], [-14, -6]]);
  else if (unit.cls === 'spitter') body([[-14, 16], [-10, -10], [8, -18], [16, -2], [12, 16]]);
  else body([[-14, 16], [-16, -6], [-6, -18], [10, -16], [16, 0], [12, 16]]);

  // Weapon / emblem marks keep classes readable at a glance.
  ctx.strokeStyle = '#1c1c26';
  ctx.fillStyle = '#1c1c26';
  ctx.lineWidth = 3;
  if (unit.cls === 'archer') {
    ctx.beginPath();
    ctx.arc(cx + 12, cy - 2, 13, -1.2, 1.2);
    ctx.stroke();
  } else if (unit.cls === 'lancer') {
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy + 16);
    ctx.lineTo(cx + 20, cy - 22);
    ctx.stroke();
  } else if (unit.cls === 'mage') {
    ctx.beginPath();
    ctx.arc(cx, cy - 26, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (unit.cls === 'cleric') {
    ctx.fillRect(cx - 2, cy - 10, 4, 18);
    ctx.fillRect(cx - 8, cy - 4, 16, 4);
  } else if (unit.cls === 'warden') {
    ctx.strokeRect(cx - 7, cy - 8, 14, 20);
  }
  ctx.lineWidth = 1;
}

function drawUnit(ctx, state, unit, view, time) {
  const cx = unit.x * TILE + TILE / 2;
  const cy = unit.y * TILE + TILE / 2 + 2;
  const isActive = state.activeId === unit.id;
  const bob = isActive ? Math.sin(time / 260) * 2.5 : 0;

  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 22, 19, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isActive) {
    ctx.strokeStyle = unit.side === 'hero' ? '#ffe27a' : '#ff7a7a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 27 + Math.sin(time / 300) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  if (view.selectedId === unit.id) {
    ctx.strokeStyle = '#ffffff';
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(unit.x * TILE + 2, unit.y * TILE + 2, TILE - 4, TILE - 4);
    ctx.setLineDash([]);
  }

  drawSilhouette(ctx, unit, cx, cy + bob);

  // Side banner + class letter.
  ctx.fillStyle = unit.side === 'hero' ? '#2456a6' : '#8a2432';
  ctx.fillRect(cx - 11, cy - 34 + bob, 22, 13);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(CLASSES[unit.cls].glyph, cx, cy - 27 + bob);

  // Health bar.
  const w = 44;
  const ratio = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(cx - w / 2, cy + 24, w, 7);
  ctx.fillStyle = ratio > 0.5 ? '#69d66f' : ratio > 0.25 ? '#f2c14e' : '#ff5c5c';
  ctx.fillRect(cx - w / 2 + 1, cy + 25, (w - 2) * ratio, 5);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.fillText(`${unit.hp}`, cx, cy + 28);

  if (unit.guarding) {
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('🛡', cx + 20, cy - 18);
  }
}

function drawFloaters(ctx, floaters, time) {
  for (const floater of floaters) {
    const age = time - floater.born;
    if (age < 0 || age > 1300) continue;
    const lift = age / 26;
    ctx.globalAlpha = 1 - age / 1300;
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    const x = floater.x * TILE + TILE / 2;
    const y = floater.y * TILE + 16 - lift;
    ctx.strokeText(floater.text, x, y);
    ctx.fillStyle = floater.color;
    ctx.fillText(floater.text, x, y);
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1;
  }
}

export function drawBoard(ctx, state, view, time) {
  ctx.clearRect(0, 0, BOARD_W, BOARD_H);
  drawTerrain(ctx, state, time);
  drawOverlays(ctx, view);
  const units = aliveUnits(state).slice().sort((a, b) => a.y - b.y);
  for (const unit of units) drawUnit(ctx, state, unit, view, time);
  drawFloaters(ctx, view.floaters || [], time);
  if (state.winner) drawEndBanner(ctx, state);
}

function drawEndBanner(ctx, state) {
  ctx.fillStyle = 'rgba(8,10,16,0.62)';
  ctx.fillRect(0, 0, BOARD_W, BOARD_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = state.winner === 'hero' ? '#ffe27a' : '#ff8a8a';
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText(state.winner === 'hero' ? 'VICTORY' : 'DEFEAT', BOARD_W / 2, BOARD_H / 2 - 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px system-ui, sans-serif';
  const line = state.winner === 'hero'
    ? `Cleared in ${state.round} rounds · ${state.kills} foes felled`
    : 'The lanterns gutter out. Try another formation.';
  ctx.fillText(line, BOARD_W / 2, BOARD_H / 2 + 24);
}

export function queueChips(state) {
  const order = turnOrder(state);
  const activeIndex = order.findIndex((u) => u.id === state.activeId);
  const rotated = activeIndex >= 0
    ? order.slice(activeIndex).concat(order.slice(0, activeIndex))
    : order;
  return rotated.map((unit) => ({
    id: unit.id,
    label: `${CLASSES[unit.cls].glyph} ${unit.name}`,
    side: unit.side,
    active: unit.id === state.activeId,
    hp: unit.hp,
    maxHp: unit.maxHp,
    color: CLASSES[unit.cls].color,
  }));
}
