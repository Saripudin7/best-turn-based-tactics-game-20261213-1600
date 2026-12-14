// combat.js — hit chance, damage preview, ability resolution and the
// seeded random stream that makes every battle reproducible.

import { terrainAt, manhattan, hasLineOfSight } from './board.js';

// Small seeded RNG (mulberry32): same seed, same battle, every time.
export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function effectiveGuard(map, unit) {
  return unit.guard + terrainAt(map, unit.x, unit.y).guard + (unit.guardBonus || 0);
}

export function hitChance(map, attacker, defender, ability) {
  const from = terrainAt(map, attacker.x, attacker.y);
  const into = terrainAt(map, defender.x, defender.y);
  let chance = attacker.hit + from.hitBonus - into.evade - (defender.evadeBonus || 0);
  if (attacker.hitBonus) chance += attacker.hitBonus;
  if (ability && ability.kind === 'pierce') chance -= 5;
  return Math.max(15, Math.min(98, Math.round(chance)));
}

// Is the attacker standing on the defender's back arc? Foes face the
// heroes (west), heroes face east — position genuinely matters.
export function isBehind(attacker, defender) {
  const facing = defender.side === 'enemy' ? -1 : 1;
  return Math.sign(attacker.x - defender.x) === -facing && attacker.y === defender.y;
}

export function previewAttack(map, attacker, defender, ability) {
  const chance = hitChance(map, attacker, defender, ability);
  let raw = ability ? ability.power : attacker.power;
  let note = '';
  if (ability && ability.kind === 'backstab' && isBehind(attacker, defender)) {
    raw *= 2;
    note = 'Backstab ×2 — you are behind them!';
  } else if (ability && ability.kind === 'backstab') {
    note = 'Not behind: normal damage. Circle to their back for ×2.';
  }
  const guard = ability && ability.kind === 'pierce' ? 0 : effectiveGuard(map, defender);
  if (ability && ability.kind === 'pierce') note = 'Piercing: ignores all guard.';
  const damage = Math.max(1, raw - guard);
  const terrainName = terrainAt(map, defender.x, defender.y).name;
  return {
    chance, damage, raw, guard, note, terrainName,
    lethal: damage >= defender.hp,
    critChance: 10,
    critDamage: Math.max(1, Math.round(raw * 1.5) - guard),
  };
}

export function canTarget(map, attacker, defender, ability) {
  if (!defender.alive) return false;
  const range = ability ? ability.range : attacker.maxRange;
  const minRange = ability && ability.range > 1 && attacker.minRange > 1
    ? attacker.minRange : (ability ? 1 : attacker.minRange);
  const d = manhattan(attacker, defender);
  if (d < minRange || d > range) return false;
  if (range > 1 && !hasLineOfSight(map, attacker, defender)) return false;
  return true;
}

// Resolve one attack. Returns an event describing exactly what happened,
// including *why* a shot missed (terrain evade is named in the log).
export function resolveAttack(state, attacker, defender, ability) {
  const map = state.map;
  const pv = previewAttack(map, attacker, defender, ability);
  const roll = Math.floor(state.rng() * 100) + 1;
  const abilityName = ability ? ability.name : 'Strike';
  if (roll > pv.chance) {
    const terr = terrainAt(map, defender.x, defender.y);
    const why = terr.evade > 0
      ? `the ${terr.name.toLowerCase()} swallowed the shot (+${terr.evade} evade)`
      : 'the blow whistled past';
    return {
      kind: 'miss', attacker, defender, abilityName, roll, chance: pv.chance,
      text: `${attacker.name}'s ${abilityName} missed ${defender.name} (${roll} vs ${pv.chance}%) — ${why}.`,
    };
  }
  const crit = roll <= 10;
  const damage = crit ? pv.critDamage : pv.damage;
  defender.hp = Math.max(0, defender.hp - damage);
  const died = defender.hp === 0;
  if (died) defender.alive = false;
  let extra = '';
  if (ability && ability.kind === 'stun' && !died) { defender.stunned = true; extra = ' Stunned!'; }
  if (ability && ability.kind === 'snare' && !died) { defender.rooted = true; extra = ' Rooted!'; }
  return {
    kind: died ? 'kill' : 'hit', attacker, defender, abilityName, roll,
    chance: pv.chance, damage, crit, died,
    text: `${attacker.name} ${crit ? 'CRITS' : 'hits'} ${defender.name} with ${abilityName} for ${damage}` +
      `${died ? ' — ' + defender.name + ' falls!' : ` (${defender.hp}/${defender.maxHp} HP left).`}${extra}`,
  };
}

export function applySupport(state, actor, target, ability) {
  if (ability.kind === 'heal') {
    const healed = Math.min(ability.power, target.maxHp - target.hp);
    target.hp += healed;
    return { kind: 'heal', text: `${actor.name} mends ${target.name} for ${healed} HP (${target.hp}/${target.maxHp}).` };
  }
  if (ability.kind === 'blessing') {
    target.hitBonus = (target.hitBonus || 0) + ability.power;
    return { kind: 'buff', text: `${actor.name} blesses ${target.name}: +${ability.power} hit this round.` };
  }
  if (ability.kind === 'rally') {
    for (const u of state.units) {
      if (u.alive && u.side === actor.side) u.guardBonus = (u.guardBonus || 0) + ability.power;
    }
    return { kind: 'buff', text: `${actor.name} rallies the Pact: everyone +${ability.power} guard this round.` };
  }
  if (ability.kind === 'ward') {
    actor.guardBonus = (actor.guardBonus || 0) + ability.power;
    return { kind: 'buff', text: `${actor.name} raises a Glass Ward: +${ability.power} guard this round.` };
  }
  if (ability.kind === 'smoke') {
    actor.evadeBonus = (actor.evadeBonus || 0) + ability.power;
    return { kind: 'buff', text: `${actor.name} vanishes into smoke: +${ability.power} evade this round.` };
  }
  return { kind: 'buff', text: `${actor.name} uses ${ability.name}.` };
}
