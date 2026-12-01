import type { SpriteKey } from '../types';

const SPRITE_URLS: Record<SpriteKey, string> = {
  ship: 'assets/img/ship.png',
  asteroid: 'assets/img/asteroid.gif',
  bullet: 'assets/img/bullet.gif',
};

/**
 * Preloads and caches HTMLImageElement sprites using Promises.
 */
export class ImageManager {
  private readonly cache = new Map<SpriteKey, HTMLImageElement>();
  private readonly inflight = new Map<SpriteKey, Promise<HTMLImageElement | null>>();

  public preloadAll(): Promise<void> {
    const keys = Object.keys(SPRITE_URLS) as SpriteKey[];
    return Promise.all(keys.map((key) => this.load(key))).then(() => undefined);
  }

  public get(key: SpriteKey): HTMLImageElement | null {
    return this.cache.get(key) ?? null;
  }

  public load(key: SpriteKey): Promise<HTMLImageElement | null> {
    const cached = this.cache.get(key);
    if (cached) {
      return Promise.resolve(cached);
    }

    const existing = this.inflight.get(key);
    if (existing) {
      return existing;
    }

    const promise = new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        this.cache.set(key, img);
        this.inflight.delete(key);
        resolve(img);
      };
      img.onerror = () => {
        this.inflight.delete(key);
        resolve(null);
      };
      img.src = SPRITE_URLS[key];
    });

    this.inflight.set(key, promise);
    return promise;
  }
}
