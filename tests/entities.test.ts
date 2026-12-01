import { describe, expect, it } from 'vitest';
import { Asteroid } from '../src/entities/asteroid';
import { Bullet } from '../src/entities/bullet';
import { Ship } from '../src/entities/ship';

const BOUNDS = { width: 800, height: 540 };

describe('entities', () => {
  it('rotates Ship right and left while keeping orientation within [0, 360)', () => {
    const ship = new Ship(400, 270);
    ship.orientation = 5;
    ship.rotateRight(100); // rotates ~21 deg clockwise past 0
    expect(ship.orientation).toBeGreaterThanOrEqual(0);
    expect(ship.orientation).toBeLessThan(360);
    expect(ship.orientation).toBeCloseTo(344, 5);

    ship.rotateLeft(100);
    expect(ship.orientation).toBeCloseTo(5, 5);
  });

  it('caps Ship speed at MAX_SPEED and decelerates smoothly to 0', () => {
    const ship = new Ship(400, 270);
    ship.orientation = 0;

    for (let i = 0; i < 60; i += 1) {
      ship.accelerate(100);
    }

    const speed = Math.hypot(ship.vel.x, ship.vel.y);
    expect(speed).toBeCloseTo(Ship.MAX_SPEED, 3);

    for (let i = 0; i < 50; i += 1) {
      ship.decelerate(100, Ship.BRAKE_PER_SEC);
    }
    expect(ship.vel.x).toBe(0);
    expect(ship.vel.y).toBe(0);
  });

  it('spawns Bullet safely from Ship nose without requiring loaded sprite', () => {
    const ship = new Ship(200, 200);
    ship.orientation = 0;
    ship.vel = { x: 100, y: 0 };

    const bullet = new Bullet(ship);
    expect(bullet.pos.x).toBeCloseTo(200 + Ship.NOSE_OFFSET);
    expect(bullet.pos.y).toBeCloseTo(200);
    expect(bullet.vel.x).toBeCloseTo(Bullet.BASE_SPEED + 100);
    expect(bullet.wraparound).toBe(false);
  });

  it('destroys Bullet when leaving world bounds while wrapping Asteroid', () => {
    const ship = new Ship(795, 270);
    ship.orientation = 0;
    const bullet = new Bullet(ship);
    bullet.update(200, BOUNDS);
    expect(bullet.destroyed).toBe(true);

    const asteroid = new Asteroid(795, 270, 100, 0, 45);
    asteroid.update(100, BOUNDS);
    expect(asteroid.destroyed).toBe(false);
    expect(asteroid.pos.x).toBeCloseTo(5);
  });

  it('detects circle collisions accurately and ignores destroyed entities', () => {
    const a = new Asteroid(100, 100, 0, 0);
    const b = new Asteroid(120, 100, 0, 0);
    expect(a.collidesWith(b)).toBe(true);

    b.destroy();
    expect(a.collidesWith(b)).toBe(false);
  });
});
