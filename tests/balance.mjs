// Balance probe: greedy hero bot vs the real enemy AI, many seeds.
// Run: node tests/balance.mjs
import {
  newBattle, activeUnit, reachableTiles, moveUnit, targetsInRange,
  attack, endTurn, aliveUnits, checkWinner, forecast,
} from '../game/src/engine.js';
import { planFoeTurn, chooseAttackTarget } from '../game/src/ai.js';

function heroAct(state, unit) {
  const foes = aliveUnits(state, 'foe');
  if (unit.cls === 'cleric') {
    const hurt = aliveUnits(state, 'hero').filter((a) => a.hp < a.maxHp - 6);
    const mendable = targetsInRange(state, unit).filter((t) => t.side === 'hero' && hurt.includes(t));
    if (mendable.length > 0) { attack(state, unit, mendable[0]); return; }
  }
  let targets = targetsInRange(state, unit).filter((t) => t.side === 'foe');
  if (targets.length === 0) {
    const tiles = [...reachableTiles(state, unit).values()];
    tiles.sort((a, b) => {
      const da = Math.min(...foes.map((f) => Math.abs(f.x - a.x) + Math.abs(f.y - a.y)));
      const db = Math.min(...foes.map((f) => Math.abs(f.x - b.x) + Math.abs(f.y - b.y)));
      return da - db;
    });
    // Prefer a tile that also puts a foe in range.
    const firing = tiles.find((tile) =>
      foes.some((f) => Math.abs(f.x - tile.x) + Math.abs(f.y - tile.y) <= 4));
    const dest = firing || tiles[0];
    if (dest) moveUnit(state, unit, dest.x, dest.y);
    targets = targetsInRange(state, unit).filter((t) => t.side === 'foe');
  }
  if (targets.length > 0) {
    targets.sort((a, b) => forecast(state, unit, b).dmg - forecast(state, unit, a).dmg || a.hp - b.hp);
    attack(state, unit, targets[0]);
  }
}

function simulate(mission, difficulty, seed) {
  const state = newBattle(mission, difficulty, seed);
  let steps = 0;
  while (!state.winner && steps < 800) {
    steps += 1;
    const unit = activeUnit(state);
    if (!unit) break;
    if (unit.side === 'foe') {
      const plan = planFoeTurn(state, unit);
      if (plan && (plan.moveTo.x !== unit.x || plan.moveTo.y !== unit.y)) {
        moveUnit(state, unit, plan.moveTo.x, plan.moveTo.y);
      }
      const target = chooseAttackTarget(state, unit);
      if (target) attack(state, unit, target);
    } else {
      heroAct(state, unit);
    }
    endTurn(state);
    checkWinner(state);
  }
  return state;
}

for (const mission of [0, 1, 2]) {
  for (const difficulty of ['story', 'warden', 'nightmare']) {
    let wins = 0;
    let rounds = 0;
    const games = 24;
    for (let seed = 1; seed <= games; seed++) {
      const state = simulate(mission, difficulty, seed * 7919 + mission * 131);
      if (state.winner === 'hero') wins += 1;
      rounds += state.round;
    }
    console.log(`mission ${mission + 1} ${difficulty}: hero wins ${wins}/${games}, avg rounds ${(rounds / games).toFixed(1)}`);
  }
}
