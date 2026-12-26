// The Saltwell's tiles, painted once on a 12x12 art-pixel grid like the sprites: slate floor slabs
// flecked with salt, brick wall faces with salt crust dripping from the top, crystal seams, doors
// and the stairs down.
import { PALETTE, PIXEL, TILE } from './config.js';
import { createRng } from './rng.js';

function canvasTile() {
  const canvas = document.createElement('canvas');
  canvas.width = TILE;
  canvas.height = TILE;
  return canvas;
}

function px(ctx, x, y, color, w = 1, h = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(x * PIXEL, y * PIXEL, w * PIXEL, h * PIXEL);
}

function paintFloor(seed, puddles = 0.07) {
  const rng = createRng(seed);
  const canvas = canvasTile();
  const ctx = canvas.getContext('2d');
  px(ctx, 0, 0, seed % 2 ? PALETTE.floorA : PALETTE.floorB, 12, 12);
  // Slab seams: one horizontal and one vertical split at varying places.
  const sy = rng.int(4, 8);
  const sx = rng.int(3, 9);
  px(ctx, 0, sy, '#57544e', 12, 1);
  px(ctx, sx, 0, '#57544e', 1, sy);
  px(ctx, (sx + 6) % 12, sy + 1, '#57544e', 1, 11 - sy);
  px(ctx, 0, 0, '#5d5a54', 12, 1);
  // Worn highlights and a few salt flecks.
  for (let n = 0; n < 3; n += 1) px(ctx, rng.int(0, 11), rng.int(0, 11), '#86827a');
  if (rng.chance(0.6)) px(ctx, rng.int(0, 11), rng.int(0, 11), '#cdc7b6');
  if (rng.chance(0.25)) {
    const cx = rng.int(2, 8);
    const cy = rng.int(2, 8);
    px(ctx, cx, cy, '#45433f');
    px(ctx, cx + 1, cy + 1, '#45433f');
    px(ctx, cx + 2, cy + 1, '#45433f');
  }
  if (rng.chance(puddles)) {
    // A brine puddle.
    px(ctx, 2, 8, '#5b6f6b', 5, 2);
    px(ctx, 3, 7, '#5b6f6b', 3, 1);
    px(ctx, 3, 10, '#5b6f6b', 3, 1);
    px(ctx, 3, 8, '#7d9792', 2, 1);
  }
  return canvas;
}

function paintWallFace(seed, crystal) {
  const rng = createRng(seed);
  const canvas = canvasTile();
  const ctx = canvas.getContext('2d');
  px(ctx, 0, 0, PALETTE.mortar, 12, 12);
  for (let row = 0; row < 4; row += 1) {
    const offset = row % 2 === 0 ? 0 : 3;
    for (let b = -1; b < 3; b += 1) {
      const x0 = Math.max(0, b * 6 + offset);
      const x1 = Math.min(12, b * 6 + offset + 5);
      if (x1 <= x0) continue;
      const shade = ['#8a7f72', '#807669', '#948979', '#776e62'][rng.int(0, 3)];
      px(ctx, x0, row * 3, shade, x1 - x0, 2);
      px(ctx, x0, row * 3, '#a39786', x1 - x0, 1);
    }
  }
  // Salt crust along the top, dripping down a few bricks.
  px(ctx, 0, 0, '#efe9da', 12, 1);
  for (let x = 0; x < 12; x += 1) {
    const drip = rng.int(0, 3);
    if (drip > 0) px(ctx, x, 1, '#dcd5c3', 1, drip === 3 ? 2 : 1);
  }
  px(ctx, 0, 11, '#2a2622', 12, 1);
  if (crystal) {
    px(ctx, 4, 4, '#7fc6cf', 1, 5);
    px(ctx, 5, 3, '#b9eef2', 1, 6);
    px(ctx, 6, 5, '#7fc6cf', 1, 4);
    px(ctx, 7, 6, '#5aa0a8', 1, 3);
    px(ctx, 3, 7, '#5aa0a8', 1, 2);
    px(ctx, 5, 4, '#effcff', 1, 1);
  }
  return canvas;
}

function paintWallTop(seed) {
  const rng = createRng(seed);
  const canvas = canvasTile();
  const ctx = canvas.getContext('2d');
  px(ctx, 0, 0, PALETTE.wallTop, 12, 12);
  for (let n = 0; n < 7; n += 1) px(ctx, rng.int(0, 11), rng.int(0, 11), '#34353a');
  for (let n = 0; n < 2; n += 1) px(ctx, rng.int(0, 11), rng.int(0, 11), '#44454b');
  return canvas;
}

function paintDoor(open) {
  const canvas = canvasTile();
  const ctx = canvas.getContext('2d');
  if (open) {
    ctx.drawImage(paintFloor(3), 0, 0);
    px(ctx, 0, 0, '#6e4a2e', 2, 12);
    px(ctx, 1, 0, '#9a6c44', 1, 12);
    px(ctx, 0, 3, '#6c7076', 2, 1);
    px(ctx, 0, 8, '#6c7076', 2, 1);
    return canvas;
  }
  px(ctx, 0, 0, '#15110e', 12, 12);
  for (let plank = 0; plank < 4; plank += 1) {
    px(ctx, 1 + plank * 2.5, 0, plank % 2 ? '#93653d' : '#a7784a', 2, 12);
  }
  px(ctx, 0, 2, '#6c7076', 12, 1);
  px(ctx, 0, 9, '#6c7076', 12, 1);
  px(ctx, 0, 2, '#a8acb2', 12, 0.5);
  px(ctx, 8, 5, '#c99a3e', 1, 2);
  return canvas;
}

function paintStairs(sealed) {
  const canvas = canvasTile();
  const ctx = canvas.getContext('2d');
  const steps = ['#8a857d', '#6a665f', '#4a4742', '#2e2c29', '#181715', '#0a0908'];
  for (let i = 0; i < steps.length; i += 1) px(ctx, i, i, steps[i], 12 - i * 2, 12 - i * 2);
  for (let i = 0; i < 5; i += 1) px(ctx, i, i, '#efe9da', 12 - i * 2, 0.5);
  if (sealed) {
    // A crust of white salt over the steps, cracked down the middle.
    px(ctx, 1, 1, '#e9e3d2', 10, 10);
    px(ctx, 2, 2, '#d3ccb8', 8, 8);
    px(ctx, 5, 1, '#a49d8b', 1, 4);
    px(ctx, 6, 4, '#a49d8b', 1, 3);
    px(ctx, 5, 7, '#a49d8b', 1, 4);
    px(ctx, 3, 3, '#fbf8ee', 1, 1);
    px(ctx, 8, 6, '#fbf8ee', 1, 1);
  }
  return canvas;
}

/** Tint a baked tile in place with a floor's own colour cast (multiply keeps the pixel art). */
function tint(canvas, color) {
  if (!color) return canvas;
  const ctx = canvas.getContext('2d');
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(canvas, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  return canvas;
}

/**
 * Variants of each tile kind for one floor; the map picks one per tile from a stable hash. Each
 * floor has its own cast of the same stone (`style.tint`) and its own share of brine puddles.
 */
export function bakeTiles(style = {}) {
  const floors = [];
  const faces = [];
  const tops = [];
  for (let v = 0; v < 8; v += 1) {
    floors.push(tint(paintFloor(101 + v * 17, style.puddles ?? 0.07), style.tint));
    faces.push(tint(paintWallFace(301 + v * 23, false), style.tint));
    tops.push(tint(paintWallTop(501 + v * 7), style.tint));
  }
  return {
    floors,
    faces,
    tops,
    crystal: [tint(paintWallFace(901, true), style.tint), tint(paintWallFace(907, true), style.tint)],
    door: paintDoor(false),
    doorOpen: tint(paintDoor(true), style.tint),
    stairs: paintStairs(false),
    stairsSealed: paintStairs(true),
  };
}
