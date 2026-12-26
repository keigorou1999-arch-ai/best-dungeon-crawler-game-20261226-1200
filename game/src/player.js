// The wick-bearer: walking (WASD), swinging the equipped weapon toward the mouse, throwing oil,
// eating tallow, the slow burn of the wick, and everything E does (take gear, open chests, light
// braziers, offer salt, take the stairs, light the Great Lamp).
import { CHARM_SLOTS, INVENTORY_SLOTS, PLAYER_RADIUS, PLAYER_SPEED, WICK, T_DOOR, T_DOOR_OPEN, MAP } from './config.js';
import { moveBody, angleDiff, distance, isSolid, tileAt } from './physics.js';
import { lineOfSight } from './fov.js';
import { isStackable, itemName, makeStack, makeWeapon, rollChest, weaponStats } from './items.js';
import { MONSTERS } from './monsters.js';
import { dropItems, hurtMonster, log } from './combat.js';
import { spawnBurst, spawnFloater } from './particles.js';
import { roomAt } from './dungeon.js';

export function makePlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0, aim: 0, facing: 1, wick: WICK.start, maxWick: WICK.start,
    weapon: makeWeapon('pick'), charms: [null, null],
    bag: [makeStack('tallow', 2), makeStack('oil', 2), null, null, null, null, null, null],
    cooldown: 0, swing: null, invuln: 0, hurt: 0, walk: 0, throwCd: 0,
  };
}

function hasCharm(p, base) {
  return p.charms.some((c) => c && c.base === base);
}

/** Put an item in the bag (stacking where it can); false when there is no room. */
export function addToBag(p, item) {
  if (isStackable(item)) {
    const stack = p.bag.find((s) => s && s.kind === item.kind);
    if (stack) {
      stack.count += item.count;
      return true;
    }
  }
  const free = p.bag.indexOf(null);
  if (free === -1) return false;
  p.bag[free] = item;
  return true;
}

function countOf(p, kind) {
  return p.bag.reduce((n, s) => n + (s && s.kind === kind ? s.count : 0), 0);
}

function takeOne(p, kind) {
  const i = p.bag.findIndex((s) => s && s.kind === kind);
  if (i === -1) return false;
  p.bag[i].count -= 1;
  if (p.bag[i].count <= 0) p.bag[i] = null;
  return true;
}

/** Remember how far the light reached before it grew, so the ring can show the light won back. */
function markGain(p) {
  p.gainFrom = Math.min(p.gainLife > 0 ? p.gainFrom : Infinity, p.wick);
  p.gainLife = 0.9;
}

export function eatTallow(state) {
  const p = state.player;
  if (p.wick > p.maxWick - 5) {
    log(state, 'Your wick is already long. Keep the tallow.', '#a89c86');
    return;
  }
  if (!takeOne(p, 'tallow')) {
    log(state, 'No tallow left.', '#a89c86');
    return;
  }
  const gain = hasCharm(p, 'hearthstone') ? 45 : 30;
  markGain(p);
  p.wick = Math.min(p.maxWick, p.wick + gain);
  spawnFloater(state, p.x, p.y - 0.8, `+${gain}`, '#ffd27a');
  spawnBurst(state, p.x, p.y - 0.4, '#ffd27a', 12, 2.5, 0.7, 4);
  state.sounds.push('tallow');
}

/** Use bag slot i: tallow is eaten, gear is equipped (swapping with what was worn). */
export function useSlot(state, i) {
  const p = state.player;
  const item = p.bag[i];
  if (!item) return;
  if (item.kind === 'tallow') eatTallow(state);
  else if (item.kind === 'oil') log(state, 'Right-click to throw oil where you aim.', '#a89c86');
  else if (item.kind === 'weapon') {
    p.bag[i] = p.weapon;
    p.weapon = item;
    log(state, `You ready the ${itemName(item)}.`, '#ffd27a');
    state.sounds.push('equip');
  } else if (item.kind === 'charm') {
    const free = p.charms.indexOf(null);
    if (free !== -1) {
      p.charms[free] = item;
      p.bag[i] = null;
    } else {
      p.bag[i] = p.charms[0];
      p.charms[0] = p.charms[1];
      p.charms[1] = item;
    }
    applyCharms(p);
    log(state, `You wear the ${itemName(item)}.`, '#ffd27a');
    state.sounds.push('equip');
  }
}

/** Charms that change a number (the Glass Wick's extra wick) are applied here. */
export function applyCharms(p) {
  const base = p.baseMax ?? p.maxWick;
  p.baseMax = base;
  p.maxWick = base + (hasCharm(p, 'glasswick') ? 25 : 0);
  p.wick = Math.min(p.wick, p.maxWick);
}

export function startSwing(state) {
  const p = state.player;
  if (p.cooldown > 0 || state.over) return;
  const stats = weaponStats(p.weapon);
  if (hasCharm(p, 'whetstone')) stats.damage += 4;
  if (hasCharm(p, 'bellows')) stats.cooldown *= 0.85;
  p.cooldown = stats.cooldown;
  p.swing = { t: 0, dur: 0.2, angle: p.aim, stats, done: false };
  state.sounds.push('swing');
}

function resolveSwing(state) {
  const p = state.player;
  const { stats, angle } = p.swing;
  let hits = 0;
  for (const m of state.monsters) {
    if (m.dead) continue;
    const def = MONSTERS[m.kind];
    const d = distance(p, m);
    if (d > stats.reach + def.radius) continue;
    const a = Math.atan2(m.y - p.y, m.x - p.x);
    if (stats.arc < 360 && Math.abs(angleDiff(a, angle)) > (stats.arc / 2) * (Math.PI / 180) + 0.15) continue;
    if (!lineOfSight(state.floor.tiles, p.x, p.y, m.x, m.y)) continue;
    const burn = stats.burn || hasCharm(p, 'emberring');
    hurtMonster(state, m, stats.damage, Math.cos(a) * stats.knock, Math.sin(a) * stats.knock, burn);
    hits += 1;
  }
  if (hits > 0 && stats.drink) {
    const back = Math.min(stats.drink * hits, p.maxWick - p.wick);
    p.wick += back;
    if (back > 0) spawnFloater(state, p.x + 0.4, p.y - 0.9, `+${back} wick`, '#ffd27a');
  }
  if (hits > 0) {
    state.hitstop = 0.05;
    state.shake = Math.max(state.shake, 0.12);
    state.sounds.push('hit');
  }
}

export function throwOil(state, tx, ty) {
  const p = state.player;
  if (p.throwCd > 0 || state.over) return;
  if (countOf(p, 'oil') === 0) {
    log(state, 'No oil left to throw.', '#a89c86');
    return;
  }
  takeOne(p, 'oil');
  p.throwCd = 0.5;
  const a = Math.atan2(ty - p.y, tx - p.x);
  // The flask flies at most 6 tiles and stops short of the first wall in its way.
  let d = 0;
  const want = Math.min(6, Math.hypot(tx - p.x, ty - p.y));
  while (d + 0.25 <= want && !isSolid(tileAt(state.floor.tiles, p.x + Math.cos(a) * (d + 0.25), p.y + Math.sin(a) * (d + 0.25)))) d += 0.25;
  state.projectiles.push({
    kind: 'oil', x: p.x, y: p.y, sx: p.x, sy: p.y, tx: p.x + Math.cos(a) * d, ty: p.y + Math.sin(a) * d, t: 0, dur: 0.25 + d * 0.06,
  });
  state.sounds.push('throw');
}

/** How many more braziers this floor wants lit before the salt over its stairs melts. */
export function sealLeft(state) {
  const lit = state.floor.braziers.filter((b) => b.lit && state.floor.rooms[b.room] !== state.floor.start).length;
  return Math.max(0, state.floorDef.seal - lit);
}

/** What E would do right now, as {label, act}; null when nothing is in reach. */
export function nearestInteraction(state) {
  const p = state.player;
  const floor = state.floor;
  let best = null;
  const offer = (d, label, act) => {
    if (d < 1.45 && (best === null || d < best.d)) best = { d, label, act };
  };
  for (const ground of state.items) {
    if (ground.item.kind !== 'weapon' && ground.item.kind !== 'charm') continue;
    offer(distance(p, ground) - 0.2, `Take ${itemName(ground.item)}`, () => takeGear(state, ground));
  }
  for (const chest of floor.chests) {
    if (!chest.open) offer(distance(p, chest), 'Open the salt-crusted chest', () => openChest(state, chest));
  }
  for (const b of floor.braziers) {
    if (!b.lit) offer(distance(p, { x: b.x + 0.5, y: b.y + 0.5 }), `Light the brazier (+${brazierGift(p, b)} wick)`, () => lightBrazier(state, b));
  }
  if (floor.shrine) {
    const s = floor.shrine;
    const salt = countOf(p, 'salt');
    offer(distance(p, { x: s.x + 0.5, y: s.y + 0.5 }), salt >= 20 ? 'Offer 20 salt at the shrine (+10 most wick)' : `The shrine wants 20 salt (you have ${salt})`, () => offerSalt(state));
  }
  if (floor.stairs) {
    const short = sealLeft(state);
    const label = short > 0 ? `Salt seals the stairs: light ${short} more brazier${short > 1 ? 's' : ''}` : `Descend to floor ${state.depth + 1}`;
    offer(distance(p, { x: floor.stairs.x + 0.5, y: floor.stairs.y + 0.5 }), label, () => {
      if (short === 0) state.descend = true;
      else log(state, 'The salt over the stairs will only melt in a lit well.', '#e8e2d0');
    });
  }
  if (floor.lamp && !floor.lamp.lit) {
    offer(distance(p, { x: floor.lamp.x + 0.5, y: floor.lamp.y + 0.5 }), state.bossDown ? 'Light the Great Lamp' : 'The Great Lamp is cold. Its keeper still walks.', () => {
      if (state.bossDown) {
        floor.lamp.lit = true;
        state.won = true;
        state.sounds.push('brazier');
        log(state, 'The Great Lamp burns. The Saltwell is lit.', '#ffd27a');
      }
    });
  }
  return best;
}

function takeGear(state, ground) {
  const p = state.player;
  const item = ground.item;
  state.items.splice(state.items.indexOf(ground), 1);
  if (item.kind === 'weapon') {
    const old = p.weapon;
    p.weapon = item;
    if (!addToBag(p, old)) dropItems(state, p.x, p.y, [old]);
    log(state, `You take the ${itemName(item)}: ${weaponStats(item).note}.`, '#ffd27a');
  } else {
    const free = p.charms.indexOf(null);
    if (free !== -1) p.charms[free] = item;
    else if (!addToBag(p, item)) {
      dropItems(state, p.x, p.y, [p.charms[0]]);
      p.charms[0] = item;
    }
    applyCharms(p);
    log(state, `You take the ${itemName(item)}.`, '#ffd27a');
  }
  state.sounds.push('equip');
}

function openChest(state, chest) {
  chest.open = true;
  dropItems(state, chest.x, chest.y + 0.4, rollChest(state.loot, state.depth));
  spawnBurst(state, chest.x, chest.y, '#e8e2d0', 16, 3, 0.7, 4);
  log(state, 'The chest cracks open, salt spilling out.', '#e8e2d0');
  state.sounds.push('chest');
}

/** Wick a brazier gives when lit: +22, or +8 when a Snuffer (or the Lamplighter) put it out; twice that with the Hearthstone. */
export function brazierGift(p, b) {
  const base = b.relit ? WICK.relitGift : WICK.brazierGift;
  return hasCharm(p, 'hearthstone') ? base * 2 : base;
}

export function lightBrazier(state, b) {
  const p = state.player;
  b.lit = true;
  const gift = brazierGift(p, b);
  markGain(p);
  p.wick = Math.min(p.maxWick, p.wick + gift);
  const room = state.floor.rooms[b.room];
  if (room) {
    room.lit = true;
    for (let y = room.y - 1; y <= room.y + room.h; y += 1) {
      for (let x = room.x - 1; x <= room.x + room.w; x += 1) state.floor.explored[y * MAP.width + x] = 1;
    }
  }
  state.litCount += 1;
  spawnBurst(state, b.x + 0.5, b.y + 0.3, '#ffb35c', 24, 4, 0.9, 5);
  spawnFloater(state, b.x + 0.5, b.y - 0.4, `+${gift}`, '#ffd27a');
  log(state, 'The brazier catches. The room is yours.', '#ffb35c');
  if (state.floor.stairs) {
    const short = sealLeft(state);
    if (short === 0 && !state.floor.unsealed) {
      state.floor.unsealed = true;
      log(state, 'Far off, the salt over the stairs cracks and melts.', '#ffd27a');
    }
  }
  state.sounds.push('brazier');
}

function offerSalt(state) {
  const p = state.player;
  if (countOf(p, 'salt') < 20) return;
  let owed = 20;
  for (let i = 0; i < p.bag.length && owed > 0; i += 1) {
    const s = p.bag[i];
    if (!s || s.kind !== 'salt') continue;
    const take = Math.min(owed, s.count);
    s.count -= take;
    owed -= take;
    if (s.count <= 0) p.bag[i] = null;
  }
  p.baseMax = (p.baseMax ?? p.maxWick) + 10;
  applyCharms(p);
  p.wick = Math.min(p.maxWick, p.wick + 10);
  state.floor.shrine.used += 1;
  spawnBurst(state, state.floor.shrine.x + 0.5, state.floor.shrine.y + 0.3, '#e8e2d0', 20, 3, 0.9, 4);
  log(state, 'The salt is taken. Your wick grows longer.', '#e8e2d0');
  state.sounds.push('shrine');
}

/** Pick up what lies underfoot: salt, tallow and oil go straight into the bag. */
function gatherUnderfoot(state) {
  const p = state.player;
  for (let i = state.items.length - 1; i >= 0; i -= 1) {
    const ground = state.items[i];
    if (!isStackable(ground.item) || distance(p, ground) > 0.6) continue;
    if (ground.item.kind === 'salt' && hasCharm(p, 'saltcrown') && !ground.crowned) {
      ground.item = makeStack('salt', ground.item.count * 2);
      ground.crowned = true;
    }
    if (!addToBag(p, ground.item)) continue;
    state.items.splice(i, 1);
    if (ground.item.kind === 'salt') state.saltFound += ground.item.count;
    spawnFloater(state, ground.x, ground.y - 0.4, `+${ground.item.count} ${ground.item.kind}`, '#e8e2d0');
    state.sounds.push('pickup');
  }
}

export function updatePlayer(state, controls, dt) {
  const p = state.player;
  p.cooldown = Math.max(0, p.cooldown - dt);
  p.throwCd = Math.max(0, p.throwCd - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  p.hurt = Math.max(0, p.hurt - dt);
  p.lostLife = Math.max(0, (p.lostLife ?? 0) - dt);
  p.gainLife = Math.max(0, (p.gainLife ?? 0) - dt);
  if (state.over) return;
  p.aim = Math.atan2(controls.aimY - p.y, controls.aimX - p.x);
  p.facing = Math.cos(p.aim) >= 0 ? 1 : -1;
  let mx = controls.moveX;
  let my = controls.moveY;
  const len = Math.hypot(mx, my);
  if (len > 1) {
    mx /= len;
    my /= len;
  }
  const speed = PLAYER_SPEED * (hasCharm(p, 'boots') ? 1.15 : 1) * (p.swing ? 0.55 : 1);
  const door = moveBody(state.floor.tiles, p, (mx * speed + p.vx) * dt, (my * speed + p.vy) * dt, PLAYER_RADIUS);
  p.vx *= Math.max(0, 1 - 10 * dt);
  p.vy *= Math.max(0, 1 - 10 * dt);
  if (door) {
    const i = door.y * MAP.width + door.x;
    if (state.floor.tiles[i] === T_DOOR) {
      state.floor.tiles[i] = T_DOOR_OPEN;
      state.sounds.push('door');
      state.doorsOpened += 1;
    }
  }
  p.walk = len > 0.1 ? p.walk + dt : 0;
  // A puff of salt dust at each footfall.
  if (len > 0.1 && Math.floor(p.walk * 6.5) !== Math.floor((p.walk - dt) * 6.5)) {
    spawnBurst(state, p.x - mx * 0.2, p.y + 0.28, '#b9b2a0', 3, 1.2, 0.35, 3);
  }
  if (p.swing) {
    p.swing.t += dt;
    if (!p.swing.done && p.swing.t >= 0.05) {
      p.swing.done = true;
      resolveSwing(state);
    }
    if (p.swing.t >= p.swing.dur) p.swing = null;
  }
  // The wick burns down; a lit brazier's warmth mends it.
  let burn = WICK.burn + state.floorDef.burn;
  for (const b of state.floor.braziers) {
    if (!b.lit) continue;
    const d = Math.hypot(b.x + 0.5 - p.x, b.y + 0.5 - p.y);
    if (d < 4.5 && roomAt(state.floor.rooms, Math.floor(p.x), Math.floor(p.y)) === b.room) {
      burn = -WICK.hearth * (hasCharm(p, 'hearthstone') ? 2 : 1);
      break;
    }
  }
  p.wick = Math.max(0, Math.min(p.maxWick, p.wick - burn * dt));
  if (p.wick <= 0 && !state.over) {
    state.over = true;
    state.cause = 'the wick burned out';
    log(state, 'Your wick burned down to nothing.', '#ff8a6a');
    state.sounds.push('death');
  }
  gatherUnderfoot(state);
}
