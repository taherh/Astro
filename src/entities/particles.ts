interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ageMs: number;
  lifetimeMs: number;
  size: number;
  color: string;
}

/**
 * Lightweight Canvas 2D particle system for thruster plumes and asteroid/ship explosions.
 */
export class ParticleSystem {
  private particles: Particle[] = [];

  public emitExplosion(x: number, y: number, count = 18, palette?: readonly string[]): void {
    const colors = palette ?? ['#fbbf24', '#f59e0b', '#fb7185', '#fef3c7'];
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 45 + Math.random() * 190;
      const color = colors[i % colors.length] ?? '#fbbf24';
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        ageMs: 0,
        lifetimeMs: 320 + Math.random() * 340,
        size: 1.8 + Math.random() * 2.6,
        color,
      });
    }
  }

  public emitThruster(x: number, y: number, exhaustAngleRad: number): void {
    const spread = (Math.random() - 0.5) * 0.45;
    const angle = exhaustAngleRad + spread;
    const speed = 80 + Math.random() * 90;
    this.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      ageMs: 0,
      lifetimeMs: 140 + Math.random() * 110,
      size: 1.6 + Math.random() * 1.8,
      color: Math.random() > 0.35 ? '#2dd4bf' : '#fde68a',
    });
  }

  public update(deltaMs: number): void {
    const dtSeconds = deltaMs / 1000;
    const surviving: Particle[] = [];

    for (const p of this.particles) {
      p.ageMs += deltaMs;
      if (p.ageMs >= p.lifetimeMs) continue;
      p.x += p.vx * dtSeconds;
      p.y += p.vy * dtSeconds;
      p.vx *= 0.98;
      p.vy *= 0.98;
      surviving.push(p);
    }

    this.particles = surviving;
  }

  public draw(ctx: CanvasRenderingContext2D, worldHeight: number): void {
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.ageMs / p.lifetimeMs);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, worldHeight - p.y, p.size * (0.45 + 0.55 * alpha), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  public clear(): void {
    this.particles = [];
  }
}
