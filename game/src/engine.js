// Lantern Wardens: pure tactics engine. No DOM in here, so tests can drive it.

import { COLS, ROWS, TERRAIN, CLASSES, MISSIONS, DIFFICULTIES } from './data.js';

let nextId = 1;

export function makeRng(seed) {
  let state = (seed >>> 0) || 123456789;
  return function rng() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) % 100000) / 100000;
  };
}

export function tileAt(state, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return state.map[y][x];
}

export function terrainAt(state, x, y) {
  const code = tileAt(state, x, y);
  return code ? TERRAIN[code] : null;
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

export function aliveUnits(state, side) {
  return state.units.filter((u) => u.hp > 0 && (!side || u.side === side));
}

function buildUnit(spec, side, difficulty) {
  const base = CLASSES[spec.cls];
  const hpScale = side === 'foe' ? difficulty.foeHp : 1;
  const maxHp = Math.max(1, Math.round(base.hp * hpScale));
  return {
    id: nextId++,
    cls: spec.cls,
    name: spec.name,
    side,
    x: spec.x,
    y: spec.y,
    hp: maxHp,
    maxHp,
    moved: 0,
    acted: false,
    guarding: false,
  };
}

export function newBattle(missionIndex, difficultyKey, seed) {
  const mission = MISSIONS[missionIndex];
  const difficulty = DIFFICULTIES[difficultyKey] || DIFFICULTIES.warden;
  const state = {
    missionIndex,
    mission,
    difficultyKey,
    difficulty,
    map: mission.map.map((row) => row.split('')),
    units: [],
    round: 1,
    queue: [],
    activeId: null,
    phase: 'hero',
    winner: null,
    log: [],
    rng: makeRng(seed ?? (Date.now() % 1000000000)),
    kills: 0,
    shots: 0,
    hits: 0,
  };
  for (const spec of mission.heroes) state.units.push(buildUnit(spec, 'hero', difficulty));
  for (const spec of mission.foes) state.units.push(buildUnit(spec, 'foe', difficulty));
  startRound(state);
  pushLog(state, `${mission.title}. ${mission.objective}`);
  return state;
}

export function pushLog(state, text) {
  state.log.unshift(text);
  if (state.log.length > 40) state.log.length = 40;
}

export function turnOrder(state) {
  return aliveUnits(state)
    .slice()
    .sort((a, b) => CLASSES[b.cls].speed - CLASSES[a.cls].speed || a.id - b.id);
}

export function startRound(state) {
  for (const unit of state.units) {
    unit.moved = 0;
    unit.acted = false;
    unit.guarding = false;
  }
  state.queue = turnOrder(state).map((u) => u.id);
  advanceTurn(state);
}

export function activeUnit(state) {
  return state.units.find((u) => u.id === state.activeId && u.hp > 0) || null;
}

export function advanceTurn(state) {
  checkWinner(state);
  if (state.winner) {
    state.activeId = null;
    state.phase = 'over';
    return;
  }
  while (state.queue.length > 0) {
    const id = state.queue.shift();
    const unit = state.units.find((u) => u.id === id);
    if (unit && unit.hp > 0) {
      state.activeId = id;
      state.phase = unit.side === 'hero' ? 'hero' : 'foe';
      return;
    }
  }
  state.round += 1;
  pushLog(state, `Round ${state.round} begins.`);
  startRound(state);
}

export function checkWinner(state) {
  if (state.winner) return state.winner;
  if (aliveUnits(state, 'foe').length === 0) state.winner = 'hero';
  else if (aliveUnits(state, 'hero').length === 0) state.winner = 'foe';
  if (state.winner === 'hero') pushLog(state, 'Victory. The lanterns still burn.');
  if (state.winner === 'foe') pushLog(state, 'Defeat. The ash takes the field.');
  return state.winner;
}

export function distance(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

// Dijkstra over terrain costs. Occupied tiles block passage and landing.
export function reachableTiles(state, unit) {
  const budget = CLASSES[unit.cls].move;
  const best = new Map();
  const key = (x, y) => `${x},${y}`;
  best.set(key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, from: null });
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length > 0) {
    frontier.sort((a, b) => a.cost - b.cost);
    const current = frontier.shift();
    const known = best.get(key(current.x, current.y));
    if (!known || current.cost > known.cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = current.x + dx;
      const y = current.y + dy;
      const terrain = terrainAt(state, x, y);
      if (!terrain || terrain.move > 20) continue;
      const blocker = unitAt(state, x, y);
      if (blocker && blocker.id !== unit.id) continue;
      const cost = current.cost + terrain.move;
      if (cost > budget) continue;
      const old = best.get(key(x, y));
      if (!old || cost < old.cost) {
        best.set(key(x, y), { x, y, cost, from: key(current.x, current.y) });
        frontier.push({ x, y, cost });
      }
    }
  }
  best.delete(key(unit.x, unit.y));
  return best;
}

export function pathTo(state, unit, x, y) {
  const tiles = reachableTiles(state, unit);
  const key = (a, b) => `${a},${b}`;
  if (!tiles.has(key(x, y))) return null;
  const path = [];
  let cursor = key(x, y);
  const withStart = new Map(tiles);
  withStart.set(key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, from: null });
  while (cursor) {
    const node = withStart.get(cursor);
    path.unshift({ x: node.x, y: node.y });
    cursor = node.from;
  }
  return path;
}

export function moveUnit(state, unit, x, y) {
  if (unit.acted || state.activeId !== unit.id) return { ok: false, why: 'not your turn' };
  const tiles = reachableTiles(state, unit);
  const node = tiles.get(`${x},${y}`);
  if (!node) return { ok: false, why: 'out of reach' };
  const steps = Math.abs(x - unit.x) + Math.abs(y - unit.y);
  unit.x = x;
  unit.y = y;
  unit.moved = Math.max(unit.moved, steps);
  pushLog(state, `${unit.name} moves to ${terrainAt(state, x, y).name.toLowerCase()}.`);
  return { ok: true, cost: node.cost };
}

export function targetsInRange(state, unit, fromX = unit.x, fromY = unit.y) {
  const range = CLASSES[unit.cls].range;
  return aliveUnits(state).filter((other) => {
    if (other.id === unit.id) return false;
    const d = Math.abs(other.x - fromX) + Math.abs(other.y - fromY);
    if (d > range || d === 0) return false;
    if (unit.cls === 'cleric') return true;
    return other.side !== unit.side;
  });
}

export function forecast(state, attacker, defender) {
  const base = CLASSES[attacker.cls];
  const cover = terrainAt(state, defender.x, defender.y)?.cover || 0;
  const onHill = tileAt(state, attacker.x, attacker.y) === 'h';
  let hit = base.hit - cover;
  let dmg = base.dmg;
  if (attacker.cls === 'archer' && onHill) {
    hit += 10;
    dmg += 2;
  }
  if (attacker.cls === 'lancer') dmg += Math.min(5, attacker.moved);
  if (attacker.side === 'foe') dmg = Math.round(dmg * state.difficulty.foeDmg);
  const guarded = aliveUnits(state, defender.side).some(
    (ally) => ally.cls === 'warden' && ally.id !== defender.id && distance(ally, defender) === 1,
  );
  if (guarded) dmg = Math.max(1, dmg - 3);
  if (defender.guarding) dmg = Math.max(1, Math.ceil(dmg / 2));
  hit = Math.max(5, Math.min(98, hit));
  return { hit, dmg, cover, guarded, kills: dmg >= defender.hp };
}

function applyDamage(state, attacker, defender, amount) {
  defender.hp = Math.max(0, defender.hp - amount);
  if (defender.hp === 0) {
    pushLog(state, `${defender.name} falls.`);
    if (attacker.side === 'hero' && defender.side === 'foe') state.kills += 1;
  }
  return defender.hp === 0;
}

export function attack(state, attacker, defender) {
  if (attacker.acted || state.activeId !== attacker.id) return { ok: false, why: 'not your turn' };
  const inRange = targetsInRange(state, attacker).some((t) => t.id === defender.id);
  if (!inRange) return { ok: false, why: 'out of range' };
  attacker.acted = true;
  const events = [];

  if (attacker.cls === 'cleric' && defender.side === attacker.side) {
    const healed = Math.min(10, defender.maxHp - defender.hp);
    defender.hp += healed;
    pushLog(state, `${attacker.name} mends ${defender.name} for ${healed}.`);
    events.push({ type: 'heal', unit: defender, amount: healed });
    checkWinner(state);
    return { ok: true, events };
  }

  const victims = [defender];
  if (attacker.cls === 'mage') {
    for (const other of aliveUnits(state, defender.side)) {
      if (other.id !== defender.id && distance(other, defender) === 1) victims.push(other);
    }
  }

  for (const victim of victims) {
    const shot = forecast(state, attacker, victim);
    state.shots += 1;
    const roll = Math.floor(state.rng() * 100) + 1;
    if (roll <= shot.hit) {
      state.hits += 1;
      const died = applyDamage(state, attacker, victim, shot.dmg);
      pushLog(state, `${attacker.name} hits ${victim.name} for ${shot.dmg}${died ? ' and drops them' : ''}.`);
      events.push({ type: 'hit', unit: victim, amount: shot.dmg, died });
    } else {
      const reason = shot.cover > 0 ? `cover ${shot.cover} turned the blow` : 'the blow went wide';
      pushLog(state, `${attacker.name} misses ${victim.name}: ${reason} (needed ${shot.hit}, rolled ${roll}).`);
      events.push({ type: 'miss', unit: victim, amount: 0, roll, needed: shot.hit });
    }
  }
  // Melee counterattack: a surviving defender in range strikes back at
  // half damage. Ranged and area attacks never draw one, which is the
  // whole reason to open with arrows and fire before charging in.
  const melee = CLASSES[attacker.cls].range === 1;
  if (melee && defender.hp > 0 && attacker.hp > 0 && distance(attacker, defender) <= CLASSES[defender.cls].range) {
    const back = forecast(state, defender, attacker);
    const counterDmg = Math.max(1, Math.ceil(back.dmg / 2));
    const roll = Math.floor(state.rng() * 100) + 1;
    if (roll <= back.hit) {
      const died = applyDamage(state, defender, attacker, counterDmg);
      pushLog(state, `${defender.name} counterattacks ${attacker.name} for ${counterDmg}${died ? ' and drops them' : ''}.`);
      events.push({ type: 'hit', unit: attacker, amount: counterDmg, died, counter: true });
    } else {
      pushLog(state, `${defender.name} counterattack misses ${attacker.name}.`);
      events.push({ type: 'miss', unit: attacker, amount: 0, counter: true });
    }
  }
  checkWinner(state);
  return { ok: true, events };
}

export function guard(state, unit) {
  if (unit.acted || state.activeId !== unit.id) return { ok: false };
  unit.acted = true;
  unit.guarding = true;
  pushLog(state, `${unit.name} guards. Incoming damage halved until next round.`);
  return { ok: true };
}

export function waitTurn(state, unit) {
  if (state.activeId !== unit.id) return { ok: false };
  unit.acted = true;
  pushLog(state, `${unit.name} waits.`);
  return { ok: true };
}

export function endTurn(state) {
  const unit = activeUnit(state);
  if (unit && !unit.acted) unit.acted = true;
  advanceTurn(state);
  return activeUnit(state);
}

export function scoreLine(state) {
  const heroes = aliveUnits(state, 'hero').length;
  const foes = aliveUnits(state, 'foe').length;
  return { heroes, foes, round: state.round, kills: state.kills };
}
