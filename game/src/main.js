// Lantern Wardens: browser controller. Input, HUD, enemy turns, missions.

import { CLASSES, MISSIONS, DIFFICULTIES, TERRAIN } from './data.js';
import {
  newBattle, activeUnit, reachableTiles, pathTo, moveUnit, targetsInRange,
  forecast, attack, guard, endTurn, unitAt, terrainAt, aliveUnits, scoreLine,
} from './engine.js';
import { planFoeTurn, chooseAttackTarget } from './ai.js';
import { drawBoard, queueChips, TILE, BOARD_W, BOARD_H } from './render.js';
import { playSound, setMuted, isMuted } from './sound.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
canvas.width = BOARD_W;
canvas.height = BOARD_H;

const el = (id) => document.getElementById(id);
const els = {
  mission: el('missionTitle'),
  brief: el('missionBrief'),
  objective: el('objective'),
  queue: el('queue'),
  unitCard: el('unitCard'),
  forecast: el('forecast'),
  log: el('log'),
  banner: el('banner'),
  score: el('score'),
  endBtn: el('endTurn'),
  guardBtn: el('guardBtn'),
  waitBtn: el('waitBtn'),
  nextBtn: el('nextMission'),
  restartBtn: el('restart'),
  missionSelect: el('missionSelect'),
  difficultySelect: el('difficultySelect'),
  soundBtn: el('soundBtn'),
  helpBtn: el('helpBtn'),
  help: el('help'),
};

let missionIndex = 0;
let difficultyKey = 'warden';
let state = null;
let view = { moveTiles: null, targets: null, hover: null, path: null, selectedId: null, floaters: [] };
let busy = false;
let demoMode = new URLSearchParams(location.search).get('demo');

function refreshOverlays() {
  const unit = activeUnit(state);
  view.moveTiles = null;
  view.targets = null;
  view.path = null;
  if (unit && unit.side === 'hero' && !unit.acted && !state.winner) {
    view.moveTiles = reachableTiles(state, unit);
    view.targets = targetsInRange(state, unit);
    view.selectedId = unit.id;
  }
  // Threat map: every tile a foe could hit next turn, faint red, so the
  // player plans around danger instead of discovering it the hard way.
  view.threatTiles = [];
  if (!state.winner) {
    const seen = new Set();
    for (const foe of aliveUnits(state, 'foe')) {
      const range = CLASSES[foe.cls].range;
      for (let dx = -range; dx <= range; dx++) {
        for (let dy = -range; dy <= range; dy++) {
          if (Math.abs(dx) + Math.abs(dy) > range) continue;
          const x = foe.x + dx;
          const y = foe.y + dy;
          const key = `${x},${y}`;
          if (x < 0 || y < 0 || x >= 12 || y >= 9 || seen.has(key)) continue;
          seen.add(key);
          view.threatTiles.push({ x, y });
        }
      }
    }
  }
}

function unitCardHtml(unit) {
  if (!unit) return '<p>No unit selected.</p>';
  const base = CLASSES[unit.cls];
  const terrain = terrainAt(state, unit.x, unit.y);
  const pct = Math.round((unit.hp / unit.maxHp) * 100);
  return `
    <div class="card-head"><span class="chip" style="background:${base.color}">${base.glyph}</span>
      <div><strong>${unit.name}</strong><small>${base.name} · ${base.role}</small></div>
      <span class="side ${unit.side}">${unit.side === 'hero' ? 'WARDEN' : 'FOE'}</span></div>
    <div class="hpbar"><i style="width:${pct}%"></i></div>
    <p class="stats">HP ${unit.hp}/${unit.maxHp} · Move ${base.move} · Range ${base.range} · Damage ${base.dmg} · Hit ${base.hit}% · Speed ${base.speed}</p>
    <p class="ability"><strong>${base.ability}.</strong> ${base.abilityText}</p>
    <p class="terrain">Standing on ${terrain.name}${terrain.cover ? ` · ${terrain.cover} cover` : ''}</p>`;
}

function renderHud(hoverUnit) {
  const mission = MISSIONS[missionIndex];
  els.mission.textContent = mission.title;
  els.brief.textContent = mission.brief;
  els.objective.textContent = `Objective: ${mission.objective}`;
  const score = scoreLine(state);
  els.score.textContent = `Round ${score.round} · Wardens ${score.heroes} · Foes ${score.foes} · Felled ${score.kills}`;
  els.queue.innerHTML = queueChips(state).map((chip) => `
    <span class="qchip ${chip.side}${chip.active ? ' active' : ''}" title="${chip.label} HP ${chip.hp}/${chip.maxHp}">
      <i style="background:${chip.color}"></i>${chip.label}<b>${chip.hp}</b></span>`).join('');
  const shown = hoverUnit || activeUnit(state);
  els.unitCard.innerHTML = unitCardHtml(shown);
  els.log.innerHTML = state.log.slice(0, 9).map((line) => `<li>${line}</li>`).join('');
  const unit = activeUnit(state);
  const heroTurn = unit && unit.side === 'hero' && !state.winner && !busy;
  els.endBtn.disabled = !heroTurn;
  els.guardBtn.disabled = !heroTurn || unit.acted;
  els.waitBtn.disabled = !heroTurn;
  els.nextBtn.hidden = !(state.winner === 'hero' && missionIndex < MISSIONS.length - 1);
  if (state.winner === 'hero') {
    els.banner.textContent = missionIndex === MISSIONS.length - 1
      ? 'Campaign complete. Every lantern still burns.'
      : 'Mission complete. Take the next road when ready.';
  } else if (state.winner === 'foe') {
    els.banner.textContent = 'Defeat. Restart and try a tighter formation.';
  } else if (unit) {
    els.banner.textContent = unit.side === 'hero'
      ? `${unit.name} to act. Blue tiles move, red rings attack, green rings mend.`
      : `${unit.name} is moving for the ash pack...`;
  }
}

function showForecast(attacker, defender) {
  if (!attacker || !defender || attacker.side !== 'hero') {
    els.forecast.innerHTML = '<p class="hint">Hover a ringed foe to preview damage and hit chance before you commit.</p>';
    return;
  }
  if (attacker.cls === 'cleric' && defender.side === 'hero') {
    els.forecast.innerHTML = `<p class="forecast-good">Mend ${defender.name}: heal ${Math.min(10, defender.maxHp - defender.hp)} HP. Click to cast.</p>`;
    return;
  }
  const shot = forecast(state, attacker, defender);
  const splash = attacker.cls === 'mage' ? ' Cinder Burst also splashes tiles beside the target.' : '';
  els.forecast.innerHTML = `
    <p class="${shot.kills ? 'forecast-kill' : 'forecast-good'}">
      ${attacker.name} → ${defender.name}: <strong>${shot.dmg} damage</strong> at <strong>${shot.hit}% hit</strong>
      ${shot.cover ? `· cover ${shot.cover} already counted` : ''}
      ${shot.guarded ? '· guard wall counted' : ''}
      ${shot.kills ? '· lethal' : ''}.${splash}</p>`;
}

function addFloaters(events) {
  const now = performance.now();
  for (const event of events) {
    if (event.type === 'hit') {
      view.floaters.push({ x: event.unit.x, y: event.unit.y, text: `-${event.amount}`, color: '#ffdf6b', born: now });
    } else if (event.type === 'miss') {
      view.floaters.push({ x: event.unit.x, y: event.unit.y, text: 'MISS', color: '#cfd8ff', born: now });
    } else if (event.type === 'heal') {
      view.floaters.push({ x: event.unit.x, y: event.unit.y, text: `+${event.amount}`, color: '#8aff9a', born: now });
    }
  }
  view.floaters = view.floaters.slice(-12);
}

function afterAction(events) {
  if (events) addFloaters(events);
  refreshOverlays();
  renderHud(null);
  showForecast(activeUnit(state), null);
  if (state.winner) playSound(state.winner === 'hero' ? 'win' : 'lose');
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runFoeTurns() {
  if (busy) return;
  busy = true;
  renderHud(null);
  while (!state.winner) {
    const unit = activeUnit(state);
    if (!unit || unit.side !== 'foe') break;
    await sleep(demoMode ? 60 : 420);
    const plan = planFoeTurn(state, unit);
    if (plan && (plan.moveTo.x !== unit.x || plan.moveTo.y !== unit.y)) {
      moveUnit(state, unit, plan.moveTo.x, plan.moveTo.y);
      playSound('move');
      refreshOverlays();
      renderHud(unit);
      await sleep(demoMode ? 60 : 360);
    }
    const target = chooseAttackTarget(state, unit);
    if (target) {
      const result = attack(state, unit, target);
      if (result.ok) {
        addFloaters(result.events);
        playSound(result.events.some((e) => e.type === 'hit') ? 'hit' : 'miss');
      }
    }
    endTurn(state);
    refreshOverlays();
    renderHud(null);
    await sleep(demoMode ? 40 : 220);
  }
  busy = false;
  afterAction(null);
}

function finishHeroTurn() {
  endTurn(state);
  afterAction(null);
  runFoeTurns();
}

function startMission(index, seed) {
  missionIndex = Math.max(0, Math.min(MISSIONS.length - 1, index));
  state = newBattle(missionIndex, difficultyKey, seed);
  view.floaters = [];
  busy = false;
  els.missionSelect.value = String(missionIndex);
  refreshOverlays();
  renderHud(null);
  showForecast(activeUnit(state), null);
}

function canvasTile(event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor(((event.clientX - rect.left) / rect.width) * BOARD_W / TILE);
  const y = Math.floor(((event.clientY - rect.top) / rect.height) * BOARD_H / TILE);
  if (x < 0 || y < 0 || x >= BOARD_W / TILE || y >= BOARD_H / TILE) return null;
  return { x, y };
}

canvas.addEventListener('mousemove', (event) => {
  const tile = canvasTile(event);
  view.hover = tile;
  const unit = activeUnit(state);
  if (!tile || !unit || unit.side !== 'hero' || busy) return;
  view.path = view.moveTiles && view.moveTiles.has(`${tile.x},${tile.y}`)
    ? pathTo(state, unit, tile.x, tile.y)
    : null;
  const hovered = unitAt(state, tile.x, tile.y);
  renderHud(hovered);
  showForecast(unit, hovered && view.targets && view.targets.some((t) => t.id === hovered.id) ? hovered : null);
});

canvas.addEventListener('click', (event) => {
  if (busy || state.winner) return;
  const tile = canvasTile(event);
  const unit = activeUnit(state);
  if (!tile || !unit || unit.side !== 'hero') return;
  const clicked = unitAt(state, tile.x, tile.y);
  if (clicked && view.targets && view.targets.some((t) => t.id === clicked.id)) {
    const result = attack(state, unit, clicked);
    if (result.ok) {
      playSound(clicked.side === 'hero' ? 'heal' : result.events.some((e) => e.type === 'hit') ? 'hit' : 'miss');
      afterAction(result.events);
      if (!state.winner) setTimeout(finishHeroTurn, demoMode ? 80 : 520);
    }
    return;
  }
  if (view.moveTiles && view.moveTiles.has(`${tile.x},${tile.y}`)) {
    const result = moveUnit(state, unit, tile.x, tile.y);
    if (result.ok) {
      playSound('move');
      afterAction(null);
    }
    return;
  }
  if (clicked) {
    view.selectedId = clicked.id;
    renderHud(clicked);
    playSound('select');
  }
});

els.endBtn.addEventListener('click', () => {
  if (!busy && !state.winner) finishHeroTurn();
});
els.guardBtn.addEventListener('click', () => {
  const unit = activeUnit(state);
  if (!busy && unit && guard(state, unit).ok) {
    playSound('guard');
    afterAction(null);
    setTimeout(finishHeroTurn, demoMode ? 60 : 380);
  }
});
els.waitBtn.addEventListener('click', () => {
  if (!busy && !state.winner) finishHeroTurn();
});
els.restartBtn.addEventListener('click', () => startMission(missionIndex));
els.nextBtn.addEventListener('click', () => startMission(missionIndex + 1));
els.missionSelect.addEventListener('change', () => startMission(Number(els.missionSelect.value)));
els.difficultySelect.addEventListener('change', () => {
  difficultyKey = els.difficultySelect.value;
  startMission(missionIndex);
});
els.soundBtn.addEventListener('click', () => {
  setMuted(!isMuted());
  els.soundBtn.textContent = isMuted() ? 'Sound off' : 'Sound on';
});
els.helpBtn.addEventListener('click', () => {
  els.help.hidden = !els.help.hidden;
});

window.addEventListener('keydown', (event) => {
  if (busy) return;
  const key = event.key.toLowerCase();
  if (key === 'e' || key === 'enter' || key === ' ') {
    event.preventDefault();
    if (!state.winner) finishHeroTurn();
  } else if (key === 'g') els.guardBtn.click();
  else if (key === 'r') startMission(missionIndex);
  else if (key === 'h') els.help.hidden = !els.help.hidden;
  else if (['1', '2', '3'].includes(key)) startMission(Number(key) - 1);
});

function frame(time) {
  drawBoard(ctx, state, view, time);
  requestAnimationFrame(frame);
}

// Demo scenes pose the real game for screenshots: same code, same rules,
// just a few scripted moves so every system shows at once.
function poseDemo(kind) {
  if (kind === 'battle') {
    startMission(0, 424242);
    const lancer = aliveUnits(state, 'hero').find((u) => u.cls === 'lancer');
    const archer = aliveUnits(state, 'hero').find((u) => u.cls === 'archer');
    if (lancer) { lancer.x = 5; lancer.y = 4; lancer.moved = 4; }
    if (archer) { archer.x = 3; archer.y = 2; }
    const husk = aliveUnits(state, 'foe')[0];
    if (husk) husk.hp = 17;
    state.activeId = lancer ? lancer.id : state.activeId;
    state.phase = 'hero';
    view.hover = { x: 8, y: 4 };
    refreshOverlays();
    view.path = pathTo(state, lancer, 7, 4);
    renderHud(husk);
    showForecast(lancer, husk);
  } else if (kind === 'ruins') {
    difficultyKey = 'warden';
    startMission(1, 777001);
    const mage = aliveUnits(state, 'hero').find((u) => u.cls === 'mage');
    if (mage) { mage.x = 6; mage.y = 4; }
    state.activeId = mage ? mage.id : state.activeId;
    state.phase = 'hero';
    refreshOverlays();
    const foe = aliveUnits(state, 'foe').find((u) => u.cls === 'husk');
    renderHud(foe);
    showForecast(mage, foe);
  } else if (kind === 'victory') {
    startMission(2, 909090);
    for (const foe of aliveUnits(state, 'foe')) foe.hp = 0;
    state.kills = 6;
    state.round = 7;
    state.winner = 'hero';
    state.phase = 'over';
    state.activeId = null;
    refreshOverlays();
    renderHud(null);
  } else {
    startMission(0, 20261214);
  }
}

els.missionSelect.innerHTML = MISSIONS.map(
  (mission, i) => `<option value="${i}">${mission.title}</option>`,
).join('');
els.difficultySelect.innerHTML = Object.entries(DIFFICULTIES).map(
  ([key, diff]) => `<option value="${key}">${diff.name} · ${diff.label}</option>`,
).join('');
els.difficultySelect.value = difficultyKey;

poseDemo(demoMode);
requestAnimationFrame(frame);

// Small handle for automated playtests. Read-only state plus the same
// actions a player can take, so a test can prove the game really plays.
window.__lantern = {
  get state() { return state; },
  startMission,
  finishHeroTurn,
  terrainName: (x, y) => TERRAIN[state.map[y][x]].name,
};
