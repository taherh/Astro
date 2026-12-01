import type { LoopingSound } from '../engine/audio';
import type { InputEngine } from '../engine/input';
import type { SpriteKey } from '../types';
import { degToRad, getAngle, normalizeAngle } from '../utils/math';
import { Entity, type WorldBounds } from './entity';

export class Ship extends Entity {
  public static readonly ACCEL_PER_SEC = 280;
  public static readonly BRAKE_PER_SEC = 240;
  public static readonly COAST_DRAG_PER_SEC = 55;
  public static readonly ROTATE_DEG_PER_SEC = 210;
  public static readonly MAX_SPEED = 460;
  public static readonly COLLISION_RADIUS = 16;
  public static readonly NOSE_OFFSET = 28;

  public readonly key: SpriteKey = 'ship';
  public thrusting = false;

  private readonly thrusterSound: LoopingSound | null;

  constructor(x: number, y: number, thrusterSound: LoopingSound | null = null) {
    super({
      x,
      y,
      vx: 0,
      vy: 0,
      orientation: 90,
      radius: Ship.COLLISION_RADIUS,
      wraparound: true,
    });
    this.thrusterSound = thrusterSound;
  }

  public updateWithInput(deltaMs: number, bounds: WorldBounds, input: InputEngine): void {
    if (this.destroyed) return;

    const turningLeft = input.isActive('turn-left');
    const turningRight = input.isActive('turn-right');
    const accelerating = input.isActive('accelerate');
    const decelerating = input.isActive('decelerate');

    if (turningLeft) {
      this.rotateLeft(deltaMs);
    }
    if (turningRight) {
      this.rotateRight(deltaMs);
    }

    if (accelerating && !decelerating) {
      this.accelerate(deltaMs);
    } else if (decelerating) {
      this.decelerate(deltaMs, Ship.BRAKE_PER_SEC);
    } else {
      this.decelerate(deltaMs, Ship.COAST_DRAG_PER_SEC);
    }

    this.update(deltaMs, bounds);
  }

  public rotateLeft(deltaMs: number): void {
    this.orientation = normalizeAngle(
      this.orientation + Ship.ROTATE_DEG_PER_SEC * (deltaMs / 1000),
    );
  }

  public rotateRight(deltaMs: number): void {
    this.orientation = normalizeAngle(
      this.orientation - Ship.ROTATE_DEG_PER_SEC * (deltaMs / 1000),
    );
  }

  public accelerate(deltaMs: number): void {
    const dtSeconds = deltaMs / 1000;
    const radians = degToRad(this.orientation);
    this.vel.x += Ship.ACCEL_PER_SEC * dtSeconds * Math.cos(radians);
    this.vel.y += Ship.ACCEL_PER_SEC * dtSeconds * Math.sin(radians);

    const speed = Math.hypot(this.vel.x, this.vel.y);
    if (speed > Ship.MAX_SPEED) {
      const heading = getAngle(this.vel.y, this.vel.x);
      this.vel.x = Math.cos(heading) * Ship.MAX_SPEED;
      this.vel.y = Math.sin(heading) * Ship.MAX_SPEED;
    }

    this.thrusting = true;
    this.thrusterSound?.start();
  }

  public decelerate(deltaMs: number, decelPerSec: number): void {
    this.thrusting = false;
    this.thrusterSound?.stop();

    const speed = Math.hypot(this.vel.x, this.vel.y);
    if (speed === 0) return;

    const nextSpeed = Math.max(0, speed - decelPerSec * (deltaMs / 1000));
    if (nextSpeed === 0) {
      this.vel.x = 0;
      this.vel.y = 0;
      return;
    }

    const scale = nextSpeed / speed;
    this.vel.x *= scale;
    this.vel.y *= scale;
  }

  public stopAudio(): void {
    this.thrusting = false;
    this.thrusterSound?.stop();
  }

  public override destroy(): void {
    this.stopAudio();
    super.destroy();
  }

  protected override drawFallback(ctx: CanvasRenderingContext2D): void {
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-16, -13);
    ctx.lineTo(-9, 0);
    ctx.lineTo(-16, 13);
    ctx.closePath();
    ctx.fillStyle = '#2dd4bf';
    ctx.fill();
    ctx.strokeStyle = '#eaf4f4';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}
