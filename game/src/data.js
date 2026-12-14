// data.js — every hero, foe, terrain kind and map of Emberfall Tactics.
// Original names and numbers; nothing here is borrowed from another game.

export const COLS = 12;
export const ROWS = 9;
export const TILE = 72;

// Terrain: moveCost = AP to enter, evade = hit-chance penalty for attackers,
// guard = flat damage soaked, hitBonus = attacker accuracy from this tile.
export const TERRAIN = {
  '.': { name: 'Ashen grass', moveCost: 1, evade: 0,  guard: 0, hitBonus: 0,  passable: true },
  'F': { name: 'Emberwood',   moveCost: 2, evade: 20, guard: 0, hitBonus: 0,  passable: true },
  'H': { name: 'Cinder hill', moveCost: 2, evade: 0,  guard: 1, hitBonus: 15, passable: true },
  'R': { name: 'Old ruin',    moveCost: 1, evade: 10, guard: 2, hitBonus: 0,  passable: true },
  '~': { name: 'Silt river',  moveCost: 9, evade: 0,  guard: 0, hitBonus: 0,  passable: false },
  '#': { name: 'Basalt wall', moveCost: 9, evade: 0,  guard: 0, hitBonus: 0,  passable: false },
};

// Hero classes: distinct silhouette, move, range band and two abilities each.
// ability.kind: strike (damage), heal, nova (area), stun, pierce, backstab.
export const HERO_CLASSES = {
  knight: {
    title: 'Oath Knight', glyph: '♞', hp: 38, move: 4, minRange: 1, maxRange: 1,
    power: 11, guard: 4, speed: 6, hit: 90, color: '#ffd27a', cloak: '#b8452e',
    blurb: 'Wall of the Pact. Holds chokes, soaks blows.',
    abilities: [
      { id: 'slash',   name: 'Oath Slash',  kind: 'strike',  power: 11, range: 1, note: '11 dmg · melee' },
      { id: 'bash',    name: 'Shield Bash', kind: 'stun',    power: 6,  range: 1, note: '6 dmg · stuns 1 turn' },
      { id: 'rally',   name: 'Ember Rally', kind: 'rally',   power: 4,  range: 0, note: 'Allies +4 guard this round' },
    ],
  },
  archer: {
    title: 'Thorn Archer', glyph: '➶', hp: 22, move: 5, minRange: 2, maxRange: 3,
    power: 9, guard: 1, speed: 9, hit: 88, color: '#a8e063', cloak: '#3e6b34',
    blurb: 'Kites at range 2–3. Hills make her lethal.',
    abilities: [
      { id: 'shot',    name: 'Thorn Shot',  kind: 'strike',  power: 9,  range: 3, note: '9 dmg · range 2–3' },
      { id: 'pierce',  name: 'Piercing Volley', kind: 'pierce', power: 7, range: 4, note: '7 dmg · ignores guard, range 4' },
      { id: 'snare',   name: 'Briar Snare', kind: 'snare',   power: 3,  range: 3, note: '3 dmg · roots target' },
    ],
  },
  mage: {
    title: 'Cinder Mage', glyph: '✦', hp: 20, move: 4, minRange: 1, maxRange: 3,
    power: 12, guard: 0, speed: 7, hit: 85, color: '#ff9a5c', cloak: '#6b2d8f',
    blurb: 'Glass cannon. Nova punishes clustered foes.',
    abilities: [
      { id: 'bolt',    name: 'Ember Bolt',  kind: 'strike',  power: 12, range: 3, note: '12 dmg · range 3' },
      { id: 'nova',    name: 'Ash Nova',    kind: 'nova',    power: 8,  range: 3, note: '8 dmg · target + neighbours' },
      { id: 'ward',    name: 'Glass Ward',  kind: 'ward',    power: 8,  range: 0, note: 'Self +8 guard this round' },
    ],
  },
  cleric: {
    title: 'Dawn Cleric', glyph: '✚', hp: 24, move: 4, minRange: 1, maxRange: 2,
    power: 7, guard: 2, speed: 5, hit: 92, color: '#ffe9a8', cloak: '#e8e2d0',
    blurb: 'Keeps the line standing. Mend beats damage.',
    abilities: [
      { id: 'smite',   name: 'Dawn Smite',  kind: 'strike',  power: 7,  range: 2, note: '7 dmg · range 2' },
      { id: 'mend',    name: 'Mend',        kind: 'heal',    power: 15, range: 3, note: 'Heal ally 15 · range 3' },
      { id: 'blessing', name: 'Kindled Blessing', kind: 'blessing', power: 20, range: 3, note: 'Ally +20 hit this round' },
    ],
  },
  rogue: {
    title: 'Veil Rogue', glyph: '☾', hp: 24, move: 6, minRange: 1, maxRange: 1,
    power: 10, guard: 2, speed: 11, hit: 94, color: '#9ad1ff', cloak: '#2c3e63',
    blurb: 'Fastest blade. Backstab from behind for double.',
    abilities: [
      { id: 'stab',    name: 'Veil Stab',   kind: 'strike',  power: 10, range: 1, note: '10 dmg · melee' },
      { id: 'backstab', name: 'Backstab',   kind: 'backstab', power: 10, range: 1, note: '×2 dmg from behind' },
      { id: 'smoke',   name: 'Smoke Veil',  kind: 'smoke',   power: 35, range: 0, note: 'Self +35 evade this round' },
    ],
  },
};

// The Cinder Host: six foes with readable roles and silhouettes.
export const FOE_CLASSES = {
  brute: {
    title: 'Cinder Brute', glyph: '♟', hp: 38, move: 3, minRange: 1, maxRange: 1,
    power: 11, guard: 3, speed: 4, hit: 82, color: '#ff8a7a', cloak: '#7c2d2d',
    blurb: 'Slow mountain of slag and spite.',
  },
  stinger: {
    title: 'Ash Stinger', glyph: '♜', hp: 20, move: 6, minRange: 1, maxRange: 1,
    power: 8, guard: 1, speed: 10, hit: 90, color: '#ffb3c2', cloak: '#8f2d4e',
    blurb: 'Darts in, stings, darts out.',
  },
  hexer: {
    title: 'Gloam Hexer', glyph: '♝', hp: 19, move: 4, minRange: 2, maxRange: 3,
    power: 10, guard: 0, speed: 8, hit: 84, color: '#d3a6ff', cloak: '#4a2d6b',
    blurb: 'Curses from the treeline.',
  },
  lancer: {
    title: 'Slag Lancer', glyph: '♞', hp: 28, move: 5, minRange: 1, maxRange: 2,
    power: 9, guard: 2, speed: 7, hit: 87, color: '#ffc46b', cloak: '#8a5a1e',
    blurb: 'Reach 2 — never quite where you swing.',
  },
};

export const MAPS = [
  {
    name: 'Ashen Vale',
    subtitle: 'Map 1 of 2 · Defeat the Cinder Host',
    objective: 'Defeat all 6 Cinder Host units. Forest +20 evade, hills +15 hit, ruins +2 guard.',
    rows: [
      '..F....F....',
      '.FF..HH..R..',
      '....HH...FF.',
      '.R...~~...F.',
      '.....~~..#..',
      '..F..~~...R.',
      '.FF....HH...',
      '....R.HH..F.',
      '..F......FF.',
    ],
    heroes: [
      { cls: 'knight', name: 'Bram',  x: 1, y: 4 },
      { cls: 'archer', name: 'Sylvi', x: 0, y: 2 },
      { cls: 'mage',   name: 'Odile', x: 0, y: 6 },
      { cls: 'cleric', name: 'Perrin', x: 1, y: 6 },
      { cls: 'rogue',  name: 'Nox',   x: 2, y: 3 },
    ],
    foes: [
      { cls: 'brute',   name: 'Ghorza', x: 10, y: 4 },
      { cls: 'stinger', name: 'Vex',    x: 9,  y: 2 },
      { cls: 'hexer',   name: 'Morvain', x: 11, y: 6 },
      { cls: 'lancer',  name: 'Karg',   x: 9,  y: 6 },
      { cls: 'stinger', name: 'Skrit',  x: 10, y: 7 },
      { cls: 'hexer',   name: 'Umbrel', x: 11, y: 1 },
    ],
  },
  {
    name: 'The Sunken Causeway',
    subtitle: 'Map 2 of 2 · Hold the crossing, break the Host',
    objective: 'Defeat all 7 Cinder Host units across the river. The two bridges are killing grounds — use ruins and hills.',
    rows: [
      '.F...~~...F.',
      '...R.~~.R...',
      '..HH.~~.HH..',
      '.....~~.....',
      '.FF......FF.',
      '.....~~.....',
      '..R..~~..R..',
      '.HH..~~..HH.',
      '...F.~~.F...',
    ],
    heroes: [
      { cls: 'knight', name: 'Bram',  x: 2, y: 4 },
      { cls: 'archer', name: 'Sylvi', x: 1, y: 2 },
      { cls: 'mage',   name: 'Odile', x: 1, y: 6 },
      { cls: 'cleric', name: 'Perrin', x: 2, y: 5 },
      { cls: 'rogue',  name: 'Nox',   x: 3, y: 3 },
    ],
    foes: [
      { cls: 'brute',   name: 'Ghorza',  x: 9,  y: 4 },
      { cls: 'brute',   name: 'Durgan',  x: 10, y: 3 },
      { cls: 'stinger', name: 'Vex',     x: 8,  y: 2 },
      { cls: 'hexer',   name: 'Morvain', x: 11, y: 6 },
      { cls: 'lancer',  name: 'Karg',    x: 8,  y: 6 },
      { cls: 'stinger', name: 'Skrit',   x: 9,  y: 7 },
      { cls: 'hexer',   name: 'Umbrel',  x: 11, y: 1 },
    ],
  },
];
