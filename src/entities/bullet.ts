import type { SpriteKey } from '../types';
import { degToRad } from '../utils/math';
import { Entity } from './entity';
import { Ship } from './ship';

export class Bullet extends Entity {
  public static readonly BASE_SPEED = 480;
  public static readonly COLLISION_RADIUS = 6;

  public readonly key: SpriteKey = 'bullet';

  constructor(ship: Ship) {
    const radians = degToRad(ship.orientation);
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);

    const spawnX = ship.pos.x + Ship.NOSE_OFFSET * cos;
    const spawnY = ship.pos.y + Ship.NOSE_OFFSET * sin;

    // Inherit forward ship velocity component so bullets always outpace the ship.
    const forwardSpeed = Math.max(0, ship.vel.x * cos + ship.vel.y * sin);
    const totalSpeed = Bullet.BASE_SPEED + forwardSpeed;

    super({
      x: spawnX,
      y: spawnY,
      vx: totalSpeed * cos,
      vy: totalSpeed * sin,
      orientation: ship.orientation,
      radius: Bullet.COLLISION_RADIUS,
      wraparound: false,
    });
  }

  protected override drawFallback(ctx: CanvasRenderingContext2D): void {
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
  }
}
