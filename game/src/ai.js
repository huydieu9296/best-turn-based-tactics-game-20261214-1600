// Lantern Wardens: enemy AI. Each foe scores every tile it can reach,
// then walks to the best one and attacks when a target is in range.

import { CLASSES } from './data.js';
import {
  aliveUnits, reachableTiles, targetsInRange, forecast, terrainAt, distance,
} from './engine.js';

function pickTarget(state, foe, heroes) {
  if (foe.cls === 'wraith') {
    return heroes.slice().sort((a, b) => a.hp - b.hp)[0];
  }
  if (foe.cls === 'spitter') {
    return heroes.slice().sort((a, b) => distance(foe, a) - distance(foe, b))[0];
  }
  return heroes.slice().sort((a, b) => distance(foe, a) - distance(foe, b))[0];
}

function tileScore(state, foe, x, y, prey) {
  const terrain = terrainAt(state, x, y);
  let score = (terrain?.cover || 0) * 0.35;
  const range = CLASSES[foe.cls].range;
  const d = Math.abs(x - prey.x) + Math.abs(y - prey.y);
  if (d <= range) {
    const shot = forecast(state, { ...foe, x, y }, prey);
    score += 60 + shot.hit * 0.4 + shot.dmg * 2;
    if (shot.kills) score += 80;
  } else {
    score -= (d - range) * 9;
  }
  if (foe.cls === 'spitter' && d === 1) score -= 35;
  if (foe.cls === 'spitter' && d >= 2 && d <= range) score += 12;
  // Standing next to many heroes is dangerous for fragile foes.
  const neighbours = aliveUnits(state, 'hero').filter(
    (hero) => Math.abs(hero.x - x) + Math.abs(hero.y - y) === 1,
  ).length;
  if (foe.hp <= 20) score -= neighbours * 14;
  // Flankers dive the back line; the golem wants a crowd to slam.
  const softTargets = aliveUnits(state, 'hero').filter(
    (hero) => (hero.cls === 'cleric' || hero.cls === 'mage')
      && Math.abs(hero.x - x) + Math.abs(hero.y - y) <= CLASSES[foe.cls].range,
  ).length;
  if (foe.cls === 'wraith') score += softTargets * 26;
  if (foe.cls === 'golem') score += neighbours * 10;
  return score;
}

export function planFoeTurn(state, foe) {
  const heroes = aliveUnits(state, 'hero');
  if (heroes.length === 0) return null;
  const prey = pickTarget(state, foe, heroes);
  const options = [{ x: foe.x, y: foe.y, cost: 0 }];
  for (const node of reachableTiles(state, foe).values()) options.push(node);
  let best = null;
  for (const option of options) {
    const score = tileScore(state, foe, option.x, option.y, prey);
    if (!best || score > best.score) best = { ...option, score };
  }
  return { moveTo: best, preyId: prey.id };
}

export function chooseAttackTarget(state, foe) {
  const targets = targetsInRange(state, foe).filter((t) => t.side === 'hero');
  if (targets.length === 0) return null;
  let best = null;
  for (const target of targets) {
    const shot = forecast(state, foe, target);
    let value = shot.hit * shot.dmg;
    if (shot.kills) value += 5000;
    if (target.cls === 'cleric') value += 900;
    if (target.cls === 'mage') value += 500;
    if (!best || value > best.value) best = { target, value };
  }
  return best.target;
}
