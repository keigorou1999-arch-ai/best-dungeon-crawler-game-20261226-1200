// Recursive shadowcasting over the tile grid: which tiles an eye (the player, a brazier, a fire)
// can see within a radius. Walls and closed doors cast the shadows that give the mine its shape.
import { MAP, T_DOOR, T_VOID, T_WALL } from './config.js';

const OCTANTS = [
  [1, 0, 0, 1], [0, 1, 1, 0], [0, -1, 1, 0], [-1, 0, 0, 1],
  [-1, 0, 0, -1], [0, -1, -1, 0], [0, 1, -1, 0], [1, 0, 0, -1],
];

export function blocksSight(tile) {
  return tile === T_WALL || tile === T_VOID || tile === T_DOOR;
}

function castOctant(tiles, ox, oy, radius, row, start, end, xx, xy, yx, yy, visit) {
  if (start < end) return;
  const r2 = radius * radius;
  let newStart = start;
  for (let j = row; j <= radius; j += 1) {
    let blocked = false;
    for (let dx = -j, dy = -j; dx <= 0; dx += 1) {
      const lSlope = (dx - 0.5) / (dy + 0.5);
      const rSlope = (dx + 0.5) / (dy - 0.5);
      if (start < rSlope) continue;
      if (end > lSlope) break;
      const x = ox + dx * xx + dy * xy;
      const y = oy + dx * yx + dy * yy;
      if (x < 0 || y < 0 || x >= MAP.width || y >= MAP.height) continue;
      const opaque = blocksSight(tiles[y * MAP.width + x]);
      if (dx * dx + dy * dy <= r2) visit(x, y);
      if (blocked) {
        if (opaque) {
          newStart = rSlope;
        } else {
          blocked = false;
          start = newStart;
        }
      } else if (opaque && j < radius) {
        blocked = true;
        castOctant(tiles, ox, oy, radius, j + 1, start, lSlope, xx, xy, yx, yy, visit);
        newStart = rSlope;
      }
    }
    if (blocked) break;
  }
}

/** Calls visit(x, y) once or more for every tile seen from (ox, oy) within `radius` tiles. */
export function castFov(tiles, ox, oy, radius, visit) {
  visit(ox, oy);
  for (const [xx, xy, yx, yy] of OCTANTS) castOctant(tiles, ox, oy, radius, 1, 1, 0, xx, xy, yx, yy, visit);
}

/** True when nothing opaque stands on the straight line between two tile centres. */
export function lineOfSight(tiles, x0, y0, x1, y1) {
  let x = Math.floor(x0);
  let y = Math.floor(y0);
  const tx = Math.floor(x1);
  const ty = Math.floor(y1);
  const steps = Math.max(Math.abs(tx - x), Math.abs(ty - y)) * 2;
  for (let i = 1; i < steps; i += 1) {
    const px = Math.floor(x0 + ((x1 - x0) * i) / steps);
    const py = Math.floor(y0 + ((y1 - y0) * i) / steps);
    if (px === tx && py === ty) break;
    if (blocksSight(tiles[py * MAP.width + px])) return false;
  }
  return true;
}
