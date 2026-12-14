// board.js — grid geometry, terrain lookup, Dijkstra movement ranges,
// path reconstruction and line-of-sight for Emberfall Tactics.

import { COLS, ROWS, TERRAIN } from './data.js';

export const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function terrainAt(map, x, y) {
  if (!inBounds(x, y)) return TERRAIN['#'];
  return TERRAIN[map.rows[y][x]] || TERRAIN['.'];
}

export function unitAt(units, x, y) {
  return units.find(u => u.alive && u.x === x && u.y === y) || null;
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Dijkstra over terrain move costs. Enemies block; allies can be passed
// through but not stopped on. Returns Map key -> {x, y, cost, from}.
export function movementRange(map, units, unit) {
  const budget = unit.rooted ? 0 : unit.moveLeft;
  const seen = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, from: null };
  seen.set(key(unit.x, unit.y), start);
  const frontier = [start];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const terr = terrainAt(map, nx, ny);
      if (!terr.passable) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + terr.moveCost;
      if (cost > budget) continue;
      const k = key(nx, ny);
      if (seen.has(k) && seen.get(k).cost <= cost) continue;
      const node = { x: nx, y: ny, cost, from: key(cur.x, cur.y) };
      seen.set(k, node);
      frontier.push(node);
    }
  }
  // Cannot end on an occupied tile (other than own start).
  for (const [k, node] of [...seen]) {
    const occupant = unitAt(units, node.x, node.y);
    if (occupant && occupant !== unit) seen.delete(k);
  }
  return seen;
}

export function pathTo(range, x, y) {
  const path = [];
  let node = range.get(key(x, y));
  while (node) {
    path.unshift({ x: node.x, y: node.y });
    node = node.from ? range.get(node.from) : null;
  }
  return path;
}

// Tiles a unit could strike from anywhere it can still move to (threat zone),
// plus tiles in range from its current spot. Used for the red overlay.
export function threatTiles(map, units, unit, minRange, maxRange) {
  const out = new Set();
  const range = movementRange(map, units, unit);
  const spots = range.size ? [...range.values()] : [{ x: unit.x, y: unit.y }];
  for (const spot of spots) {
    for (let dy = -maxRange; dy <= maxRange; dy++) {
      for (let dx = -maxRange; dx <= maxRange; dx++) {
        const d = Math.abs(dx) + Math.abs(dy);
        if (d < minRange || d > maxRange) continue;
        const x = spot.x + dx, y = spot.y + dy;
        if (inBounds(x, y)) out.add(key(x, y));
      }
    }
  }
  return out;
}

// Straight/diagonal sampling: basalt walls and only walls block shots.
export function hasLineOfSight(map, a, b) {
  const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 2;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = Math.round(a.x + (b.x - a.x) * t);
    const y = Math.round(a.y + (b.y - a.y) * t);
    if ((x !== a.x || y !== a.y) && (x !== b.x || y !== b.y)) {
      if (map.rows[y] && map.rows[y][x] === '#') return false;
    }
  }
  return true;
}

// Deterministic per-tile speckle so terrain texture never flickers.
export function tileHash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}
