// The run: the state of one descent through the Saltwell and the fixed step that advances it —
// the player, every monster, thrown oil and fire bolts, burning floor, particles and the light.
import { FLOORS, depthStep } from './config.js';
import { createRng } from './rng.js';
import { buildFloor } from './populate.js';
import { isSolid, tileAt } from './physics.js';
import { updateLight } from './lighting.js';
import { MONSTERS, brainOf, buildFlowField, separateMonsters, updateMonster } from './monsters.js';
import { eatTallow, makePlayer, nearestInteraction, startSwing, throwOil, updatePlayer, useSlot } from './player.js';
import { hurtMonster, hurtPlayer, killMonster, log } from './combat.js';
import { spawnBurst, spawnEmber, updateParticles } from './particles.js';

export function createWorld(seed) {
  const state = { seed };

  function enterFloor(depth) {
    const rng = createRng(state.seed * 31 + depth * 977);
    const { floor, monsters, items } = buildFloor(rng, depth);
    state.depth = depth;
    state.floorDef = { ...FLOORS[depth - 1], harm: 1 + 0.12 * depthStep(depth) };
    state.floor = floor;
    state.monsters = monsters;
    state.items = items;
    state.projectiles = [];
    state.fires = [];
    state.particles = [];
    state.floaters = [];
    state.impacts = [];
    state.loot = createRng(state.seed * 7 + depth);
    state.descend = false;
    state.flowTimer = 0;
    const start = floor.start;
    if (!state.player) state.player = makePlayer(start.cx + 0.5, start.cy + 0.5);
    state.player.x = start.cx + 0.5;
    state.player.y = start.cy + 0.5;
    state.player.vx = 0;
    state.player.vy = 0;
    state.floorTime = 0;
    log(state, `Floor ${depth}: ${FLOORS[depth - 1].name}.`, '#ffd27a');
    buildFlowField(state);
    updateLight(state);
  }

  function reset() {
    state.player = null;
    state.time = 0;
    state.kills = 0;
    state.saltFound = 0;
    state.doorsOpened = 0;
    state.litCount = 0;
    state.log = [];
    state.sounds = [];
    state.over = false;
    state.won = false;
    state.bossDown = false;
    state.cause = '';
    state.shake = 0;
    state.hitstop = 0;
    state.fx = createRng(state.seed ^ 0x5a17);
    enterFloor(1);
  }

  function igniteAt(tx, ty, life) {
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = tx + dx;
      const y = ty + dy;
      if (isSolid(tileAt(state.floor.tiles, x + 0.5, y + 0.5))) continue;
      const old = state.fires.find((f) => f.x === x && f.y === y);
      if (old) old.life = Math.max(old.life, life);
      else state.fires.push({ x, y, life: dx === 0 && dy === 0 ? life : life * 0.8 });
    }
  }

  function updateProjectiles(dt) {
    for (const shot of state.projectiles) {
      if (shot.kind === 'oil') {
        shot.t += dt;
        const k = Math.min(1, shot.t / shot.dur);
        shot.x = shot.sx + (shot.tx - shot.sx) * k;
        shot.y = shot.sy + (shot.ty - shot.sy) * k;
        shot.z = Math.sin(k * Math.PI) * 0.9;
        if (k >= 1) {
          shot.done = true;
          igniteAt(Math.floor(shot.tx), Math.floor(shot.ty), 5.5);
          spawnBurst(state, shot.tx, shot.ty, '#ff8a3d', 22, 5, 0.7, 5);
          state.sounds.push('fire');
          for (const m of state.monsters) {
            if (!m.dead && Math.hypot(m.x - shot.tx, m.y - shot.ty) < 1.4) hurtMonster(state, m, 6, 0, 0, true);
          }
        }
      } else if (shot.kind === 'bolt') {
        shot.life -= dt;
        shot.x += shot.vx * dt;
        shot.y += shot.vy * dt;
        if (state.fx.chance(0.6)) spawnEmber(state, shot.x, shot.y);
        const p = state.player;
        if (Math.hypot(p.x - shot.x, p.y - shot.y) < 0.5) {
          shot.done = true;
          hurtPlayer(state, 11, 'lamplighter');
          igniteAt(Math.floor(shot.x), Math.floor(shot.y), 2.5);
        } else if (isSolid(tileAt(state.floor.tiles, shot.x, shot.y)) || shot.life <= 0) {
          shot.done = true;
          igniteAt(Math.floor(shot.x - shot.vx * 0.05), Math.floor(shot.y - shot.vy * 0.05), 3);
        }
      }
    }
    state.projectiles = state.projectiles.filter((s) => !s.done);
  }

  function updateFires(dt) {
    const p = state.player;
    for (const fire of state.fires) {
      fire.life -= dt;
      if (state.fx.chance(0.35)) spawnEmber(state, fire.x + 0.5, fire.y + 0.7);
      for (const m of state.monsters) {
        if (m.dead || Math.floor(m.x) !== fire.x || Math.floor(m.y) !== fire.y) continue;
        if (MONSTERS[m.kind].fireproof) continue;
        m.hp -= (brainOf(m.kind) === 'moth' ? 40 : 12) * dt;
        m.burn = Math.max(m.burn, 1.2);
        m.awake = true;
      }
      if (Math.floor(p.x) === fire.x && Math.floor(p.y) === fire.y && !state.over) p.wick = Math.max(0.5, p.wick - 4 * dt);
    }
    state.fires = state.fires.filter((f) => f.life > 0);
  }

  /** Advance the run by dt seconds under `controls` (see input.js). */
  function step(dt, controls) {
    state.time += dt;
    state.floorTime += dt;
    state.shake = Math.max(0, state.shake - dt);
    if (state.hitstop > 0) {
      state.hitstop -= dt;
      return;
    }
    if (!state.over && !state.won) {
      if (controls.attack) startSwing(state);
      if (controls.throw) throwOil(state, controls.aimX, controls.aimY);
      if (controls.quaff) eatTallow(state);
      if (controls.slot >= 0) useSlot(state, controls.slot);
      if (controls.interact) {
        const near = nearestInteraction(state);
        if (near) near.act();
      }
    }
    updatePlayer(state, controls, dt);
    state.flowTimer -= dt;
    if (state.flowTimer <= 0) {
      state.flowTimer = 0.25;
      buildFlowField(state);
    }
    for (const m of state.monsters) {
      if (!m.dead) updateMonster(state, m, dt);
      if (!m.dead && m.hp <= 0) killMonster(state, m);
    }
    separateMonsters(state);
    state.monsters = state.monsters.filter((m) => !m.dead);
    updateProjectiles(dt);
    updateFires(dt);
    for (const b of state.floor.braziers) if (b.lit && state.fx.chance(0.25)) spawnEmber(state, b.x + 0.5, b.y + 0.2);
    updateParticles(state, dt);
    updateLight(state);
  }

  reset();
  return { state, reset, step, enterFloor };
}

