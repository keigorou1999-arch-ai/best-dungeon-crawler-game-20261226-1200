// Moving round bodies through the tile grid: walls, closed doors, braziers and shrines stop them,
// and a body that walks into a closed door pushes it open.
import { MAP, T_BRAZIER, T_DOOR, T_LAMP, T_SHRINE, T_VOID, T_WALL } from './config.js';

export function isSolid(tile) {
  return tile === T_WALL || tile === T_VOID || tile === T_DOOR || tile === T_BRAZIER || tile === T_SHRINE || tile === T_LAMP;
}

export function tileAt(tiles, x, y) {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= MAP.width || ty >= MAP.height) return T_VOID;
  return tiles[ty * MAP.width + tx];
}

/** Every solid tile the square of half-size r around (x, y) overlaps, as [tx, ty, tile]. */
function overlaps(tiles, x, y, r) {
  const out = [];
  for (let ty = Math.floor(y - r); ty <= Math.floor(y + r); ty += 1) {
    for (let tx = Math.floor(x - r); tx <= Math.floor(x + r); tx += 1) {
      const tile = tileAt(tiles, tx, ty);
      if (isSolid(tile)) out.push([tx, ty, tile]);
    }
  }
  return out;
}

/**
 * Move `body` by (dx, dy), one axis at a time, stopping flush against solid tiles. Returns the
 * first closed door it bumped (as {x, y}) or null; the caller decides whether it opens.
 */
export function moveBody(tiles, body, dx, dy, r) {
  let door = null;
  body.x += dx;
  for (const [tx, ty, tile] of overlaps(tiles, body.x, body.y, r)) {
    if (tile === T_DOOR && door === null) door = { x: tx, y: ty };
    if (dx > 0) body.x = Math.min(body.x, tx - r - 0.001);
    else if (dx < 0) body.x = Math.max(body.x, tx + 1 + r + 0.001);
  }
  body.y += dy;
  for (const [tx, ty, tile] of overlaps(tiles, body.x, body.y, r)) {
    if (tile === T_DOOR && door === null) door = { x: tx, y: ty };
    if (dy > 0) body.y = Math.min(body.y, ty - r - 0.001);
    else if (dy < 0) body.y = Math.max(body.y, ty + 1 + r + 0.001);
  }
  return door;
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** The smallest signed difference between two angles, in radians. */
export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
