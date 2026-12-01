import type { SpriteKey, Vec2 } from '../types';
import { degToRad, distanceSq, normalizeAngle, wrap } from '../utils/math';

export interface WorldBounds {
  readonly width: number;
  readonly height: number;
}

export interface EntityOptions {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  orientation?: number;
  radius: number;
  wraparound?: boolean;
}

/**
 * Base entity in standard mathematical coordinates (origin at bottom-left,
 * positive Y upward, 0° pointing right, counter-clockwise positive angles).
 */
export abstract class Entity {
  public abstract readonly key: SpriteKey;

  public pos: Vec2;
  public vel: Vec2;
  public orientation: number;
  public readonly radius: number;
  public wraparound: boolean;
  public destroyed = false;

  constructor(options: EntityOptions) {
    this.pos = { x: options.x, y: options.y };
    this.vel = { x: options.vx ?? 0, y: options.vy ?? 0 };
    this.orientation = normalizeAngle(options.orientation ?? 0);
    this.radius = options.radius;
    this.wraparound = options.wraparound ?? true;
  }

  public update(deltaMs: number, bounds: WorldBounds): void {
    if (this.destroyed) return;

    const dtSeconds = deltaMs / 1000;
    this.pos.x += this.vel.x * dtSeconds;
    this.pos.y += this.vel.y * dtSeconds;

    if (this.wraparound) {
      this.pos.x = wrap(this.pos.x, bounds.width);
      this.pos.y = wrap(this.pos.y, bounds.height);
    } else if (
      this.pos.x < -this.radius ||
      this.pos.x > bounds.width + this.radius ||
      this.pos.y < -this.radius ||
      this.pos.y > bounds.height + this.radius
    ) {
      this.destroy();
    }
  }

  public collidesWith(other: Entity): boolean {
    if (this.destroyed || other.destroyed) return false;
    const minDistance = this.radius + other.radius;
    return distanceSq(this.pos, other.pos) <= minDistance * minDistance;
  }

  public destroy(): void {
    this.destroyed = true;
  }

  public draw(
    ctx: CanvasRenderingContext2D,
    sprite: HTMLImageElement | null,
    worldHeight: number,
  ): void {
    if (this.destroyed) return;

    const canvasX = this.pos.x;
    const canvasY = worldHeight - this.pos.y;
    const canvasAngle = -degToRad(this.orientation);

    ctx.save();
    ctx.translate(canvasX, canvasY);
    ctx.rotate(canvasAngle);

    if (sprite && sprite.complete && sprite.naturalWidth > 0) {
      ctx.drawImage(
        sprite,
        -sprite.naturalWidth / 2,
        -sprite.naturalHeight / 2,
        sprite.naturalWidth,
        sprite.naturalHeight,
      );
    } else {
      this.drawFallback(ctx);
    }

    ctx.restore();
  }

  protected abstract drawFallback(ctx: CanvasRenderingContext2D): void;
}
