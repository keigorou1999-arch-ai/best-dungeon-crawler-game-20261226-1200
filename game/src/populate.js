// Builds a playable floor from a dug one: who lives in which room (more and tougher the deeper you
// go), salt and supplies left lying about, a piece of gear on the floor, and the floor's own light.
import { FLOORS, MAP, T_LAMP, T_STAIRS, depthStep } from './config.js';
import { digFloor, freeSpotIn, tileIndex } from './dungeon.js';
import { createLightGrid } from './lighting.js';
import { makeMonster } from './monsters.js';
import { makeStack, rollGear } from './items.js';

export function buildFloor(rng, depth) {
  const def = FLOORS[depth - 1];
  const dug = digFloor(rng, depth, def.rooms);
  const floor = {
    ...dug,
    depth,
    ambient: def.ambient,
    explored: new Uint8Array(MAP.width * MAP.height),
    light: createLightGrid(),
    stairs: null,
    lamp: null,
  };
  if (dug.tiles[tileIndex(dug.exit.cx, dug.exit.cy)] === T_STAIRS) floor.stairs = { x: dug.exit.cx, y: dug.exit.cy };
  if (dug.tiles[tileIndex(dug.exit.cx, dug.exit.cy)] === T_LAMP) floor.lamp = { x: dug.exit.cx, y: dug.exit.cy, lit: false };

  const toughness = 1 + 0.16 * depthStep(depth);
  const monsters = [];
  const items = [];
  const others = dug.rooms.filter((r) => r !== dug.start);
  const taken = dug.taken;
  const place = (room) => {
    const spot = freeSpotIn(dug.tiles, rng, room, taken);
    return spot ? { x: spot[0] + 0.5, y: spot[1] + 0.5 } : null;
  };

  for (const [kind, count] of Object.entries(def.monsters)) {
    for (let n = 0; n < count; n += 1) {
      const room = kind === 'lamplighter' ? dug.exit : rng.pick(others);
      const at = kind === 'lamplighter' ? { x: dug.exit.cx + 0.5, y: dug.exit.cy + 2.5 } : place(room);
      if (at) monsters.push(makeMonster(kind, at.x, at.y, toughness));
    }
  }

  for (const room of others) {
    if (rng.chance(0.6)) {
      const at = place(room);
      if (at) items.push({ item: makeStack('salt', rng.int(2, 5) + depth), ...at, bob: rng.next() * 6 });
    }
  }
  const supplies = [['tallow', 3], ['oil', 2]];
  for (const [kind, count] of supplies) {
    for (let n = 0; n < count; n += 1) {
      const at = place(rng.pick(others));
      if (at) items.push({ item: makeStack(kind, 1), ...at, bob: rng.next() * 6 });
    }
  }
  const gearAt = place(rng.pick(others));
  if (gearAt) items.push({ item: rollGear(rng, depth), ...gearAt, bob: 0 });

  return { floor, monsters, items };
}
