// The Saltwell Ledger (Tab while playing): every weapon with every edge and its numbers, every
// charm and what it bends, and the eight floors with who lives on each. The game pauses under it.
import { FLOORS, PALETTE, VIEW, WICK } from './config.js';
import { AFFIXES, CHARMS, WEAPONS, makeWeapon, weaponStats } from './items.js';
import { MONSTERS } from './monsters.js';

const EDGES = [null, ...Object.keys(AFFIXES)];
const EDGE_COLOR = {
  keen: '#e8e2d0', long: '#9fc6c1', quick: '#c9d98a', ember: '#ff7a3a', heavy: '#a89c86', thirsty: '#d2533a',
};
const EDGE_NOTE = {
  keen: '+35% damage', long: '+0.5 reach', quick: '25% faster', ember: 'sets alight', heavy: 'flings far', thirsty: '+2 wick a hit',
};

function text(ctx, str, x, y, size, color = PALETTE.ink, align = 'left', weight = '') {
  ctx.font = `${weight} ${size}px Georgia, serif`.trim();
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#0b0907';
  ctx.fillText(str, x + 1, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function panel(ctx, x, y, w, h, title, count) {
  ctx.fillStyle = 'rgba(22,18,14,0.94)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  text(ctx, title, x + 16, y + 30, 19, PALETTE.brass, 'left', 'bold');
  ctx.font = 'bold 19px Georgia, serif';
  const tw = ctx.measureText(title).width;
  text(ctx, count, x + 26 + tw, y + 30, 17, PALETTE.ink, 'left', 'italic');
}

function icon(ctx, sprites, name, x, y, size) {
  const img = sprites[`${name}:icon`];
  // Fit inside a size x size square without stretching (the Lamplighter is taller than wide).
  const k = size / Math.max(img.width, img.height);
  const w = img.width * k;
  const h = img.height * k;
  ctx.drawImage(img, Math.round(x + (size - w) / 2), Math.round(y + (size - h) / 2), w, h);
}

/** Six weapons down, plain and the six edges across: 42 cells, each with its damage and swing time. */
function drawWeapons(ctx, sprites) {
  const x0 = 24;
  const y0 = 112;
  panel(ctx, x0, y0, 772, 440, 'WEAPONS', '6 kinds x 7 edges = 42');
  const colX = x0 + 214;
  const colW = 79;
  EDGES.forEach((edge, c) => {
    const label = edge ? AFFIXES[edge].name : 'Plain';
    text(ctx, label, colX + c * colW + colW / 2, y0 + 56, 14, edge ? EDGE_COLOR[edge] : PALETTE.inkMuted, 'center', 'bold');
    text(ctx, edge ? EDGE_NOTE[edge] : 'as found', colX + c * colW + colW / 2, y0 + 71, 11, PALETTE.inkDim, 'center', 'italic');
  });
  Object.entries(WEAPONS).forEach(([base, def], r) => {
    const y = y0 + 80 + r * 56;
    if (r % 2 === 0) {
      ctx.fillStyle = 'rgba(255,240,210,0.04)';
      ctx.fillRect(x0 + 8, y, 756, 54);
    }
    text(ctx, def.name, x0 + 16, y + 23, 16, PALETTE.ink, 'left', 'bold');
    text(ctx, def.note, x0 + 16, y + 42, 12, PALETTE.inkMuted, 'left', 'italic');
    EDGES.forEach((edge, c) => {
      const s = weaponStats(makeWeapon(base, edge));
      const cx = colX + c * colW;
      icon(ctx, sprites, base, cx + 6, y + 9, 36);
      if (edge) {
        ctx.fillStyle = EDGE_COLOR[edge];
        ctx.fillRect(cx + 4, y + 6, 7, 7);
      }
      text(ctx, String(s.damage), cx + 46, y + 26, 16, PALETTE.ink, 'left', 'bold');
      text(ctx, `${s.cooldown.toFixed(2)}s`, cx + 46, y + 43, 11, PALETTE.inkDim);
    });
  });
  text(ctx, 'big number: damage per blow  ·  small: time between blows  ·  1 in 3 has an edge on floor 1, nearly all by floor 6', x0 + 16, y0 + 426, 13, PALETTE.inkDim);
}

/** The ten charms, two can be worn at once. */
function drawCharms(ctx, sprites) {
  const x0 = 812;
  const y0 = 112;
  panel(ctx, x0, y0, 444, 440, 'CHARMS', '10 · wear two');
  Object.entries(CHARMS).forEach(([base, def], i) => {
    const y = y0 + 48 + i * 39;
    icon(ctx, sprites, base, x0 + 14, y, 33);
    text(ctx, def.name, x0 + 58, y + 15, 15, PALETTE.ink, 'left', 'bold');
    text(ctx, def.note, x0 + 58, y + 32, 13, PALETTE.inkMuted, 'left', 'italic');
  });
}

/** The eight floors in a row: depth, name, how fast the wick burns there, and its dwellers. */
function drawFloors(ctx, sprites) {
  const x0 = 24;
  const y0 = 566;
  const w = VIEW.width - 48;
  panel(ctx, x0, y0, w, 216, 'EIGHT FLOORS DOWN', '10 dwellers · the wick burns faster each floor');
  const colW = (w - 16) / FLOORS.length;
  FLOORS.forEach((floor, i) => {
    const x = x0 + 8 + i * colW;
    if (i > 0) {
      ctx.fillStyle = 'rgba(91,74,51,0.5)';
      ctx.fillRect(x, y0 + 46, 1, 158);
    }
    text(ctx, String(i + 1), x + 12, y0 + 76, 28, i === FLOORS.length - 1 ? PALETTE.ember : PALETTE.brass, 'left', 'bold');
    const words = floor.name.replace(/^The /, '');
    text(ctx, words, x + 36, y0 + 64, words.length > 15 ? 12 : 13, PALETTE.ink, 'left', 'bold');
    text(ctx, `burns ${(WICK.burn + floor.burn).toFixed(2)}/s`, x + 36, y0 + 80, 11, PALETTE.inkMuted);
    Object.keys(floor.monsters).forEach((kind, k) => {
      const ix = x + 8 + (k % 4) * 35;
      const iy = y0 + 94 + Math.floor(k / 4) * 37;
      icon(ctx, sprites, MONSTERS[kind].sprite, ix, iy, 33);
    });
  });
}

export function drawLedger(ctx, sprites) {
  ctx.fillStyle = 'rgba(6,5,4,0.84)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.imageSmoothingEnabled = false;
  text(ctx, 'WICK', 32, 74, 52, '#f3e3c0', 'left', 'bold');
  text(ctx, 'THE SALTWELL LEDGER', 222, 54, 18, PALETTE.brass, 'left', 'bold');
  text(ctx, 'Every hit shrinks your torch: your health is how far you see.', 222, 84, 20, PALETTE.flame, 'left', 'italic');
  text(ctx, 'Tab or Esc to close', VIEW.width - 32, 84, 15, PALETTE.inkDim, 'right');
  drawWeapons(ctx, sprites);
  drawCharms(ctx, sprites);
  drawFloors(ctx, sprites);
}
