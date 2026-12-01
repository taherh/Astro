import { SOUND_URLS, type SoundKey } from './assets';

interface ActiveLoop {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

/** Manages Web Audio playback, preloading, mute state, and autoplay unlocking. */
export class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private buffers = new Map<SoundKey, AudioBuffer>();
  private rawBuffers = new Map<SoundKey, ArrayBuffer>();
  private activeLoops = new Map<SoundKey, ActiveLoop>();
  private pendingLoops = new Set<SoundKey>();
  private muted = false;
  private defaultVolume = 0.55;
  private loadPromise: Promise<void> | null = null;

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext;
    if (!AudioCtx) return null;

    try {
      const ctx = new AudioCtx();
      const gain = ctx.createGain();
      gain.gain.value = this.muted ? 0 : this.defaultVolume;
      gain.connect(ctx.destination);
      this.ctx = ctx;
      this.masterGain = gain;
      return ctx;
    } catch {
      return null;
    }
  }

  /** Resumes or initializes AudioContext inside a user gesture handler. */
  async unlock(): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Ignore if browser blocks resume before valid user gesture.
      }
    }

    await this.decodePendingRawBuffers();

    // Start any loops that were requested before unlock/decode completed.
    for (const key of [...this.pendingLoops]) {
      if (!this.activeLoops.has(key) && this.buffers.has(key)) {
        this.startLoop(key);
      }
    }
  }

  /** Preloads all MP3 sound effects; degrades silently if audio fails. */
  loadAll(): Promise<void> {
    if (this.loadPromise) return this.loadPromise;

    this.loadPromise = (async () => {
      const entries = Object.entries(SOUND_URLS) as [SoundKey, string][];
      await Promise.all(
        entries.map(async ([key, url]) => {
          try {
            const response = await fetch(url);
            if (!response.ok) return;
            const arrayBuffer = await response.arrayBuffer();
            this.rawBuffers.set(key, arrayBuffer);
          } catch {
            // Gracefully degrade if sound fetch fails.
          }
        }),
      );

      await this.decodePendingRawBuffers();
    })();

    return this.loadPromise;
  }

  private async decodePendingRawBuffers(): Promise<void> {
    const ctx = this.ctx;
    if (!ctx || this.rawBuffers.size === 0) return;

    const entries = [...this.rawBuffers.entries()];
    await Promise.all(
      entries.map(async ([key, raw]) => {
        if (this.buffers.has(key)) {
          this.rawBuffers.delete(key);
          return;
        }
        try {
          const decoded = await ctx.decodeAudioData(raw.slice(0));
          this.buffers.set(key, decoded);
          this.rawBuffers.delete(key);
        } catch {
          // Ignore decode failures so game remains playable.
        }
      }),
    );
  }

  playOneShot(key: SoundKey, volume = 0.5): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || ctx.state !== 'running') return;

    const buffer = this.buffers.get(key);
    if (!buffer) return;

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain);
    gain.connect(master);
    source.start(0);
  }

  startLoop(key: SoundKey, volume = 0.45): void {
    if (this.activeLoops.has(key)) return;

    const ctx = this.ctx;
    const master = this.masterGain;
    const buffer = this.buffers.get(key);

    if (!ctx || !master || ctx.state !== 'running' || !buffer) {
      this.pendingLoops.add(key);
      return;
    }

    this.pendingLoops.delete(key);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain);
    gain.connect(master);

    source.onended = () => {
      const current = this.activeLoops.get(key);
      if (current?.source === source) {
        this.activeLoops.delete(key);
      }
    };

    this.activeLoops.set(key, { source, gain });
    source.start(0);
  }

  stopLoop(key: SoundKey): void {
    this.pendingLoops.delete(key);
    const active = this.activeLoops.get(key);
    if (!active) return;

    this.activeLoops.delete(key);
    try {
      active.source.stop(0);
    } catch {
      // Ignore if already stopped.
    }
    active.source.disconnect();
    active.gain.disconnect();
  }

  stopAllLoops(): void {
    for (const key of [...this.activeLoops.keys()]) {
      this.stopLoop(key);
    }
    this.pendingLoops.clear();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(
        muted ? 0 : this.defaultVolume,
        this.ctx.currentTime,
      );
    }
  }

  isMuted(): boolean {
    return this.muted;
  }
}
