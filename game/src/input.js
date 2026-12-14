// input.js — mouse + keyboard: tile picking, hover preview, cursor keys,
// Tab to cycle heroes, 1–3 for abilities, Space to end the turn.

import { TILE, COLS, ROWS } from './data.js';

export function tileFromEvent(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) * (canvas.width / rect.width) / TILE);
  const y = Math.floor((event.clientY - rect.top) * (canvas.height / rect.height) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

export function attachInput(canvas, handlers) {
  canvas.addEventListener('mousemove', event => {
    handlers.onHover(tileFromEvent(canvas, event));
  });
  canvas.addEventListener('mouseleave', () => handlers.onHover(null));
  canvas.addEventListener('click', event => {
    const tile = tileFromEvent(canvas, event);
    if (tile) handlers.onTile(tile);
    canvas.focus();
  });
  canvas.addEventListener('contextmenu', event => {
    event.preventDefault();
    handlers.onCancel();
  });
  window.addEventListener('keydown', event => {
    const k = event.key;
    if (k === 'Tab') { event.preventDefault(); handlers.onCycle(event.shiftKey ? -1 : 1); }
    else if (k === ' ' || k === 'Spacebar') { event.preventDefault(); handlers.onEndTurn(); }
    else if (k === 'Escape') handlers.onCancel();
    else if (k === '1' || k === '2' || k === '3') handlers.onAbility(Number(k) - 1);
    else if (k.startsWith('Arrow')) {
      event.preventDefault();
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      handlers.onCursor(d[0], d[1]);
    } else if (k === 'Enter') {
      event.preventDefault();
      handlers.onConfirmCursor();
    }
  });
}
