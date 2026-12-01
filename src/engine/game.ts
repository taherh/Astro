import { Asteroid } from '../entities/asteroid';
import { Bullet } from '../entities/bullet';
import type { WorldBounds } from '../entities/entity';
import { ParticleSystem } from '../entities/particles';
import { Ship } from '../entities/ship';
import type { GameSnapshot, GameStatus } from '../types';
import { degToRad, distanceSq } from '../utils/math';
import { ImageManager } from './assets';
import { LoopingSound, SoundManager } from './audio';
import { InputEngine } from './input';

interface Star {
  x: number;
  y: number;
  radius: number;
  alpha: number;
}

export interface AsteroidsGameOptions {
  canvas: HTMLCanvasElement;
  initialAsteroids?: number;
  onStateChange?: (snapshot: GameSnapshot) => void;
  imageManager?: ImageManager;
  soundManager?: SoundManager;
  inputEngine?: InputEngine;
}

const BEST_SCORE_STORAGE_KEY = 'astro.bestScore.v2';

export class AsteroidsGame {
  public static readonly GAME_WIDTH = 800;
  public static readonly GAME_HEIGHT = 540;
  public static readonly MAX_DELTA_MS = 50;
  public static readonly SHOOT_RATE_PER_SEC = 6;
  public static readonly SAFE_SPAWN_RADIUS = 135;
  public static readonly POINTS_PER_ASTEROID = 100;

  public readonly bounds: WorldBounds = {
    width: AsteroidsGame.GAME_WIDTH,
    height: AsteroidsGame.GAME_HEIGHT,
  };

  public readonly inputEngine: InputEngine;
  public readonly soundManager: SoundManager;
  public readonly imageManager: ImageManager;

  public ship!: Ship;
  public asteroids: Asteroid[] = [];
  public bullets: Bullet[] = [];
  public status: GameStatus = 'playing';
  public score = 0;
  public bestScore = 0;
  public wave = 1;

  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly onStateChange?: (snapshot: GameSnapshot) => void;
  private readonly initialAsteroids: number;
  private readonly particles = new ParticleSystem();
  private readonly stars: Star[];
  private readonly ownsInputEngine: boolean;

  private rafId: number | null = null;
  private prevTimestamp: number | null = null;
  private lastShootTime = -Infinity;
  private thrusterParticleAccum = 0;
  private unsubscribeDiscrete: (() => void) | null = null;
  private destroyed = false;

  constructor(options: AsteroidsGameOptions) {
    this.canvas = options.canvas;
    this.ctx = this.canvas.getContext('2d');
    this.onStateChange = options.onStateChange;
    this.initialAsteroids = options.initialAsteroids ?? 10;

    this.imageManager = options.imageManager ?? new ImageManager();
    this.soundManager = options.soundManager ?? new SoundManager();

    if (options.inputEngine) {
      this.inputEngine = options.inputEngine;
      this.ownsInputEngine = false;
    } else {
      this.inputEngine = new InputEngine(window, () => this.soundManager.unlock());
      this.ownsInputEngine = true;
    }

    this.bestScore = this.loadBestScore();
    this.stars = this.createStarfield(72);

    this.configureCanvas();
    this.unsubscribeDiscrete = this.inputEngine.onDiscreteAction((action) => {
      if (action === 'toggle-pause') {
        this.togglePause();
      } else if (action === 'reset') {
        this.reset();
      } else if (action === 'toggle-mute') {
        this.toggleMute();
      }
    });

    void this.imageManager.preloadAll();
    this.reset();
  }

  public getSnapshot(): GameSnapshot {
    return {
      status: this.status,
      score: this.score,
      bestScore: this.bestScore,
      wave: this.wave,
      asteroidsRemaining: this.asteroids.length,
      muted: this.soundManager.isMuted(),
    };
  }

  public isLoopRunning(): boolean {
    return this.rafId !== null;
  }

  public reset(): void {
    this.score = 0;
    this.wave = 1;
    this.startWave(this.initialAsteroids);
  }

  public nextWave(): void {
    this.wave += 1;
    const asteroidCount = this.initialAsteroids + (this.wave - 1) * 3;
    this.startWave(asteroidCount);
  }

  public pause(): void {
    if (this.status !== 'playing') return;
    this.status = 'paused';
    this.ship.stopAudio();
    this.stopLoop();
    this.render();
    this.emitState();
  }

  public resume(): void {
    if (this.status !== 'paused') return;
    this.soundManager.unlock();
    this.status = 'playing';
    this.prevTimestamp = null;
    this.startLoop();
    this.emitState();
  }

  public togglePause(): void {
    if (this.status === 'playing') {
      this.pause();
    } else if (this.status === 'paused') {
      this.resume();
    }
  }

  public toggleMute(): boolean {
    this.soundManager.unlock();
    const muted = this.soundManager.toggleMute();
    this.emitState();
    return muted;
  }

  public destroy(): void {
    this.destroyed = true;
    this.stopLoop();
    this.ship?.stopAudio();
    this.unsubscribeDiscrete?.();
    this.unsubscribeDiscrete = null;
    if (this.ownsInputEngine) {
      this.inputEngine.destroy();
    }
  }

  /**
   * Advances simulation by one frame. Exposed publicly for deterministic unit testing.
   */
  public tick(deltaMs: number, nowMs: number): void {
    const clampedDelta = Math.min(Math.max(deltaMs, 0), AsteroidsGame.MAX_DELTA_MS);

    if (this.status === 'playing') {
      this.handleShooting(nowMs);

      this.ship.updateWithInput(clampedDelta, this.bounds, this.inputEngine);
      if (this.ship.thrusting) {
        this.emitShipThrusterParticles(clampedDelta);
      }

      for (const asteroid of this.asteroids) {
        asteroid.update(clampedDelta, this.bounds);
      }

      for (const bullet of this.bullets) {
        bullet.update(clampedDelta, this.bounds);
      }

      this.resolveCollisions();
      this.pruneDestroyedEntities();
      this.checkWinCondition();
    }

    this.particles.update(clampedDelta);
    this.render();
  }

  private startWave(asteroidCount: number): void {
    this.stopLoop();
    this.ship?.stopAudio();
    this.particles.clear();

    const thrusterSound = new LoopingSound(this.soundManager, 'thruster', 0.25);
    this.ship = new Ship(
      this.bounds.width / 2,
      this.bounds.height / 2,
      thrusterSound,
    );
    this.bullets = [];
    this.asteroids = [];
    this.lastShootTime = -Infinity;
    this.prevTimestamp = null;
    this.thrusterParticleAccum = 0;
    this.status = 'playing';

    this.spawnAsteroidField(asteroidCount);
    this.render();
    this.emitState();
    this.startLoop();
  }

  private spawnAsteroidField(count: number): void {
    const center = { x: this.ship.pos.x, y: this.ship.pos.y };
    const safeRadiusSq = AsteroidsGame.SAFE_SPAWN_RADIUS * AsteroidsGame.SAFE_SPAWN_RADIUS;
    const margin = 24;
    const speedBoost = 1 + (this.wave - 1) * 0.1;

    for (let i = 0; i < count; i += 1) {
      let x = margin;
      let y = margin;

      for (let attempt = 0; attempt < 40; attempt += 1) {
        x = margin + Math.random() * (this.bounds.width - margin * 2);
        y = margin + Math.random() * (this.bounds.height - margin * 2);
        if (distanceSq({ x, y }, center) >= safeRadiusSq) {
          break;
        }
      }

      const angle = Math.random() * Math.PI * 2;
      const speed = (65 + Math.random() * 85) * speedBoost;
      const spin = (Math.random() - 0.5) * 140;

      this.asteroids.push(
        new Asteroid(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, spin),
      );
    }
  }

  private handleShooting(nowMs: number): void {
    if (this.ship.destroyed || !this.inputEngine.isActive('shoot')) {
      return;
    }

    const cooldownMs = 1000 / AsteroidsGame.SHOOT_RATE_PER_SEC;
    if (nowMs - this.lastShootTime >= cooldownMs) {
      this.bullets.push(new Bullet(this.ship));
      this.soundManager.playOneShot('shoot', 0.35);
      this.lastShootTime = nowMs;
    }
  }

  private resolveCollisions(): void {
    let scoreChanged = false;

    for (const bullet of this.bullets) {
      if (bullet.destroyed) continue;

      for (const asteroid of this.asteroids) {
        if (asteroid.destroyed) continue;
        if (bullet.collidesWith(asteroid)) {
          bullet.destroy();
          asteroid.destroy();
          this.particles.emitExplosion(asteroid.pos.x, asteroid.pos.y, 16);
          this.soundManager.playOneShot('explosion', 0.45);
          this.score += AsteroidsGame.POINTS_PER_ASTEROID;
          if (this.score > this.bestScore) {
            this.bestScore = this.score;
            this.saveBestScore(this.bestScore);
          }
          scoreChanged = true;
          break;
        }
      }
    }

    if (!this.ship.destroyed) {
      for (const asteroid of this.asteroids) {
        if (asteroid.destroyed) continue;
        if (asteroid.collidesWith(this.ship)) {
          this.ship.destroy();
          this.particles.emitExplosion(this.ship.pos.x, this.ship.pos.y, 32, [
            '#2dd4bf',
            '#eaf4f4',
            '#fbbf24',
            '#fb7185',
          ]);
          this.soundManager.playOneShot('explosion', 0.6);
          this.status = 'lost';
          this.emitState();
          return;
        }
      }
    }

    if (scoreChanged) {
      this.emitState();
    }
  }

  private pruneDestroyedEntities(): void {
    const prevAsteroidCount = this.asteroids.length;
    this.bullets = this.bullets.filter((bullet) => !bullet.destroyed);
    this.asteroids = this.asteroids.filter((asteroid) => !asteroid.destroyed);
    if (this.asteroids.length !== prevAsteroidCount) {
      this.emitState();
    }
  }

  private checkWinCondition(): void {
    if (this.status === 'playing' && this.asteroids.length === 0) {
      this.ship.stopAudio();
      this.status = 'won';
      this.emitState();
    }
  }

  private emitShipThrusterParticles(deltaMs: number): void {
    this.thrusterParticleAccum += deltaMs;
    const emitIntervalMs = 24;
    const exhaustAngle = degToRad(this.ship.orientation + 180);
    const tailOffset = 22;

    while (this.thrusterParticleAccum >= emitIntervalMs) {
      this.thrusterParticleAccum -= emitIntervalMs;
      const tailX = this.ship.pos.x + Math.cos(exhaustAngle) * tailOffset;
      const tailY = this.ship.pos.y + Math.sin(exhaustAngle) * tailOffset;
      this.particles.emitThruster(tailX, tailY, exhaustAngle);
    }
  }

  private startLoop(): void {
    if (this.destroyed || this.rafId !== null) return;
    this.rafId = window.requestAnimationFrame(this.step);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.prevTimestamp = null;
  }

  private readonly step = (timestamp: number): void => {
    this.rafId = null;
    if (this.destroyed || this.status === 'paused') return;

    if (this.prevTimestamp === null) {
      this.prevTimestamp = timestamp;
      this.startLoop();
      return;
    }

    const deltaMs = timestamp - this.prevTimestamp;
    this.prevTimestamp = timestamp;

    this.tick(deltaMs, timestamp);

    if (this.shouldContinueLoop()) {
      this.startLoop();
    }
  };

  private shouldContinueLoop(): boolean {
    return !this.destroyed && this.status !== 'paused';
  }

  private configureCanvas(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.bounds.width * dpr);
    this.canvas.height = Math.round(this.bounds.height * dpr);
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  private render(): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const { width, height } = this.bounds;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Deep space background honoring the original #001010 palette with subtle depth.
    const bg = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      40,
      width * 0.5,
      height * 0.5,
      width * 0.72,
    );
    bg.addColorStop(0, '#041d21');
    bg.addColorStop(1, '#010d10');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Subtle starfield
    for (const star of this.stars) {
      ctx.fillStyle = `rgba(210, 238, 240, ${star.alpha})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    this.particles.draw(ctx, height);

    const asteroidSprite = this.imageManager.get('asteroid');
    for (const asteroid of this.asteroids) {
      asteroid.draw(ctx, asteroidSprite, height);
    }

    const bulletSprite = this.imageManager.get('bullet');
    for (const bullet of this.bullets) {
      bullet.draw(ctx, bulletSprite, height);
    }

    if (!this.ship.destroyed) {
      this.ship.draw(ctx, this.imageManager.get('ship'), height);
    }
  }

  private createStarfield(count: number): Star[] {
    const stars: Star[] = [];
    let seed = 1337;
    const nextRand = (): number => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: nextRand() * this.bounds.width,
        y: nextRand() * this.bounds.height,
        radius: 0.6 + nextRand() * 1.25,
        alpha: 0.14 + nextRand() * 0.36,
      });
    }
    return stars;
  }

  private emitState(): void {
    this.onStateChange?.(this.getSnapshot());
  }

  private loadBestScore(): number {
    try {
      const raw = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
      const parsed = raw ? Number.parseInt(raw, 10) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  private saveBestScore(value: number): void {
    try {
      window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(value));
    } catch {
      // Ignore storage quota or private mode restrictions.
    }
  }
}
