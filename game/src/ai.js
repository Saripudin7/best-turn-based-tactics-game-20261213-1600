// ai.js — the Cinder Host brain: each foe picks the tile + target that
// maximises expected damage, prefers finishing wounded heroes, values
// forest/hill/ruin cover, and keeps ranged foes out of melee reach.

import { movementRange, manhattan, terrainAt, key } from './board.js';
import { previewAttack, canTarget } from './combat.js';

function scoreTile(state, foe, tile) {
  const terr = terrainAt(state.map, tile.x, tile.y);
  let score = terr.evade * 0.35 + terr.guard * 2.2 + terr.hitBonus * 0.3;
  // Ranged foes dislike standing next to a hero who can hit back.
  if (foe.minRange > 1) {
    for (const hero of state.units) {
      if (hero.alive && hero.side === 'player' && manhattan(tile, hero) <= 1) score -= 14;
    }
  }
  return score;
}

// Plan one foe's activation: {path, target|null, ability|null}.
// Pure planning — main.js animates and resolves it step by step.
export function planFoeActivation(state, foe) {
  const heroes = state.units.filter(u => u.alive && u.side === 'player');
  if (!heroes.length || foe.stunned) return { moveTo: null, target: null };
  const range = movementRange(state.map, state.units, foe);
  const tiles = [...range.values()];
  let best = null;

  for (const tile of tiles) {
    const ghost = { ...foe, x: tile.x, y: tile.y };
    for (const hero of heroes) {
      if (!canTarget(state.map, ghost, hero, null)) continue;
      const pv = previewAttack(state.map, ghost, hero, null);
      let value = (pv.chance / 100) * pv.damage;
      if (pv.lethal) value += 26;                       // finish the wounded
      value += (1 - hero.hp / hero.maxHp) * 7;          // focus fire
      value += scoreTile(state, foe, tile);
      value -= tile.cost * 0.15;
      if (!best || value > best.value) best = { value, moveTo: tile, target: hero };
    }
  }
  if (best) return { moveTo: best.moveTo, target: best.target, range };

  // No shot available: advance toward the nearest hero, ending on cover.
  let advance = null;
  for (const tile of tiles) {
    const nearest = Math.min(...heroes.map(h => manhattan(tile, h)));
    const value = -nearest * 3 + scoreTile(state, foe, tile) - tile.cost * 0.1;
    if (!advance || value > advance.value) advance = { value, moveTo: tile };
  }
  return { moveTo: advance ? advance.moveTo : null, target: null, range };
}

export function foeOrder(state) {
  return state.units
    .filter(u => u.alive && u.side === 'enemy')
    .sort((a, b) => b.speed - a.speed || a.name.localeCompare(b.name));
}

export { key };
