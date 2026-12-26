// The screens around play: the title (with what the wick means and the controls), the floor name
// card when you arrive on a floor, pause, the death screen and the end of the descent.
import { FLOORS, PALETTE, VIEW } from './config.js';

function text(ctx, str, x, y, size, color = PALETTE.ink, align = 'center', weight = 'bold') {
  ctx.font = `${weight} ${size}px Georgia, serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#0b0907';
  ctx.fillText(str, x + 2, y + 3);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function shade(ctx, alpha) {
  ctx.fillStyle = `rgba(6,5,4,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function rule(ctx, y, w = 420) {
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(VIEW.width / 2 - w / 2, y, w, 2);
  ctx.fillStyle = PALETTE.brass;
  ctx.fillRect(VIEW.width / 2 - 4, y - 3, 8, 8);
}

export function drawTitle(ctx, sprites, time, best) {
  shade(ctx, 0.55);
  const cx = VIEW.width / 2;
  // A soft pool of dark behind the words, so the room behind them stays a mood and not a clutter.
  const pool = ctx.createRadialGradient(cx, 360, 60, cx, 360, 560);
  pool.addColorStop(0, 'rgba(6,5,4,0.82)');
  pool.addColorStop(0.55, 'rgba(6,5,4,0.6)');
  pool.addColorStop(1, 'rgba(6,5,4,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'THE SALTWELL · EIGHT FLOORS DOWN', cx, 132, 18, PALETTE.brass);
  text(ctx, 'WICK', cx, 292, 140, '#f3e3c0');
  // The I of WICK is a candle: a flame burns on top of it.
  ctx.font = 'bold 140px Georgia, serif';
  const whole = ctx.measureText('WICK').width;
  const before = ctx.measureText('W').width;
  const iw = ctx.measureText('I').width;
  const ix = cx - whole / 2 + before + iw / 2;
  const f = Math.sin(time * 9) * 3;
  ctx.fillStyle = '#ff7a3a';
  ctx.fillRect(ix - 10, 168 + f, 20, 22);
  ctx.fillRect(ix - 5, 156 + f * 1.5, 10, 14);
  ctx.fillStyle = '#ffd27a';
  ctx.fillRect(ix - 6, 174 + f, 12, 16);
  ctx.fillStyle = '#fff1c2';
  ctx.fillRect(ix - 3, 180 + f, 6, 10);
  text(ctx, 'Your light is your life.', cx, 344, 30, PALETTE.flame, 'center', 'italic');
  rule(ctx, 372);
  const lines = [
    'Every blow you take shortens your wick, and your torch shrinks with it.',
    'Light cold braziers to win rooms back (+22 wick) and melt the salt off the stairs.',
    'Moths drink your flame. The Hush walks only where it is dark. Snuffers put your braziers out.',
  ];
  lines.forEach((line, i) => text(ctx, line, cx, 414 + i * 32, 21, PALETTE.ink, 'center', ''));
  text(ctx, '8 floors  ·  10 dwellers  ·  6 weapons x 7 edges = 42  ·  10 charms  ·  oil, tallow, salt shrines', cx, 510, 17, PALETTE.brass, 'center', '');
  const controls = 'WASD move  ·  mouse aim  ·  left click strike  ·  right click throw oil  ·  E use  ·  Q tallow  ·  1-8 bag  ·  Tab ledger';
  text(ctx, controls, cx, 546, 17, PALETTE.inkMuted, 'center', '');
  const pulse = 0.65 + 0.35 * Math.sin(time * 3);
  ctx.globalAlpha = pulse;
  text(ctx, 'Click or press Enter to descend', cx, 600, 26, PALETTE.ink);
  ctx.globalAlpha = 1;
  if (best > 0) text(ctx, `Deepest floor reached: ${best}`, cx, 655, 16, PALETTE.inkMuted, 'center', '');
  drawDwellers(ctx, sprites, time);
}

const DWELLERS = [
  ['moth', 'Tallow Moth', 'drinks your flame'],
  ['crab', 'Brine Crab', 'charges in a line'],
  ['saltbound', 'Saltbound', 'shows its swing'],
  ['hush', 'The Hush', 'only in the dark'],
  ['cindermoth', 'Cinder Moth', 'fire-proof'],
  ['hermit', 'Salt Hermit', 'shell turns blows'],
  ['foreman', 'Pit Foreman', 'swings wide'],
  ['gloam', 'Gloam', 'comes in packs'],
  ['snuffer', 'Snuffer', 'puts braziers out'],
  ['lamplighter', 'The Lamplighter', 'keeper of floor 8'],
];

/** The ten kinds of Saltwell dweller along the foot of the title, each with what it does. */
function drawDwellers(ctx, sprites, time) {
  const gap = 124;
  const x0 = VIEW.width / 2 - gap * (DWELLERS.length - 1) / 2;
  ctx.fillStyle = 'rgba(6,5,4,0.7)';
  ctx.fillRect(0, 662, VIEW.width, VIEW.height - 662);
  DWELLERS.forEach(([sprite, name, note], i) => {
    const x = x0 + i * gap;
    const img = sprites[sprite];
    const scale = sprite === 'lamplighter' ? 0.6 : 1;
    const w = img.width * scale;
    const h = img.height * scale;
    const bob = Math.sin(time * 3 + i) * 3;
    ctx.drawImage(img, Math.round(x - w / 2), Math.round(752 - h + bob - 34), w, h);
    text(ctx, name, x, 752, 15, PALETTE.ink);
    text(ctx, note, x, 774, 13, PALETTE.inkMuted, 'center', 'italic');
  });
}

export function drawFloorCard(ctx, state) {
  const t = state.floorTime;
  if (t > 3) return;
  const a = t < 0.4 ? t / 0.4 : t > 2.2 ? Math.max(0, 1 - (t - 2.2) / 0.8) : 1;
  ctx.globalAlpha = a;
  const cx = VIEW.width / 2;
  text(ctx, `FLOOR ${state.depth}`, cx, 250, 22, PALETTE.brass);
  text(ctx, FLOORS[state.depth - 1].name, cx, 300, 46, PALETTE.ink);
  ctx.globalAlpha = 1;
}

export function drawPause(ctx) {
  shade(ctx, 0.6);
  text(ctx, 'PAUSED', VIEW.width / 2, 360, 64);
  text(ctx, 'Esc to go on  ·  M to mute or unmute', VIEW.width / 2, 410, 20, PALETTE.inkMuted, 'center', '');
}

function stats(ctx, state, y) {
  const minutes = Math.floor(state.time / 60);
  const seconds = Math.floor(state.time % 60);
  const rows = [
    ['Deepest floor', `${state.depth} · ${FLOORS[state.depth - 1].name}`],
    ['Slain', String(state.kills)],
    ['Braziers lit', String(state.litCount)],
    ['Salt gathered', String(state.saltFound)],
    ['Time below', `${minutes}:${String(seconds).padStart(2, '0')}`],
  ];
  rows.forEach(([label, value], i) => {
    text(ctx, label, VIEW.width / 2 - 20, y + i * 34, 20, PALETTE.inkMuted, 'right', '');
    text(ctx, value, VIEW.width / 2 + 20, y + i * 34, 20, PALETTE.ink, 'left');
  });
}

export function drawDeath(ctx, state) {
  shade(ctx, 0.72);
  text(ctx, 'YOUR LIGHT WENT OUT', VIEW.width / 2, 230, 58, '#ff9a7a');
  text(ctx, `on floor ${state.depth} — ${state.cause}`, VIEW.width / 2, 280, 24, PALETTE.inkMuted, 'center', 'italic');
  rule(ctx, 312);
  stats(ctx, state, 370);
  text(ctx, 'Press Enter or click to carry a new wick down', VIEW.width / 2, 590, 22, PALETTE.ink);
}

export function drawVictory(ctx, state) {
  shade(ctx, 0.5);
  text(ctx, 'THE SALTWELL IS LIT', VIEW.width / 2, 230, 58, '#ffd27a');
  text(ctx, 'The Great Lamp burns again, and the Hush has nowhere left to stand.', VIEW.width / 2, 280, 22, PALETTE.ink, 'center', 'italic');
  rule(ctx, 312);
  stats(ctx, state, 370);
  text(ctx, 'Press Enter or click to descend again', VIEW.width / 2, 590, 22, PALETTE.ink);
}
