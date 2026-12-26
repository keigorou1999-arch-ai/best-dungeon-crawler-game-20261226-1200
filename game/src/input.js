// Keyboard and mouse. WASD or the arrows walk, the mouse aims, the left button (or Space) strikes,
// the right button throws oil, E uses what is in reach, Q eats tallow, 1-8 or a click uses a bag
// slot, Esc pauses, M mutes. Presses are queued so a quick tap between frames is never lost.
import { VIEW } from './config.js';

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: VIEW.width / 2, y: VIEW.height / 2, down: false, clicks: [], right: false };

  function toView(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (!held.has(key)) pressed.add(key);
    held.add(key);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(key)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    held.delete(key);
  });
  window.addEventListener('blur', () => {
    held.clear();
    mouse.down = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    const at = toView(event);
    mouse.x = at.x;
    mouse.y = at.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const at = toView(event);
    mouse.x = at.x;
    mouse.y = at.y;
    if (event.button === 0) {
      mouse.down = true;
      mouse.clicks.push({ x: at.x, y: at.y });
    } else if (event.button === 2) mouse.right = true;
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    mouse,
    isHeld: (key) => held.has(key),
    /** True once per press of `key` (a press is consumed when read). */
    took(key) {
      if (!pressed.has(key)) return false;
      pressed.delete(key);
      return true;
    },
    takeClick() {
      return mouse.clicks.shift() ?? null;
    },
    takeRight() {
      const r = mouse.right;
      mouse.right = false;
      return r;
    },
    /** Forget presses made on another screen so they do not fire on the next. */
    flush() {
      pressed.clear();
      mouse.clicks.length = 0;
      mouse.right = false;
    },
    moveAxis() {
      const x = (held.has('d') || held.has('ArrowRight') ? 1 : 0) - (held.has('a') || held.has('ArrowLeft') ? 1 : 0);
      const y = (held.has('s') || held.has('ArrowDown') ? 1 : 0) - (held.has('w') || held.has('ArrowUp') ? 1 : 0);
      return { x, y };
    },
  };
}

export function inside(rect, x, y) {
  return x >= rect.x && y >= rect.y && x < rect.x + rect.w && y < rect.y + rect.h;
}
