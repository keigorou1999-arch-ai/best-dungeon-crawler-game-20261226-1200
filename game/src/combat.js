// Who hurts whom: damage to the wick-bearer (which dims the torch), damage to monsters with
// knockback, burning, deaths and what they drop, and the screen shake and hit-stop that make a
// blow feel like it landed.
import { MONSTERS, brainOf } from './monsters.js';
import { rollDrop } from './items.js';
import { spawnBurst, spawnFloater, spawnImpact } from './particles.js';

export function log(state, text, color = '#efe6d2') {
  state.log.push({ text, color, time: state.time });
  if (state.log.length > 6) state.log.shift();
}

export function hurtPlayer(state, amount, source) {
  const p = state.player;
  if (p.invuln > 0 || state.over) return false;
  let dmg = amount;
  if (brainOf(source) === 'moth' && p.charms.some((c) => c && c.base === 'mothwing')) dmg *= 0.5;
  dmg = Math.round(dmg * state.floorDef.harm);
  // Remember how far the light reached before the blow, so the lost ring of light can be shown.
  p.lostFrom = Math.max(p.lostLife > 0 ? p.lostFrom : 0, p.wick);
  p.lostLife = 0.9;
  p.wick = Math.max(0, p.wick - dmg);
  p.invuln = 0.5;
  p.hurt = 0.25;
  state.shake = Math.max(state.shake, 0.22);
  state.sounds.push('hurt');
  spawnFloater(state, p.x, p.y - 0.7, `-${dmg}`, '#ff8a6a');
  spawnBurst(state, p.x, p.y, '#ffb35c', 10, 4, 0.5, 4);
  if (p.wick <= 0) {
    state.over = true;
    state.cause = MONSTERS[source] ? MONSTERS[source].name : source;
    log(state, `Your light went out. (${state.cause})`, '#ff8a6a');
    state.sounds.push('death');
  }
  return true;
}

export function dropItems(state, x, y, items) {
  const rng = state.fx;
  for (const item of items) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(0.2, 0.6);
    state.items.push({ item, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, bob: rng.range(0, 6) });
  }
}

export function killMonster(state, m) {
  m.dead = true;
  state.kills += 1;
  const def = MONSTERS[m.kind];
  log(state, `${def.name} falls.`, '#d8cfb8');
  spawnBurst(state, m.x, m.y, def.blood, 18, 5, 0.7, 5, 6);
  spawnBurst(state, m.x, m.y, '#e8e2d0', 8, 3, 0.6, 3);
  dropItems(state, m.x, m.y, rollDrop(state.loot, m.kind, state.depth));
  const p = state.player;
  if (p.charms.some((c) => c && c.base === 'leechwax') && p.wick < p.maxWick) {
    const back = Math.min(5, p.maxWick - p.wick);
    p.wick += back;
    spawnFloater(state, p.x - 0.4, p.y - 0.9, `+${back} wick`, '#ffd27a');
  }
  state.sounds.push(m.kind === 'lamplighter' ? 'bossdown' : 'kill');
  if (m.kind === 'lamplighter') {
    state.bossDown = true;
    log(state, 'The Lamplighter is ash. Light the Great Lamp.', '#ffd27a');
  }
}

/** Damage monster `m`, pushing it along (kx, ky); `burn` sets it alight for a few seconds. */
export function hurtMonster(state, m, amount, kx, ky, burn = false) {
  if (m.dead) return;
  const def = MONSTERS[m.kind];
  let dmg = amount;
  if (def.shell && amount < (def.shellCap ?? 12)) dmg = Math.max(1, Math.round(amount * 0.6));
  m.hp -= dmg;
  m.flash = 0.12;
  m.awake = true;
  m.vx += kx * def.knockTaken;
  m.vy += ky * def.knockTaken;
  if (burn && !def.fireproof) m.burn = Math.max(m.burn, 2.5);
  spawnFloater(state, m.x, m.y - 0.6, String(dmg), dmg >= 15 ? '#ffd27a' : '#f4ecda', dmg >= 15);
  spawnBurst(state, m.x, m.y, def.blood, 7, 4, 0.4, 4);
  spawnImpact(state, m.x - kx * 0.25, m.y - 0.25 - ky * 0.25, Math.atan2(ky, kx) + 0.6);
  if (m.hp <= 0) killMonster(state, m);
}
