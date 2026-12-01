export type Action =
  | 'turn-left'
  | 'turn-right'
  | 'accelerate'
  | 'decelerate'
  | 'shoot';

export interface ShortcutHandlers {
  onPause?: () => void;
  onReset?: () => void;
  onMute?: () => void;
}

const KEY_BINDINGS: Record<string, Action> = {
  ArrowLeft: 'turn-left',
  KeyA: 'turn-left',
  ArrowRight: 'turn-right',
  KeyD: 'turn-right',
  ArrowUp: 'accelerate',
  KeyW: 'accelerate',
  ArrowDown: 'decelerate',
  KeyS: 'decelerate',
  Space: 'shoot',
};

/** Handles keyboard and touch action state without hijacking browser shortcuts. */
export class InputEngine {
  private actionState: Record<Action, boolean> = {
    'turn-left': false,
    'turn-right': false,
    accelerate: false,
    decelerate: false,
    shoot: false,
  };

  private shortcuts: ShortcutHandlers;

  constructor(shortcuts: ShortcutHandlers = {}) {
    this.shortcuts = shortcuts;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.clearAll);
  }

  isActive(action: Action): boolean {
    return this.actionState[action];
  }

  setAction(action: Action, active: boolean): void {
    this.actionState[action] = active;
  }

  clearAll = (): void => {
    (Object.keys(this.actionState) as Action[]).forEach((action) => {
      this.actionState[action] = false;
    });
  };

  destroy(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.clearAll);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    const action = KEY_BINDINGS[e.code];
    if (action) {
      e.preventDefault();
      this.actionState[action] = true;
      return;
    }

    if (e.repeat) return;

    if (e.code === 'KeyP' || e.code === 'Escape') {
      e.preventDefault();
      this.shortcuts.onPause?.();
    } else if (e.code === 'KeyR') {
      e.preventDefault();
      this.shortcuts.onReset?.();
    } else if (e.code === 'KeyM') {
      e.preventDefault();
      this.shortcuts.onMute?.();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const action = KEY_BINDINGS[e.code];
    if (action) {
      e.preventDefault();
      this.actionState[action] = false;
    }
  };
}
