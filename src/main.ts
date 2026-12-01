import './style.css';
import { AsteroidsGameEngine, type HudSnapshot } from './game';
import type { Action } from './input';

function getElement<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required element #${id}`);
  }
  return el as T;
}

const canvas = getElement<HTMLCanvasElement>('game-canvas');
const scoreEl = getElement<HTMLElement>('hud-score');
const asteroidsEl = getElement<HTMLElement>('hud-asteroids');
const bestEl = getElement<HTMLElement>('hud-best');
const pauseBtn = getElement<HTMLButtonElement>('btn-pause');
const resetBtn = getElement<HTMLButtonElement>('btn-reset');
const muteBtn = getElement<HTMLButtonElement>('btn-mute');

const updateHud = (hud: HudSnapshot): void => {
  scoreEl.textContent = String(hud.score);
  asteroidsEl.textContent = String(hud.asteroidsLeft);
  bestEl.textContent = String(hud.bestScore);

  pauseBtn.disabled = hud.gameOver;
  pauseBtn.textContent = hud.paused ? 'Resume' : 'Pause';
  muteBtn.textContent = hud.muted ? 'Sound: Off' : 'Sound: On';
  muteBtn.setAttribute('aria-pressed', String(hud.muted));
};

const game = new AsteroidsGameEngine(canvas, updateHud);

const unlockOnce = (): void => {
  game.unlockAudio();
};

window.addEventListener('pointerdown', unlockOnce, { passive: true });
window.addEventListener('keydown', unlockOnce, { passive: true });

pauseBtn.addEventListener('click', () => {
  game.unlockAudio();
  game.togglePause();
  pauseBtn.blur();
});

resetBtn.addEventListener('click', () => {
  game.unlockAudio();
  game.reset();
  resetBtn.blur();
});

muteBtn.addEventListener('click', () => {
  game.unlockAudio();
  game.toggleMute();
  muteBtn.blur();
});

// Wire on-screen touch/pointer controls.
const actionButtons = document.querySelectorAll<HTMLButtonElement>('[data-action]');
actionButtons.forEach((btn) => {
  const action = btn.dataset.action as Action | undefined;
  if (!action) return;

  const start = (e: PointerEvent): void => {
    e.preventDefault();
    game.unlockAudio();
    game.inputEngine.setAction(action, true);
    btn.setPointerCapture(e.pointerId);
  };

  const stop = (e: PointerEvent): void => {
    e.preventDefault();
    game.inputEngine.setAction(action, false);
  };

  btn.addEventListener('pointerdown', start);
  btn.addEventListener('pointerup', stop);
  btn.addEventListener('pointercancel', stop);
  btn.addEventListener('lostpointercapture', stop);
});

void game.start().catch((err) => {
  console.error('Failed to start Astro:', err);
});
