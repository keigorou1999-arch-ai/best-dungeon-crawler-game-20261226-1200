// What is laid over the dungeon while you play: the floor's name, the wick meter (your health and
// the reach of your light), the weapon and charms you wear, the eight-slot bag, the message log,
// the E prompt over your head, the boss's bar, and a tooltip for whatever the mouse is over.
import { CHARM_SLOTS, FLOORS, INVENTORY_SLOTS, PALETTE, TILE, VIEW } from './config.js';
import { itemLines, itemName } from './items.js';
import { itemSprite } from './sprites.js';
import { torchRadius } from './lighting.js';
import { MONSTERS } from './monsters.js';
import { drawMinimap } from './minimap.js';

const SLOT = 60;
const GAP = 6;
const BAG_X = VIEW.width - INVENTORY_SLOTS * (SLOT + GAP) - 24 + GAP;
const BAG_Y = VIEW.height - SLOT - 24;

/** Screen rectangles of the bag slots, the weapon slot and the charm slots (input.js uses them). */
export function slotRects() {
  const bag = [];
  for (let i = 0; i < INVENTORY_SLOTS; i += 1) bag.push({ x: BAG_X + i * (SLOT + GAP), y: BAG_Y, w: SLOT, h: SLOT });
  const gearX = BAG_X - (SLOT + GAP) * (CHARM_SLOTS + 1) - 18;
  const weapon = { x: gearX, y: BAG_Y, w: SLOT, h: SLOT };
  const charms = [];
  for (let i = 0; i < CHARM_SLOTS; i += 1) charms.push({ x: gearX + (i + 1) * (SLOT + GAP), y: BAG_Y, w: SLOT, h: SLOT });
  return { bag, weapon, charms };
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(20,16,12,0.9)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

function text(ctx, str, x, y, { size = 16, color = PALETTE.ink, align = 'left', weight = '', font = 'Georgia, serif' } = {}) {
  ctx.font = `${weight} ${size}px ${font}`.trim();
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#0b0907';
  ctx.fillText(str, x + 1, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function drawSlot(ctx, sprites, rect, item, label, hot) {
  ctx.fillStyle = hot ? '#2c241b' : '#1a1511';
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.strokeStyle = hot ? PALETTE.brass : '#4a3c2b';
  ctx.lineWidth = 2;
  ctx.strokeRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2);
  if (item) {
    const img = sprites[`${itemSprite(item)}:icon`];
    ctx.drawImage(img, rect.x + (rect.w - img.width) / 2, rect.y + (rect.h - img.height) / 2 - 2);
    if (item.count > 1) text(ctx, String(item.count), rect.x + rect.w - 6, rect.y + rect.h - 6, { size: 15, align: 'right', weight: 'bold' });
    if (item.affix) {
      ctx.fillStyle = PALETTE.ember;
      ctx.fillRect(rect.x + 5, rect.y + 5, 6, 6);
    }
  }
  if (label) text(ctx, label, rect.x + 6, rect.y + 17, { size: 12, color: PALETTE.inkDim });
}

function drawWickMeter(ctx, state) {
  const p = state.player;
  const x = 24;
  const y = VIEW.height - 108;
  panel(ctx, x, y, 372, 84);
  // A candle whose height is the wick left.
  const share = Math.max(0, p.wick / p.maxWick);
  const ch = 52 * share + 6;
  ctx.fillStyle = '#efe0b0';
  ctx.fillRect(x + 18, y + 72 - ch, 18, ch);
  ctx.fillStyle = '#c8b07a';
  ctx.fillRect(x + 30, y + 72 - ch, 6, ch);
  ctx.fillStyle = '#15110e';
  ctx.fillRect(x + 26, y + 66 - ch, 2, 6);
  const f = Math.sin(state.time * 12) * 2;
  ctx.fillStyle = '#ff8a3d';
  ctx.fillRect(x + 22, y + 56 - ch + f, 10, 10);
  ctx.fillStyle = '#fff1c2';
  ctx.fillRect(x + 25, y + 60 - ch + f, 4, 6);

  text(ctx, 'WICK · HEALTH', x + 54, y + 26, { size: 15, color: PALETTE.inkMuted, weight: 'bold' });
  text(ctx, `${Math.ceil(p.wick)} / ${p.maxWick}`, x + 356, y + 26, { size: 18, align: 'right', weight: 'bold', color: share < 0.3 ? '#ff8a6a' : PALETTE.ink });
  const bx = x + 54;
  const by = y + 36;
  const bw = 302;
  ctx.fillStyle = '#0d0a08';
  ctx.fillRect(bx, by, bw, 16);
  const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  grad.addColorStop(0, '#b4441f');
  grad.addColorStop(1, '#ffc46a');
  ctx.fillStyle = grad;
  ctx.fillRect(bx + 2, by + 2, (bw - 4) * share, 12);
  for (let t = 1; t < 10; t += 1) {
    ctx.fillStyle = 'rgba(13,10,8,0.55)';
    ctx.fillRect(bx + (bw * t) / 10, by + 2, 2, 12);
  }
  const burning = state.floorDef.burn + 0.22;
  text(ctx, `Light reaches ${torchRadius(p).toFixed(1)} tiles · burns ${burning.toFixed(2)}/s`, bx, y + 74, { size: 14, color: PALETTE.inkMuted });
}

function drawGear(ctx, sprites, state, hover) {
  const p = state.player;
  const rects = slotRects();
  // One board under the whole row, so the light ring and the dungeon never run through the labels.
  const left = rects.weapon.x - 14;
  const right = rects.bag[INVENTORY_SLOTS - 1].x + SLOT + 14;
  panel(ctx, left, rects.bag[0].y - 30, right - left, SLOT + 42);
  text(ctx, 'HAND', rects.weapon.x, rects.weapon.y - 8, { size: 13, color: PALETTE.inkMuted, weight: 'bold' });
  text(ctx, 'CHARMS', rects.charms[0].x, rects.charms[0].y - 8, { size: 13, color: PALETTE.inkMuted, weight: 'bold' });
  text(ctx, 'INVENTORY', rects.bag[0].x, rects.bag[0].y - 8, { size: 13, color: PALETTE.inkMuted, weight: 'bold' });
  text(ctx, 'click or 1-8 to use · Q eats tallow · Tab ledger', rects.bag[INVENTORY_SLOTS - 1].x + SLOT, rects.bag[0].y - 8, { size: 13, color: PALETTE.inkDim, align: 'right' });
  drawSlot(ctx, sprites, rects.weapon, p.weapon, null, hover === 'weapon');
  for (let i = 0; i < CHARM_SLOTS; i += 1) drawSlot(ctx, sprites, rects.charms[i], p.charms[i], null, hover === `charm${i}`);
  for (let i = 0; i < INVENTORY_SLOTS; i += 1) drawSlot(ctx, sprites, rects.bag[i], p.bag[i], String(i + 1), hover === `bag${i}`);
}

function drawTooltip(ctx, state, hover, mouse) {
  if (!hover) return;
  const p = state.player;
  let item = null;
  if (hover === 'weapon') item = p.weapon;
  else if (hover.startsWith('charm')) item = p.charms[Number(hover.slice(5))];
  else if (hover.startsWith('bag')) item = p.bag[Number(hover.slice(3))];
  if (!item) return;
  const lines = itemLines(item);
  // Wide enough for its longest line, so no description runs off the panel.
  ctx.font = 'bold 18px Georgia, serif';
  let w = ctx.measureText(itemName(item)).width + 28;
  ctx.font = '15px Georgia, serif';
  for (const line of lines) w = Math.max(w, ctx.measureText(line).width + 28);
  w = Math.max(330, Math.ceil(w));
  const h = 42 + lines.length * 20;
  const x = Math.min(VIEW.width - w - 10, mouse.x - w / 2);
  const y = BAG_Y - h - 30;
  panel(ctx, x, y, w, h);
  text(ctx, itemName(item), x + 14, y + 26, { size: 18, weight: 'bold', color: item.affix ? '#ffb35c' : PALETTE.ink });
  lines.forEach((line, i) => text(ctx, line, x + 14, y + 50 + i * 20, { size: 15, color: PALETTE.inkMuted }));
}

function drawHeader(ctx, state) {
  const def = FLOORS[state.depth - 1];
  text(ctx, `FLOOR ${state.depth} OF ${FLOORS.length}`, 26, 40, { size: 15, color: PALETTE.brass, weight: 'bold' });
  text(ctx, def.name, 26, 72, { size: 30, weight: 'bold' });
  const salt = state.player.bag.reduce((n, s) => n + (s && s.kind === 'salt' ? s.count : 0), 0);
  text(ctx, `Salt ${salt}  ·  Slain ${state.kills}  ·  Doors opened ${state.doorsOpened}`, 26, 98, { size: 15, color: PALETTE.inkMuted });
}

function drawLog(ctx, state) {
  const lines = state.log.slice(-4);
  const y0 = VIEW.height - 126 - lines.length * 22;
  lines.forEach((entry, i) => {
    const age = state.time - entry.time;
    ctx.globalAlpha = Math.max(0.35, 1 - age / 12);
    text(ctx, entry.text, 26, y0 + i * 22 + 18, { size: 16, color: entry.color });
  });
  ctx.globalAlpha = 1;
}

function drawBossBar(ctx, state) {
  const boss = state.monsters.find((m) => m.kind === 'lamplighter' && m.awake);
  if (!boss) return;
  const w = 420;
  const x = (VIEW.width - w) / 2 + 20;
  const y = 22;
  text(ctx, MONSTERS.lamplighter.name.toUpperCase(), x + w / 2, y + 10, { size: 18, align: 'center', weight: 'bold', color: '#ffd27a' });
  ctx.fillStyle = '#0d0a08';
  ctx.fillRect(x, y + 20, w, 16);
  ctx.fillStyle = '#d2533a';
  ctx.fillRect(x + 2, y + 22, (w - 4) * Math.max(0, boss.hp / boss.maxHp), 12);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.strokeRect(x, y + 20, w, 16);
}

function drawPrompt(ctx, state, camera, prompt) {
  if (!prompt || state.over) return;
  const p = state.player;
  const x = (p.x - camera.x) * TILE;
  const y = (p.y - camera.y) * TILE - 78;
  ctx.font = 'bold 17px Georgia, serif';
  const w = ctx.measureText(prompt.label).width + 62;
  panel(ctx, x - w / 2, y - 22, w, 34);
  ctx.fillStyle = PALETTE.brass;
  ctx.fillRect(x - w / 2 + 10, y - 15, 22, 20);
  text(ctx, 'E', x - w / 2 + 21, y + 1, { size: 15, align: 'center', weight: 'bold', color: '#15110e' });
  text(ctx, prompt.label, x - w / 2 + 42, y + 1, { size: 17, weight: 'bold' });
}

export function drawHud(ctx, sprites, state, camera, ui) {
  drawHeader(ctx, state);
  drawMinimap(ctx, state);
  drawBossBar(ctx, state);
  drawLog(ctx, state);
  drawWickMeter(ctx, state);
  drawGear(ctx, sprites, state, ui.hover);
  drawPrompt(ctx, state, camera, ui.prompt);
  drawTooltip(ctx, state, ui.hover, ui.mouse);
}
