import { afterEach, describe, expect, it, vi } from 'vitest';
import { InputEngine } from '../src/engine/input';

describe('InputEngine', () => {
  let input: InputEngine | null = null;

  afterEach(() => {
    input?.destroy();
    input = null;
  });

  it('tracks arrow keys and WASD and only prevents default on bound game keys', () => {
    input = new InputEngine(window);

    const upEvent = new KeyboardEvent('keydown', { code: 'ArrowUp', cancelable: true });
    window.dispatchEvent(upEvent);
    expect(input.isActive('accelerate')).toBe(true);
    expect(upEvent.defaultPrevented).toBe(true);

    const upRelease = new KeyboardEvent('keyup', { code: 'ArrowUp', cancelable: true });
    window.dispatchEvent(upRelease);
    expect(input.isActive('accelerate')).toBe(false);

    // Browser reload shortcut should NOT be swallowed.
    const reloadEvent = new KeyboardEvent('keydown', {
      code: 'KeyR',
      ctrlKey: true,
      cancelable: true,
    });
    window.dispatchEvent(reloadEvent);
    expect(reloadEvent.defaultPrevented).toBe(false);
  });

  it('clears all held actions on window blur so keys never stick', () => {
    input = new InputEngine(window);

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    expect(input.isActive('shoot')).toBe(true);

    window.dispatchEvent(new Event('blur'));
    expect(input.isActive('shoot')).toBe(false);
  });

  it('emits discrete pause/reset/mute actions once per keypress', () => {
    input = new InputEngine(window);
    const handler = vi.fn();
    input.onDiscreteAction(handler);

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP', repeat: false }));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP', repeat: true }));

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith('toggle-pause');
  });
});
