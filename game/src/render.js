// Paints the dungeon from above: remembered and lit tiles, props, loot on the floor, monsters and
// the wick-bearer sorted by depth, then the light layer that multiplies it all, then what glows
// through the dark (flames, the Hush's eyes, swing arcs, the red arcs of blows about to land).
import { FLOORS, MAP, PIXEL, TILE, VIEW, T_FLOOR, T_BRAZIER, T_DOOR, T_DOOR_OPEN, T_LAMP, T_SHRINE, T_STAIRS, T_WALL, T_VOID } from './config.js';
import { hash2 } from './rng.js';
import { roomAt } from './dungeon.js';
import { bakeTiles } from './tiles.js';
import { bakeSprites, itemSprite } from './sprites.js';
import { createLightLayer, drawLightLayer, isVisible, torchRadius } from './lighting.js';
import { MONSTERS, brainOf, swingOf } from './monsters.js';
import { drawFloaters, drawImpacts, drawParticles } from './particles.js';
import { sealLeft } from './player.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const tiles = FLOORS.map((f) => bakeTiles({ tint: f.tint, puddles: f.puddles }));
  const sprites = bakeSprites();
  const layer = createLightLayer();
  return { canvas, ctx, tiles, sprites, layer, crystalFloor: null, crystalSet: null };
}

export function cameraFor(state) {
  const p = state.player;
  const vw = VIEW.width / TILE;
  const vh = VIEW.height / TILE;
  let x = Math.max(-1, Math.min(MAP.width - vw + 1, p.x - vw / 2));
  let y = Math.max(-1, Math.min(MAP.height - vh + 1, p.y - vh / 2 + 0.6));
  if (state.shake > 0) {
    const s = state.shake * 0.35;
    x += Math.sin(state.time * 91) * s;
    y += Math.cos(state.time * 77) * s;
  }
  return { x, y };
}

/** Scale of the hand-placed offsets below, which were set for 48-pixel tiles. */
const K = TILE / 48;

function screenX(camera, x) {
  return Math.round((x - camera.x) * TILE);
}

function screenY(camera, y) {
  return Math.round((y - camera.y) * TILE);
}

function isWallish(tile) {
  return tile === T_WALL || tile === T_VOID;
}

function drawTiles(r, state, camera) {
  const { ctx } = r;
  const floor = state.floor;
  const tiles = r.tiles[state.depth - 1];
  if (r.crystalFloor !== floor) {
    r.crystalFloor = floor;
    r.crystalSet = new Set(floor.crystals.map((c) => c.y * MAP.width + c.x));
  }
  const x0 = Math.max(0, Math.floor(camera.x));
  const y0 = Math.max(0, Math.floor(camera.y));
  const x1 = Math.min(MAP.width - 1, Math.ceil(camera.x + VIEW.width / TILE));
  const y1 = Math.min(MAP.height - 1, Math.ceil(camera.y + VIEW.height / TILE));
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const i = y * MAP.width + x;
      if (!floor.explored[i]) continue;
      const tile = floor.tiles[i];
      const sx = screenX(camera, x);
      const sy = screenY(camera, y);
      const v = Math.floor(hash2(x, y) * 8);
      if (tile === T_WALL) {
        const below = y + 1 < MAP.height ? floor.tiles[i + MAP.width] : T_VOID;
        if (!isWallish(below)) ctx.drawImage(r.crystalSet.has(i) ? tiles.crystal[v % 2] : tiles.faces[v], sx, sy);
        else ctx.drawImage(tiles.tops[v], sx, sy);
        continue;
      }
      if (tile === T_VOID) continue;
      ctx.drawImage(tiles.floors[v], sx, sy);
      if (tile === T_DOOR) ctx.drawImage(tiles.door, sx, sy);
      else if (tile === T_DOOR_OPEN) ctx.drawImage(tiles.doorOpen, sx, sy);
      else if (tile === T_STAIRS) ctx.drawImage(sealLeft(state) > 0 ? tiles.stairsSealed : tiles.stairs, sx, sy);
      else if (tile === T_SHRINE) ctx.drawImage(r.sprites.shrine, sx, sy - 6);
      else if (tile === T_BRAZIER) ctx.drawImage(r.sprites.brazier, sx, sy - 4);
      else if (tile === T_LAMP) drawGreatLamp(ctx, sx, sy, floor.lamp && floor.lamp.lit);
      if (tile === T_FLOOR) drawDeco(r, floor, x, y, i, sx, sy);
      // A shadow line where a floor tile meets the wall face above it.
      if (y > 0 && isWallish(floor.tiles[i - MAP.width])) {
        ctx.fillStyle = 'rgba(10,8,6,0.45)';
        ctx.fillRect(sx, sy, TILE, PIXEL * 2);
      }
    }
  }
}

const DECO = ['bones', 'rubble', 'rubble'];

/** Now and then, against a room's wall, old bones or fallen rubble. */
function drawDeco(r, floor, x, y, i, sx, sy) {
  if (hash2(x * 3 + 11, y * 5 + floor.depth) > 0.09) return;
  const w = MAP.width;
  const byWall = isWallish(floor.tiles[i - w]) || isWallish(floor.tiles[i + w]) || isWallish(floor.tiles[i - 1]) || isWallish(floor.tiles[i + 1]);
  if (!byWall || roomAt(floor.rooms, x, y) < 0) return;
  const name = DECO[Math.floor(hash2(x + 7, y + 3) * DECO.length)];
  r.ctx.drawImage(r.sprites[name], sx, sy);
}

function drawGreatLamp(ctx, sx, sy, lit) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(K, K);
  sx = 0;
  sy = 0;
  ctx.fillStyle = '#15110e';
  ctx.fillRect(sx + 4, sy + 30, 40, 14);
  ctx.fillStyle = '#50545a';
  ctx.fillRect(sx + 8, sy + 24, 32, 10);
  ctx.fillStyle = '#8c9096';
  ctx.fillRect(sx + 8, sy + 24, 32, 3);
  ctx.fillStyle = '#c99a3e';
  ctx.fillRect(sx + 20, sy + 34, 8, 8);
  if (!lit) {
    ctx.fillStyle = '#2b2622';
    ctx.fillRect(sx + 12, sy + 20, 24, 5);
  }
  ctx.restore();
}

function drawShadow(ctx, x, y, w) {
  ctx.fillStyle = 'rgba(8,6,4,0.45)';
  ctx.beginPath();
  ctx.ellipse(x, y, w, w * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawSprite(ctx, img, x, y, flip, bob = 0) {
  const w = img.width;
  const h = img.height;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y + bob));
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, -w / 2, -h + PIXEL);
  ctx.restore();
}

function drawItems(r, state, camera) {
  const { ctx, sprites } = r;
  for (const chest of state.floor.chests) {
    if (!state.floor.explored[Math.floor(chest.y) * MAP.width + Math.floor(chest.x)]) continue;
    const x = screenX(camera, chest.x);
    const y = screenY(camera, chest.y);
    drawShadow(ctx, x, y + 14 * K, 20 * K);
    drawSprite(ctx, sprites[chest.open ? 'chestOpen' : 'chest'], x, y + 18 * K, false);
  }
  for (const ground of state.items) {
    if (!isVisible(state.floor, ground.x, ground.y)) continue;
    const x = screenX(camera, ground.x);
    const y = screenY(camera, ground.y);
    const gear = ground.item.kind === 'weapon' || ground.item.kind === 'charm';
    const bob = gear ? Math.sin(state.time * 3 + ground.bob) * 3 - 4 : 0;
    drawShadow(ctx, x, y + 12 * K, (gear ? 16 : 13) * K);
    drawSprite(ctx, sprites[itemSprite(ground.item)], x, y + 16 * K, false, bob);
  }
}

function drawMonster(r, state, m, camera) {
  const { ctx, sprites } = r;
  const def = MONSTERS[m.kind];
  const x = screenX(camera, m.x);
  const y = screenY(camera, m.y);
  const big = m.kind === 'lamplighter';
  drawShadow(ctx, x, y + (big ? 20 : 12) * K, (big ? 40 : 18) * K);
  const brain = brainOf(m.kind);
  let bob = 0;
  if (brain === 'moth') bob = Math.sin(state.time * 18 + m.phase) * 4 - 10;
  else if (brain === 'hush') bob = Math.sin(state.time * 3 + m.phase) * 3 - 4;
  else bob = Math.abs(Math.sin(state.time * 8 + m.phase)) * -2;
  let ox = 0;
  if ((m.state === 'windup') && brain === 'crab') ox = Math.sin(state.time * 70) * 3;
  const img = m.flash > 0 ? sprites[`${def.sprite}:flash`] : sprites[def.sprite];
  // Afterimages behind anything thrown back hard or charging.
  const speed = Math.hypot(m.vx, m.vy);
  const dashing = brain === 'crab' && m.state === 'dash';
  if ((speed > 2.5 || dashing) && brain !== 'moth') {
    const ux = dashing ? -Math.cos(m.aim) : -m.vx / (speed || 1);
    const uy = dashing ? -Math.sin(m.aim) : -m.vy / (speed || 1);
    for (let n = 2; n >= 1; n -= 1) {
      ctx.globalAlpha = 0.18 * (3 - n);
      drawSprite(ctx, sprites[def.sprite], x + ux * n * 16, y + uy * n * 16 + (big ? 26 : 14) * K, m.facing < 0, bob);
    }
    ctx.globalAlpha = 1;
  }
  if (brain === 'moth') {
    // Wings beat by squashing the sprite sideways.
    const squash = 0.6 + Math.abs(Math.sin(state.time * 22 + m.phase)) * 0.4;
    ctx.save();
    ctx.translate(x, y + bob + 12 * K);
    ctx.scale(squash, 1);
    ctx.drawImage(img, -img.width / 2, -img.height + PIXEL);
    ctx.restore();
  } else {
    drawSprite(ctx, img, x + ox, y + (big ? 26 : 14) * K, m.facing < 0, bob);
  }
  if (m.burn > 0) {
    // Small tongues of flame licking up the burning body.
    for (let n = 0; n < 3; n += 1) {
      const fx = x + (n - 1) * 10 * K * (big ? 2 : 1);
      const fy = y + (big ? -10 : 4) * K - Math.abs(Math.sin(state.time * 9 + n * 2)) * 8;
      ctx.fillStyle = n === 1 ? '#ffd27a' : '#ff7a3a';
      ctx.fillRect(fx - 3, fy - 8, 6, 10);
    }
  }
}

function drawPlayer(r, state, camera) {
  const { ctx, sprites } = r;
  const p = state.player;
  const x = screenX(camera, p.x);
  const y = screenY(camera, p.y);
  drawShadow(ctx, x, y + 12 * K, 17 * K);
  const bob = p.walk > 0 ? -Math.abs(Math.sin(p.walk * 11)) * 4 : 0;
  const flash = p.hurt > 0 && Math.floor(p.hurt * 30) % 2 === 0;
  drawSprite(ctx, flash ? sprites['player:flash'] : sprites.player, x, y + 16 * K, p.facing < 0, bob);
}

/** A flame of stacked pixel blocks, flickering; `size` 1 is a torch. */
function drawFlame(ctx, x, y, size, time, seed) {
  const s = PIXEL * size;
  const f = Math.sin(time * 13 + seed) * 0.5 + 0.5;
  const g = Math.sin(time * 9.3 + seed * 1.7) * 0.5 + 0.5;
  ctx.fillStyle = '#ff7a3a';
  ctx.fillRect(x - s * 1.5, y - s * 2, s * 3, s * 2);
  ctx.fillRect(x - s * (0.5 + g), y - s * (3 + f), s * 2, s);
  ctx.fillStyle = '#ffb35c';
  ctx.fillRect(x - s, y - s * 2.5, s * 2, s * 2);
  ctx.fillRect(x - s * 0.5, y - s * (3 + f * 0.6), s, s);
  ctx.fillStyle = '#fff1c2';
  ctx.fillRect(x - s * 0.5, y - s * 1.8, s, s * 1.2);
}

/** Where the Lamplighter's lantern hangs on screen: at the end of its pole, on the side it faces. */
function lanternX(camera, m) {
  return screenX(camera, m.x) + (m.facing < 0 ? -48 : 48);
}

function glow(ctx, x, y, radius, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = 1;
}

function drawGlows(r, state, camera) {
  const { ctx } = r;
  const floor = state.floor;
  const t = state.time;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of floor.braziers) {
    if (!b.lit || !floor.explored[b.y * MAP.width + b.x]) continue;
    glow(ctx, screenX(camera, b.x + 0.5), screenY(camera, b.y + 0.2), TILE * 1.6, '#ff9a4a', 0.35);
  }
  for (const fire of state.fires) glow(ctx, screenX(camera, fire.x + 0.5), screenY(camera, fire.y + 0.5), TILE * 1.1, '#ff7a3a', 0.4);
  for (const c of floor.crystals) {
    if (floor.explored[c.y * MAP.width + c.x]) glow(ctx, screenX(camera, c.x + 0.5), screenY(camera, c.y + 0.55), TILE * 0.8, '#7fd6e0', 0.22);
  }
  const p = state.player;
  if (!state.over) {
    const side = p.facing;
    glow(ctx, screenX(camera, p.x) + side * 22, screenY(camera, p.y) - 28, TILE * 1.3, '#ffb35c', 0.28 + 0.04 * Math.sin(t * 12));
  }
  for (const shot of state.projectiles) {
    if (shot.kind === 'bolt') glow(ctx, screenX(camera, shot.x), screenY(camera, shot.y), TILE * 0.9, '#ffb35c', 0.8);
  }
  if (floor.lamp && floor.lamp.lit) glow(ctx, screenX(camera, floor.lamp.x + 0.5), screenY(camera, floor.lamp.y), TILE * 3, '#ffd27a', 0.5);
  for (const m of state.monsters) {
    if (m.kind === 'lamplighter' && isVisible(floor, m.x, m.y)) glow(ctx, lanternX(camera, m), screenY(camera, m.y) - 70, TILE * 1.8, '#ffb35c', 0.55 + 0.08 * Math.sin(t * 10));
  }
  ctx.restore();

  // Flames themselves, drawn bright over the light layer.
  for (const b of floor.braziers) {
    if (!b.lit || !floor.explored[b.y * MAP.width + b.x]) continue;
    drawFlame(ctx, screenX(camera, b.x + 0.5), screenY(camera, b.y + 0.55), 1.2, t, b.flicker);
  }
  for (const fire of state.fires) {
    const k = Math.min(1, fire.life / 1.5);
    drawFlame(ctx, screenX(camera, fire.x + 0.5), screenY(camera, fire.y + 0.85), 0.8 + 0.5 * k, t, fire.x * 3 + fire.y);
  }
  if (floor.lamp && floor.lamp.lit) drawFlame(ctx, screenX(camera, floor.lamp.x + 0.5), screenY(camera, floor.lamp.y + 0.45), 2, t, 4);
  if (!state.over) {
    const bob = p.walk > 0 ? -Math.abs(Math.sin(p.walk * 11)) * 4 : 0;
    drawFlame(ctx, screenX(camera, p.x) + p.facing * 23, screenY(camera, p.y) - 19 + bob, 0.55 + 0.35 * (p.wick / p.maxWick), t, 1);
  }
  for (const m of state.monsters) {
    if (m.kind === 'lamplighter') drawFlame(ctx, lanternX(camera, m), screenY(camera, m.y) - 62, 0.7, t, 7);
  }
}

/** The Hush shows only its eyes in the dark, two violet points that move when it moves. */
function drawEyes(r, state, camera) {
  const { ctx } = r;
  const p = state.player;
  for (const m of state.monsters) {
    if (brainOf(m.kind) !== 'hush') continue;
    const d = Math.hypot(m.x - p.x, m.y - p.y);
    if (d > 10 || isVisible(state.floor, m.x, m.y)) continue;
    const i = Math.floor(m.y) * MAP.width + Math.floor(m.x);
    if (!state.floor.light.sight[i]) continue;
    const x = screenX(camera, m.x);
    const y = screenY(camera, m.y) - 22 * K + Math.sin(state.time * 3 + m.phase) * 3;
    const blink = Math.sin(state.time * 0.9 + m.phase) > 0.96 ? 0.2 : 1;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y + 3, 38, '#6d62c8', 0.6 * blink);
    ctx.restore();
    ctx.fillStyle = `rgba(222,216,255,${0.95 * blink})`;
    ctx.fillRect(x - 16, y - 1, 12, 7);
    ctx.fillRect(x + 4, y - 1, 12, 7);
    ctx.fillStyle = `rgba(255,255,255,${blink})`;
    ctx.fillRect(x - 12, y + 1, 4, 4);
    ctx.fillRect(x + 8, y + 1, 4, 4);
  }
}

function drawSwing(r, state, camera) {
  const { ctx } = r;
  const p = state.player;
  if (!p.swing) return;
  const { stats, angle, t, dur } = p.swing;
  const k = t / dur;
  const x = screenX(camera, p.x);
  const y = screenY(camera, p.y) - 8;
  const reach = stats.reach * TILE;
  const half = stats.arc >= 360 ? Math.PI : (stats.arc / 2) * (Math.PI / 180);
  ctx.save();
  ctx.globalAlpha = 0.85 * (1 - k * 0.7);
  ctx.strokeStyle = '#fff1c2';
  ctx.lineCap = 'butt';
  if (stats.arc <= 40) {
    // A thrust: a bright line out to the spear's reach.
    const len = reach * (0.5 + 0.5 * Math.min(1, k * 3));
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(angle) * 18, y + Math.sin(angle) * 18);
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffb35c';
    ctx.stroke();
    const tx = x + Math.cos(angle) * len;
    const ty = y + Math.sin(angle) * len;
    ctx.fillStyle = '#fff6e6';
    ctx.beginPath();
    ctx.moveTo(tx + Math.cos(angle) * 16, ty + Math.sin(angle) * 16);
    ctx.lineTo(tx + Math.cos(angle + 2.4) * 10, ty + Math.sin(angle + 2.4) * 10);
    ctx.lineTo(tx + Math.cos(angle - 2.4) * 10, ty + Math.sin(angle - 2.4) * 10);
    ctx.closePath();
    ctx.fill();
  } else {
    const sweep = Math.min(1, k * 2.2);
    const start = angle - half;
    const end = angle - half + half * 2 * sweep;
    for (let band = 0; band < 3; band += 1) {
      ctx.lineWidth = 10 - band * 3;
      ctx.strokeStyle = ['#ffb35c', '#ffd27a', '#fff6e6'][band];
      ctx.beginPath();
      ctx.arc(x, y, reach * (0.72 + band * 0.12), start, end);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawTelegraphs(r, state, camera) {
  const { ctx } = r;
  for (const m of state.monsters) {
    if (!isVisible(state.floor, m.x, m.y)) continue;
    const x = screenX(camera, m.x);
    const y = screenY(camera, m.y);
    const brain = brainOf(m.kind);
    if (m.state === 'windup' && (brain === 'saltbound' || brain === 'lamplighter')) {
      const swing = swingOf(m.kind);
      const reach = swing.reach * TILE;
      const half = swing.arc;
      const total = swing.windup;
      const fill = 1 - m.timer / total;
      ctx.strokeStyle = 'rgba(235,96,64,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, reach, m.aim - half, m.aim + half);
      ctx.stroke();
      ctx.fillStyle = 'rgba(230,90,60,0.2)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, reach * fill, m.aim - half, m.aim + half);
      ctx.closePath();
      ctx.fill();
    } else if (m.state === 'windup' && brain === 'crab') {
      ctx.strokeStyle = 'rgba(230,90,60,0.7)';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(m.aim) * TILE * (MONSTERS[m.kind].dash ? 5 : 4), y + Math.sin(m.aim) * TILE * (MONSTERS[m.kind].dash ? 5 : 4));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (m.strike > 0) {
      const reach = swingOf(m.kind).reach * TILE;
      ctx.strokeStyle = 'rgba(255,240,220,0.8)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(x, y, reach * 0.8, m.aim - 0.9, m.aim + 0.9);
      ctx.stroke();
    }
    if (m.hp < m.maxHp && m.kind !== 'lamplighter') {
      const w = 34;
      ctx.fillStyle = '#15110e';
      ctx.fillRect(x - w / 2 - 2, y - 52, w + 4, 8);
      ctx.fillStyle = '#d2533a';
      ctx.fillRect(x - w / 2, y - 50, Math.max(0, w * (m.hp / m.maxHp)), 4);
    }
  }
}

function drawProjectiles(r, state, camera) {
  const { ctx, sprites } = r;
  for (const shot of state.projectiles) {
    if (shot.kind !== 'oil') continue;
    const x = screenX(camera, shot.x);
    const y = screenY(camera, shot.y);
    drawShadow(ctx, x, y + 8, 10);
    ctx.save();
    ctx.translate(x, y - (shot.z ?? 0) * TILE);
    ctx.rotate(shot.t * 14);
    ctx.drawImage(sprites['oil:icon'], -18, -18);
    ctx.restore();
  }
  for (const shot of state.projectiles) {
    if (shot.kind !== 'bolt') continue;
    // A fire bolt reads as a comet: a white-hot head with a tail of embers trailing back along its flight.
    const x = screenX(camera, shot.x);
    const y = screenY(camera, shot.y);
    const speed = Math.hypot(shot.vx, shot.vy) || 1;
    const bx = -shot.vx / speed;
    const by = -shot.vy / speed;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(x, y, 2, x, y, 30);
    halo.addColorStop(0, 'rgba(255,200,110,0.55)');
    halo.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(x - 30, y - 30, 60, 60);
    for (let n = 5; n >= 1; n -= 1) {
      const size = 12 - n * 1.6;
      ctx.fillStyle = `rgba(255,${150 - n * 14},${60 - n * 8},${0.75 - n * 0.11})`;
      ctx.fillRect(x + bx * n * 9 - size / 2, y + by * n * 9 - size / 2, size, size);
    }
    ctx.restore();
    ctx.fillStyle = '#ff8a3d';
    ctx.fillRect(x - 8, y - 8, 16, 16);
    ctx.fillStyle = '#fff1c2';
    ctx.fillRect(x - 5, y - 5, 10, 10);
  }
}

function drawScorch(r, state, camera) {
  const { ctx } = r;
  for (const fire of state.fires) {
    ctx.fillStyle = 'rgba(20,10,4,0.45)';
    ctx.fillRect(screenX(camera, fire.x) + 4, screenY(camera, fire.y) + 4, TILE - 8, TILE - 8);
  }
}

/**
 * The edge of your torchlight, drawn as a thin dashed ring with the wick it stands for. The ring is
 * your health bar laid on the floor: take a blow and it pulls in towards you.
 */
function drawReach(r, state, camera) {
  const p = state.player;
  if (state.over) return;
  const { ctx } = r;
  const x = screenX(camera, p.x);
  const y = screenY(camera, p.y);
  const radius = torchRadius(p) * TILE;
  const low = p.wick / p.maxWick < 0.3;
  const breathe = 0.72 + 0.1 * Math.sin(state.time * 3);
  ctx.save();
  // Just after a blow: the light you lost is a red band from where the ring was to where it is now.
  if (p.lostLife > 0 && p.lostFrom > p.wick) {
    const was = torchRadius({ ...p, wick: p.lostFrom }) * TILE;
    const k = Math.min(1, p.lostLife / 0.6);
    ctx.fillStyle = `rgba(200,60,36,${0.2 * k})`;
    ctx.beginPath();
    ctx.arc(x, y, was, 0, Math.PI * 2);
    ctx.arc(x, y, radius, 0, Math.PI * 2, true);
    ctx.fill();
    ctx.strokeStyle = `rgba(230,90,60,${0.75 * k})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, was, 0, Math.PI * 2);
    ctx.stroke();
    // Small inward chevrons on the band: the light is pulling in.
    ctx.lineWidth = 3;
    for (let n = 0; n < 12; n += 1) {
      const a = (n / 12) * Math.PI * 2 + 0.26;
      const mid = (was + radius) / 2;
      const cx = x + Math.cos(a) * mid;
      const cy = y + Math.sin(a) * mid;
      const ix = -Math.cos(a) * 7;
      const iy = -Math.sin(a) * 7;
      ctx.beginPath();
      ctx.moveTo(cx - ix - iy, cy - iy + ix);
      ctx.lineTo(cx + ix, cy + iy);
      ctx.lineTo(cx - ix + iy, cy - iy - ix);
      ctx.stroke();
    }
  }
  // Just after a brazier or tallow: the light won back is a gold band from where the ring was out to
  // where it is now, its chevrons pointing outward.
  const gained = p.gainLife > 0 && p.gainFrom < p.wick && !(p.lostLife > 0);
  if (gained) {
    const was = torchRadius({ ...p, wick: p.gainFrom }) * TILE;
    const k = Math.min(1, p.gainLife / 0.6);
    ctx.fillStyle = `rgba(255,196,90,${0.16 * k})`;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.arc(x, y, was, 0, Math.PI * 2, true);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,214,140,${0.6 * k})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, was, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,214,140,${0.85 * k})`;
    ctx.lineWidth = 3;
    for (let n = 0; n < 12; n += 1) {
      const a = (n / 12) * Math.PI * 2 + 0.26;
      const mid = (was + radius) / 2;
      const cx = x + Math.cos(a) * mid;
      const cy = y + Math.sin(a) * mid;
      const ox = Math.cos(a) * 7;
      const oy = Math.sin(a) * 7;
      ctx.beginPath();
      ctx.moveTo(cx - ox - oy, cy - oy + ox);
      ctx.lineTo(cx + ox, cy + oy);
      ctx.lineTo(cx - ox + oy, cy - oy - ox);
      ctx.stroke();
    }
  }
  if (p.lostLife > 0 && p.lostFrom > p.wick) drawBandTag(ctx, x, y, radius, torchRadius({ ...p, wick: p.lostFrom }) * TILE, 'light lost', '#ff9a7a');
  else if (gained) drawBandTag(ctx, x, y, radius, torchRadius({ ...p, wick: p.gainFrom }) * TILE, 'light won back', '#ffd27a');
  ctx.strokeStyle = low ? `rgba(240,110,80,${breathe})` : `rgba(255,190,110,${breathe})`;
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 10]);
  ctx.lineDashOffset = -state.time * 6;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // The label sits on the ring itself, on a small dark tab, at the first spot around it that is on
  // screen and clear of the HUD panels.
  // The wick is your health, so the label says so in plain words: "health 46 → 14 = sight 6.4 → 4.5 tiles"
  // while the ring is moving, "health 74 = sight 6.6 tiles" while it is still.
  const from = p.lostLife > 0 && p.lostFrom > p.wick ? p.lostFrom : gained ? p.gainFrom : null;
  const label = from === null
    ? `health ${Math.ceil(p.wick)} = sight ${torchRadius(p).toFixed(1)} tiles`
    : `health ${Math.ceil(from)} → ${Math.ceil(p.wick)} = sight ${torchRadius({ ...p, wick: from }).toFixed(1)} → ${torchRadius(p).toFixed(1)} tiles`;
  ctx.font = 'bold 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(label).width + 24;
  let at = null;
  for (const a of [-Math.PI / 2, -2.3, -0.85, Math.PI, 0, 2.4, 0.75]) {
    const lx = x + Math.cos(a) * radius;
    const ly = y + Math.sin(a) * radius;
    if (lx - w / 2 < 8 || lx + w / 2 > VIEW.width - 8 || ly < 20 || ly > VIEW.height - 130) continue;
    if (lx - w / 2 < 380 && ly < 120) continue;
    if (lx + w / 2 > 990 && ly < 240) continue;
    at = { lx, ly };
    break;
  }
  if (at) {
    ctx.fillStyle = 'rgba(12,9,7,0.88)';
    ctx.fillRect(at.lx - w / 2, at.ly - 17, w, 34);
    ctx.strokeStyle = low ? 'rgba(240,110,80,0.95)' : 'rgba(255,190,110,0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(at.lx - w / 2 + 1, at.ly - 16, w - 2, 32);
    ctx.fillStyle = low ? '#ffb39a' : '#ffd8a0';
    ctx.fillText(label, at.lx, at.ly + 1);
  }
  ctx.restore();
}

/** A small tag laid across the red or gold band, saying what the band is, at the first clear spot on its left or right. */
function drawBandTag(ctx, x, y, inner, outer, text, color) {
  ctx.save();
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + 16;
  const mid = (inner + outer) / 2;
  for (const a of [0, Math.PI, 2.6, 0.55]) {
    const lx = x + Math.cos(a) * mid;
    const ly = y + Math.sin(a) * mid;
    if (lx - w / 2 < 8 || lx + w / 2 > VIEW.width - 8 || ly < 250 || ly > VIEW.height - 210) continue;
    ctx.fillStyle = 'rgba(12,9,7,0.85)';
    ctx.fillRect(lx - w / 2, ly - 13, w, 26);
    ctx.fillStyle = color;
    ctx.fillText(text, lx, ly + 1);
    break;
  }
  ctx.restore();
}

function drawVignette(ctx, state) {
  const p = state.player;
  const share = p.wick / p.maxWick;
  const g = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.35, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.85);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(4,3,2,${0.55 + (1 - share) * 0.3})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  if (p.hurt > 0) {
    ctx.fillStyle = `rgba(160,40,20,${p.hurt * 0.6})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

/** Paint the whole map view for this frame; returns the camera so the HUD can place prompts. */
export function drawWorld(r, state, opts = { reach: true }) {
  const { ctx } = r;
  const camera = cameraFor(state);
  ctx.fillStyle = '#050405';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawTiles(r, state, camera);
  drawScorch(r, state, camera);
  drawItems(r, state, camera);
  const actors = state.monsters.filter((m) => isVisible(state.floor, m.x, m.y)).map((m) => ({ y: m.y, draw: () => drawMonster(r, state, m, camera) }));
  if (!state.over) actors.push({ y: state.player.y, draw: () => drawPlayer(r, state, camera) });
  actors.sort((a, b) => a.y - b.y);
  for (const actor of actors) actor.draw();
  drawLightLayer(ctx, r.layer, state, camera);
  drawGlows(r, state, camera);
  drawEyes(r, state, camera);
  drawTelegraphs(r, state, camera);
  drawProjectiles(r, state, camera);
  drawSwing(r, state, camera);
  drawParticles(ctx, state, camera);
  drawImpacts(ctx, state, camera);
  drawFloaters(ctx, state, camera);
  drawVignette(ctx, state);
  if (opts.reach) drawReach(r, state, camera);
  return camera;
}

export { torchRadius };
