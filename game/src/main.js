// Boot and the one loop of WICK. Input is read every frame, the run advances in fixed 1/60 s
// steps, and the renderer paints the dungeon, then the HUD, then whichever screen is up (title,
// play, pause, the ledger, death, the lit Saltwell).
//
// ?seed=N fixes the dungeon. ?shot=<scene> (see shots.js) stages a scene for a screenshot instead
// of running the loop, paints it and sets window.__shotReady.
import { BEST_KEY, INVENTORY_SLOTS, STEP, TILE, VIEW } from './config.js';
import { createWorld } from './world.js';
import { createInput, inside } from './input.js';
import { cameraFor, createRenderer, drawWorld } from './render.js';
import { drawHud, slotRects } from './hud.js';
import { drawDeath, drawFloorCard, drawPause, drawTitle, drawVictory } from './screens.js';
import { drawLedger } from './ledger.js';
import { nearestInteraction } from './player.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
let seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 1e9);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
let world = createWorld(seed);

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(depth) {
  try {
    if (depth > readBest()) window.localStorage.setItem(BEST_KEY, String(depth));
  } catch {
    // Storage can be off (a private window): the record then lasts this visit only.
  }
}

/** Which HUD slot the mouse is over, as 'weapon', 'charm0', 'bag3'... or null. */
function hoverSlot(mouse) {
  const rects = slotRects();
  if (inside(rects.weapon, mouse.x, mouse.y)) return 'weapon';
  for (let i = 0; i < rects.charms.length; i += 1) if (inside(rects.charms[i], mouse.x, mouse.y)) return `charm${i}`;
  for (let i = 0; i < rects.bag.length; i += 1) if (inside(rects.bag[i], mouse.x, mouse.y)) return `bag${i}`;
  return null;
}

/** Paint one frame: the dungeon, the HUD, then the screen on top. */
function paint(screen, ui) {
  const ctx = renderer.ctx;
  const state = world.state;
  const camera = drawWorld(renderer, state, { reach: screen === 'play' || screen === 'pause' });
  if (screen === 'title') {
    drawTitle(ctx, renderer.sprites, state.time, ui.best ?? 0);
    return;
  }
  if (screen === 'ledger') {
    drawLedger(ctx, renderer.sprites);
    return;
  }
  drawHud(ctx, renderer.sprites, state, camera, ui);
  drawFloorCard(ctx, state);
  if (screen === 'pause') drawPause(ctx);
  if (screen === 'dead') drawDeath(ctx, state);
  if (screen === 'won') drawVictory(ctx, state);
  if (ui.fade > 0) {
    ctx.fillStyle = `rgba(4,3,2,${Math.min(1, ui.fade)})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let frames = 0;
  function frame() {
    paint(scene.screen, scene.ui);
    frames += 1;
    if (frames < 3) requestAnimationFrame(frame);
    else window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

function runGame() {
  const input = createInput(canvas);
  const audio = createAudio();
  let screen = 'title';
  let accumulator = 0;
  let last = performance.now();
  let overTimer = 0;
  let fade = 0;
  let descending = 0;
  const ui = { hover: null, prompt: null, mouse: input.mouse, fade: 0, best: readBest() };

  function announce(message) {
    status.textContent = message;
  }

  function begin() {
    audio.start();
    if (world.state.over || world.state.won) {
      seed = Math.floor(Math.random() * 1e9);
      world = createWorld(seed);
    }
    screen = 'play';
    input.flush();
    announce('Floor 1. Your wick is lit.');
  }

  function controlsFor(camera) {
    const move = input.moveAxis();
    const mouse = input.mouse;
    const overHud = hoverSlot(mouse) !== null;
    let slot = -1;
    for (let i = 0; i < INVENTORY_SLOTS; i += 1) if (input.took(String(i + 1))) slot = i;
    const click = input.takeClick();
    if (click) {
      const at = hoverSlot(click);
      if (at && at.startsWith('bag')) slot = Number(at.slice(3));
    }
    return {
      moveX: move.x,
      moveY: move.y,
      aimX: camera.x + mouse.x / TILE,
      aimY: camera.y + mouse.y / TILE + 0.15,
      attack: (mouse.down && !overHud) || input.isHeld(' '),
      throw: input.takeRight(),
      interact: input.took('e'),
      quaff: input.took('q'),
      slot,
    };
  }

  function frame(now) {
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const state = world.state;
    if (input.took('m')) audio.toggleMute();
    if (screen === 'title') {
      state.time += dt;
      if (input.took('Enter') || input.takeClick()) begin();
    } else if (screen === 'play') {
      if (input.took('Escape') || input.took('p')) screen = 'pause';
      else if (input.took('Tab')) screen = 'ledger';
      accumulator += dt;
      const camera = cameraFor(state);
      let controls = controlsFor(camera);
      while (accumulator >= STEP) {
        world.step(STEP, controls);
        controls = { ...controls, throw: false, interact: false, quaff: false, slot: -1 };
        accumulator -= STEP;
      }
      const heard = new Set(state.sounds);
      state.sounds.length = 0;
      for (const name of heard) audio.play(name);
      ui.hover = hoverSlot(input.mouse);
      ui.prompt = nearestInteraction(state);
      if (state.descend && descending === 0) {
        descending = 0.001;
        audio.play('descend');
      }
      if (descending > 0) {
        descending += dt;
        fade = Math.min(1, descending / 0.5);
        if (descending >= 0.5 && state.descend) {
          world.enterFloor(state.depth + 1);
          saveBest(state.depth);
          announce(`Floor ${state.depth}.`);
        }
        if (descending >= 0.5) {
          fade = Math.max(0, 1 - (descending - 0.5) / 0.6);
          if (fade <= 0) descending = 0;
        }
      }
      if (state.over || state.won) {
        overTimer += dt;
        if (overTimer > 1.2) {
          screen = state.won ? 'won' : 'dead';
          saveBest(state.depth);
          input.flush();
          announce(state.won ? 'The Saltwell is lit.' : 'Your light went out.');
        }
      } else overTimer = 0;
    } else if (screen === 'pause') {
      if (input.took('Escape') || input.took('p')) screen = 'play';
      last = now;
    } else if (screen === 'ledger') {
      if (input.took('Tab') || input.took('Escape')) screen = 'play';
      input.takeClick();
      last = now;
    } else if (screen === 'dead' || screen === 'won') {
      if (input.took('Enter') || input.takeClick()) begin();
    }
    ui.fade = fade;
    ui.best = readBest();
    paint(screen, ui);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
