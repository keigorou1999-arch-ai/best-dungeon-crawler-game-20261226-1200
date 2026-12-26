// Small things that fly and fade: embers off a flame, salt shards off a hit, smoke, sparks, and
// the damage numbers that float up from whatever was struck.
import { TILE } from './config.js';

export function spawnBurst(state, x, y, color, count, speed, life = 0.5, size = 4, gravity = 0) {
  const rng = state.fx;
  for (let n = 0; n < count; n += 1) {
    const a = rng.range(0, Math.PI * 2);
    const v = rng.range(speed * 0.3, speed);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rng.range(life * 0.5, life), max: life,
      color, size: rng.range(size * 0.6, size), gravity,
    });
  }
}

export function spawnEmber(state, x, y) {
  const rng = state.fx;
  state.particles.push({
    x: x + rng.range(-0.15, 0.15), y, vx: rng.range(-0.3, 0.3), vy: rng.range(-1.4, -0.6),
    life: rng.range(0.4, 0.9), max: 0.9, color: rng.chance(0.5) ? '#ffb35c' : '#ff7a3a', size: rng.range(2, 4), gravity: 0,
  });
}

/** A white cross-shaped spark where a blow lands, gone in a tenth of a second. */
export function spawnImpact(state, x, y, angle) {
  state.impacts.push({ x, y, angle, life: 0.14 });
}

export function spawnFloater(state, x, y, text, color, big = false) {
  state.floaters.push({ x, y, text, color, life: 0.9, big });
}

export function updateParticles(state, dt) {
  for (const p of state.particles) {
    p.life -= dt;
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 2.5 * dt;
    p.vy *= 1 - 2.5 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) {
    f.life -= dt;
    f.y -= dt * 0.9;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  for (const hit of state.impacts) hit.life -= dt;
  state.impacts = state.impacts.filter((hit) => hit.life > 0);
}

export function drawImpacts(ctx, state, camera) {
  for (const hit of state.impacts) {
    const k = hit.life / 0.14;
    const x = (hit.x - camera.x) * TILE;
    const y = (hit.y - camera.y) * TILE;
    const r = 30 * (1.2 - k * 0.5);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(hit.angle);
    ctx.globalAlpha = Math.min(1, k * 1.5);
    ctx.fillStyle = '#fff6e6';
    ctx.fillRect(-r, -3, r * 2, 6);
    ctx.fillRect(-3, -r * 0.6, 6, r * 1.2);
    ctx.fillStyle = '#ffd27a';
    ctx.fillRect(-r * 0.5, -r * 0.5, 8, 8);
    ctx.fillRect(r * 0.4, r * 0.3, 6, 6);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function drawParticles(ctx, state, camera) {
  for (const p of state.particles) {
    const a = Math.max(0, Math.min(1, p.life / p.max));
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    const s = Math.max(1, Math.round(p.size));
    ctx.fillRect(Math.round((p.x - camera.x) * TILE - s / 2), Math.round((p.y - camera.y) * TILE - s / 2), s, s);
  }
  ctx.globalAlpha = 1;
}

export function drawFloaters(ctx, state, camera) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of state.floaters) {
    const a = Math.min(1, f.life / 0.4);
    ctx.globalAlpha = a;
    ctx.font = f.big ? 'bold 28px Georgia, serif' : 'bold 22px Georgia, serif';
    const x = (f.x - camera.x) * TILE;
    const y = (f.y - camera.y) * TILE;
    ctx.fillStyle = '#120e0a';
    ctx.fillText(f.text, x + 2, y + 2);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, x, y);
  }
  ctx.globalAlpha = 1;
}
