import shipUrl from './assets/img/ship.png';
import asteroidUrl from './assets/img/asteroid.gif';
import bulletUrl from './assets/img/bullet.gif';
import shootUrl from './assets/sound/shoot.mp3';
import explosionUrl from './assets/sound/explosion.mp3';
import thrusterUrl from './assets/sound/thruster.mp3';

export type ImageKey = 'ship' | 'asteroid' | 'bullet';
export type SoundKey = 'shoot' | 'explosion' | 'thruster';

export const IMAGE_URLS: Record<ImageKey, string> = {
  ship: shipUrl,
  asteroid: asteroidUrl,
  bullet: bulletUrl,
};

export const SOUND_URLS: Record<SoundKey, string> = {
  shoot: shootUrl,
  explosion: explosionUrl,
  thruster: thrusterUrl,
};

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

/** Preloads and stores HTMLImageElement sprites used by entities. */
export class ImageManager {
  private images = new Map<ImageKey, HTMLImageElement>();

  async loadAll(): Promise<void> {
    const entries = Object.entries(IMAGE_URLS) as [ImageKey, string][];
    const loaded = await Promise.all(
      entries.map(async ([key, url]) => [key, await loadImageElement(url)] as const),
    );
    for (const [key, img] of loaded) {
      this.images.set(key, img);
    }
  }

  get(key: ImageKey): HTMLImageElement {
    const img = this.images.get(key);
    if (!img) {
      throw new Error(`Image "${key}" has not been loaded`);
    }
    return img;
  }
}
