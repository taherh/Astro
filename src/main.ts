import './style.css';
import { AsteroidsGame } from './engine/game';
import type { ContinuousAction, GameSnapshot } from './types';

function requireElement<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required element #${id}`);
  }
  return el as T;
}

function bootstrap(): void {
  const canvas = requireElement<HTMLCanvasElement>('game-canvas');
  const scoreEl = requireElement<HTMLElement>('hud-score');
  const bestScoreEl = requireElement<HTMLElement>('hud-best');
  const waveEl = requireElement<HTMLElement>('hud-wave');
  const remainingEl = requireElement<HTMLElement>('hud-remaining');

  const pauseBtn = requireElement<HTMLButtonElement>('btn-pause');
  const resetBtn = requireElement<HTMLButtonElement>('btn-reset');
  const muteBtn = requireElement<HTMLButtonElement>('btn-mute');

  const overlay = requireElement<HTMLElement>('canvas-overlay');
  const overlayEyebrow = requireElement<HTMLElement>('overlay-eyebrow');
  const overlayTitle = requireElement<HTMLElement>('overlay-title');
  const overlaySubtitle = requireElement<HTMLElement>('overlay-subtitle');
  const overlayPrimaryBtn = requireElement<HTMLButtonElement>('overlay-primary');
  const overlaySecondaryBtn = requireElement<HTMLButtonElement>('overlay-secondary');

  let lastStatus: GameSnapshot['status'] = 'playing';

  const updateHud = (snapshot: GameSnapshot): void => {
    scoreEl.textContent = snapshot.score.toLocaleString();
    bestScoreEl.textContent = snapshot.bestScore.toLocaleString();
    waveEl.textContent = String(snapshot.wave);
    remainingEl.textContent = String(snapshot.asteroidsRemaining);

    pauseBtn.textContent = snapshot.status === 'paused' ? 'Resume' : 'Pause';
    pauseBtn.disabled = snapshot.status === 'won' || snapshot.status === 'lost';
    pauseBtn.setAttribute('aria-pressed', String(snapshot.status === 'paused'));

    muteBtn.textContent = snapshot.muted ? 'Sound: Off' : 'Sound: On';
    muteBtn.setAttribute('aria-pressed', String(snapshot.muted));

    lastStatus = snapshot.status;

    if (snapshot.status === 'playing') {
      overlay.hidden = true;
      return;
    }

    overlay.hidden = false;

    if (snapshot.status === 'paused') {
      overlayEyebrow.textContent = `Wave ${snapshot.wave}`;
      overlayTitle.textContent = 'Paused';
      overlaySubtitle.textContent = 'Press P or Resume when ready to rejoin the field.';
      overlayPrimaryBtn.textContent = 'Resume';
      overlaySecondaryBtn.textContent = 'Restart';
      overlaySecondaryBtn.hidden = false;
    } else if (snapshot.status === 'won') {
      overlayEyebrow.textContent = `Wave ${snapshot.wave} Cleared`;
      overlayTitle.textContent = 'Sector Clear';
      overlaySubtitle.textContent = `Score: ${snapshot.score.toLocaleString()} · Ready for a faster field?`;
      overlayPrimaryBtn.textContent = `Start Wave ${snapshot.wave + 1}`;
      overlaySecondaryBtn.textContent = 'Reset to Wave 1';
      overlaySecondaryBtn.hidden = false;
    } else {
      overlayEyebrow.textContent = `Wave ${snapshot.wave}`;
      overlayTitle.textContent = 'Game Over';
      overlaySubtitle.textContent = `Final score: ${snapshot.score.toLocaleString()} · Best: ${snapshot.bestScore.toLocaleString()}`;
      overlayPrimaryBtn.textContent = 'Play Again';
      overlaySecondaryBtn.hidden = true;
    }
  };

  const game = new AsteroidsGame({
    canvas,
    onStateChange: updateHud,
  });

  pauseBtn.addEventListener('click', () => {
    pauseBtn.blur();
    game.togglePause();
  });

  resetBtn.addEventListener('click', () => {
    resetBtn.blur();
    game.soundManager.unlock();
    game.reset();
  });

  muteBtn.addEventListener('click', () => {
    muteBtn.blur();
    game.toggleMute();
  });

  overlayPrimaryBtn.addEventListener('click', () => {
    overlayPrimaryBtn.blur();
    game.soundManager.unlock();
    if (lastStatus === 'paused') {
      game.resume();
    } else if (lastStatus === 'won') {
      game.nextWave();
    } else {
      game.reset();
    }
  });

  overlaySecondaryBtn.addEventListener('click', () => {
    overlaySecondaryBtn.blur();
    game.soundManager.unlock();
    game.reset();
  });

  // Allow Enter to confirm win/lose overlays quickly without touching the mouse.
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'Enter') return;
    if (lastStatus === 'won') {
      event.preventDefault();
      game.soundManager.unlock();
      game.nextWave();
    } else if (lastStatus === 'lost') {
      event.preventDefault();
      game.soundManager.unlock();
      game.reset();
    }
  });

  // Wire touch controls for mobile and tablet players.
  const touchButtons = document.querySelectorAll<HTMLButtonElement>('[data-action]');
  touchButtons.forEach((button, idx) => {
    const action = button.dataset.action as ContinuousAction | undefined;
    if (!action) return;
    const sourceId = `touch-${idx}`;

    const activate = (event: PointerEvent): void => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      button.classList.add('is-active');
      game.inputEngine.setVirtualAction(action, true, sourceId);
    };

    const deactivate = (): void => {
      button.classList.remove('is-active');
      game.inputEngine.setVirtualAction(action, false, sourceId);
    };

    button.addEventListener('pointerdown', activate);
    button.addEventListener('pointerup', deactivate);
    button.addEventListener('pointercancel', deactivate);
    button.addEventListener('lostpointercapture', deactivate);
  });

  // Unlock Web Audio on first click/tap anywhere on the canvas.
  canvas.addEventListener('pointerdown', () => {
    game.soundManager.unlock();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
