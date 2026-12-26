// Light and sight. Every light source (your torch, lit braziers, burning oil, wall crystals, the
// Lamplighter's lantern) shadowcasts its own light into the tile grid; you see a tile only when it
// is in your line of sight AND lit. The light grid is then painted over the scene as one soft,
// coloured multiply layer, so walls throw real shadows and the dark really hides things.
import { LIGHT, MAP, TILE, VIEW, WICK } from './config.js';
import { castFov } from './fov.js';

const SIGHT_RADIUS = 17;

/**
 * Light (in hundredths) to a channel value: a soft shoulder so a near flame is bright, the edge of
 * the light falls off slowly into shadow, and two lights together never burn out to white.
 */
const TONE = Array.from({ length: 260 }, (_, i) => Math.round(255 * Math.min(1, (1 - Math.exp(-2.3 * (i / 100))) * 1.08)));

export function createLightGrid() {
  const n = MAP.width * MAP.height;
  return {
    r: new Float32Array(n),
    g: new Float32Array(n),
    b: new Float32Array(n),
    sight: new Uint8Array(n),
    visible: new Uint8Array(n),
    stamp: new Int32Array(n),
    stampValue: 1,
  };
}

/** The radius of your torch, in tiles, for the wick you have left. */
export function torchRadius(player) {
  const share = Math.max(0, Math.min(1, player.wick / player.maxWick));
  const bonus = player.charms.some((c) => c && c.base === 'salteye') ? 1.5 : 0;
  return WICK.minRadius + (WICK.maxRadius - WICK.minRadius) * Math.sqrt(share) + bonus;
}

function addLight(grid, tiles, ox, oy, radius, power, color) {
  grid.stampValue += 1;
  const stamp = grid.stampValue;
  const tx = Math.floor(ox);
  const ty = Math.floor(oy);
  castFov(tiles, tx, ty, Math.ceil(radius) + 1, (x, y) => {
    const i = y * MAP.width + x;
    if (grid.stamp[i] === stamp) return;
    grid.stamp[i] = stamp;
    const d = Math.hypot(x + 0.5 - ox, y + 0.5 - oy);
    const f = Math.max(0, 1 - d / radius);
    if (f <= 0) return;
    const v = power * f * (0.25 + 0.75 * f);
    grid.r[i] += v * color[0];
    grid.g[i] += v * color[1];
    grid.b[i] += v * color[2];
  });
}

/** All the light sources of the floor as {x, y, radius, power, color}. */
export function lightSources(state) {
  const { floor, player, time } = state;
  const flick = (seed) => 1 + 0.05 * Math.sin(time * 11 + seed) + 0.035 * Math.sin(time * 6.7 + seed * 2);
  const out = [];
  if (!state.over || player.wick > 0) {
    out.push({ x: player.x, y: player.y, radius: torchRadius(player) * flick(0), power: 1.05, color: LIGHT.torch });
  }
  for (const b of floor.braziers) {
    if (b.lit) out.push({ x: b.x + 0.5, y: b.y + 0.5, radius: 6.8 * flick(b.flicker), power: 1.0, color: LIGHT.brazier });
  }
  for (const fire of state.fires) {
    out.push({ x: fire.x + 0.5, y: fire.y + 0.5, radius: 2.6 + Math.min(1, fire.life), power: 0.85, color: LIGHT.fire });
  }
  for (const c of floor.crystals) out.push({ x: c.x + 0.5, y: c.y + 1.2, radius: 2.4, power: 0.32, color: LIGHT.crystal });
  for (const m of state.monsters) {
    if (m.kind === 'lamplighter' && m.hp > 0) out.push({ x: m.x, y: m.y - 0.6, radius: 4.2 * flick(3), power: 0.9, color: LIGHT.lamp });
  }
  if (floor.lamp && floor.lamp.lit) out.push({ x: floor.lamp.x + 0.5, y: floor.lamp.y + 0.5, radius: 14, power: 1.1, color: LIGHT.lamp });
  return out;
}

/** Fill the light grid and the sight masks for this frame, and mark what you now see as explored. */
export function updateLight(state) {
  const { floor, player } = state;
  const grid = floor.light;
  grid.r.fill(0);
  grid.g.fill(0);
  grid.b.fill(0);
  grid.sight.fill(0);
  grid.visible.fill(0);
  castFov(floor.tiles, Math.floor(player.x), Math.floor(player.y), SIGHT_RADIUS, (x, y) => {
    grid.sight[y * MAP.width + x] = 1;
  });
  for (const s of lightSources(state)) addLight(grid, floor.tiles, s.x, s.y, s.radius, s.power, s.color);
  const ambient = floor.ambient;
  for (let i = 0; i < grid.r.length; i += 1) {
    if (!grid.sight[i]) continue;
    const lum = grid.r[i] + grid.g[i] + grid.b[i];
    if (lum + ambient * 3 > 0.12) {
      grid.visible[i] = 1;
      floor.explored[i] = 1;
    }
  }
}

/** How bright tile (x, y) is, 0 (dark) up to about 1. */
export function brightness(floor, x, y) {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= MAP.width || ty >= MAP.height) return 0;
  const i = ty * MAP.width + tx;
  return (floor.light.r[i] + floor.light.g[i] + floor.light.b[i]) / 2.2;
}

export function isVisible(floor, x, y) {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= MAP.width || ty >= MAP.height) return false;
  return floor.light.visible[ty * MAP.width + tx] === 1;
}

/** A small offscreen canvas, one pixel a tile, that the light layer is written into. */
export function createLightLayer() {
  const cols = Math.ceil(VIEW.width / TILE) + 3;
  const rows = Math.ceil(VIEW.height / TILE) + 3;
  const canvas = document.createElement('canvas');
  canvas.width = cols;
  canvas.height = rows;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx, cols, rows, image: ctx.createImageData(cols, rows) };
}

/**
 * Multiply the scene by the light: lit tiles keep their colour tinted by their light, remembered
 * tiles fall to a cold blue-grey, never-seen tiles to black. Bilinear scaling softens the edges.
 */
export function drawLightLayer(ctx, layer, state, camera) {
  const { floor } = state;
  const grid = floor.light;
  const tx0 = Math.floor(camera.x) - 1;
  const ty0 = Math.floor(camera.y) - 1;
  const data = layer.image.data;
  const ambient = floor.ambient;
  const memory = LIGHT.memory;
  for (let j = 0; j < layer.rows; j += 1) {
    for (let i = 0; i < layer.cols; i += 1) {
      const x = tx0 + i;
      const y = ty0 + j;
      const o = (j * layer.cols + i) * 4;
      let r = 0;
      let g = 0;
      let b = 0;
      if (x >= 0 && y >= 0 && x < MAP.width && y < MAP.height) {
        const t = y * MAP.width + x;
        if (grid.visible[t]) {
          r = grid.r[t] + ambient;
          g = grid.g[t] + ambient;
          b = grid.b[t] + ambient * 1.4;
        } else if (floor.explored[t]) {
          r = memory[0];
          g = memory[1];
          b = memory[2];
        }
      }
      data[o] = TONE[Math.min(TONE.length - 1, Math.floor(r * 100))];
      data[o + 1] = TONE[Math.min(TONE.length - 1, Math.floor(g * 100))];
      data[o + 2] = TONE[Math.min(TONE.length - 1, Math.floor(b * 100))];
      data[o + 3] = 255;
    }
  }
  layer.ctx.putImageData(layer.image, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.globalCompositeOperation = 'multiply';
  const ox = (tx0 - camera.x) * TILE - TILE / 2;
  const oy = (ty0 - camera.y) * TILE - TILE / 2;
  ctx.drawImage(layer.canvas, ox + TILE / 2, oy + TILE / 2, layer.cols * TILE, layer.rows * TILE);
  ctx.restore();
}
