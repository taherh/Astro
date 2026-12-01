import type { SoundManager } from './audio';
import type { InputEngine } from './input';
import { sign, toRad, wrapAngle360, wrapCoord } from './math';

export interface EntityOptions {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  orientation?: number;
  angularVel?: number;
  wraparound?: boolean;
  img: HTMLImageElement;
}

/** Base sprite entity operating in bottom-left Cartesian coordinates. */
export class Entity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  orientation: number;
  angularVel: number;
  wraparound: boolean;
  destroyed = false;
  readonly img: HTMLImageElement;
  readonly radius: number;

  constructor(options: EntityOptions) {
    this.x = options.x;
    this.y = options.y;
    this.vx = options.vx ?? 0;
    this.vy = options.vy ?? 0;
    this.orientation = options.orientation ?? 0;
    this.angularVel = options.angularVel ?? 0;
    this.wraparound = options.wraparound ?? true;
    this.img = options.img;
    this.radius = 0.4 * Math.min(this.img.naturalWidth, this.img.naturalHeight);
  }

  update(dtSeconds: number, width: number, height: number): void {
    if (this.destroyed) return;

    this.x += this.vx * dtSeconds;
    this.y += this.vy * dtSeconds;
    if (this.angularVel !== 0) {
      this.orientation = wrapAngle360(this.orientation + this.angularVel * dtSeconds);
    }

    if (this.wraparound) {
      this.x = wrapCoord(this.x, width);
      this.y = wrapCoord(this.y, height);
    } else if (this.x < 0 || this.x >= width || this.y < 0 || this.y >= height) {
      this.destroy();
    }
  }

  draw(ctx: CanvasRenderingContext2D, canvasHeight: number): void {
    if (this.destroyed) return;

    const w = this.img.naturalWidth;
    const h = this.img.naturalHeight;

    ctx.save();
    ctx.translate(this.x, canvasHeight - this.y);
    ctx.rotate(-toRad(this.orientation));
    ctx.drawImage(this.img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  collidesWith(other: Entity): boolean {
    if (this.destroyed || other.destroyed) return false;
    const dx = this.x - other.x;
    const dy = this.y - other.y;
    const combinedRadius = this.radius + other.radius;
    return dx * dx + dy * dy <= combinedRadius * combinedRadius;
  }

  destroy(): void {
    this.destroyed = true;
  }
}

export class Ship extends Entity {
  private static readonly ACCEL = 140;
  private static readonly COAST_DECEL = 35;
  private static readonly BRAKE_DECEL = 140;
  private static readonly ROTATE_SPEED = 200;
  private static readonly MAX_SPEED = 420;

  private readonly input: InputEngine;
  private readonly sound: SoundManager;
  private isThrusting = false;

  constructor(
    x: number,
    y: number,
    img: HTMLImageElement,
    input: InputEngine,
    sound: SoundManager,
  ) {
    super({ x, y, orientation: 90, img });
    this.input = input;
    this.sound = sound;
  }

  override update(dtSeconds: number, width: number, height: number): void {
    if (this.destroyed) return;

    if (this.input.isActive('turn-left')) {
      this.orientation = wrapAngle360(
        this.orientation + Ship.ROTATE_SPEED * dtSeconds,
      );
    }
    if (this.input.isActive('turn-right')) {
      this.orientation = wrapAngle360(
        this.orientation - Ship.ROTATE_SPEED * dtSeconds,
      );
    }

    const accelerating = this.input.isActive('accelerate');
    const decelerating = this.input.isActive('decelerate');

    if (accelerating) {
      this.accelerate(dtSeconds);
      this.isThrusting = true;
      this.sound.startLoop('thruster', 0.4);
    } else {
      this.isThrusting = false;
      this.sound.stopLoop('thruster');
      this.decelerate(dtSeconds, decelerating ? Ship.BRAKE_DECEL : Ship.COAST_DECEL);
    }

    super.update(dtSeconds, width, height);
  }

  override draw(ctx: CanvasRenderingContext2D, canvasHeight: number): void {
    if (this.destroyed) return;

    if (this.isThrusting) {
      const w = this.img.naturalWidth;
      ctx.save();
      ctx.translate(this.x, canvasHeight - this.y);
      ctx.rotate(-toRad(this.orientation));
      ctx.beginPath();
      ctx.moveTo(-w * 0.45, -5);
      ctx.lineTo(-w * 0.72 - Math.random() * 8, 0);
      ctx.lineTo(-w * 0.45, 5);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 165, 56, 0.85)';
      ctx.fill();
      ctx.restore();
    }

    super.draw(ctx, canvasHeight);
  }

  override destroy(): void {
    this.isThrusting = false;
    this.sound.stopLoop('thruster');
    super.destroy();
  }

  private accelerate(dtSeconds: number): void {
    const rad = toRad(this.orientation);
    this.vx += Ship.ACCEL * dtSeconds * Math.cos(rad);
    this.vy += Ship.ACCEL * dtSeconds * Math.sin(rad);

    const speed = Math.hypot(this.vx, this.vy);
    if (speed > Ship.MAX_SPEED) {
      const scale = Ship.MAX_SPEED / speed;
      this.vx *= scale;
      this.vy *= scale;
    }
  }

  private decelerate(dtSeconds: number, decelRate: number): void {
    const speed = Math.hypot(this.vx, this.vy);
    if (speed === 0) return;

    const nextSpeed = Math.max(0, speed - decelRate * dtSeconds);
    const scale = nextSpeed / speed;
    this.vx *= scale;
    this.vy *= scale;
  }
}

export class Asteroid extends Entity {
  constructor(
    x: number,
    y: number,
    vx: number,
    vy: number,
    angularVel: number,
    img: HTMLImageElement,
  ) {
    super({
      x,
      y,
      vx,
      vy,
      orientation: Math.random() * 360,
      angularVel,
      img,
    });
  }
}

export class Bullet extends Entity {
  private static readonly BULLET_SPEED = 320;

  constructor(ship: Ship, img: HTMLImageElement) {
    const rad = toRad(ship.orientation);
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const noseOffset = ship.img.naturalWidth / 2;

    let vx = Bullet.BULLET_SPEED * cos;
    let vy = Bullet.BULLET_SPEED * sin;

    if (sign(ship.vx) === sign(vx)) vx += ship.vx;
    if (sign(ship.vy) === sign(vy)) vy += ship.vy;

    super({
      x: ship.x + noseOffset * cos,
      y: ship.y + noseOffset * sin,
      vx,
      vy,
      orientation: ship.orientation,
      wraparound: false,
      img,
    });
  }
}
