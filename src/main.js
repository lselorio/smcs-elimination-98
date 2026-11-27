// Elimination 98 — Browser Bootstrap, Fixed 60fps Loop, Keyboard + Gamepad + Touch

import { SCREEN_W, SCREEN_H, FPS, MODES } from './constants.js';
import { sound } from './audio.js';
import { EliminationGame } from './game.js';
import { renderGame } from './renderer.js';
import { initTouchControls } from './touch-controls.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const crtOverlay = document.getElementById('crt-overlay');
const padBadge = document.getElementById('pad-badge');
const shootTitleEl = document.getElementById('touch-shoot-title');
const shootSubEl = document.getElementById('touch-shoot-sub');
const passTitleEl = document.getElementById('touch-pass-title');
const passSubEl = document.getElementById('touch-pass-sub');

canvas.width = SCREEN_W;
canvas.height = SCREEN_H;

const game = new EliminationGame(sound);
const touchControls = initTouchControls(game, sound);

// Click or tap directly on the canvas to unlock audio & launch the uninterruptible SMCS boot intro!
canvas.addEventListener('pointerdown', (e) => {
  sound.ensureContext(true);
  sound.preloadBootVoice();
  if (game.state === 'START_GATE') {
    e.preventDefault();
    game.beginBoot();
  }
});

// Keyboard handling
const PREVENT_SCROLL_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
  'Tab',
]);

window.addEventListener('keydown', (e) => {
  if (PREVENT_SCROLL_KEYS.has(e.code)) {
    e.preventDefault();
  }
  sound.ensureContext(game.state === 'START_GATE' || game.state === 'BOOT');
  sound.preloadBootVoice();
  game.onKeyDown(e.code, { shiftKey: e.shiftKey });
});

window.addEventListener('keyup', (e) => {
  game.onKeyUp(e.code);
});

window.addEventListener('blur', () => {
  for (const k of Array.from(game.keys)) {
    game.onKeyUp(k);
  }
  touchControls.releaseAll();
});

// === STANDARD GAMEPAD POLLING (XInput / DualSense / 8BitDo / Genesis USB) ===
const padState = {
  connected: false,
  buttons: new Set(),
  axisDir: new Set(),
};

function pollGamepad() {
  if (!navigator.getGamepads) return;
  const pads = navigator.getGamepads();
  const pad = pads && Array.from(pads).find((p) => p && p.connected);
  if (!pad) {
    if (padState.connected) {
      padState.connected = false;
      if (padBadge) {
        padBadge.textContent = 'PAD: OFF';
        padBadge.classList.remove('connected');
      }
    }
    return;
  }

  if (!padState.connected) {
    padState.connected = true;
    if (padBadge) {
      padBadge.textContent = 'PAD: ON';
      padBadge.classList.add('connected');
    }
  }

  const nextBtns = new Set();
  // Button 0 (A/Cross) -> Shoot/Steal/Block; Button 1/2 (B/X) -> Pass/Switch/Fake; Button 9 (Start) -> Pause/Enter
  if (pad.buttons[0]?.pressed) nextBtns.add('KeyZ');
  if (pad.buttons[1]?.pressed || pad.buttons[2]?.pressed) nextBtns.add('KeyX');
  if (pad.buttons[9]?.pressed) nextBtns.add(game.state === 'PLAYING' ? 'KeyP' : 'Enter');
  if (pad.buttons[8]?.pressed) nextBtns.add('Escape');

  // D-Pad + Left Stick
  const ax = pad.axes[0] || 0;
  const ay = pad.axes[1] || 0;
  if (pad.buttons[14]?.pressed || ax < -0.35) nextBtns.add('ArrowLeft');
  if (pad.buttons[15]?.pressed || ax > 0.35) nextBtns.add('ArrowRight');
  if (pad.buttons[12]?.pressed || ay < -0.35) nextBtns.add('ArrowUp');
  if (pad.buttons[13]?.pressed || ay > 0.35) nextBtns.add('ArrowDown');

  for (const code of nextBtns) {
    if (!padState.buttons.has(code)) game.onKeyDown(code);
  }
  for (const code of padState.buttons) {
    if (!nextBtns.has(code)) game.onKeyUp(code);
  }
  padState.buttons = nextBtns;
}

// === FIXED 60FPS GAME LOOP ===
const STEP_MS = 1000 / FPS;
let lastTime = performance.now();
let accumulator = 0;

function syncDOM() {
  if (crtOverlay) {
    crtOverlay.classList.toggle('active', Boolean(game.options.crt));
  }
  if (shootTitleEl && shootSubEl && passTitleEl && passSubEl) {
    const user = game.getUserPlayer();
    const userHasBall = Boolean(user && game.ball.ownerId === user.id);

    if (userHasBall) {
      shootTitleEl.textContent = 'SHOOT';
      shootSubEl.textContent = 'TAP:FAKE';
    } else {
      shootTitleEl.textContent = 'JUMP';
      shootSubEl.textContent = 'BLK/REB';
    }

    if (game.mode === MODES.TEAM) {
      if (userHasBall) {
        passTitleEl.textContent = 'PASS';
        passSubEl.textContent = 'TEAMMATE';
      } else if (user && game.isUserInStealRange(user)) {
        passTitleEl.textContent = 'STEAL';
        passSubEl.textContent = 'SWIPE';
      } else {
        passTitleEl.textContent = 'SWITCH';
        passSubEl.textContent = 'TEAMMATE';
      }
    } else {
      if (userHasBall) {
        passTitleEl.textContent = 'JAB';
        passSubEl.textContent = 'FAKE';
      } else {
        passTitleEl.textContent = 'STEAL';
        passSubEl.textContent = 'POKE';
      }
    }
  }
  touchControls.syncState(game.state, game.isDemo, game.userEliminated, game.isUserSafe());
}

function frame(now) {
  const dt = Math.min(100, now - lastTime);
  lastTime = now;
  accumulator += dt;

  pollGamepad();

  let steps = 0;
  while (accumulator >= STEP_MS && steps < 4) {
    game.update();
    accumulator -= STEP_MS;
    steps++;
  }

  syncDOM();
  renderGame(ctx, game);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Expose for quick console inspection / debugging
window.__elimination98 = { game, sound };
