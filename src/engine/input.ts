import type { ContinuousAction, DiscreteAction } from '../types';

export type DiscreteActionHandler = (action: DiscreteAction) => void;

const DEFAULT_CONTINUOUS_BINDINGS: Record<string, ContinuousAction> = {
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

const DEFAULT_DISCRETE_BINDINGS: Record<string, DiscreteAction> = {
  KeyP: 'toggle-pause',
  Escape: 'toggle-pause',
  KeyR: 'reset',
  KeyM: 'toggle-mute',
};

/**
 * Modern keyboard + virtual control input manager.
 * Uses KeyboardEvent.code, preserves browser shortcuts, and clears stuck keys on blur.
 */
export class InputEngine {
  private readonly continuousBindings = new Map<string, ContinuousAction>();
  private readonly discreteBindings = new Map<string, DiscreteAction>();
  private readonly heldSources = new Map<ContinuousAction, Set<string>>();
  private readonly discreteListeners = new Set<DiscreteActionHandler>();
  private readonly target: Window;
  private readonly onFirstInteraction?: () => void;

  constructor(target: Window = window, onFirstInteraction?: () => void) {
    this.target = target;
    this.onFirstInteraction = onFirstInteraction;

    for (const [code, action] of Object.entries(DEFAULT_CONTINUOUS_BINDINGS)) {
      this.continuousBindings.set(code, action);
    }
    for (const [code, action] of Object.entries(DEFAULT_DISCRETE_BINDINGS)) {
      this.discreteBindings.set(code, action);
    }

    this.target.addEventListener('keydown', this.handleKeyDown);
    this.target.addEventListener('keyup', this.handleKeyUp);
    this.target.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  public isActive(action: ContinuousAction): boolean {
    const sources = this.heldSources.get(action);
    return sources !== undefined && sources.size > 0;
  }

  public setVirtualAction(action: ContinuousAction, active: boolean, sourceId = 'touch'): void {
    this.onFirstInteraction?.();
    this.setActionSource(action, sourceId, active);
  }

  public onDiscreteAction(handler: DiscreteActionHandler): () => void {
    this.discreteListeners.add(handler);
    return () => {
      this.discreteListeners.delete(handler);
    };
  }

  public reset(): void {
    this.heldSources.clear();
  }

  public destroy(): void {
    this.target.removeEventListener('keydown', this.handleKeyDown);
    this.target.removeEventListener('keyup', this.handleKeyUp);
    this.target.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.heldSources.clear();
    this.discreteListeners.clear();
  }

  private setActionSource(action: ContinuousAction, source: string, active: boolean): void {
    let sources = this.heldSources.get(action);
    if (active) {
      if (!sources) {
        sources = new Set<string>();
        this.heldSources.set(action, sources);
      }
      sources.add(source);
    } else if (sources) {
      sources.delete(source);
    }
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    // Preserve OS and browser shortcuts (Cmd/Ctrl/Alt combinations).
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }

    const continuous = this.continuousBindings.get(event.code);
    if (continuous) {
      event.preventDefault();
      this.onFirstInteraction?.();
      this.setActionSource(continuous, event.code, true);
      return;
    }

    const discrete = this.discreteBindings.get(event.code);
    if (discrete) {
      event.preventDefault();
      if (!event.repeat) {
        this.onFirstInteraction?.();
        for (const listener of this.discreteListeners) {
          listener(discrete);
        }
      }
    }
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    const continuous = this.continuousBindings.get(event.code);
    if (continuous) {
      event.preventDefault();
      this.setActionSource(continuous, event.code, false);
    }
  };

  private readonly handleBlur = (): void => {
    this.reset();
  };

  private readonly handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.reset();
    }
  };
}
