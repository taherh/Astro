import type { SoundKey } from '../types';

const SOUND_URLS: Record<SoundKey, string> = {
  shoot: 'assets/sound/shoot.mp3',
  explosion: 'assets/sound/explosion.mp3',
  thruster: 'assets/sound/thruster.mp3',
};

export interface PlaybackOptions {
  loop?: boolean;
  volume?: number;
}

/**
 * Modern Web Audio API manager with Autoplay Policy unlock, fetch-based loading,
 * mute toggling, and safe degradation when Web Audio is unavailable.
 */
export class SoundManager {
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private readonly buffers = new Map<SoundKey, AudioBuffer>();
  private readonly loading = new Map<SoundKey, Promise<AudioBuffer | null>>();
  private readonly defaultVolume = 0.5;
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.context) {
      const target = muted ? 0 : this.defaultVolume;
      this.masterGain.gain.setTargetAtTime(target, this.context.currentTime, 0.015);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /**
   * Must be called from a user gesture to satisfy browser Web Audio autoplay policies.
   */
  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // Browser may still restrict audio until an explicit click/keydown.
      });
    }

    this.preloadAll();
  }

  public preloadAll(): void {
    const keys = Object.keys(SOUND_URLS) as SoundKey[];
    for (const key of keys) {
      void this.loadSound(key);
    }
  }

  public async loadSound(key: SoundKey): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(key);
    if (cached) return cached;

    const existing = this.loading.get(key);
    if (existing) return existing;

    const ctx = this.ensureContext();
    if (!ctx) return null;

    const loadPromise = (async (): Promise<AudioBuffer | null> => {
      try {
        const response = await fetch(SOUND_URLS[key]);
        if (!response.ok) return null;
        const rawData = await response.arrayBuffer();
        const decoded = await ctx.decodeAudioData(rawData);
        this.buffers.set(key, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.loading.delete(key);
      }
    })();

    this.loading.set(key, loadPromise);
    return loadPromise;
  }

  public createSource(key: SoundKey, options: PlaybackOptions = {}): AudioBufferSourceNode | null {
    const ctx = this.context;
    const master = this.masterGain;
    const buffer = this.buffers.get(key);
    if (!ctx || !master || !buffer) return null;

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = options.loop ?? false;

    const gainNode = ctx.createGain();
    gainNode.gain.value = options.volume ?? 0.35;

    source.connect(gainNode);
    gainNode.connect(master);
    return source;
  }

  public playOneShot(key: SoundKey, volume = 0.45): void {
    if (this.muted) return;

    const startIfReady = (): void => {
      const source = this.createSource(key, { loop: false, volume });
      if (!source) return;
      try {
        source.start(0);
      } catch {
        // Ignore playback errors if context was closed.
      }
    };

    if (this.buffers.has(key)) {
      startIfReady();
    } else {
      void this.loadSound(key).then((buffer) => {
        if (buffer && !this.muted) {
          startIfReady();
        }
      });
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.context) return this.context;
    if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') {
      return null;
    }

    try {
      const ctx = new window.AudioContext();
      const gain = ctx.createGain();
      gain.gain.value = this.muted ? 0 : this.defaultVolume;
      gain.connect(ctx.destination);
      this.context = ctx;
      this.masterGain = gain;
      return ctx;
    } catch {
      return null;
    }
  }
}

/**
 * Managed sound handle ideal for looping effects (e.g., ship thrusters).
 * Race-condition safe when play() and stop() are called rapidly while loading.
 */
export class LoopingSound {
  private readonly manager: SoundManager;
  private readonly key: SoundKey;
  private readonly volume: number;
  private source: AudioBufferSourceNode | null = null;
  private wantPlaying = false;
  private sessionId = 0;

  constructor(manager: SoundManager, key: SoundKey, volume = 0.3) {
    this.manager = manager;
    this.key = key;
    this.volume = volume;
  }

  public start(): void {
    if (this.wantPlaying) return;
    this.wantPlaying = true;
    const currentSession = ++this.sessionId;

    void this.manager.loadSound(this.key).then((buffer) => {
      if (!buffer || !this.wantPlaying || this.sessionId !== currentSession) {
        return;
      }
      const source = this.manager.createSource(this.key, {
        loop: true,
        volume: this.volume,
      });
      if (!source) return;

      source.onended = () => {
        if (this.source === source) {
          this.source = null;
        }
      };

      this.source = source;
      try {
        source.start(0);
      } catch {
        this.source = null;
      }
    });
  }

  public stop(): void {
    this.wantPlaying = false;
    this.sessionId += 1;

    if (this.source) {
      const active = this.source;
      this.source = null;
      try {
        active.stop(0);
      } catch {
        // Source may have already stopped.
      }
    }
  }
}
