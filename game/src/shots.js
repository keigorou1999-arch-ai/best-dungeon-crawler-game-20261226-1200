// The screenshot scenes behind ?shot=<name>. Each digs the real floor for its seed with the game's
// own generator, walks the explored area out from the start as a player would have, and puts the
// wick-bearer in a room with the monsters, loot and fire the scene is about. Same seed, same frame.
//   cover - floor 2, a brazier just lit (+22 wick, the ring swells) mid-fight: Saltbound winding up, crab, moths (one a Cinder Moth), loot about
//   hush  - floor 3, a crab claw and the Hush in one breath: wick 46 → 14, a wide red band of lost light, eyes beyond it
//   boss  - floor 8, the Lamplighter's well: fire bolts, a raised lantern-pole, a Pit Foreman's wide swing, burning floor
//   ledger - the Tab ledger over the cover's room: 42 weapons, 10 charms, 8 floors and who lives there
//   loot  - floor 1, a chest just opened, gear spilled on the floor, the bag's tooltip open
import { FLOORS, MAP, depthStep } from './config.js';
import { walkDistances, tileIndex } from './dungeon.js';
import { makeMonster } from './monsters.js';
import { makeCharm, makeStack, makeWeapon } from './items.js';
import { lightBrazier } from './player.js';
import { updateLight } from './lighting.js';
import { spawnBurst, spawnFloater } from './particles.js';
import { slotRects } from './hud.js';
import { log } from './combat.js';
import { isSolid } from './physics.js';

/** Mark explored every tile within `reach` steps of the start, and the walls beside them. */
function exploreFrom(state, reach) {
  const floor = state.floor;
  const dist = walkDistances(floor.tiles, floor.start.cx, floor.start.cy);
  for (let y = 1; y < MAP.height - 1; y += 1) {
    for (let x = 1; x < MAP.width - 1; x += 1) {
      const i = tileIndex(x, y);
      if (dist[i] < 0 || dist[i] > reach) continue;
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) floor.explored[tileIndex(x + dx, y + dy)] = 1;
    }
  }
}

/** The room nearest the start (on foot) that has a brazier, skipping the start room itself. */
function brazierRoom(state, nth = 0) {
  const floor = state.floor;
  const dist = walkDistances(floor.tiles, floor.start.cx, floor.start.cy);
  const options = floor.braziers
    .filter((b) => floor.rooms[b.room] !== floor.start)
    .map((b) => ({ b, room: floor.rooms[b.room], d: dist[tileIndex(floor.rooms[b.room].cx, floor.rooms[b.room].cy)] }))
    .filter((o) => o.d > 0)
    .sort((a, b) => a.d - b.d);
  return options[Math.min(nth, options.length - 1)];
}

/** A free floor spot near (x, y), searching outward. */
function near(state, x, y) {
  for (let r = 0; r < 4; r += 0.5) {
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (!isSolid(state.floor.tiles[tileIndex(Math.floor(px), Math.floor(py))])) return { x: Math.floor(px) + 0.5, y: Math.floor(py) + 0.5 };
    }
  }
  return { x, y };
}

/** A floor tile you can see into but that is too dark to show, near angle `a` and distance `r`. */
function darkSpot(state, a, r) {
  const p = state.player;
  const L = state.floor.light;
  for (let da = 0; da < 3; da += 0.15) {
    for (const sign of [1, -1]) {
      for (let dr = 0; dr < 3; dr += 0.5) {
        const x = Math.floor(p.x + Math.cos(a + da * sign) * (r + dr));
        const y = Math.floor(p.y + Math.sin(a + da * sign) * (r + dr));
        const i = tileIndex(x, y);
        if (x < 1 || y < 1 || x >= MAP.width - 1 || y >= MAP.height - 1) continue;
        if (isSolid(state.floor.tiles[i]) || !L.sight[i] || L.visible[i]) continue;
        return { x: x + 0.5, y: y + 0.5 };
      }
    }
  }
  return null;
}

function addMonster(state, kind, x, y, extra = {}) {
  const at = near(state, x, y);
  const m = makeMonster(kind, at.x, at.y, 1 + 0.16 * depthStep(state.depth));
  m.awake = true;
  m.state = 'chase';
  Object.assign(m, extra);
  state.monsters.push(m);
  return m;
}

function addLoot(state, item, x, y) {
  const at = near(state, x, y);
  state.items.push({ item, x: at.x + 0.1, y: at.y - 0.1, bob: 1 });
}

function settle(state, time) {
  state.log = [];
  state.time = time;
  state.floorTime = 10;
  updateLight(state);
}

function stageCover(world) {
  const state = world.state;
  world.enterFloor(2);
  state.kills = 14;
  state.doorsOpened = 9;
  state.saltFound = 41;
  const { b, room, d } = brazierRoom(state, 3);
  exploreFrom(state, d + 34);
  // The rooms already walked through have their braziers lit, as a player would have left them.
  for (const other of state.floor.braziers) {
    if (other !== b && state.floor.explored[tileIndex(other.x, other.y)] && state.litCount < 3) lightBrazier(state, other);
  }
  lightBrazier(state, b);
  state.floaters = [];
  state.particles = [];
  const p = state.player;
  p.x = room.cx + 0.5;
  p.y = room.cy + 0.6;
  p.wick = 38;
  // The brazier caught a moment ago and gave 22: the ring has just swelled out from where wick 16 reached.
  p.gainFrom = 16;
  p.gainLife = 0.7;
  p.lostLife = 0;
  p.weapon = makeWeapon('pick', 'keen');
  p.charms = [makeCharm('boots'), null];
  p.bag = [makeStack('tallow', 2), makeStack('oil', 3), makeStack('salt', 27), makeWeapon('knives', 'thirsty'), makeCharm('saltcrown'), makeCharm('leechwax'), null, null];
  state.monsters = [];
  state.items = [];
  const sb = addMonster(state, 'saltbound', p.x + 1.3, p.y - 0.4, { state: 'windup', timer: 0.22, facing: -1 });
  sb.aim = Math.atan2(p.y - sb.y, p.x - sb.x);
  const crab = addMonster(state, 'crab', p.x - 1.6, p.y + 1.2, { hp: 15 });
  crab.facing = 1;
  addMonster(state, 'moth', p.x - 1.2, p.y - 1.6, { phase: 2 });
  addMonster(state, 'cindermoth', p.x + 3.2, p.y + 1.6, { phase: 5 });
  addLoot(state, makeStack('salt', 6), p.x - 2.6, p.y - 0.4);
  addLoot(state, makeStack('tallow', 1), p.x + 2.4, p.y + 1.9);
  addLoot(state, makeWeapon('maul', 'heavy'), p.x - 0.3, p.y + 2.1);
  addLoot(state, makeStack('salt', 4), p.x + 3.4, p.y - 1.6);
  p.aim = Math.atan2(crab.y - p.y, crab.x - p.x);
  p.facing = -1;
  p.swing = { t: 0.09, dur: 0.2, angle: p.aim, stats: { reach: 1.4, arc: 110 }, done: true };
  settle(state, 41.3);
  spawnFloater(state, crab.x + 0.1, crab.y + 0.9, '13', '#f4ecda', true);
  state.floaters[state.floaters.length - 1].life = 0.8;
  spawnBurst(state, crab.x, crab.y, '#5f9a94', 9, 2.2, 0.5, 5);
  crab.vx = Math.cos(p.aim) * 5;
  crab.vy = Math.sin(p.aim) * 5;
  state.impacts.push({ x: crab.x + 0.35, y: crab.y - 0.3, angle: p.aim + 0.6, life: 0.1 });
  spawnFloater(state, p.x + 1.0, p.y - 2.0, '+22 wick', '#ffd27a', true);
  log(state, 'You were down to wick 16 in the dark.', '#cfc8ff');
  log(state, 'The brazier catches: +22 wick, your light swells.', '#ffd27a');
  log(state, 'Your Keen Rusted Pick cracks the crab\'s shell.', '#efe6d2');
  return { screen: 'play', ui: { hover: null, prompt: null, mouse: { x: 0, y: 0 }, fade: 0 } };
}

function stageHush(world) {
  const state = world.state;
  world.enterFloor(3);
  state.kills = 27;
  state.doorsOpened = 15;
  // The widest of the nearer brazier rooms, with the wick-bearer in its middle: the floor runs on
  // past the ring on every side, so the light visibly stops where the wick says it does.
  const options = [0, 1, 2, 3, 4].map((n) => brazierRoom(state, n));
  const { room, d } = options.reduce((best, o) => (o.room.w * o.room.h > best.room.w * best.room.h ? o : best));
  exploreFrom(state, d + 14);
  const p = state.player;
  p.x = room.cx + 0.5;
  p.y = room.cy + 0.5;
  p.wick = 14;
  // A crab's claw and then the Hush, inside the same breath (floor 3 harm: 14 and 18), took 32:
  // the ring has just pulled in from where wick 46 reached, so the lost light is a wide red band.
  p.lostFrom = 46;
  p.lostLife = 0.7;
  p.weapon = makeWeapon('spear', 'long');
  p.charms = [makeCharm('hearthstone'), makeCharm('boots')];
  p.bag = [makeStack('oil', 1), makeStack('salt', 12), makeWeapon('pick', 'keen'), makeCharm('mothwing'), makeWeapon('censer', 'ember'), makeStack('salt', 3), null, null];
  state.monsters = [];
  state.items = [];
  addMonster(state, 'hush', p.x + 1.9, p.y + 1.3, { phase: 4 });
  const crab = addMonster(state, 'crab', p.x - 1.1, p.y + 0.9, { hp: 18 });
  crab.facing = 1;
  addMonster(state, 'moth', p.x + 1.1, p.y - 2.4, { burn: 1.2, phase: 2 });
  const fx = Math.floor(p.x + 1);
  const fy = Math.floor(p.y - 2);
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (!isSolid(state.floor.tiles[tileIndex(fx + dx, fy + dy)])) state.fires.push({ x: fx + dx, y: fy + dy, life: 3.5 });
  }
  addLoot(state, makeStack('oil', 1), p.x - 1.0, p.y - 1.6);
  addLoot(state, makeCharm('glasswick'), p.x - 0.4, p.y + 2.0);
  addLoot(state, makeStack('tallow', 1), p.x + 3.2, p.y - 0.6);
  addLoot(state, makeWeapon('knives', 'thirsty'), p.x + 0.6, p.y + 2.3);
  p.aim = Math.atan2(1.3, 1.9);
  p.facing = 1;
  p.swing = { t: 0.07, dur: 0.2, angle: p.aim, stats: { reach: 2.9, arc: 34 }, done: true };
  settle(state, 77.7);
  // Three more wait just past the edge of the light: seen, but only as eyes.
  for (const [a, r] of [[-0.2, 5.6], [0.5, 5.2], [1.4, 4.8]]) {
    const spot = darkSpot(state, a, r);
    if (spot) addMonster(state, a > 1 ? 'gloam' : 'hush', spot.x, spot.y, { phase: a * 3 });
  }
  updateLight(state);
  for (let n = 0; n < 24; n += 1) spawnBurst(state, fx + 0.5, fy + 0.4, n % 2 ? '#ff8a3d' : '#ffd27a', 1, 1.2, 0.8, 4);
  spawnFloater(state, p.x - 0.2, p.y - 1.4, '-32 wick', '#ff8f6a', true);
  log(state, 'A crab claw (-14), then the Hush (-18): your light pulls in.', '#ff8f6a');
  log(state, 'Wick 14. Something waits past the light.', '#cfc8ff');
  log(state, 'The moth flies into the burning oil.', '#e9dcae');
  return { screen: 'play', ui: { hover: null, prompt: null, mouse: { x: 0, y: 0 }, fade: 0 } };
}

function stageBoss(world) {
  const state = world.state;
  world.enterFloor(FLOORS.length);
  state.kills = 104;
  state.doorsOpened = 61;
  const floor = state.floor;
  const room = floor.exit;
  const dist = walkDistances(floor.tiles, floor.start.cx, floor.start.cy);
  exploreFrom(state, dist[tileIndex(room.cx, room.cy)] + 6);
  const p = state.player;
  p.x = room.cx - 1.5;
  p.y = room.cy + 2.6;
  p.wick = 74;
  p.maxWick = 120;
  p.baseMax = 120;
  p.weapon = makeWeapon('cleaver', 'ember');
  p.charms = [makeCharm('glasswick'), makeCharm('mothwing')];
  p.maxWick = 145;
  p.bag = [makeStack('tallow', 3), makeStack('oil', 2), makeStack('salt', 9), makeWeapon('censer', 'quick'), makeCharm('salteye'), makeWeapon('spear', 'keen'), makeCharm('whetstone'), makeWeapon('maul', 'thirsty')];
  state.monsters = [];
  state.items = [];
  const boss = addMonster(state, 'lamplighter', p.x + 2.7, p.y - 0.9, { state: 'chase', facing: -1 });
  boss.hp = Math.round(boss.maxHp * 0.58);
  addMonster(state, 'moth', p.x - 1.5, p.y - 1.6, { phase: 1 });
  addMonster(state, 'moth', p.x + 1.0, p.y + 1.7, { phase: 4 });
  addMonster(state, 'foreman', p.x - 2.8, p.y + 0.6, { state: 'windup', timer: 0.45, facing: 1, aim: 0 });
  state.projectiles.push({ kind: 'bolt', x: p.x + 1.1, y: p.y - 1.6, vx: -3.6, vy: 5.3, life: 1 });
  for (const [x, y, life] of [[1, 0, 3], [2, 0, 2], [1, 1, 4], [-3, -2, 2.5], [-4, -2, 1.5], [3, 2, 2.2]]) {
    const tx = Math.floor(p.x) + x;
    const ty = Math.floor(p.y) + y - 1;
    if (!isSolid(floor.tiles[tileIndex(tx, ty)])) state.fires.push({ x: tx, y: ty, life });
  }
  addLoot(state, makeStack('tallow', 1), p.x - 0.4, p.y + 2.0);
  p.aim = Math.atan2(boss.y - p.y, boss.x - p.x);
  p.facing = 1;
  p.swing = { t: 0.1, dur: 0.2, angle: p.aim, stats: { reach: 1.45, arc: 95 }, done: true };
  settle(state, 133.2);
  spawnFloater(state, boss.x + 1.55, boss.y - 0.2, '-24', '#ffd27a', true);
  spawnBurst(state, boss.x, boss.y - 0.4, '#ffb35c', 14, 3, 0.6, 5);
  state.impacts.push({ x: boss.x - 0.3, y: boss.y - 0.2, angle: p.aim + 0.6, life: 0.1 });
  log(state, `Floor ${FLOORS.length}: The Lamplighter's Well.`, '#ffd27a');
  log(state, '"Who carries a light into my well?"', '#ffd27a');
  log(state, 'The Lamplighter drinks a brazier dry.', '#ffb35c');
  log(state, 'Your Ember Salt Cleaver sets its robes alight.', '#efe6d2');
  boss.burn = 2;
  return { screen: 'play', ui: { hover: null, prompt: null, mouse: { x: 0, y: 0 }, fade: 0 } };
}

function stageLoot(world) {
  const state = world.state;
  const floor = state.floor;
  state.kills = 5;
  state.doorsOpened = 4;
  const chest = floor.chests[0];
  const room = floor.rooms[chest.room];
  const dist = walkDistances(floor.tiles, floor.start.cx, floor.start.cy);
  exploreFrom(state, dist[tileIndex(room.cx, room.cy)] + 5);
  const brazier = floor.braziers.find((b) => b.room === chest.room);
  if (brazier) lightBrazier(state, brazier);
  state.floaters = [];
  const p = state.player;
  p.x = chest.x - 1.1;
  p.y = chest.y + 0.4;
  p.wick = 88;
  p.weapon = makeWeapon('spear');
  p.bag = [makeStack('tallow', 3), makeStack('oil', 2), makeStack('salt', 14), makeWeapon('pick'), makeCharm('boots'), null, null, null];
  state.monsters = [];
  state.items = [];
  chest.open = true;
  addLoot(state, makeWeapon('cleaver', 'keen'), chest.x + 0.9, chest.y + 1.0);
  addLoot(state, makeStack('salt', 9), chest.x - 0.2, chest.y + 1.3);
  addLoot(state, makeStack('oil', 1), chest.x + 1.4, chest.y - 0.2);
  addMonster(state, 'crab', p.x + 4.2, p.y + 1.5, { facing: -1 });
  addMonster(state, 'moth', p.x - 3.4, p.y - 1.4, { phase: 3 });
  p.aim = 0.4;
  p.facing = 1;
  settle(state, 25.5);
  spawnBurst(state, chest.x, chest.y, '#e8e2d0', 16, 2.4, 0.7, 4);
  log(state, 'The brazier catches. The room is yours.', '#ffb35c');
  log(state, 'The chest cracks open, salt spilling out.', '#e8e2d0');
  log(state, 'Keen Salt Cleaver: 24 damage, slow, splits crab shells.', '#ffd27a');
  const rect = slotRects().bag[3];
  return {
    screen: 'play',
    ui: { hover: 'bag3', prompt: { label: 'Take Keen Salt Cleaver' }, mouse: { x: rect.x + 30, y: rect.y + 30 }, fade: 0 },
  };
}

/** Play the real rules for `seconds` with a simple bot (walk at the nearest monster, swing, light braziers). */
function stageLive(world, seconds, dieAtEnd) {
  const state = world.state;
  let t = 0;
  for (let i = 0; i < seconds * 60; i += 1) {
    t += 1 / 60;
    const p = state.player;
    const target = state.monsters.find((m) => m.awake) ?? state.floor.braziers.find((b) => !b.lit) ?? p;
    const tx = target.x + (target.hp === undefined ? 0.5 : 0);
    const ty = target.y + (target.hp === undefined ? 1.5 : 0);
    const dx = tx - p.x;
    const dy = ty - p.y;
    world.step(1 / 60, {
      moveX: Math.abs(dx) > 0.4 ? Math.sign(dx) : Math.sin(t), moveY: Math.abs(dy) > 0.4 ? Math.sign(dy) : Math.cos(t),
      aimX: tx, aimY: ty, attack: i % 12 === 0, throw: false, interact: i % 20 === 0, quaff: p.wick < 40 && i % 60 === 0, slot: -1,
    });
    if (state.over) break;
  }
  if (dieAtEnd && !state.over) {
    state.player.wick = 0;
    state.over = true;
    state.cause = 'a Saltbound';
  }
  state.sounds.length = 0;
  return { screen: dieAtEnd ? 'dead' : 'play', ui: { hover: null, prompt: null, mouse: { x: 0, y: 0 }, fade: 0 } };
}

export function stageShot(name, world) {
  if (name === 'live') return stageLive(world, 25, false);
  if (name === 'dead') return stageLive(world, 40, true);
  if (name === 'cover') return stageCover(world);
  if (name === 'hush') return stageHush(world);
  if (name === 'boss') return stageBoss(world);
  if (name === 'loot') return stageLoot(world);
  if (name === 'ledger') return { ...stageCover(world), screen: 'ledger' };
  world.state.time = 0.52;
  return { screen: 'title', ui: { best: 0 } };
}
