import { NpcId } from '../types/gameContracts';

export type BuiltinMelodyId = 'winter-piano' | 'silent-night' | 'merry-christmas';

export interface AudioStatus {
  isPlaying: boolean;
  sourceType: 'mp3' | 'builtin';
  trackLabel: string;
  builtinId: BuiltinMelodyId;
  hasCustomMp3: boolean;
  volume: number;
  sfxEnabled: boolean;
}

export interface AudioEnergy {
  bass: number;
  mid: number;
  high: number;
  overall: number;
  bars: [number, number, number];
}

interface MelodyNote {
  midi: number;
  dur: number;
  bass?: number;
}

const MELODIES: Record<BuiltinMelodyId, { label: string; bpm: number; notes: MelodyNote[] }> = {
  'winter-piano': {
    label: '冬夜钢琴 · 序曲',
    bpm: 68,
    notes: [
      { midi: 67, dur: 1.5, bass: 43 },
      { midi: 71, dur: 0.5 },
      { midi: 74, dur: 1.5 },
      { midi: 76, dur: 0.5 },
      { midi: 74, dur: 1.5, bass: 40 },
      { midi: 71, dur: 0.5 },
      { midi: 69, dur: 2.0 },
      { midi: 67, dur: 1.5, bass: 48 },
      { midi: 69, dur: 0.5 },
      { midi: 71, dur: 1.5 },
      { midi: 74, dur: 0.5 },
      { midi: 72, dur: 1.5, bass: 50 },
      { midi: 71, dur: 0.5 },
      { midi: 69, dur: 2.0 },
      { midi: 74, dur: 1.5, bass: 43 },
      { midi: 76, dur: 0.5 },
      { midi: 79, dur: 1.5 },
      { midi: 78, dur: 0.5 },
      { midi: 76, dur: 1.5, bass: 40 },
      { midi: 74, dur: 0.5 },
      { midi: 71, dur: 2.0 },
      { midi: 69, dur: 1.0, bass: 48 },
      { midi: 71, dur: 1.0 },
      { midi: 72, dur: 1.5, bass: 50 },
      { midi: 69, dur: 0.5 },
      { midi: 67, dur: 4.0, bass: 43 },
    ],
  },
  'silent-night': {
    label: '平安夜 · Silent Night',
    bpm: 64,
    notes: [
      { midi: 67, dur: 1.5, bass: 43 },
      { midi: 69, dur: 0.5 },
      { midi: 67, dur: 1.0 },
      { midi: 64, dur: 3.0, bass: 43 },
      { midi: 67, dur: 1.5, bass: 43 },
      { midi: 69, dur: 0.5 },
      { midi: 67, dur: 1.0 },
      { midi: 64, dur: 3.0, bass: 43 },
      { midi: 74, dur: 2.0, bass: 50 },
      { midi: 74, dur: 1.0 },
      { midi: 71, dur: 3.0, bass: 47 },
      { midi: 72, dur: 2.0, bass: 48 },
      { midi: 72, dur: 1.0 },
      { midi: 67, dur: 3.0, bass: 43 },
      { midi: 69, dur: 2.0, bass: 48 },
      { midi: 69, dur: 1.0 },
      { midi: 72, dur: 1.5 },
      { midi: 71, dur: 0.5 },
      { midi: 69, dur: 1.0 },
      { midi: 67, dur: 1.5, bass: 43 },
      { midi: 69, dur: 0.5 },
      { midi: 67, dur: 1.0 },
      { midi: 64, dur: 3.0 },
      { midi: 74, dur: 2.0, bass: 50 },
      { midi: 74, dur: 1.0 },
      { midi: 77, dur: 1.5 },
      { midi: 74, dur: 0.5 },
      { midi: 71, dur: 1.0 },
      { midi: 72, dur: 3.0, bass: 48 },
      { midi: 76, dur: 3.0 },
      { midi: 72, dur: 1.5, bass: 43 },
      { midi: 67, dur: 0.5 },
      { midi: 64, dur: 1.0 },
      { midi: 67, dur: 1.5, bass: 50 },
      { midi: 65, dur: 0.5 },
      { midi: 62, dur: 1.0 },
      { midi: 60, dur: 4.0, bass: 48 },
    ],
  },
  'merry-christmas': {
    label: '圣诞颂歌 · Waltz',
    bpm: 104,
    notes: [
      { midi: 62, dur: 1.0, bass: 43 },
      { midi: 67, dur: 1.0, bass: 43 },
      { midi: 67, dur: 0.5 },
      { midi: 69, dur: 0.5 },
      { midi: 67, dur: 0.5 },
      { midi: 66, dur: 0.5 },
      { midi: 64, dur: 1.0, bass: 48 },
      { midi: 64, dur: 1.0 },
      { midi: 64, dur: 1.0 },
      { midi: 69, dur: 1.0, bass: 45 },
      { midi: 69, dur: 0.5 },
      { midi: 71, dur: 0.5 },
      { midi: 69, dur: 0.5 },
      { midi: 67, dur: 0.5 },
      { midi: 66, dur: 1.0, bass: 50 },
      { midi: 62, dur: 1.0 },
      { midi: 62, dur: 1.0 },
      { midi: 71, dur: 1.0, bass: 47 },
      { midi: 71, dur: 0.5 },
      { midi: 72, dur: 0.5 },
      { midi: 71, dur: 0.5 },
      { midi: 69, dur: 0.5 },
      { midi: 67, dur: 1.0, bass: 48 },
      { midi: 64, dur: 1.0 },
      { midi: 62, dur: 0.5, bass: 50 },
      { midi: 62, dur: 0.5 },
      { midi: 64, dur: 1.0 },
      { midi: 69, dur: 1.0 },
      { midi: 66, dur: 1.0 },
      { midi: 67, dur: 2.5, bass: 43 },
    ],
  },
};

const CHIME_SCALE_MIDI = [67, 69, 71, 74, 76, 78, 79, 81, 83, 86];
const SHARD_PENTATONIC_OFFSETS = [0, 2, 4, 7, 9, 12, 14];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface ManifestTrack {
  filename: string;
  url: string;
  label: string;
}

interface MusicManifest {
  tracks?: ManifestTrack[];
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBins: Uint8Array<ArrayBuffer> | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private audioEl: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private currentObjectUrl: string | null = null;
  private deployedTrackUrl: string | null = null;
  private deployedProbePromise: Promise<void> | null = null;
  private hasDeployedMp3 = false;

  private isPlaying = false;
  private userPausedManually = false;
  private sourceType: 'mp3' | 'builtin' = 'builtin';
  private customTrackLabel = '陈奕迅 · 圣诞结';
  private builtinId: BuiltinMelodyId = 'winter-piano';
  private volume = 0.72;
  private sfxEnabled = true;

  private schedulerTimer: number | null = null;
  private noteIdx = 0;
  private nextNoteTime = 0;
  private synthPulse = 0;
  private lastFootstepMs = 0;

  private listeners = new Set<(status: AudioStatus) => void>();

  constructor() {
    // Eagerly detect default track in ./music/manifest.json (fallback ./audio/merry-christmas.mp3)
    this.deployedProbePromise = this.initDefaultTrack();
  }

  public hasUserPaused(): boolean {
    return this.userPausedManually;
  }

  public subscribe(fn: (status: AudioStatus) => void): () => void {
    this.listeners.add(fn);
    fn(this.getStatus());
    return () => this.listeners.delete(fn);
  }

  public getStatus(): AudioStatus {
    return {
      isPlaying: this.isPlaying,
      sourceType: this.sourceType,
      trackLabel:
        this.sourceType === 'mp3'
          ? this.customTrackLabel
          : MELODIES[this.builtinId].label,
      builtinId: this.builtinId,
      hasCustomMp3: this.hasDeployedMp3 || this.currentObjectUrl !== null,
      volume: this.volume,
      sfxEnabled: this.sfxEnabled,
    };
  }

  public async togglePlay(): Promise<void> {
    if (this.isPlaying) {
      this.pause();
    } else {
      await this.play();
    }
  }

  /**
   * Attempts autoplay cleanly on page load. Returns true if audio is actively playing,
   * or false if blocked by browser autoplay policy (preserving the default FLAC/MP3 selection
   * so the first user gesture starts it seamlessly).
   */
  public async tryAutoplay(): Promise<boolean> {
    if (this.deployedProbePromise) {
      await this.deployedProbePromise;
    }
    if (this.userPausedManually || this.isPlaying) {
      return this.isPlaying;
    }

    try {
      await this.ensureContext();
    } catch {
      return false;
    }

    if (!this.ctx || this.ctx.state !== 'running') {
      return false;
    }

    if (this.sourceType === 'mp3' && this.deployedTrackUrl && !this.currentObjectUrl) {
      this.attachAudioUrl(this.deployedTrackUrl);
    }

    if (this.sourceType === 'mp3' && this.audioEl) {
      this.stopBuiltinScheduler();
      try {
        await this.audioEl.play();
        this.isPlaying = true;
        this.emitStatus();
        return true;
      } catch (err) {
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError') {
          this.isPlaying = false;
          this.emitStatus();
          return false;
        }
        // Genuine codec/network failure: fall back to built-in felt piano
        this.sourceType = 'builtin';
        this.isPlaying = true;
        this.startBuiltinScheduler();
        this.emitStatus();
        return true;
      }
    }

    this.isPlaying = true;
    this.startBuiltinScheduler();
    this.emitStatus();
    return true;
  }

  public async play(): Promise<void> {
    this.userPausedManually = false;

    if (this.deployedProbePromise) {
      await this.deployedProbePromise;
    }
    await this.ensureContext();

    if (this.sourceType === 'mp3' && !this.currentObjectUrl && this.deployedTrackUrl) {
      this.attachAudioUrl(this.deployedTrackUrl);
    }

    this.isPlaying = true;

    if (this.sourceType === 'mp3' && this.audioEl) {
      this.stopBuiltinScheduler();
      try {
        await this.audioEl.play();
      } catch (err) {
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError') {
          this.isPlaying = false;
          this.emitStatus();
          return;
        }
        this.sourceType = 'builtin';
        this.startBuiltinScheduler();
      }
    } else {
      this.audioEl?.pause();
      this.startBuiltinScheduler();
    }

    this.emitStatus();
  }

  public pause(): void {
    this.userPausedManually = true;
    this.isPlaying = false;
    this.audioEl?.pause();
    this.stopBuiltinScheduler();
    this.emitStatus();
  }

  public async selectBuiltinMelody(id: BuiltinMelodyId): Promise<void> {
    this.builtinId = id;
    this.sourceType = 'builtin';
    this.noteIdx = 0;
    this.audioEl?.pause();

    if (this.isPlaying) {
      await this.ensureContext();
      this.stopBuiltinScheduler();
      this.startBuiltinScheduler();
    }
    this.emitStatus();
  }

  public async switchToMp3IfAvailable(): Promise<boolean> {
    if (this.deployedProbePromise) {
      await this.deployedProbePromise;
    }
    if (!this.hasDeployedMp3 && !this.currentObjectUrl) return false;
    await this.ensureContext();
    if (!this.currentObjectUrl && this.deployedTrackUrl) {
      this.attachAudioUrl(this.deployedTrackUrl);
    }
    this.sourceType = 'mp3';
    this.userPausedManually = false;
    this.stopBuiltinScheduler();
    if (!this.isPlaying) {
      this.isPlaying = true;
    }
    if (this.audioEl) {
      await this.audioEl.play().catch(() => undefined);
    }
    this.emitStatus();
    return true;
  }

  public async loadLocalFile(file: File): Promise<void> {
    await this.ensureContext();
    if (this.currentObjectUrl) {
      URL.revokeObjectURL(this.currentObjectUrl);
    }
    this.currentObjectUrl = URL.createObjectURL(file);
    this.customTrackLabel = file.name.replace(/\.[^.]+$/, '') || '本地圣诞音频';
    this.sourceType = 'mp3';
    this.userPausedManually = false;
    this.attachAudioUrl(this.currentObjectUrl);
    this.stopBuiltinScheduler();
    this.isPlaying = true;
    if (this.audioEl) {
      await this.audioEl.play().catch(() => undefined);
    }
    this.emitStatus();
  }

  public setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
    }
    this.emitStatus();
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(enabled ? 0.6 : 0, this.ctx.currentTime, 0.03);
    }
    this.emitStatus();
  }

  public getEnergy(): AudioEnergy {
    this.synthPulse *= 0.91;

    if (!this.analyser || !this.freqBins || !this.isPlaying) {
      const idle = this.synthPulse * 0.4;
      return {
        bass: idle,
        mid: idle * 0.8,
        high: idle * 0.7,
        overall: idle,
        bars: [idle, idle * 0.7, idle * 0.5],
      };
    }

    this.analyser.getByteFrequencyData(this.freqBins);
    const len = this.freqBins.length;
    let bassSum = 0;
    let midSum = 0;
    let highSum = 0;

    const bassEnd = Math.max(4, Math.floor(len * 0.14));
    const midEnd = Math.max(16, Math.floor(len * 0.48));

    for (let i = 0; i < len; i++) {
      const v = this.freqBins[i] / 255;
      if (i < bassEnd) bassSum += v;
      else if (i < midEnd) midSum += v;
      else highSum += v;
    }

    const bass = Math.min(1, (bassSum / bassEnd) * 1.25 + this.synthPulse * 0.25);
    const mid = Math.min(1, (midSum / (midEnd - bassEnd)) * 1.35 + this.synthPulse * 0.35);
    const high = Math.min(1, (highSum / Math.max(1, len - midEnd)) * 1.8 + this.synthPulse * 0.3);
    const overall = bass * 0.45 + mid * 0.35 + high * 0.2;

    return {
      bass,
      mid,
      high,
      overall,
      bars: [
        Math.max(0.14, Math.min(1, bass * 1.15)),
        Math.max(0.14, Math.min(1, mid * 1.25)),
        Math.max(0.14, Math.min(1, high * 1.35)),
      ],
    };
  }

  // =========================================================================
  // Classic WonderTree & Wish SFX
  // =========================================================================

  public playOrnamentChime(seedIndex = 0): void {
    if (!this.sfxEnabled) return;
    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain) return;
      const midi = CHIME_SCALE_MIDI[Math.abs(seedIndex) % CHIME_SCALE_MIDI.length];
      this.triggerFeltPianoNote(midi, this.ctx.currentTime, 0.22, 1.8, this.sfxGain);
    });
  }

  public playStarFinale(): void {
    if (!this.sfxEnabled) return;
    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain) return;
      const now = this.ctx.currentTime;
      const arp = [67, 71, 74, 78, 79, 83, 86, 91];
      arp.forEach((midi, idx) => {
        this.triggerFeltPianoNote(
          midi,
          now + idx * 0.075,
          0.19 - idx * 0.011,
          2.2,
          this.sfxGain!
        );
      });
    });
  }

  public playWishLaunch(): void {
    if (!this.sfxEnabled) return;
    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain) return;
      const t = this.ctx.currentTime;

      // 1. Moment of reverence (0.0s): warm low velvet bell as tree lights hush down
      this.triggerFeltPianoNote(55, t, 0.22, 2.2, this.sfxGain);
      this.triggerFeltPianoNote(62, t + 0.08, 0.16, 2.0, this.sfxGain);

      // 2. Streaming bottom-to-top cascading harp arpeggio (0.45s -> 2.40s)
      const streamNotes = [60, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88, 91, 93];
      streamNotes.forEach((m, i) => {
        const dt = 0.45 + i * 0.145;
        this.triggerFeltPianoNote(m, t + dt, 0.145 + i * 0.004, 1.85, this.sfxGain!);
      });

      // 3. Crown Star Peak Ignition shimmer chord (2.48s): lush major-9th celesta bloom
      const peakChord = [60, 67, 72, 76, 79, 83, 86, 91, 96];
      peakChord.forEach((m, i) => {
        this.triggerFeltPianoNote(m, t + 2.48 + i * 0.032, 0.19, 3.1, this.sfxGain!);
      });

      // 4. Gentle resolution sparkle chime as ornament settles onto its branch (3.32s)
      this.triggerFeltPianoNote(84, t + 3.3, 0.16, 2.1, this.sfxGain);
      this.triggerFeltPianoNote(91, t + 3.38, 0.18, 2.4, this.sfxGain);
    });
  }

  /**
   * Crispy 3-bite apple crunch ("咔嚓、咔嚓、咔嚓！") + happy sparkle chime for eating a Peace Apple.
   */
  public playAppleCrunch(): void {
    if (!this.sfxEnabled) return;
    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain) return;
      const ctx = this.ctx;
      const dest = this.sfxGain;
      const now = ctx.currentTime;
      const bites = [0.0, 0.2, 0.39];

      bites.forEach((offset, idx) => {
        const t = now + offset;
        const dur = 0.095;
        const len = Math.floor(ctx.sampleRate * dur);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);

        // Crisp jagged burst envelope simulating snapping apple skin & juicy crunch
        for (let i = 0; i < len; i++) {
          const p = i / len;
          const snap =
            Math.pow(1 - p, 1.9) *
            (0.65 + 0.35 * Math.sin(p * Math.PI * (14 + idx * 3)));
          data[i] = (Math.random() * 2 - 1) * snap;
        }

        const src = ctx.createBufferSource();
        src.buffer = buf;

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2400 + idx * 360, t);
        bp.Q.value = 1.1;

        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(1100, t);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.46, t + 0.009);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

        src.connect(bp);
        bp.connect(hp);
        hp.connect(gain);
        gain.connect(dest);
        src.start(t);

        // Subtle crisp low bite thud
        const thud = ctx.createOscillator();
        const thudGain = ctx.createGain();
        thud.type = 'triangle';
        thud.frequency.setValueAtTime(340 + idx * 35, t);
        thud.frequency.exponentialRampToValueAtTime(135, t + 0.048);
        thudGain.gain.setValueAtTime(0.18, t);
        thudGain.gain.exponentialRampToValueAtTime(0.001, t + 0.052);
        thud.connect(thudGain);
        thudGain.connect(dest);
        thud.start(t);
        thud.stop(t + 0.058);
      });

      // Cheerful "delicious!" sparkle chime right after the 3rd crunch
      this.triggerFeltPianoNote(79, now + 0.52, 0.17, 1.1, dest);
      this.triggerFeltPianoNote(86, now + 0.62, 0.2, 1.4, dest);
    });
  }

  /**
   * Playful gift-box unwrap pop + cheerful Nintendo treasure reveal triad.
   */
  public playGiftUnwrap(): void {
    if (!this.sfxEnabled) return;
    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain) return;
      const t = this.ctx.currentTime;
      const notes = [72, 76, 79, 84];
      notes.forEach((midi, idx) => {
        this.triggerFeltPianoNote(midi, t + idx * 0.065, 0.2, 1.35, this.sfxGain!);
      });
    });
  }

  /**
   * Shimmering glass-windchime triad when spinning an Orbital Light-Ring Tree.
   */
  public playOrbitalChime(): void {
    if (!this.sfxEnabled) return;
    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain) return;
      const t = this.ctx.currentTime;
      [74, 81, 86, 90, 93].forEach((midi, idx) => {
        this.triggerFeltPianoNote(midi, t + idx * 0.055, 0.16, 1.6, this.sfxGain!);
      });
    });
  }

  /**
   * Bubbly playful pop + sparkling fifth chime when popping snowballs into floating hearts!
   */
  public playHeartPop(): void {
    if (!this.sfxEnabled) return;
    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.085);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.14);

      this.triggerFeltPianoNote(81, now + 0.05, 0.18, 0.9, this.sfxGain);
      this.triggerFeltPianoNote(88, now + 0.11, 0.16, 1.1, this.sfxGain);
    });
  }

  /**
   * Crisp bell-glass magic switch chime when changing a street lamp's holiday color.
   */
  public playLampClick(): void {
    if (!this.sfxEnabled) return;
    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain) return;
      const now = this.ctx.currentTime;
      this.triggerFeltPianoNote(76, now, 0.18, 0.75, this.sfxGain);
      this.triggerFeltPianoNote(83, now + 0.06, 0.16, 0.95, this.sfxGain);
    });
  }

  /**
   * Dreamy ascending/descending harp glissando when toggling "奇境失重" (Zero-G Magic Float).
   */
  public playMagicFloatToggle(enabled: boolean): void {
    if (!this.sfxEnabled) return;
    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain) return;
      const now = this.ctx.currentTime;
      const notes = enabled
        ? [67, 71, 74, 79, 83, 86, 91]
        : [86, 83, 79, 74, 71, 67];
      notes.forEach((midi, idx) => {
        this.triggerFeltPianoNote(midi, now + idx * 0.055, 0.17, 1.4, this.sfxGain!);
      });
    });
  }

  /**
   * Playful musical celesta pentatonic chime when poking floating zero-G sky ornaments!
   */
  public playSkyToyNote(stepIndex: number): void {
    if (!this.sfxEnabled) return;
    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain) return;
      const scale = [72, 74, 76, 79, 81, 84, 86, 88, 91];
      const baseMidi = scale[Math.abs(stepIndex) % scale.length];
      const now = this.ctx.currentTime;
      this.triggerFeltPianoNote(baseMidi, now, 0.22, 1.35, this.sfxGain);
      this.triggerFeltPianoNote(baseMidi + 12, now + 0.04, 0.12, 1.5, this.sfxGain);
    });
  }

  public playMorphWhoosh(): void {
    if (!this.sfxEnabled) return;
    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain) return;
      const dur = 1.4;
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, Math.floor(sr * dur), sr);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      for (let i = 0; i < data.length; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.996 * b0 + w * 0.03;
        b1 = 0.97 * b1 + w * 0.04;
        data[i] = (b0 + b1) * 0.35;
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.6;
      const t = this.ctx.currentTime;
      filter.frequency.setValueAtTime(260, t);
      filter.frequency.exponentialRampToValueAtTime(980, t + 0.55);
      filter.frequency.exponentialRampToValueAtTime(320, t + dur);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.32);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      src.start(t);

      this.triggerFeltPianoNote(74, t + 0.05, 0.12, 1.8, this.sfxGain);
      this.triggerFeltPianoNote(81, t + 0.18, 0.11, 2.0, this.sfxGain);
    });
  }

  // =========================================================================
  // Joyful Nintendo Switch-Style Christmas Town SFX
  // =========================================================================

  /**
   * Sparkling ascending pentatonic chime that rises higher as you collect 1..7 shards.
   */
  public playShardCollect(collectedCount: number): void {
    if (!this.sfxEnabled) return;
    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain) return;
      const t = this.ctx.currentTime;
      const idx = Math.max(0, Math.min(SHARD_PENTATONIC_OFFSETS.length - 1, collectedCount - 1));
      const rootMidi = 72 + SHARD_PENTATONIC_OFFSETS[idx];

      // Sparkling ascending triad + bright octave celesta ping
      const notes = [rootMidi, rootMidi + 4, rootMidi + 7, rootMidi + 12];
      notes.forEach((midi, i) => {
        const start = t + i * 0.062;
        this.triggerCrystalChime(midi, start, i === 3 ? 0.22 : 0.17, i === 3 ? 1.35 : 0.72);
      });
      this.synthPulse = Math.min(1, this.synthPulse + 0.55);
    });
  }

  /**
   * Lush joyous holiday chord arpeggio fanfare when 7/7 shards are collected.
   */
  public playFinaleFanfare(): void {
    if (!this.sfxEnabled) return;
    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain) return;
      const t = this.ctx.currentTime;

      // Joyous ascending harp/celesta cascade leading into a shimmering Gmaj9 holiday chord
      const leadArp = [67, 71, 74, 76, 79, 83, 86, 91];
      leadArp.forEach((midi, i) => {
        this.triggerCrystalChime(midi, t + i * 0.068, 0.17, 1.45);
      });

      // Triumph cadence chord bloom at +0.58s
      const chordTime = t + 0.58;
      this.triggerWarmPad(55, chordTime, 2.8, this.sfxGain); // G3
      [67, 71, 74, 79, 83, 86, 91].forEach((midi, i) => {
        this.triggerFeltPianoNote(midi, chordTime + i * 0.028, 0.16, 2.5, this.sfxGain!);
      });
      // Finishing high starlight sparkle
      this.triggerCrystalChime(95, chordTime + 0.34, 0.15, 1.8);
      this.triggerCrystalChime(98, chordTime + 0.48, 0.16, 2.0);
      this.synthPulse = 1.0;
    });
  }

  /**
   * Warm playful Switch-style voice-blip chime tailored to each Christmas Town NPC.
   */
  public playNpcTalk(id: NpcId): void {
    if (!this.sfxEnabled) return;
    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain) return;
      const t = this.ctx.currentTime;

      switch (id) {
        case 'owl': {
          // Mellow woodwind-like double hoot ("hoo-hooo!")
          this.triggerVoiceBlip(t, 370, 325, 0.12, 'sine', 0.22, 950);
          this.triggerVoiceBlip(t + 0.16, 345, 392, 0.21, 'sine', 0.24, 1050);
          break;
        }
        case 'bunny': {
          // Bright high playful double pip ("pip-pip!")
          this.triggerVoiceBlip(t, 920, 1180, 0.085, 'triangle', 0.17, 2800);
          this.triggerVoiceBlip(t + 0.105, 1120, 1460, 0.11, 'sine', 0.18, 3400);
          break;
        }
        case 'bear': {
          // Warm cozy low bell-marimba welcome ("bong-bom!")
          this.triggerFeltPianoNote(55, t, 0.24, 0.72, this.sfxGain);
          this.triggerFeltPianoNote(62, t + 0.11, 0.22, 0.92, this.sfxGain);
          break;
        }
        case 'squirrel': {
          // Brisk cute triple chirp ("chip-chip-chee!")
          this.triggerVoiceBlip(t, 780, 990, 0.065, 'triangle', 0.16, 3000);
          this.triggerVoiceBlip(t + 0.075, 940, 1180, 0.065, 'triangle', 0.17, 3200);
          this.triggerVoiceBlip(t + 0.15, 1140, 1480, 0.095, 'sine', 0.18, 3600);
          break;
        }
      }
    });
  }

  /**
   * Rich resonant golden brass church/turret bell toll with metallic overtones.
   */
  public playBellToll(): void {
    if (!this.sfxEnabled) return;
    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain) return;
      const t = this.ctx.currentTime;
      const fundamental = 329.63; // E4 rich brass holiday bell

      const partials: Array<{ ratio: number; amp: number; decay: number }> = [
        { ratio: 0.5, amp: 0.18, decay: 3.1 },    // Hum tone
        { ratio: 1.0, amp: 0.26, decay: 2.65 },   // Prime
        { ratio: 1.183, amp: 0.14, decay: 2.1 },  // Minor third bell tierce
        { ratio: 1.506, amp: 0.11, decay: 1.65 }, // Quint
        { ratio: 2.0, amp: 0.15, decay: 1.35 },   // Nominal octave
        { ratio: 2.514, amp: 0.07, decay: 0.95 }, // Upper brass shimmer
        { ratio: 3.011, amp: 0.05, decay: 0.7 },  // Strike brilliance
      ];

      const bellBus = this.ctx.createGain();
      bellBus.gain.setValueAtTime(0.85, t);
      bellBus.connect(this.sfxGain);

      if (this.reverbNode) {
        const wet = this.ctx.createGain();
        wet.gain.value = 0.48;
        bellBus.connect(wet);
        wet.connect(this.reverbNode);
      }

      for (const p of partials) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(fundamental * p.ratio, t);

        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(p.amp, t + 0.009);
        g.gain.exponentialRampToValueAtTime(0.0001, t + p.decay);

        osc.connect(g);
        g.connect(bellBus);
        osc.start(t);
        osc.stop(t + p.decay + 0.06);
      }

      // Crisp metallic clapper strike click
      this.triggerVoiceBlip(t, 2400, 1180, 0.045, 'triangle', 0.12, 4200);
      this.synthPulse = Math.min(1, this.synthPulse + 0.6);
    });
  }

  /**
   * Charming vintage 2-tone wooden steam train whistle chord (E5 + G#5) with soft breathy puff.
   */
  public playTrainWhistle(): void {
    if (!this.sfxEnabled) return;
    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain) return;
      const t = this.ctx.currentTime;

      // Two-part classic toy steam train whistle: short "toot!" + warm longer "tooooot!"
      this.triggerWhistleBlast(t, 0.2, 0.15);
      this.triggerWhistleBlast(t + 0.27, 0.56, 0.17);
      this.synthPulse = Math.min(1, this.synthPulse + 0.45);
    });
  }

  /**
   * Squishy spring boing + delicate glass ornament twinkle!
   */
  public playBaubleBoing(): void {
    if (!this.sfxEnabled) return;
    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain) return;
      const t = this.ctx.currentTime;

      // Squishy spring oscillator with gentle pitch wobble
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(175, t);
      osc.frequency.exponentialRampToValueAtTime(410, t + 0.11);
      osc.frequency.exponentialRampToValueAtTime(285, t + 0.34);

      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(16, t);
      lfoGain.gain.setValueAtTime(36, t);
      lfoGain.gain.exponentialRampToValueAtTime(2, t + 0.34);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.24, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);

      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(t);
      lfo.start(t);
      osc.stop(t + 0.4);
      lfo.stop(t + 0.4);

      // Sparkling glass ornament twinkle on top
      this.triggerCrystalChime(88, t + 0.04, 0.13, 0.65);
      this.triggerCrystalChime(95, t + 0.11, 0.11, 0.72);
    });
  }

  /**
   * Whisper-soft crunchy snow step (tiny high-passed noise puff, very subtle).
   */
  public playFootstep(): void {
    if (!this.sfxEnabled) return;
    const nowMs = performance.now();
    if (nowMs - this.lastFootstepMs < 110) return;
    this.lastFootstepMs = nowMs;

    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
      const t = this.ctx.currentTime;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(1950 + Math.random() * 900, t);
      hp.Q.value = 1.4;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.065, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.062);

      src.connect(hp);
      hp.connect(gain);
      gain.connect(this.sfxGain);

      const maxOffset = Math.max(0, this.noiseBuffer.duration - 0.09);
      src.start(t, Math.random() * maxOffset, 0.07);
    });
  }

  /**
   * Cute light Nintendo hop sweep.
   */
  public playJump(): void {
    if (!this.sfxEnabled) return;
    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain) return;
      const t = this.ctx.currentTime;
      this.triggerVoiceBlip(t, 290, 650, 0.14, 'sine', 0.16, 2200);
      this.triggerVoiceBlip(t + 0.02, 580, 960, 0.11, 'triangle', 0.06, 2600);
    });
  }

  public destroy(): void {
    this.pause();
    if (this.currentObjectUrl) {
      URL.revokeObjectURL(this.currentObjectUrl);
    }
    void this.ctx?.close();
  }

  private attachedAudioUrl: string | null = null;

  private async initDefaultTrack(): Promise<void> {
    if (this.currentObjectUrl) return;

    const manifestTrack = await this.probeMusicManifest();
    if (manifestTrack) {
      this.hasDeployedMp3 = true;
      this.deployedTrackUrl = manifestTrack.url;
      this.customTrackLabel = manifestTrack.label || '陈奕迅 · 圣诞结';
      if (!this.currentObjectUrl) {
        this.sourceType = 'mp3';
        this.prepareAudioElement(manifestTrack.url);
      }
      this.emitStatus();
      return;
    }

    const legacyExists = await this.probeDeployedMp3();
    if (legacyExists) {
      this.hasDeployedMp3 = true;
      this.deployedTrackUrl = './audio/merry-christmas.mp3';
      this.customTrackLabel = '陈奕迅 · 圣诞结';
      if (!this.currentObjectUrl) {
        this.sourceType = 'mp3';
        this.prepareAudioElement(this.deployedTrackUrl);
      }
      this.emitStatus();
    }
  }

  private async ensureContext(): Promise<void> {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.78;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 0.6 : 0;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.82;
      this.freqBins = new Uint8Array(this.analyser.frequencyBinCount);

      this.reverbNode = this.createReverb(this.ctx);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.reverbNode.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      if (this.audioEl && !this.mediaSource) {
        this.mediaSource = this.ctx.createMediaElementSource(this.audioEl);
        this.mediaSource.connect(this.musicGain);
      }
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 1.2);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private createReverb(ctx: AudioContext): ConvolverNode {
    const convolver = ctx.createConvolver();
    const length = Math.floor(ctx.sampleRate * 2.4);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const channel = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const decay = Math.pow(1 - i / length, 2.9);
        channel[i] = (Math.random() * 2 - 1) * decay * 0.36;
      }
    }
    convolver.buffer = impulse;
    return convolver;
  }

  private async probeMusicManifest(): Promise<ManifestTrack | null> {
    try {
      const res = await fetch('./music/manifest.json', { cache: 'no-cache' });
      if (!res.ok) return null;
      const data = (await res.json()) as MusicManifest;
      if (!data.tracks || data.tracks.length === 0) return null;
      return data.tracks[0];
    } catch {
      return null;
    }
  }

  private async probeDeployedMp3(): Promise<boolean> {
    try {
      const res = await fetch('./audio/merry-christmas.mp3', { method: 'HEAD' });
      if (!res.ok) return false;
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      return ct.includes('audio/') || ct.includes('octet-stream');
    } catch {
      return false;
    }
  }

  private prepareAudioElement(url: string): void {
    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.loop = true;
      this.audioEl.preload = 'metadata';
      this.audioEl.crossOrigin = 'anonymous';
    }
    if (this.attachedAudioUrl !== url) {
      this.attachedAudioUrl = url;
      this.audioEl.src = url;
      this.audioEl.load();
    }
  }

  private attachAudioUrl(url: string): void {
    this.prepareAudioElement(url);
    if (this.ctx && this.musicGain && this.audioEl && !this.mediaSource) {
      this.mediaSource = this.ctx.createMediaElementSource(this.audioEl);
      this.mediaSource.connect(this.musicGain);
    }
  }

  private startBuiltinScheduler(): void {
    if (!this.ctx) return;
    this.nextNoteTime = this.ctx.currentTime + 0.05;
    if (this.schedulerTimer !== null) return;

    this.schedulerTimer = window.setInterval(() => {
      if (!this.ctx || !this.isPlaying || this.sourceType !== 'builtin') return;
      const melody = MELODIES[this.builtinId];
      const secPerBeat = 60 / melody.bpm;

      while (this.nextNoteTime < this.ctx.currentTime + 0.25) {
        const note = melody.notes[this.noteIdx % melody.notes.length];
        this.scheduleMelodyNote(note, this.nextNoteTime, secPerBeat);
        this.nextNoteTime += note.dur * secPerBeat;
        this.noteIdx++;
      }
    }, 60);
  }

  private stopBuiltinScheduler(): void {
    if (this.schedulerTimer !== null) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  private scheduleMelodyNote(note: MelodyNote, time: number, secPerBeat: number): void {
    if (!this.musicGain) return;
    this.triggerFeltPianoNote(
      note.midi,
      time,
      0.24,
      Math.max(1.1, note.dur * secPerBeat * 1.35),
      this.musicGain
    );
    this.synthPulse = Math.min(1, this.synthPulse + 0.35);

    if (note.bass !== undefined) {
      this.triggerWarmPad(note.bass, time, secPerBeat * 2.8, this.musicGain);
    }
  }

  private triggerCrystalChime(midi: number, time: number, peak: number, duration: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const freq = midiToFreq(midi);

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const overtoneGain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, time);

    overtoneGain.gain.setValueAtTime(0.18, time);
    overtoneGain.gain.exponentialRampToValueAtTime(0.002, time + duration * 0.35);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc1.connect(gain);
    osc2.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(this.sfxGain);

    if (this.reverbNode) {
      const wet = this.ctx.createGain();
      wet.gain.value = 0.38;
      gain.connect(wet);
      wet.connect(this.reverbNode);
    }

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + duration + 0.05);
    osc2.stop(time + duration + 0.05);
  }

  private triggerVoiceBlip(
    time: number,
    startFreq: number,
    endFreq: number,
    duration: number,
    wave: OscillatorType,
    peak: number,
    cutoff: number
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = wave;
    osc.frequency.setValueAtTime(startFreq, time);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), time + duration);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(time);
    osc.stop(time + duration + 0.03);
  }

  private triggerWhistleBlast(time: number, duration: number, peak: number): void {
    if (!this.ctx || !this.sfxGain) return;
    // Vintage 2-tone wooden whistle chord: E5 (659.25 Hz) + G#5 (830.61 Hz)
    const tones = [659.25, 830.61];
    const bus = this.ctx.createGain();
    bus.gain.setValueAtTime(0.0001, time);
    bus.gain.linearRampToValueAtTime(peak, time + 0.035);
    bus.gain.setValueAtTime(peak * 0.92, time + Math.max(0.04, duration - 0.07));
    bus.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1950, time);

    lp.connect(bus);
    bus.connect(this.sfxGain);

    if (this.reverbNode) {
      const wet = this.ctx.createGain();
      wet.gain.value = 0.28;
      bus.connect(wet);
      wet.connect(this.reverbNode);
    }

    for (const freq of tones) {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      // Subtle organic wooden pipe scoop-in
      osc.frequency.setValueAtTime(freq * 0.965, time);
      osc.frequency.exponentialRampToValueAtTime(freq, time + 0.045);
      osc.connect(lp);
      osc.start(time);
      osc.stop(time + duration + 0.05);
    }

    // Soft breathy steam hiss layered subtly into the whistle
    if (this.noiseBuffer) {
      const puff = this.ctx.createBufferSource();
      puff.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450, time);
      bp.Q.value = 3.2;
      const puffGain = this.ctx.createGain();
      puffGain.gain.setValueAtTime(0.045, time);
      puff.connect(bp);
      bp.connect(puffGain);
      puffGain.connect(lp);
      puff.start(time, 0, duration + 0.02);
    }
  }

  private triggerFeltPianoNote(
    midi: number,
    time: number,
    peak: number,
    duration: number,
    dest: AudioNode
  ): void {
    if (!this.ctx) return;
    const freq = midiToFreq(midi);

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, time);

    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.14, time);
    overtoneGain.gain.exponentialRampToValueAtTime(0.004, time + duration * 0.4);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(2400, freq * 4.2), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(380, freq * 1.4), time + duration * 0.7);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc1.connect(filter);
    osc2.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    if (this.reverbNode) {
      const wet = this.ctx.createGain();
      wet.gain.value = 0.34;
      gain.connect(wet);
      wet.connect(this.reverbNode);
    }

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + duration + 0.05);
    osc2.stop(time + duration + 0.05);
  }

  private triggerWarmPad(midi: number, time: number, duration: number, dest: AudioNode): void {
    if (!this.ctx) return;
    const freq = midiToFreq(midi);
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(320, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.12, time + 0.2);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.start(time);
    osc.stop(time + duration + 0.05);
  }

  private emitStatus(): void {
    const snapshot = this.getStatus();
    this.listeners.forEach((fn) => fn(snapshot));
  }
}
