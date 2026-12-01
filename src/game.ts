import { ImageManager } from './assets';
import { SoundManager } from './audio';
import { Asteroid, Bullet, Ship } from './entities';
import { InputEngine } from './input';

export interface HudSnapshot {
  score: number;
  bestScore: number;
  asteroidsLeft: number;
  paused: boolean;
  gameOver: boolean;
  won: boolean;
  muted: boolean;
}

interface Star {
  x: number;
  y: number;
  radius: number;
  alpha: number;
}

const BEST_SCORE_STORAGE_KEY = 'astro_best_score';

/** Core game loop, collision detection, starfield rendering, and state management. */
export class AsteroidsGameEngine {
  static readonly WIDTH = 800;
  static readonly HEIGHT = 540;
  private static readonly SHOOT_RATE = 5;
  private static readonly ASTEROID_COUNT = 10;
  private static readonly SCORE_PER_ASTEROID = 100;

  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly imageManager = new ImageManager();
  readonly soundManager = new SoundManager();
  readonly inputEngine: InputEngine;
  private readonly onHudChange: (hud: HudSnapshot) => void;
  private readonly stars: Star[];

  private ship: Ship | null = null;
  private asteroids: Asteroid[] = [];
  private bullets: Bullet[] = [];

  private rafId: number | null = null;
  private prevTime: number | null = null;
  private lastShootTime = 0;

  private score = 0;
  private bestScore = 0;
  private paused = false;
  private gameOver = false;
  private won = false;
  private initialized = false;

  constructor(
    canvas: HTMLCanvasElement,
    onHudChange: (hud: HudSnapshot) => void,
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = ctx;
    this.onHudChange = onHudChange;
    this.bestScore = this.readBestScore();
    this.stars = this.createStarfield(90);

    this.inputEngine = new InputEngine({
      onPause: () => this.togglePause(),
      onReset: () => this.reset(),
      onMute: () => this.toggleMute(),
    });

    this.configureCanvasScale();
  }

  async start(): Promise<void> {
    await this.imageManager.loadAll();
    void this.soundManager.loadAll();
    this.initialized = true;
    this.reset();
  }

  reset(): void {
    if (!this.initialized) return;

    this.stopLoop();
    this.soundManager.stopAllLoops();

    this.score = 0;
    this.paused = false;
    this.gameOver = false;
    this.won = false;
    this.prevTime = null;
    this.lastShootTime = 0;
    this.bullets = [];
    this.asteroids = [];

    this.ship = new Ship(
      AsteroidsGameEngine.WIDTH / 2,
      AsteroidsGameEngine.HEIGHT / 2,
      this.imageManager.get('ship'),
      this.inputEngine,
      this.soundManager,
    );

    this.spawnAsteroidField(AsteroidsGameEngine.ASTEROID_COUNT);
    this.emitHud();
    this.renderFrame();
    this.startLoop();
  }

  togglePause(): void {
    if (!this.initialized || this.gameOver) return;

    if (this.paused) {
      this.paused = false;
      this.prevTime = null;
      this.emitHud();
      this.startLoop();
    } else {
      this.paused = true;
      this.prevTime = null;
      this.stopLoop();
      this.soundManager.stopAllLoops();
      this.emitHud();
      this.renderFrame();
    }
  }

  toggleMute(): void {
    this.soundManager.setMuted(!this.soundManager.isMuted());
    this.emitHud();
  }

  unlockAudio(): void {
    void this.soundManager.unlock();
  }

  destroy(): void {
    this.stopLoop();
    this.soundManager.stopAllLoops();
    this.inputEngine.destroy();
  }

  private configureCanvasScale(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = AsteroidsGameEngine.WIDTH * dpr;
    this.canvas.height = AsteroidsGameEngine.HEIGHT * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private createStarfield(count: number): Star[] {
    const stars: Star[] = [];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * AsteroidsGameEngine.WIDTH,
        y: Math.random() * AsteroidsGameEngine.HEIGHT,
        radius: 0.6 + Math.random() * 1.3,
        alpha: 0.25 + Math.random() * 0.65,
      });
    }
    return stars;
  }

  private spawnAsteroidField(count: number): void {
    const cx = AsteroidsGameEngine.WIDTH / 2;
    const cy = AsteroidsGameEngine.HEIGHT / 2;
    const minRadius = 115;
    const maxRadius = AsteroidsGameEngine.HEIGHT / 2 - 20;
    const asteroidImg = this.imageManager.get('asteroid');

    for (let i = 0; i < count; i++) {
      const r = minRadius + Math.random() * (maxRadius - minRadius);
      const theta = Math.random() * Math.PI * 2;
      const x = cx + r * Math.cos(theta);
      const y = cy + r * Math.sin(theta);

      const angle = Math.random() * Math.PI * 2;
      const speed = 45 + Math.random() * 85;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      const angularVel = (Math.random() - 0.5) * 90;

      this.asteroids.push(new Asteroid(x, y, vx, vy, angularVel, asteroidImg));
    }
  }

  private startLoop(): void {
    this.stopLoop();
    this.rafId = requestAnimationFrame(this.step);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private step = (ts: number): void => {
    this.rafId = null;
    if (this.paused || this.gameOver) return;

    if (this.prevTime === null) {
      this.prevTime = ts;
      this.rafId = requestAnimationFrame(this.step);
      return;
    }

    const dtSeconds = Math.min((ts - this.prevTime) / 1000, 0.05);
    this.prevTime = ts;

    this.handleShooting(ts);
    this.updateEntities(dtSeconds);
    this.detectCollisions();
    this.cleanupDestroyed();
    this.checkWinCondition();

    this.renderFrame();

    if (!this.gameOver && !this.paused) {
      this.rafId = requestAnimationFrame(this.step);
    }
  };

  private handleShooting(nowMs: number): void {
    if (!this.ship || this.ship.destroyed) return;
    if (!this.inputEngine.isActive('shoot')) return;

    const minIntervalMs = 1000 / AsteroidsGameEngine.SHOOT_RATE;
    if (nowMs - this.lastShootTime >= minIntervalMs) {
      this.bullets.push(new Bullet(this.ship, this.imageManager.get('bullet')));
      this.soundManager.playOneShot('shoot', 0.4);
      this.lastShootTime = nowMs;
    }
  }

  private updateEntities(dtSeconds: number): void {
    const w = AsteroidsGameEngine.WIDTH;
    const h = AsteroidsGameEngine.HEIGHT;

    this.ship?.update(dtSeconds, w, h);
    for (const asteroid of this.asteroids) {
      asteroid.update(dtSeconds, w, h);
    }
    for (const bullet of this.bullets) {
      bullet.update(dtSeconds, w, h);
    }
  }

  private detectCollisions(): void {
    let scoreChanged = false;

    if (this.ship && !this.ship.destroyed) {
      for (const asteroid of this.asteroids) {
        if (!asteroid.destroyed && asteroid.collidesWith(this.ship)) {
          this.ship.destroy();
          this.soundManager.playOneShot('explosion', 0.65);
          this.endGame(false);
          return;
        }
      }
    }

    for (const bullet of this.bullets) {
      if (bullet.destroyed) continue;
      for (const asteroid of this.asteroids) {
        if (asteroid.destroyed) continue;
        if (bullet.collidesWith(asteroid)) {
          bullet.destroy();
          asteroid.destroy();
          this.soundManager.playOneShot('explosion', 0.55);
          this.score += AsteroidsGameEngine.SCORE_PER_ASTEROID;
          if (this.score > this.bestScore) {
            this.bestScore = this.score;
            this.writeBestScore(this.bestScore);
          }
          scoreChanged = true;
          break;
        }
      }
    }

    if (scoreChanged) {
      this.emitHud();
    }
  }

  private cleanupDestroyed(): void {
    const prevAsteroidCount = this.asteroids.length;
    this.asteroids = this.asteroids.filter((a) => !a.destroyed);
    this.bullets = this.bullets.filter((b) => !b.destroyed);
    if (this.asteroids.length !== prevAsteroidCount) {
      this.emitHud();
    }
  }

  private checkWinCondition(): void {
    if (!this.gameOver && this.asteroids.length === 0) {
      this.endGame(true);
    }
  }

  private endGame(won: boolean): void {
    this.gameOver = true;
    this.won = won;
    this.stopLoop();
    this.soundManager.stopAllLoops();
    this.emitHud();
  }

  private renderFrame(): void {
    const w = AsteroidsGameEngine.WIDTH;
    const h = AsteroidsGameEngine.HEIGHT;
    const ctx = this.ctx;

    ctx.fillStyle = '#030b14';
    ctx.fillRect(0, 0, w, h);

    for (const star of this.stars) {
      ctx.fillStyle = `rgba(210, 232, 255, ${star.alpha})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const bullet of this.bullets) {
      bullet.draw(ctx, h);
    }
    for (const asteroid of this.asteroids) {
      asteroid.draw(ctx, h);
    }
    this.ship?.draw(ctx, h);

    if (this.gameOver) {
      this.drawOverlay(
        this.won ? 'YOU WON!' : 'GAME OVER',
        `Score: ${this.score}  •  Press R or click Reset to play again`,
        this.won ? '#38bdf8' : '#f87171',
      );
    } else if (this.paused) {
      this.drawOverlay('PAUSED', 'Press P, Escape, or click Resume', '#e2e8f0');
    }
  }

  private drawOverlay(title: string, subtitle: string, titleColor: string): void {
    const w = AsteroidsGameEngine.WIDTH;
    const h = AsteroidsGameEngine.HEIGHT;
    const ctx = this.ctx;

    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 14, 0.68)';
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '700 44px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = titleColor;
    ctx.fillText(title, w / 2, h / 2 - 18);

    ctx.font = '500 16px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(subtitle, w / 2, h / 2 + 24);
    ctx.restore();
  }

  private emitHud(): void {
    this.onHudChange({
      score: this.score,
      bestScore: this.bestScore,
      asteroidsLeft: this.asteroids.length,
      paused: this.paused,
      gameOver: this.gameOver,
      won: this.won,
      muted: this.soundManager.isMuted(),
    });
  }

  private readBestScore(): number {
    try {
      const raw = localStorage.getItem(BEST_SCORE_STORAGE_KEY);
      const parsed = raw ? Number.parseInt(raw, 10) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  private writeBestScore(value: number): void {
    try {
      localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(value));
    } catch {
      // Ignore storage failures in private browsing.
    }
  }
}
