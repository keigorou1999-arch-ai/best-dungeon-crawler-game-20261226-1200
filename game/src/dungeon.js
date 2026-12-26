// Digs one floor of the Saltwell: rooms placed apart, joined by a spanning tree of corridors plus
// a few loops, walls around everything dug, doors where a corridor meets a room, then the
// features each room holds (a cold brazier, the stairs, a salt shrine, chests, glowing crystals).
import {
  FLOORS, MAP, T_BRAZIER, T_DOOR, T_FLOOR, T_LAMP, T_SHRINE, T_STAIRS, T_VOID, T_WALL,
} from './config.js';
import { hash2 } from './rng.js';

export function tileIndex(x, y) {
  return y * MAP.width + x;
}

export function inBounds(x, y) {
  return x >= 0 && y >= 0 && x < MAP.width && y < MAP.height;
}

function placeRooms(rng, count, depth) {
  const rooms = [];
  for (let tries = 0; tries < 600 && rooms.length < count; tries += 1) {
    const big = depth === FLOORS.length && rooms.length === 0;
    const w = big ? 13 : rng.int(6, 11);
    const h = big ? 11 : rng.int(5, 8);
    const x = rng.int(2, MAP.width - w - 3);
    const y = rng.int(2, MAP.height - h - 3);
    const clash = rooms.some((r) => x < r.x + r.w + 3 && x + w + 3 > r.x && y < r.y + r.h + 3 && y + h + 3 > r.y);
    if (clash) continue;
    rooms.push({ x, y, w, h, cx: x + Math.floor(w / 2), cy: y + Math.floor(h / 2), kind: 'hall', lit: false });
  }
  return rooms;
}

function carveCorridor(tiles, rng, a, b) {
  let x = a.cx;
  let y = a.cy;
  const horizontalFirst = rng.chance(0.5);
  const stepX = () => {
    while (x !== b.cx) {
      tiles[tileIndex(x, y)] = T_FLOOR;
      x += Math.sign(b.cx - x);
    }
  };
  const stepY = () => {
    while (y !== b.cy) {
      tiles[tileIndex(x, y)] = T_FLOOR;
      y += Math.sign(b.cy - y);
    }
  };
  if (horizontalFirst) {
    stepX();
    stepY();
  } else {
    stepY();
    stepX();
  }
  tiles[tileIndex(x, y)] = T_FLOOR;
}

/** Prim's spanning tree over room centres, then a couple of extra short links so floors have loops. */
function connectRooms(tiles, rng, rooms) {
  const joined = [0];
  const links = [];
  while (joined.length < rooms.length) {
    let best = null;
    for (const i of joined) {
      for (let j = 0; j < rooms.length; j += 1) {
        if (joined.includes(j)) continue;
        const d = Math.abs(rooms[i].cx - rooms[j].cx) + Math.abs(rooms[i].cy - rooms[j].cy);
        if (best === null || d < best.d) best = { i, j, d };
      }
    }
    joined.push(best.j);
    links.push([best.i, best.j]);
  }
  for (let extra = 0; extra < 2; extra += 1) {
    const i = rng.int(0, rooms.length - 1);
    let j = -1;
    let bestD = Infinity;
    for (let k = 0; k < rooms.length; k += 1) {
      if (k === i || links.some(([p, q]) => (p === i && q === k) || (p === k && q === i))) continue;
      const d = Math.abs(rooms[i].cx - rooms[k].cx) + Math.abs(rooms[i].cy - rooms[k].cy);
      if (d < bestD) {
        bestD = d;
        j = k;
      }
    }
    if (j >= 0) links.push([i, j]);
  }
  for (const [i, j] of links) carveCorridor(tiles, rng, rooms[i], rooms[j]);
}

function raiseWalls(tiles) {
  for (let y = 0; y < MAP.height; y += 1) {
    for (let x = 0; x < MAP.width; x += 1) {
      if (tiles[tileIndex(x, y)] !== T_VOID) continue;
      let touches = false;
      for (let dy = -1; dy <= 1 && !touches; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = x + dx;
          const ny = y + dy;
          if (inBounds(nx, ny) && tiles[tileIndex(nx, ny)] === T_FLOOR) {
            touches = true;
            break;
          }
        }
      }
      if (touches) tiles[tileIndex(x, y)] = T_WALL;
    }
  }
}

function isWall(tiles, x, y) {
  return !inBounds(x, y) || tiles[tileIndex(x, y)] === T_WALL || tiles[tileIndex(x, y)] === T_VOID;
}

/** A door goes in each gap of a room's wall ring that has wall on both sides along the ring. */
function hangDoors(tiles, rng, rooms) {
  for (const room of rooms) {
    const ring = [];
    for (let x = room.x; x < room.x + room.w; x += 1) {
      ring.push([x, room.y - 1, 'h'], [x, room.y + room.h, 'h']);
    }
    for (let y = room.y; y < room.y + room.h; y += 1) {
      ring.push([room.x - 1, y, 'v'], [room.x + room.w, y, 'v']);
    }
    for (const [x, y, side] of ring) {
      if (tiles[tileIndex(x, y)] !== T_FLOOR) continue;
      const flanked = side === 'h'
        ? isWall(tiles, x - 1, y) && isWall(tiles, x + 1, y)
        : isWall(tiles, x, y - 1) && isWall(tiles, x, y + 1);
      if (flanked && rng.chance(0.8)) tiles[tileIndex(x, y)] = T_DOOR;
    }
  }
}

/** Steps from the start room's centre to every tile, through floors and doors. */
export function walkDistances(tiles, sx, sy) {
  const dist = new Int32Array(MAP.width * MAP.height).fill(-1);
  const queue = [tileIndex(sx, sy)];
  dist[queue[0]] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const at = queue[head];
    const x = at % MAP.width;
    const y = (at - x) / MAP.width;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      const n = tileIndex(nx, ny);
      if (dist[n] !== -1 || tiles[n] === T_WALL || tiles[n] === T_VOID) continue;
      dist[n] = dist[at] + 1;
      queue.push(n);
    }
  }
  return dist;
}

/** An interior tile of a room at least one tile from its walls and away from its centre. */
function freeSpot(tiles, rng, room, taken) {
  for (let tries = 0; tries < 40; tries += 1) {
    const x = rng.int(room.x + 1, room.x + room.w - 2);
    const y = rng.int(room.y + 1, room.y + room.h - 2);
    if (x === room.cx && y === room.cy) continue;
    if (tiles[tileIndex(x, y)] !== T_FLOOR) continue;
    if (taken.some(([tx, ty]) => Math.abs(tx - x) <= 1 && Math.abs(ty - y) <= 1)) continue;
    taken.push([x, y]);
    return [x, y];
  }
  return null;
}

/**
 * Dig floor `depth` (1 to 8). Returns the map and its features; who lives there and what lies on
 * the floor is put down afterwards (populate.js).
 */
export function digFloor(rng, depth, roomCount) {
  const tiles = new Uint8Array(MAP.width * MAP.height).fill(T_VOID);
  const rooms = placeRooms(rng, roomCount, depth);
  for (const room of rooms) {
    for (let y = room.y; y < room.y + room.h; y += 1) {
      for (let x = room.x; x < room.x + room.w; x += 1) tiles[tileIndex(x, y)] = T_FLOOR;
    }
  }
  connectRooms(tiles, rng, rooms);
  raiseWalls(tiles);
  hangDoors(tiles, rng, rooms);

  // The start is the room the stairs from above end in: the last room placed that is not the
  // great hall; the way down is the room farthest from it on foot.
  const start = rooms[rooms.length - 1];
  start.kind = 'start';
  const dist = walkDistances(tiles, start.cx, start.cy);
  let far = rooms[0];
  for (const room of rooms) {
    if (dist[tileIndex(room.cx, room.cy)] > dist[tileIndex(far.cx, far.cy)]) far = room;
  }
  if (depth === FLOORS.length) {
    far = rooms[0];
    far.kind = 'lamp';
    tiles[tileIndex(far.cx, far.cy)] = T_LAMP;
  } else {
    far.kind = 'stairs';
    tiles[tileIndex(far.cx, far.cy)] = T_STAIRS;
  }

  const taken = rooms.map((r) => [r.cx, r.cy]);
  const braziers = [];
  for (const room of rooms) {
    if (room.kind === 'lamp') continue;
    const spot = freeSpot(tiles, rng, room, taken);
    if (spot === null) continue;
    tiles[tileIndex(spot[0], spot[1])] = T_BRAZIER;
    const lit = room.kind === 'start';
    room.lit = lit;
    braziers.push({ x: spot[0], y: spot[1], lit, room: rooms.indexOf(room), flicker: rng.next() * 10 });
  }

  const halls = rooms.filter((r) => r.kind === 'hall');
  let shrine = null;
  if (halls.length > 0) {
    const room = rng.pick(halls);
    const spot = freeSpot(tiles, rng, room, taken);
    if (spot !== null) {
      room.kind = 'shrine';
      tiles[tileIndex(spot[0], spot[1])] = T_SHRINE;
      shrine = { x: spot[0], y: spot[1], used: 0 };
    }
  }

  const chests = [];
  const chestRooms = rooms.filter((r) => r.kind === 'hall');
  for (let n = 0; n < Math.min(3, chestRooms.length); n += 1) {
    const room = chestRooms.splice(rng.int(0, chestRooms.length - 1), 1)[0];
    const spot = freeSpot(tiles, rng, room, taken);
    if (spot !== null) chests.push({ x: spot[0] + 0.5, y: spot[1] + 0.5, open: false, room: rooms.indexOf(room) });
  }

  // Salt crystals grow in wall faces that look onto a floor; each glows faintly cyan.
  const crystals = [];
  for (let y = 0; y < MAP.height - 1; y += 1) {
    for (let x = 0; x < MAP.width; x += 1) {
      if (tiles[tileIndex(x, y)] !== T_WALL || tiles[tileIndex(x, y + 1)] !== T_FLOOR) continue;
      if (hash2(x * 7 + depth, y * 13) < 0.06) crystals.push({ x, y });
    }
  }

  return { tiles, rooms, start, exit: far, braziers, shrine, chests, crystals, taken };
}

/** The room whose rectangle holds tile (x, y), or -1 in a corridor. */
export function roomAt(rooms, x, y) {
  for (let i = 0; i < rooms.length; i += 1) {
    const r = rooms[i];
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return i;
  }
  return -1;
}

export function freeSpotIn(tiles, rng, room, taken) {
  return freeSpot(tiles, rng, room, taken);
}
