// The Saltwell's dwellers and how each one fights:
//   Tallow Moth  - fast, erratic, drinks your light on contact, then darts off; flies into fire.
//   Brine Crab   - slow and shelled (light blows glance off), winds up and charges in a line.
//   Saltbound    - a salted miner; raises its pick (you see the arc coming) and strikes there.
//   The Hush     - lives in the dark: it cannot enter bright light, so a low wick lets it close.
//   Lamplighter  - the floor-5 keeper: throws fire, drinks lit braziers, calls moths.
import { MAP, T_FLOOR, T_DOOR_OPEN, T_STAIRS } from './config.js';
import { isSolid, moveBody, angleDiff, distance } from './physics.js';
import { lineOfSight } from './fov.js';
import { brightness } from './lighting.js';
import { hurtPlayer, log } from './combat.js';
import { spawnBurst } from './particles.js';

export const MONSTERS = {
  moth: { name: 'Tallow Moth', hp: 7, speed: 3.3, radius: 0.28, damage: 5, sprite: 'moth', blood: '#e9dcae', knockTaken: 7 },
  crab: { name: 'Brine Crab', hp: 26, speed: 1.25, radius: 0.38, damage: 12, sprite: 'crab', blood: '#5f9a94', knockTaken: 2.5, shell: true },
  saltbound: { name: 'Saltbound', hp: 24, speed: 1.95, radius: 0.33, damage: 14, sprite: 'saltbound', blood: '#e6dcc4', knockTaken: 4 },
  hush: { name: 'The Hush', hp: 20, speed: 3.0, radius: 0.33, damage: 16, sprite: 'hush', blood: '#3a3550', knockTaken: 5 },
  lamplighter: { name: 'The Lamplighter', hp: 220, speed: 1.6, radius: 0.55, damage: 20, sprite: 'lamplighter', blood: '#ffb35c', knockTaken: 0.6 },
};

let nextId = 1;

export function makeMonster(kind, x, y, toughness = 1) {
  const def = MONSTERS[kind];
  const hp = Math.round(def.hp * toughness);
  return {
    id: nextId++, kind, x, y, hp, maxHp: hp, vx: 0, vy: 0, state: 'idle', timer: 0, cooldown: 1,
    aim: 0, facing: 1, flash: 0, burn: 0, awake: false, touch: 0, phase: x * 3.1 + y,
    dead: false, summon: 8, snuff: 7, bolt: 2,
  };
}

/** Steps from the player's tile to every reachable tile; monsters walk down it when they cannot see you. */
export function buildFlowField(state) {
  const { floor, player } = state;
  const dist = state.flow ?? new Int16Array(MAP.width * MAP.height);
  state.flow = dist;
  dist.fill(-1);
  const start = Math.floor(player.y) * MAP.width + Math.floor(player.x);
  const queue = [start];
  dist[start] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const at = queue[head];
    if (dist[at] > 40) continue;
    const x = at % MAP.width;
    const y = (at - x) / MAP.width;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP.width || ny >= MAP.height) continue;
      const n = ny * MAP.width + nx;
      if (dist[n] !== -1) continue;
      const tile = floor.tiles[n];
      if (tile !== T_FLOOR && tile !== T_DOOR_OPEN && tile !== T_STAIRS) continue;
      dist[n] = dist[at] + 1;
      queue.push(n);
    }
  }
}

/** A unit direction toward the player: straight when in sight, else down the flow field. */
function wayToPlayer(state, m) {
  const p = state.player;
  if (lineOfSight(state.floor.tiles, m.x, m.y, p.x, p.y)) {
    const d = Math.hypot(p.x - m.x, p.y - m.y) || 1;
    return [(p.x - m.x) / d, (p.y - m.y) / d];
  }
  const flow = state.flow;
  const tx = Math.floor(m.x);
  const ty = Math.floor(m.y);
  const here = flow[ty * MAP.width + tx];
  let best = null;
  let bestD = here < 0 ? 9999 : here;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const d = flow[(ty + dy) * MAP.width + tx + dx];
    if (d >= 0 && d < bestD) {
      bestD = d;
      best = [dx, dy];
    }
  }
  if (best === null) return [0, 0];
  const gx = tx + best[0] + 0.5 - m.x;
  const gy = ty + best[1] + 0.5 - m.y;
  const len = Math.hypot(gx, gy) || 1;
  return [gx / len, gy / len];
}

function walk(state, m, dirX, dirY, speed, dt) {
  const r = MONSTERS[m.kind].radius;
  moveBody(state.floor.tiles, m, dirX * speed * dt, dirY * speed * dt, r);
  if (Math.abs(dirX) > 0.1) m.facing = dirX > 0 ? 1 : -1;
}

function notice(state, m, dist) {
  if (m.awake) return;
  const p = state.player;
  const lit = brightness(state.floor, m.x, m.y) > 0.15;
  if ((dist < 8.5 && lit) || dist < 3.5) {
    if (lineOfSight(state.floor.tiles, m.x, m.y, p.x, p.y)) m.awake = true;
  }
}

function touchPlayer(state, m, dist, damage, cooldown) {
  const p = state.player;
  if (m.touch > 0 || dist > MONSTERS[m.kind].radius + 0.34) return false;
  m.touch = cooldown;
  const hit = hurtPlayer(state, damage, m.kind);
  if (hit) {
    const d = dist || 1;
    p.vx += ((p.x - m.x) / d) * 6;
    p.vy += ((p.y - m.y) / d) * 6;
  }
  return hit;
}

function updateMoth(state, m, dt, dist) {
  const p = state.player;
  // Moths are drawn to the nearest open flame before you.
  let target = p;
  for (const fire of state.fires) {
    const fd = Math.hypot(fire.x + 0.5 - m.x, fire.y + 0.5 - m.y);
    if (fd < 5) {
      target = { x: fire.x + 0.5, y: fire.y + 0.5 };
      break;
    }
  }
  if (m.state === 'flee') {
    m.timer -= dt;
    walk(state, m, (m.x - p.x) / (dist || 1), (m.y - p.y) / (dist || 1), 3.0, dt);
    if (m.timer <= 0) m.state = 'chase';
    return;
  }
  let [dx, dy] = target === p ? wayToPlayer(state, m) : [(target.x - m.x), (target.y - m.y)];
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;
  const wobble = Math.sin(state.time * 7 + m.phase) * 0.9;
  walk(state, m, dx - dy * wobble, dy + dx * wobble, MONSTERS.moth.speed, dt);
  if (target === p && touchPlayer(state, m, dist, MONSTERS.moth.damage, 1.1)) {
    m.state = 'flee';
    m.timer = 0.8;
    log(state, 'A moth drinks at your flame.', '#e9dcae');
  }
}

function updateCrab(state, m, dt, dist) {
  const p = state.player;
  const def = MONSTERS.crab;
  if (m.state === 'windup') {
    m.timer -= dt;
    if (m.timer <= 0) {
      m.state = 'dash';
      m.timer = 0.5;
      state.sounds.push('dash');
    }
    return;
  }
  if (m.state === 'dash') {
    m.timer -= dt;
    const before = { x: m.x, y: m.y };
    walk(state, m, Math.cos(m.aim), Math.sin(m.aim), 8, dt);
    touchPlayer(state, m, distance(m, p), def.damage, 0.8);
    if (m.timer <= 0 || distance(before, m) < 0.02) {
      m.state = 'recover';
      m.timer = 0.9;
    }
    return;
  }
  if (m.state === 'recover') {
    m.timer -= dt;
    if (m.timer <= 0) m.state = 'chase';
    return;
  }
  const [dx, dy] = wayToPlayer(state, m);
  walk(state, m, dx, dy, def.speed, dt);
  touchPlayer(state, m, dist, Math.round(def.damage / 2), 1.0);
  m.cooldown -= dt;
  if (dist < 5 && m.cooldown <= 0 && lineOfSight(state.floor.tiles, m.x, m.y, p.x, p.y)) {
    m.state = 'windup';
    m.timer = 0.65;
    m.cooldown = 2.6;
    m.aim = Math.atan2(p.y - m.y, p.x - m.x);
  }
}

function updateSaltbound(state, m, dt, dist) {
  const p = state.player;
  const def = MONSTERS.saltbound;
  if (m.state === 'windup') {
    m.timer -= dt;
    if (m.timer <= 0) {
      m.state = 'recover';
      m.timer = 0.6;
      m.strike = 0.15;
      state.sounds.push('swing');
      const a = Math.atan2(p.y - m.y, p.x - m.x);
      if (distance(m, p) < 1.75 && Math.abs(angleDiff(a, m.aim)) < 0.95) hurtPlayer(state, def.damage, 'saltbound');
    }
    return;
  }
  if (m.state === 'recover') {
    m.timer -= dt;
    if (m.timer <= 0) m.state = 'chase';
    return;
  }
  const [dx, dy] = wayToPlayer(state, m);
  if (dist > 1.1) walk(state, m, dx, dy, def.speed, dt);
  if (dist < 1.5) {
    m.state = 'windup';
    m.timer = 0.55;
    m.aim = Math.atan2(p.y - m.y, p.x - m.x);
  }
}

function updateHush(state, m, dt, dist) {
  const def = MONSTERS.hush;
  const p = state.player;
  const here = brightness(state.floor, m.x, m.y);
  // Brazier light and fire scorch it; it shrinks away from your torch unless it is close enough to lunge.
  let scorch = 0;
  for (const b of state.floor.braziers) if (b.lit && Math.hypot(b.x + 0.5 - m.x, b.y + 0.5 - m.y) < 5) scorch = 1;
  for (const f of state.fires) if (Math.hypot(f.x + 0.5 - m.x, f.y + 0.5 - m.y) < 1.6) scorch = 1;
  if (scorch) {
    m.hp -= 18 * dt;
    m.flash = 0.05;
    if (m.hp <= 0) {
      m.hp = 0;
    }
  }
  const [dx, dy] = wayToPlayer(state, m);
  const nx = m.x + dx * 0.6;
  const ny = m.y + dy * 0.6;
  const ahead = brightness(state.floor, nx, ny);
  // Lunge range is short: a full torch keeps the dark (and the Hush) about 2.5 tiles off.
  if (dist < 1.4 || ahead < 0.45) {
    walk(state, m, dx, dy, dist < 1.4 ? def.speed * 1.4 : def.speed, dt);
    m.state = 'stalk';
  } else {
    m.state = 'lurk';
    if (here > 0.6) walk(state, m, -dx, -dy, def.speed * 0.7, dt);
  }
  touchPlayer(state, m, dist, def.damage, 1.2);
}

function updateLamplighter(state, m, dt, dist) {
  const p = state.player;
  const def = MONSTERS.lamplighter;
  m.bolt -= dt;
  m.snuff -= dt;
  m.summon -= dt;
  if (m.state === 'windup') {
    m.timer -= dt;
    if (m.timer <= 0) {
      m.state = 'recover';
      m.timer = 0.7;
      m.strike = 0.18;
      state.sounds.push('swing');
      const a = Math.atan2(p.y - m.y, p.x - m.x);
      if (distance(m, p) < 2.2 && Math.abs(angleDiff(a, m.aim)) < 1.1) hurtPlayer(state, def.damage, 'lamplighter');
    }
    return;
  }
  if (m.state === 'recover') {
    m.timer -= dt;
    if (m.timer <= 0) m.state = 'chase';
    return;
  }
  const [dx, dy] = wayToPlayer(state, m);
  if (dist > 1.6) walk(state, m, dx, dy, def.speed, dt);
  if (dist < 1.9) {
    m.state = 'windup';
    m.timer = 0.7;
    m.aim = Math.atan2(p.y - m.y, p.x - m.x);
    return;
  }
  if (m.bolt <= 0 && dist < 10 && lineOfSight(state.floor.tiles, m.x, m.y, p.x, p.y)) {
    m.bolt = m.hp < m.maxHp / 2 ? 1.8 : 2.8;
    const a = Math.atan2(p.y - m.y, p.x - m.x);
    state.projectiles.push({ kind: 'bolt', x: m.x, y: m.y - 0.3, vx: Math.cos(a) * 6.5, vy: Math.sin(a) * 6.5, life: 2.5 });
    state.sounds.push('bolt');
  }
  if (m.snuff <= 0) {
    m.snuff = 9;
    for (const b of state.floor.braziers) {
      if (b.lit && Math.hypot(b.x - m.x, b.y - m.y) < 9) {
        b.lit = false;
        m.hp = Math.min(m.maxHp, m.hp + 15);
        spawnBurst(state, b.x + 0.5, b.y + 0.3, '#ffb35c', 14, 3, 0.8, 4);
        log(state, 'The Lamplighter drinks a brazier dry.', '#ffb35c');
      }
    }
  }
  if (m.summon <= 0 && m.hp < m.maxHp * 0.6) {
    m.summon = 11;
    for (let n = 0; n < 2; n += 1) {
      const moth = makeMonster('moth', m.x + (n ? 0.8 : -0.8), m.y, 1);
      moth.awake = true;
      state.monsters.push(moth);
    }
    log(state, 'Moths pour from the Lamplighter\'s lantern.', '#e9dcae');
  }
}

const BRAINS = { moth: updateMoth, crab: updateCrab, saltbound: updateSaltbound, hush: updateHush, lamplighter: updateLamplighter };

/** One step of one monster: knockback, burning, its brain if awake. */
export function updateMonster(state, m, dt) {
  const def = MONSTERS[m.kind];
  m.flash = Math.max(0, m.flash - dt);
  m.touch = Math.max(0, m.touch - dt);
  if (m.strike) m.strike = Math.max(0, m.strike - dt);
  if (Math.abs(m.vx) + Math.abs(m.vy) > 0.01) {
    moveBody(state.floor.tiles, m, m.vx * dt, m.vy * dt, def.radius);
    m.vx *= Math.max(0, 1 - 9 * dt);
    m.vy *= Math.max(0, 1 - 9 * dt);
  }
  if (m.burn > 0) {
    m.burn -= dt;
    m.hp -= (m.kind === 'moth' ? 20 : 5) * dt;
    if (state.fx.chance(0.4)) spawnBurst(state, m.x, m.y - 0.2, '#ff8a3d', 1, 1.5, 0.5, 3);
  }
  const dist = distance(m, state.player);
  notice(state, m, dist);
  if (m.awake && !state.over && dist < 24) BRAINS[m.kind](state, m, dt, dist);
  if (m.kind === 'lamplighter' && !m.awake && dist < 6) {
    m.awake = true;
    log(state, '"Who carries a light into my well?"', '#ffd27a');
    state.sounds.push('boss');
  }
}

/** Keep monsters from standing inside each other. */
export function separateMonsters(state) {
  const list = state.monsters;
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const a = list[i];
      const b = list[j];
      const min = MONSTERS[a.kind].radius + MONSTERS[b.kind].radius;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d >= min || d === 0) continue;
      const push = (min - d) / 2;
      const ax = a.x - (dx / d) * push;
      const ay = a.y - (dy / d) * push;
      const bx = b.x + (dx / d) * push;
      const by = b.y + (dy / d) * push;
      if (!isSolid(state.floor.tiles[Math.floor(ay) * MAP.width + Math.floor(ax)])) {
        a.x = ax;
        a.y = ay;
      }
      if (!isSolid(state.floor.tiles[Math.floor(by) * MAP.width + Math.floor(bx)])) {
        b.x = bx;
        b.y = by;
      }
    }
  }
}
