import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AsteroidsGame } from '../src/engine/game';
import { Asteroid } from '../src/entities/asteroid';
import { Bullet } from '../src/entities/bullet';
import { distanceSq } from '../src/utils/math';

describe('AsteroidsGame lifecycle and gameplay', () => {
  let canvas: HTMLCanvasElement;
  let game: AsteroidsGame | null = null;
  let nextRafId = 1;
  let activeRafIds: Set<number>;

  beforeEach(() => {
    canvas = document.createElement('canvas');
    vi.spyOn(canvas, 'getContext').mockReturnValue(null);
    nextRafId = 1;
    activeRafIds = new Set();

    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => {
      const id = nextRafId++;
      activeRafIds.add(id);
      return id;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id: number) => {
      activeRafIds.delete(id);
    });
  });

  afterEach(() => {
    game?.destroy();
    game = null;
    vi.restoreAllMocks();
  });

  it('spawns all asteroids outside the safe radius around the ship', () => {
    game = new AsteroidsGame({ canvas, initialAsteroids: 12 });
    const safeSq = AsteroidsGame.SAFE_SPAWN_RADIUS * AsteroidsGame.SAFE_SPAWN_RADIUS;

    expect(game.asteroids).toHaveLength(12);
    for (const asteroid of game.asteroids) {
      expect(distanceSq(asteroid.pos, game.ship.pos)).toBeGreaterThanOrEqual(safeSq);
    }
  });

  it('maintains at most one active requestAnimationFrame across reset, pause, and resume', () => {
    game = new AsteroidsGame({ canvas });
    expect(activeRafIds.size).toBe(1);

    game.reset();
    game.reset();
    expect(activeRafIds.size).toBe(1);

    game.pause();
    expect(game.status).toBe('paused');
    expect(activeRafIds.size).toBe(0);

    game.resume();
    game.resume();
    expect(game.status).toBe('playing');
    expect(activeRafIds.size).toBe(1);
  });

  it('destroys asteroid on bullet hit, awards score, and transitions to won when cleared', () => {
    game = new AsteroidsGame({ canvas, initialAsteroids: 1 });
    const asteroid = new Asteroid(500, 270, 0, 0);
    game.asteroids = [asteroid];

    game.ship.pos = { x: 400, y: 270 };
    game.ship.orientation = 0;
    const bullet = new Bullet(game.ship);
    bullet.pos = { x: 500, y: 270 };
    bullet.vel = { x: 0, y: 0 };
    game.bullets = [bullet];

    game.tick(16, 100);

    expect(game.asteroids).toHaveLength(0);
    expect(game.bullets).toHaveLength(0);
    expect(game.score).toBe(AsteroidsGame.POINTS_PER_ASTEROID);
    expect(game.status).toBe('won');
  });

  it('transitions to lost when an asteroid collides with the ship', () => {
    game = new AsteroidsGame({ canvas, initialAsteroids: 1 });
    game.asteroids = [new Asteroid(game.ship.pos.x, game.ship.pos.y, 0, 0)];

    game.tick(16, 100);

    expect(game.ship.destroyed).toBe(true);
    expect(game.status).toBe('lost');
  });

  it('clamps huge deltaTime spikes (e.g., background tab switches)', () => {
    game = new AsteroidsGame({ canvas, initialAsteroids: 1 });
    const asteroid = new Asteroid(100, 100, 100, 0);
    game.asteroids = [asteroid];

    // Simulate a 10-second tab switch; movement should be clamped to MAX_DELTA_MS (50ms => 5px).
    game.tick(10_000, 10_000);

    expect(asteroid.pos.x).toBeCloseTo(100 + 100 * (AsteroidsGame.MAX_DELTA_MS / 1000));
  });
});
