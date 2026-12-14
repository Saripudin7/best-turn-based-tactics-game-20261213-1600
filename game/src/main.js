// main.js — Emberfall Tactics game state, turn flow, enemy phase,
// side-panel UI and the render loop. Board/combat/AI live in their files.

import { MAPS, HERO_CLASSES, FOE_CLASSES, TILE, COLS, ROWS } from './data.js';
import { movementRange, pathTo, threatTiles, unitAt, manhattan, key, terrainAt } from './board.js';
import { makeRng, previewAttack, canTarget, resolveAttack, applySupport } from './combat.js';
import { planFoeActivation, foeOrder } from './ai.js';
import { drawBoard } from './render.js';
import { attachInput } from './input.js';
import { sfx, setSoundEnabled, soundEnabled } from './audio.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const state = {
  mapIndex: 0, map: MAPS[0], units: [], phase: 'player', round: 1,
  selected: null, inspected: null, armed: null, busy: false, over: false,
  rng: makeRng(20261214), floaters: [], activeFoe: null,
  ui: { moveTiles: null, rangeTiles: null, threat: null, targets: null,
        healTargets: null, path: null, hover: null, cursor: null },
};

function makeUnit(spec, side, id) {
  const cls = side === 'player' ? HERO_CLASSES[spec.cls] : FOE_CLASSES[spec.cls];
  return {
    id, side, cls: spec.cls, name: spec.name, title: cls.title, glyph: cls.glyph,
    blurb: cls.blurb, color: cls.color, cloak: cls.cloak,
    x: spec.x, y: spec.y, px: spec.x * TILE, py: spec.y * TILE,
    hp: cls.hp, maxHp: cls.hp, move: cls.move, moveLeft: cls.move,
    minRange: cls.minRange, maxRange: cls.maxRange, power: cls.power,
    guard: cls.guard, speed: cls.speed, hit: cls.hit,
    abilities: cls.abilities || null,
    alive: true, acted: false, stunned: false, rooted: false,
    guardBonus: 0, evadeBonus: 0, hitBonus: 0,
  };
}

function loadMap(index) {
  state.mapIndex = index;
  state.map = MAPS[index];
  state.round = 1;
  state.phase = 'player';
  state.over = false;
  state.busy = false;
  state.selected = null;
  state.inspected = null;
  state.armed = null;
  state.floaters = [];
  state.rng = makeRng(20261214 + index * 977);
  let id = 1;
  state.units = [
    ...state.map.heroes.map(s => makeUnit(s, 'player', id++)),
    ...state.map.foes.map(s => makeUnit(s, 'enemy', id++)),
  ];
  $('map-line').textContent = `${state.map.name} · Map ${index + 1} of ${MAPS.length}`;
  $('objective-text').textContent = state.map.objective;
  $('banner').classList.add('hidden');
  $('combat-log').innerHTML = '';
  log(`⚔ ${state.map.name} — ${state.map.objective}`);
  log('Select a hero: blue tiles are movement, red corners are attack range.');
  refreshUi();
}

function log(text, cls) {
  const li = document.createElement('li');
  li.textContent = text;
  if (cls) li.className = cls;
  const list = $('combat-log');
  list.prepend(li);
  while (list.children.length > 9) list.lastChild.remove();
}

function floater(unit, text, color, size) {
  state.floaters.push({
    x: unit.px + TILE / 2, y: unit.py + 6, text, color,
    size: size || 21, born: performance.now(),
  });
}

// ---------- selection & overlays ----------

function rangeTilesFor(unit, ability) {
  const range = ability ? ability.range : unit.maxRange;
  const min = ability && ability.range > 1 && unit.minRange > 1 ? unit.minRange : 1;
  const out = new Set();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    if (d >= min && d <= range) out.add(key(x, y));
  }
  return out;
}

function refreshOverlays() {
  const ui = state.ui;
  ui.moveTiles = null; ui.rangeTiles = null; ui.threat = null;
  ui.targets = null; ui.healTargets = null; ui.path = null;
  const unit = state.selected;
  if (unit && unit.alive && state.phase === 'player' && !state.over) {
    if (unit.moveLeft > 0 && !unit.acted) {
      ui.moveTiles = movementRange(state.map, state.units, unit);
    }
    if (!unit.acted && state.armed) {
      ui.rangeTiles = rangeTilesFor(unit, state.armed);
      const kind = state.armed.kind;
      if (kind === 'heal' || kind === 'blessing') {
        ui.healTargets = new Set(state.units
          .filter(u => u.alive && u.side === 'player' && u !== unit &&
            manhattan(unit, u) <= state.armed.range)
          .map(u => u.id));
      } else if (kind !== 'rally' && kind !== 'ward' && kind !== 'smoke') {
        ui.targets = new Set(state.units
          .filter(u => u.alive && u.side === 'enemy' &&
            canTarget(state.map, unit, u, state.armed))
          .map(u => u.id));
      }
    }
  }
  if (state.inspected && state.inspected.side === 'enemy' && state.inspected.alive) {
    ui.threat = threatTiles(state.map, state.units, state.inspected,
      state.inspected.minRange, state.inspected.maxRange);
  }
}

function select(unit) {
  state.selected = unit;
  state.inspected = unit;
  state.armed = unit && unit.abilities ? unit.abilities[0] : null;
  if (unit) sfx.select();
  refreshOverlays();
  refreshUi();
}

function inspect(unit) {
  state.inspected = unit;
  if (unit && unit.side === 'enemy') {
    log(`👁 ${unit.name} (${unit.title}): move ${unit.move}, range ` +
      `${unit.minRange}–${unit.maxRange}. Pink wash = everywhere it can strike next turn.`);
  }
  refreshOverlays();
  refreshUi();
}

// ---------- side panel ----------

function refreshUi() {
  $('round-label').textContent = 'Round ' + state.round;
  const phaseEl = $('phase-label');
  phaseEl.textContent = state.over ? 'BATTLE OVER'
    : state.phase === 'player' ? 'PLAYER PHASE' : 'CINDER HOST PHASE';
  phaseEl.classList.toggle('enemy', state.phase === 'enemy');
  $('end-turn').disabled = state.phase !== 'player' || state.busy || state.over;

  const heroes = state.units.filter(u => u.side === 'player');
  const foes = state.units.filter(u => u.side === 'enemy');
  const aliveH = heroes.filter(u => u.alive).length;
  const aliveF = foes.filter(u => u.alive).length;
  $('force-player').style.width = (aliveH / heroes.length * 100) + '%';
  $('force-enemy').style.width = (aliveF / foes.length * 100) + '%';
  $('force-player-n').textContent = aliveH;
  $('force-enemy-n').textContent = aliveF;

  // Turn order chips, fastest first.
  const order = [...state.units].filter(u => u.alive)
    .sort((a, b) => b.speed - a.speed || a.name.localeCompare(b.name));
  $('turn-order').innerHTML = order.map(u => {
    const active = u === state.selected || u === state.activeFoe;
    const done = (u.side === 'player' && u.acted) || (u.side === 'enemy' && u.acted);
    return `<span class="chip ${u.side}${active ? ' active' : ''}${done ? ' done' : ''}">` +
      `<span class="dot">${u.glyph}</span>${u.name} ·${u.speed}</span>`;
  }).join('');

  const unit = state.inspected || state.selected;
  if (!unit) {
    $('unit-name').textContent = 'Select a unit';
    $('unit-class').textContent = 'Your five heroes wait for orders.';
    $('unit-portrait').textContent = '♞';
    $('unit-hp').textContent = '–';
    $('unit-stats').innerHTML = '';
    $('ability-row').innerHTML = '';
    return;
  }
  $('unit-portrait').textContent = unit.glyph;
  $('unit-portrait').style.color = unit.color;
  $('unit-name').textContent = unit.name;
  $('unit-class').textContent =
    `${unit.title} · ${unit.side === 'player' ? 'Ember Pact' : 'Cinder Host'} — ${unit.blurb}`;
  $('unit-hp').textContent = `${unit.hp}/${unit.maxHp}`;
  const terr = terrainAt(state.map, unit.x, unit.y);
  const stats = [
    [unit.moveLeft + '/' + unit.move, 'MOVE'],
    [unit.minRange === unit.maxRange ? unit.maxRange : unit.minRange + '–' + unit.maxRange, 'RANGE'],
    [unit.power, 'POWER'],
    [unit.guard + terr.guard + unit.guardBonus, 'GUARD'],
    [unit.hit + (unit.hitBonus || 0) + '%', 'HIT'],
    [unit.speed, 'SPEED'],
    [terr.name.split(' ')[1] || terr.name, 'TERRAIN'],
    [unit.acted ? 'spent' : 'ready', 'ACTION'],
  ];
  $('unit-stats').innerHTML = stats
    .map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join('');

  const row = $('ability-row');
  row.innerHTML = '';
  if (unit.side === 'player' && unit.abilities) {
    unit.abilities.forEach((ability, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ability' + (state.armed === ability && state.selected === unit ? ' armed' : '');
      btn.innerHTML = `<b>${i + 1} · ${ability.name}</b><small>${ability.note}</small>`;
      btn.disabled = state.phase !== 'player' || state.busy || unit.acted || !unit.alive;
      btn.addEventListener('click', () => useAbilityButton(unit, ability));
      row.appendChild(btn);
    });
  } else {
    row.innerHTML = `<div class="ability" style="cursor:default"><b>${unit.title} tactics</b>` +
      `<small>Move ${unit.move} · range ${unit.minRange}–${unit.maxRange} · power ${unit.power}. ` +
      `Pink wash shows its threat zone.</small></div>`;
  }
}

function showPreview(attacker, defender, ability) {
  const box = $('preview');
  if (!attacker || !defender || !ability) { box.classList.add('hidden'); return; }
  if (ability.kind === 'heal') {
    box.innerHTML = `<span class="pv-title">${ability.name} → ${defender.name}</span><br>` +
      `Restores <span class="pv-good">${Math.min(ability.power, defender.maxHp - defender.hp)} HP</span> ` +
      `(${defender.hp} → ${Math.min(defender.maxHp, defender.hp + ability.power)}/${defender.maxHp}). Click to cast.`;
    box.classList.remove('hidden');
    return;
  }
  const pv = previewAttack(state.map, attacker, defender, ability);
  box.innerHTML =
    `<span class="pv-title">${ability.name} → ${defender.name} (${defender.title})</span><br>` +
    `Hit <b>${pv.chance}%</b> · Damage <span class="pv-good">${pv.damage}</span>` +
    ` (power ${pv.raw} − guard ${pv.guard} on ${pv.terrainName.toLowerCase()})` +
    (pv.lethal ? ` · <span class="pv-bad">LETHAL ☠</span>` : '') +
    `<br>Crit 10% for ${pv.critDamage}. ${pv.note} Click to strike.`;
  box.classList.remove('hidden');
}

// ---------- actions ----------

async function animateMove(unit, path) {
  for (const step of path.slice(1)) {
    const fromX = unit.px, fromY = unit.py;
    const toX = step.x * TILE, toY = step.y * TILE;
    const start = performance.now();
    await new Promise(resolve => {
      const tick = now => {
        const t = Math.min(1, (now - start) / 115);
        unit.px = fromX + (toX - fromX) * t;
        unit.py = fromY + (toY - fromY) * t - Math.sin(t * Math.PI) * 7;
        if (t < 1) requestAnimationFrame(tick); else resolve();
      };
      requestAnimationFrame(tick);
    });
    unit.x = step.x; unit.y = step.y;
    unit.px = toX; unit.py = toY;
  }
}

async function lunge(unit, target) {
  const fromX = unit.px, fromY = unit.py;
  const dx = Math.sign(target.x - unit.x) * 17, dy = Math.sign(target.y - unit.y) * 13;
  const start = performance.now();
  await new Promise(resolve => {
    const tick = now => {
      const t = Math.min(1, (now - start) / 230);
      const k = Math.sin(t * Math.PI);
      unit.px = fromX + dx * k;
      unit.py = fromY + dy * k;
      if (t < 1) requestAnimationFrame(tick); else resolve();
    };
    requestAnimationFrame(tick);
  });
  unit.px = fromX; unit.py = fromY;
}

function afterAction(unit) {
  unit.acted = true;
  unit.moveLeft = 0;
  refreshOverlays();
  refreshUi();
  checkEnd();
}

async function heroAttack(attacker, defender, ability) {
  state.busy = true;
  refreshUi();
  await lunge(attacker, defender);
  const targets = [defender];
  if (ability.kind === 'nova') {
    for (const u of state.units) {
      if (u.alive && u.side === 'enemy' && u !== defender &&
          manhattan(u, defender) === 1) targets.push(u);
    }
    floater(defender, '✦ ASH NOVA ✦', '#ffb347', 24);
  }
  for (const target of targets) {
    const event = resolveAttack(state, attacker, target, ability);
    log(event.text, event.kind === 'miss' ? 'miss' : event.kind === 'kill' ? 'kill' : '');
    if (event.kind === 'miss') { floater(target, 'MISS', '#57c7ff'); sfx.miss(); }
    else {
      floater(target, (event.crit ? 'CRIT ' : '') + '-' + event.damage,
        event.crit ? '#ffd94d' : '#ff8a7a', event.crit ? 27 : 22);
      if (event.crit) sfx.crit(); else sfx.hit();
      if (event.died) { floater(target, '☠ FALLEN', '#ffb347', 24); sfx.death(); }
    }
    await sleep(240);
  }
  state.busy = false;
  $('preview').classList.add('hidden');
  afterAction(attacker);
}

async function heroSupport(actor, target, ability) {
  state.busy = true;
  const event = applySupport(state, actor, target, ability);
  log(event.text);
  floater(target, ability.kind === 'heal' ? '✚ MEND' : '✦ ' + ability.name.split(' ').pop().toUpperCase(),
    '#7ee08a', 20);
  if (ability.kind === 'heal') sfx.heal(); else sfx.buff();
  await sleep(280);
  state.busy = false;
  $('preview').classList.add('hidden');
  afterAction(actor);
}

function useAbilityButton(unit, ability) {
  if (state.busy || state.phase !== 'player' || unit.acted) return;
  if (state.selected !== unit) select(unit);
  if (ability.kind === 'rally' || ability.kind === 'ward' || ability.kind === 'smoke') {
    heroSupport(unit, unit, ability);
    return;
  }
  state.armed = ability;
  sfx.select();
  refreshOverlays();
  refreshUi();
}

async function onTile(tile) {
  if (state.busy || state.over || state.phase !== 'player') return;
  const clicked = unitAt(state.units, tile.x, tile.y);
  const unit = state.selected;

  if (unit && !unit.acted && state.armed && clicked) {
    const kind = state.armed.kind;
    if (clicked.side === 'enemy' && kind !== 'heal' && kind !== 'blessing' &&
        canTarget(state.map, unit, clicked, state.armed)) {
      heroAttack(unit, clicked, state.armed);
      return;
    }
    if (clicked.side === 'player' && clicked !== unit &&
        (kind === 'heal' || kind === 'blessing') &&
        manhattan(unit, clicked) <= state.armed.range) {
      heroSupport(unit, clicked, state.armed);
      return;
    }
  }
  if (clicked && clicked.side === 'player') { select(clicked); return; }
  if (unit && !unit.acted && unit.moveLeft > 0 && state.ui.moveTiles &&
      state.ui.moveTiles.has(key(tile.x, tile.y)) && !clicked) {
    const node = state.ui.moveTiles.get(key(tile.x, tile.y));
    const path = pathTo(state.ui.moveTiles, tile.x, tile.y);
    state.busy = true;
    refreshUi();
    sfx.move();
    await animateMove(unit, path);
    unit.moveLeft -= node.cost;
    state.busy = false;
    log(`${unit.name} moves to ${terrainAt(state.map, unit.x, unit.y).name.toLowerCase()} ` +
      `(${unit.moveLeft} move left — attack, or move again).`);
    refreshOverlays();
    refreshUi();
    return;
  }
  if (clicked) inspect(clicked);
}

function onHover(tile) {
  state.ui.hover = tile;
  state.ui.path = null;
  if (!tile || state.busy) { if (!tile) $('preview').classList.add('hidden'); return; }
  const unit = state.selected;
  const hovered = unitAt(state.units, tile.x, tile.y);
  if (unit && state.armed && hovered && hovered.side === 'enemy' &&
      state.armed.kind !== 'heal' && state.armed.kind !== 'blessing' &&
      canTarget(state.map, unit, hovered, state.armed)) {
    showPreview(unit, hovered, state.armed);
  } else if (unit && state.armed && hovered && hovered.side === 'player' &&
      hovered !== unit && (state.armed.kind === 'heal' || state.armed.kind === 'blessing') &&
      manhattan(unit, hovered) <= state.armed.range) {
    showPreview(unit, hovered, state.armed);
  } else {
    $('preview').classList.add('hidden');
  }
  if (unit && state.ui.moveTiles && state.ui.moveTiles.has(key(tile.x, tile.y)) && !hovered) {
    state.ui.path = pathTo(state.ui.moveTiles, tile.x, tile.y);
  }
}

// ---------- enemy phase & round flow ----------

async function endTurn() {
  if (state.busy || state.over || state.phase !== 'player') return;
  state.phase = 'enemy';
  state.selected = null;
  state.armed = null;
  sfx.turn();
  log(`— Round ${state.round}: the Cinder Host moves —`);
  refreshOverlays();
  refreshUi();
  await sleep(420);

  for (const foe of foeOrder(state)) {
    if (state.over) break;
    if (!foe.alive) continue;
    state.activeFoe = foe;
    state.inspected = foe;
    refreshOverlays();
    refreshUi();
    if (foe.stunned) {
      log(`💫 ${foe.name} is stunned and loses its turn.`);
      floater(foe, '💫 STUNNED', '#ffd94d');
      foe.stunned = false;
      foe.acted = true;
      await sleep(520);
      continue;
    }
    const plan = planFoeActivation(state, foe);
    if (plan.moveTo && (plan.moveTo.x !== foe.x || plan.moveTo.y !== foe.y)) {
      const path = pathTo(plan.range, plan.moveTo.x, plan.moveTo.y);
      sfx.move();
      await animateMove(foe, path);
      foe.moveLeft = 0;
    }
    if (plan.target && plan.target.alive && canTarget(state.map, foe, plan.target, null)) {
      await lunge(foe, plan.target);
      const event = resolveAttack(state, foe, plan.target, null);
      log(event.text, event.kind === 'miss' ? 'miss' : event.kind === 'kill' ? 'kill' : 'hurt');
      if (event.kind === 'miss') { floater(plan.target, 'MISS', '#57c7ff'); sfx.miss(); }
      else {
        floater(plan.target, '-' + event.damage, '#ff5470', 22);
        sfx.hit();
        if (event.died) { floater(plan.target, '☠ FALLEN', '#ff5470', 24); sfx.death(); }
      }
      await sleep(430);
    } else {
      await sleep(220);
    }
    foe.acted = true;
    foe.rooted = false;
    refreshUi();
    if (checkEnd()) break;
  }

  state.activeFoe = null;
  if (state.over) return;
  state.round += 1;
  state.phase = 'player';
  for (const u of state.units) {
    u.acted = false;
    u.moveLeft = u.move;
    u.guardBonus = 0; u.evadeBonus = 0; u.hitBonus = 0;
    if (u.side === 'player') { u.stunned = false; u.rooted = false; }
  }
  sfx.turn();
  log(`— Round ${state.round}: your move, Commander —`);
  const firstReady = state.units.find(u => u.alive && u.side === 'player');
  if (firstReady) select(firstReady); else refreshUi();
}

function checkEnd() {
  const heroesAlive = state.units.some(u => u.alive && u.side === 'player');
  const foesAlive = state.units.some(u => u.alive && u.side === 'enemy');
  if (heroesAlive && foesAlive) return false;
  state.over = true;
  const banner = $('banner');
  banner.classList.remove('hidden');
  if (!foesAlive) {
    banner.classList.remove('defeat');
    const last = state.mapIndex >= MAPS.length - 1;
    $('banner-title').textContent = 'VICTORY';
    $('banner-text').textContent = last
      ? `The Cinder Host is broken. The Ashen Vale is yours — won in round ${state.round}!`
      : `${state.map.name} is clear in round ${state.round}. The Host retreats across the river…`;
    $('banner-button').textContent = last ? '↺ Play again' : 'Next map ▸';
    log('🏆 Victory! Every Cinder Host unit has fallen.', 'kill');
    sfx.win();
  } else {
    banner.classList.add('defeat');
    $('banner-title').textContent = 'DEFEAT';
    $('banner-text').textContent = 'The Ember Pact has fallen. Reposition, use the forest, and try again.';
    $('banner-button').textContent = '↺ Retry map';
    log('☠ Defeat — the Pact has fallen.', 'hurt');
    sfx.lose();
  }
  refreshOverlays();
  refreshUi();
  return true;
}

// ---------- wiring ----------

$('end-turn').addEventListener('click', endTurn);
$('restart').addEventListener('click', () => loadMap(state.mapIndex));
$('banner-button').addEventListener('click', () => {
  const foesAlive = state.units.some(u => u.alive && u.side === 'enemy');
  if (!foesAlive && state.mapIndex < MAPS.length - 1) loadMap(state.mapIndex + 1);
  else if (!foesAlive) loadMap(0);
  else loadMap(state.mapIndex);
});
$('sound').addEventListener('click', () => {
  setSoundEnabled(!soundEnabled());
  $('sound').textContent = soundEnabled() ? '♪ Sound on' : '♪ Sound off';
  $('sound').setAttribute('aria-pressed', String(soundEnabled()));
});

attachInput(canvas, {
  onTile,
  onHover,
  onCancel() {
    state.armed = state.selected && state.selected.abilities
      ? state.selected.abilities[0] : null;
    $('preview').classList.add('hidden');
    refreshOverlays();
    refreshUi();
  },
  onCycle(dir) {
    if (state.phase !== 'player' || state.busy) return;
    const ready = state.units.filter(u => u.alive && u.side === 'player' && !u.acted);
    const pool = ready.length ? ready
      : state.units.filter(u => u.alive && u.side === 'player');
    if (!pool.length) return;
    const idx = pool.indexOf(state.selected);
    select(pool[(idx + dir + pool.length) % pool.length]);
  },
  onEndTurn: endTurn,
  onAbility(i) {
    const unit = state.selected;
    if (unit && unit.abilities && unit.abilities[i]) useAbilityButton(unit, unit.abilities[i]);
  },
  onCursor(dx, dy) {
    const cur = state.ui.cursor || (state.selected
      ? { x: state.selected.x, y: state.selected.y } : { x: 0, y: 0 });
    state.ui.cursor = {
      x: Math.max(0, Math.min(COLS - 1, cur.x + dx)),
      y: Math.max(0, Math.min(ROWS - 1, cur.y + dy)),
    };
    onHover(state.ui.cursor);
  },
  onConfirmCursor() {
    if (state.ui.cursor) onTile(state.ui.cursor);
  },
});

// ---------- screenshot scenes (real game states, set up by game code) ----------

function place(unit, x, y, hp) {
  unit.x = x; unit.y = y; unit.px = x * TILE; unit.py = y * TILE;
  if (hp !== undefined) unit.hp = hp;
}
function byName(name) { return state.units.find(u => u.name === name); }

function applyScene(scene) {
  if (scene === 'battle' || scene === 'cover') {
    state.round = 3;
    place(byName('Bram'), 4, 4, 26);
    place(byName('Sylvi'), 3, 2, 22);
    place(byName('Odile'), 4, 6, 17);
    place(byName('Perrin'), 3, 6, 24);
    place(byName('Nox'), 7, 3, 19);
    place(byName('Ghorza'), 8, 4, 29);
    place(byName('Vex'), 7, 2, 13);
    place(byName('Morvain'), 10, 6, 19);
    place(byName('Karg'), 8, 6, 21);
    place(byName('Skrit'), 9, 7, 20);
    place(byName('Umbrel'), 10, 1, 11);
    $('combat-log').innerHTML = '';
    log('Sylvi hits Vex with Thorn Shot for 7 (13/20 HP left).');
    log("Ghorza's Strike missed Bram (71 vs 62%) — the old ruin swallowed the blow (+10 evade).", 'miss');
    log('Perrin mends Odile for 9 HP (17/20).');
    log('Nox CRITS Umbrel with Backstab for 8 (11/19 HP left).', 'kill');
    log('— Round 3: your move, Commander —');
    const mage = byName('Odile');
    select(mage);
    state.armed = mage.abilities[1]; // Ash Nova armed: red range + targets
    // Move Karg into nova range of Odile's preview target for a clear read.
    place(byName('Karg'), 7, 6, 21);
    refreshOverlays();
    refreshUi();
    showPreview(mage, byName('Karg'), state.armed);
    state.ui.hover = { x: 7, y: 6 };
  } else if (scene === 'move') {
    state.round = 2;
    place(byName('Bram'), 3, 5, 30);
    place(byName('Nox'), 3, 3, 24);
    place(byName('Vex'), 7, 3, 16);
    place(byName('Ghorza'), 9, 5, 38);
    $('combat-log').innerHTML = '';
    log("Vex's Strike missed Nox (88 vs 74%) — the emberwood swallowed the shot (+20 evade).", 'miss');
    log('— Round 2: your move, Commander —');
    const rogue = byName('Nox');
    select(rogue);
    state.ui.path = [{ x: 3, y: 3 }, { x: 4, y: 3 }, { x: 4, y: 2 }, { x: 5, y: 2 }];
    state.ui.hover = { x: 5, y: 2 };
    refreshUi();
  } else if (scene === 'threat') {
    state.round = 4;
    place(byName('Bram'), 4, 5, 18);
    place(byName('Sylvi'), 4, 3, 14);
    place(byName('Ghorza'), 8, 4, 22);
    place(byName('Morvain'), 9, 6, 11);
    $('combat-log').innerHTML = '';
    log('Morvain hits Sylvi with Strike for 8 (14/22 HP left).', 'hurt');
    log('Odile hits Morvain with Ember Bolt for 12 (11/19 HP left).');
    log('Inspecting Ghorza: pink wash = everywhere it can strike next turn.');
    select(byName('Bram'));
    inspect(byName('Ghorza'));
  } else if (scene === 'victory') {
    state.round = 6;
    place(byName('Bram'), 8, 4, 21);
    place(byName('Sylvi'), 7, 2, 16);
    place(byName('Odile'), 7, 6, 12);
    place(byName('Perrin'), 7, 5, 24);
    place(byName('Nox'), 9, 5, 18);
    for (const foe of state.units.filter(u => u.side === 'enemy')) {
      foe.alive = false; foe.hp = 0;
    }
    $('combat-log').innerHTML = '';
    log('Odile hits Morvain with Ash Nova for 8 — Morvain falls!', 'kill');
    select(byName('Bram'));
    checkEnd();
  }
}

loadMap(0);
const scene = new URLSearchParams(location.search).get('scene');
if (scene) applyScene(scene);
else select(state.units.find(u => u.name === 'Bram'));

function frame(now) {
  state.floaters = state.floaters.filter(f => now - f.born < 1350);
  drawBoard(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
