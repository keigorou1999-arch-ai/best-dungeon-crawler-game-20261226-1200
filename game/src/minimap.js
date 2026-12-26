// The explored-floor map in the top-right corner: every tile you have seen, rooms you lit in warm
// amber, doors, the stairs, braziers still cold, chests unopened, and what moves in your light.
import { MAP, PALETTE, T_DOOR, T_DOOR_OPEN, T_FLOOR, T_STAIRS, T_BRAZIER, T_SHRINE, T_LAMP } from './config.js';
import { roomAt } from './dungeon.js';
import { isVisible } from './lighting.js';
import { sealLeft } from './player.js';

export const MINIMAP = { cell: 4, x: VIEW_X(), y: 20 };

function VIEW_X() {
  return 1280 - MAP.width * 4 - 24;
}

export function drawMinimap(ctx, state) {
  const { floor } = state;
  const c = MINIMAP.cell;
  const w = MAP.width * c;
  const h = MAP.height * c;
  const ox = MINIMAP.x;
  const oy = MINIMAP.y;
  ctx.fillStyle = 'rgba(14,11,9,0.86)';
  ctx.fillRect(ox - 8, oy - 8, w + 16, h + 34);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(ox - 7, oy - 7, w + 14, h + 32);
  for (let y = 0; y < MAP.height; y += 1) {
    for (let x = 0; x < MAP.width; x += 1) {
      const i = y * MAP.width + x;
      if (!floor.explored[i]) continue;
      const tile = floor.tiles[i];
      let color = null;
      if (tile === T_FLOOR || tile === T_BRAZIER || tile === T_SHRINE || tile === T_LAMP) {
        const room = roomAt(floor.rooms, x, y);
        color = room >= 0 && floor.rooms[room].lit ? '#7a5a34' : '#4d4a44';
        if (floor.light.visible[i]) color = room >= 0 && floor.rooms[room].lit ? '#9a7442' : '#69645a';
      } else if (tile === T_DOOR) color = '#b0603a';
      else if (tile === T_DOOR_OPEN) color = '#7a4630';
      else if (tile === T_STAIRS) color = '#efe6d2';
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect(ox + x * c, oy + y * c, c, c);
      }
    }
  }
  const dot = (x, y, color, size = c + 2) => {
    ctx.fillStyle = color;
    ctx.fillRect(ox + x * c - size / 2, oy + y * c - size / 2, size, size);
  };
  for (const b of floor.braziers) {
    if (floor.explored[b.y * MAP.width + b.x]) dot(b.x + 0.5, b.y + 0.5, b.lit ? '#ffb35c' : '#8f8676', b.lit ? c + 3 : c + 1);
  }
  if (floor.shrine && floor.explored[floor.shrine.y * MAP.width + floor.shrine.x]) dot(floor.shrine.x + 0.5, floor.shrine.y + 0.5, '#e8e2d0');
  for (const chest of floor.chests) {
    if (!chest.open && floor.explored[Math.floor(chest.y) * MAP.width + Math.floor(chest.x)]) dot(chest.x, chest.y, '#c99a3e');
  }
  if (floor.stairs && floor.explored[floor.stairs.y * MAP.width + floor.stairs.x]) {
    ctx.strokeStyle = '#efe6d2';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(ox + floor.stairs.x * c - 3, oy + floor.stairs.y * c - 3, c + 6, c + 6);
  }
  if (floor.lamp && floor.explored[floor.lamp.y * MAP.width + floor.lamp.x]) dot(floor.lamp.x + 0.5, floor.lamp.y + 0.5, '#ffd27a', c + 4);
  for (const ground of state.items) {
    if (isVisible(floor, ground.x, ground.y)) dot(ground.x, ground.y, ground.item.kind === 'weapon' || ground.item.kind === 'charm' ? '#ffd27a' : '#cfc8b6', 3);
  }
  for (const m of state.monsters) {
    if (isVisible(floor, m.x, m.y)) dot(m.x, m.y, '#e0583a', m.kind === 'lamplighter' ? 8 : 4);
  }
  const p = state.player;
  dot(p.x, p.y, '#15110e', 9);
  dot(p.x, p.y, '#fff6e6', 6);
  ctx.font = '13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.inkMuted;
  const lit = floor.braziers.filter((b) => b.lit).length;
  ctx.fillText(`Braziers lit ${lit}/${floor.braziers.length}`, ox, oy + h + 18);
  ctx.textAlign = 'right';
  const short = floor.stairs ? sealLeft(state) : 0;
  let goal = short > 0 ? `Stair seal: light ${short} more` : 'Stairs unsealed';
  if (short === 0 && floor.stairs && floor.explored[floor.stairs.y * MAP.width + floor.stairs.x]) goal = 'Stairs open: go down';
  if (floor.lamp) goal = floor.lamp.lit ? 'The Great Lamp burns' : 'Find the Great Lamp';
  ctx.fillText(goal, ox + w, oy + h + 18);
}
