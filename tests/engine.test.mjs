// Engine tests for Lantern Wardens. Run: node tests/engine.test.mjs
import assert from 'node:assert/strict';
import {
  newBattle, activeUnit, reachableTiles, moveUnit, targetsInRange,
  forecast, attack, guard, endTurn, aliveUnits, turnOrder, checkWinner,
} from '../game/src/engine.js';
import { planFoeTurn, chooseAttackTarget } from '../game/src/ai.js';
import { MISSIONS } from '../game/src/data.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`ok - ${name}`);
}

test('every mission map is 12x9 with units on passable tiles', () => {
  for (let i = 0; i < MISSIONS.length; i++) {
    const state = newBattle(i, 'warden', 1234);
    assert.equal(state.map.length, 9);
    for (const row of state.map) assert.equal(row.length, 12);
    for (const unit of state.units) {
      const code = state.map[unit.y][unit.x];
      assert.ok(code !== 'w' && code !== 'r', `${unit.name} stands on ${code}`);
    }
  }
});

test('turn order is fastest first and active unit leads', () => {
  const state = newBattle(1, 'warden', 99);
  const order = turnOrder(state);
  assert.equal(order[0].cls, 'wraith');
  assert.equal(activeUnit(state).id, order[0].id);
});

test('reachable tiles respect terrain cost and blockers', () => {
  const state = newBattle(0, 'warden', 7);
  const warden = aliveUnits(state, 'hero').find((u) => u.cls === 'warden');
  state.activeId = warden.id;
  const tiles = reachableTiles(state, warden);
  assert.ok(tiles.size > 8);
  assert.ok(!tiles.has('6,4'), 'river is not reachable');
  assert.ok(!tiles.has('0,6'), 'occupied tile is not reachable');
});

test('move then attack with forecast, cover counted', () => {
  const state = newBattle(0, 'warden', 424242);
  const lancer = aliveUnits(state, 'hero').find((u) => u.cls === 'lancer');
  const husk = aliveUnits(state, 'foe')[0];
  lancer.x = 7; lancer.y = 4; lancer.moved = 4;
  husk.x = 8; husk.y = 4;
  state.activeId = lancer.id;
  const shot = forecast(state, lancer, husk);
  assert.equal(shot.dmg, 12, 'charge bonus +4');
  const before = husk.hp;
  const result = attack(state, lancer, husk);
  assert.ok(result.ok);
  assert.ok(husk.hp === before || husk.hp === before - shot.dmg);
});

test('mage splash hits neighbours, cleric mends allies', () => {
  const state = newBattle(1, 'warden', 555);
  const mage = aliveUnits(state, 'hero').find((u) => u.cls === 'mage');
  const foes = aliveUnits(state, 'foe');
  mage.x = 5; mage.y = 4;
  foes[0].x = 7; foes[0].y = 4;
  foes[1].x = 7; foes[1].y = 5;
  state.activeId = mage.id;
  const result = attack(state, mage, foes[0]);
  assert.ok(result.ok);
  assert.equal(result.events.length, 2, 'splash produced two events');

  const state2 = newBattle(0, 'warden', 556);
  const cleric = aliveUnits(state2, 'hero').find((u) => u.cls === 'cleric');
  const warden = aliveUnits(state2, 'hero').find((u) => u.cls === 'warden');
  warden.hp = 10;
  cleric.x = warden.x; cleric.y = warden.y + 1;
  state2.activeId = cleric.id;
  const mend = attack(state2, cleric, warden);
  assert.ok(mend.ok);
  assert.equal(warden.hp, 20);
});

test('guard halves damage and warden aura subtracts 3', () => {
  const state = newBattle(0, 'warden', 31);
  const husk = aliveUnits(state, 'foe')[0];
  const archer = aliveUnits(state, 'hero').find((u) => u.cls === 'archer');
  const warden = aliveUnits(state, 'hero').find((u) => u.cls === 'warden');
  husk.x = archer.x + 1; husk.y = archer.y;
  warden.x = archer.x; warden.y = archer.y + 1;
  const plain = forecast(state, husk, archer);
  assert.equal(plain.dmg, 5, '8 - 3 aura');
  archer.guarding = true;
  const guarded = forecast(state, husk, archer);
  assert.equal(guarded.dmg, 3, 'ceil(5/2)');
  state.activeId = archer.id;
  archer.guarding = false;
  assert.ok(guard(state, archer).ok);
  assert.equal(archer.guarding, true);
});

test('ai plans a move toward heroes and picks lethal target', () => {
  const state = newBattle(0, 'warden', 2024);
  const husk = aliveUnits(state, 'foe')[0];
  const plan = planFoeTurn(state, husk);
  assert.ok(plan.moveTo.x < husk.x, 'husk advances toward the wardens');
  const warden = aliveUnits(state, 'hero')[0];
  warden.hp = 3;
  husk.x = warden.x + 1; husk.y = warden.y;
  const target = chooseAttackTarget(state, husk);
  assert.equal(target.id, warden.id);
});

test('full simulated battle ends with a winner', () => {
  const state = newBattle(0, 'story', 8675309);
  let guardSteps = 0;
  while (!state.winner && guardSteps < 600) {
    guardSteps += 1;
    const unit = activeUnit(state);
    assert.ok(unit, 'someone must be active');
    if (unit.side === 'foe') {
      const plan = planFoeTurn(state, unit);
      if (plan && (plan.moveTo.x !== unit.x || plan.moveTo.y !== unit.y)) {
        state.activeId = unit.id;
        moveUnit(state, unit, plan.moveTo.x, plan.moveTo.y);
      }
      const target = chooseAttackTarget(state, unit);
      if (target) attack(state, unit, target);
    } else {
      const targets = targetsInRange(state, unit).filter((t) => t.side === 'foe');
      if (targets.length > 0) {
        attack(state, unit, targets[0]);
      } else {
        const tiles = [...reachableTiles(state, unit).values()];
        const foes = aliveUnits(state, 'foe');
        tiles.sort((a, b) => {
          const da = Math.min(...foes.map((f) => Math.abs(f.x - a.x) + Math.abs(f.y - a.y)));
          const db = Math.min(...foes.map((f) => Math.abs(f.x - b.x) + Math.abs(f.y - b.y)));
          return da - db;
        });
        if (tiles[0]) moveUnit(state, unit, tiles[0].x, tiles[0].y);
        const after = targetsInRange(state, unit).filter((t) => t.side === 'foe');
        if (after.length > 0) attack(state, unit, after[0]);
      }
    }
    endTurn(state);
    checkWinner(state);
  }
  assert.ok(state.winner, `battle resolved in ${guardSteps} turns, winner ${state.winner}`);
  console.log(`  simulated winner: ${state.winner} in round ${state.round}`);
});

console.log(`\n${passed} tests passed`);
