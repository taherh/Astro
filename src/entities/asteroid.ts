import type { SpriteKey } from '../types';
import { normalizeAngle } from '../utils/math';
import { Entity, type WorldBounds } from './entity';

export class Asteroid extends Entity {
  public static readonly COLLISION_RADIUS = 15;

  public readonly key: SpriteKey = 'asteroid';
  private readonly spinDegPerSec: number;

  constructor(x: number, y: number, vx: number, vy: number, spinDegPerSec = 0) {
    super({
      x,
      y,
      vx,
      vy,
      orientation: Math.random() * 360,
      radius: Asteroid.COLLISION_RADIUS,
      wraparound: true,
    });
    this.spinDegPerSec = spinDegPerSec;
  }

  public override update(deltaMs: number, bounds: WorldBounds): void {
    if (this.destroyed) return;
    this.orientation = normalizeAngle(
      this.orientation + this.spinDegPerSec * (deltaMs / 1000),
    );
    super.update(deltaMs, bounds);
  }

  protected override drawFallback(ctx: CanvasRenderingContext2D): void {
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#b45309';
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}
