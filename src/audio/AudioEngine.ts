export type BuiltinMelodyId = 'winter-ballad' | 'silent-night' | 'merry-christmas';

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
  dur: number; // beats
  bass?: number;
}

const MELODIES: Record<BuiltinMelodyId, { label: string; bpm: number; notes: MelodyNote[] }> = {
  'winter-ballad': {
    label: '冬夜慢板 · 圣诞序曲',
    bpm: 72,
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
    bpm: 66,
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
    label: '圣诞颂歌 · Merry Christmas',
    bpm: 112,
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

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBins: Uint8Array<ArrayBuffer> | null = null;

  private audioEl: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private currentObjectUrl: string | null = null;
  private deployedProbeDone = false;
  private hasDeployedMp3 = false;

  private isPlaying = false;
  private sourceType: 'mp3' | 'builtin' = 'builtin';
  private customTrackLabel = '陈奕迅 · 圣诞结 (Merry Christmas)';
  private builtinId: BuiltinMelodyId = 'winter-ballad';
  private volume = 0.72;
  private sfxEnabled = true;

  private schedulerTimer: number | null = null;
  private noteIdx = 0;
  private nextNoteTime = 0;
  private synthPulse = 0;

  private listeners = new Set<(status: AudioStatus) => void>();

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

  public async play(): Promise<void> {
    await this.ensureContext();

    if (!this.deployedProbeDone && !this.currentObjectUrl) {
      this.deployedProbeDone = true;
      const exists = await this.probeDeployedMp3();
      if (exists) {
        this.hasDeployedMp3 = true;
        this.sourceType = 'mp3';
        this.customTrackLabel = '陈奕迅 · 圣诞结 (Merry Christmas)';
        this.attachAudioUrl('./audio/merry-christmas.mp3');
      }
    }

    this.isPlaying = true;

    if (this.sourceType === 'mp3' && this.audioEl) {
      this.stopBuiltinScheduler();
      try {
        await this.audioEl.play();
      } catch {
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
    if (!this.hasDeployedMp3 && !this.currentObjectUrl) return false;
    await this.ensureContext();
    this.sourceType = 'mp3';
    this.stopBuiltinScheduler();
    if (this.isPlaying && this.audioEl) {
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
    this.customTrackLabel = file.name.replace(/\.[^.]+$/, '') || '本地圣诞歌曲';
    this.sourceType = 'mp3';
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
      this.sfxGain.gain.setTargetAtTime(enabled ? 0.65 : 0, this.ctx.currentTime, 0.03);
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

  public playOrnamentChime(seedIndex = 0): void {
    if (!this.sfxEnabled) return;
    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain) return;
      const midi = CHIME_SCALE_MIDI[Math.abs(seedIndex) % CHIME_SCALE_MIDI.length];
      this.triggerBellNote(midi, this.ctx.currentTime, 0.22, 1.35, this.sfxGain);
    });
  }

  public playStarFinale(): void {
    if (!this.sfxEnabled) return;
    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain) return;
      const now = this.ctx.currentTime;
      const arp = [67, 71, 74, 78, 79, 83, 86, 91];
      arp.forEach((midi, idx) => {
        this.triggerBellNote(midi, now + idx * 0.065, 0.2 - idx * 0.012, 1.8, this.sfxGain!);
      });
    });
  }

  public playGiftPop(): void {
    if (!this.sfxEnabled) return;
    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, t);
      osc.frequency.exponentialRampToValueAtTime(520, t + 0.085);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.15);

      this.triggerBellNote(79, t + 0.04, 0.15, 0.9, this.sfxGain);
      this.triggerBellNote(83, t + 0.1, 0.14, 1.0, this.sfxGain);
    });
  }

  public playWishLaunch(): void {
    if (!this.sfxEnabled) return;
    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain) return;
      const t = this.ctx.currentTime;
      [67, 74, 79, 86].forEach((m, i) => {
        this.triggerBellNote(m, t + i * 0.11, 0.15, 1.4, this.sfxGain!);
      });
      this.triggerBellNote(91, t + 1.12, 0.22, 1.9, this.sfxGain);
    });
  }

  public playSnowGust(): void {
    if (!this.sfxEnabled) return;
    void this.ensureContext().then(() => {
      if (!this.ctx || !this.sfxGain) return;
      const dur = 1.6;
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, Math.floor(sr * dur), sr);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < data.length; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.95 * b2 + w * 0.048;
        data[i] = (b0 + b1 + b2) * 0.35;
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.4;
      const t = this.ctx.currentTime;
      filter.frequency.setValueAtTime(320, t);
      filter.frequency.exponentialRampToValueAtTime(1100, t + 0.6);
      filter.frequency.exponentialRampToValueAtTime(380, t + dur);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.24, t + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      src.start(t);
    });
  }

  public destroy(): void {
    this.pause();
    if (this.currentObjectUrl) {
      URL.revokeObjectURL(this.currentObjectUrl);
    }
    void this.ctx?.close();
  }

  private async ensureContext(): Promise<void> {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.76;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 0.65 : 0;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.82;
      this.freqBins = new Uint8Array(this.analyser.frequencyBinCount);

      this.reverbNode = this.createReverb(this.ctx);

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.reverbNode.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  private createReverb(ctx: AudioContext): ConvolverNode {
    const convolver = ctx.createConvolver();
    const length = Math.floor(ctx.sampleRate * 2.1);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const channel = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const decay = Math.pow(1 - i / length, 2.8);
        channel[i] = (Math.random() * 2 - 1) * decay * 0.34;
      }
    }
    convolver.buffer = impulse;
    return convolver;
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

  private attachAudioUrl(url: string): void {
    if (!this.ctx || !this.musicGain) return;
    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.loop = true;
      this.audioEl.crossOrigin = 'anonymous';
      this.mediaSource = this.ctx.createMediaElementSource(this.audioEl);
      this.mediaSource.connect(this.musicGain);
    }
    this.audioEl.src = url;
    this.audioEl.load();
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
    this.triggerBellNote(note.midi, time, 0.22, Math.max(0.85, note.dur * secPerBeat * 1.1), this.musicGain);
    this.synthPulse = Math.min(1, this.synthPulse + 0.35);

    if (note.bass !== undefined) {
      this.triggerWarmPad(note.bass, time, secPerBeat * 2.4, this.musicGain);
    }
  }

  private triggerBellNote(
    midi: number,
    time: number,
    peak: number,
    duration: number,
    dest: AudioNode
  ): void {
    if (!this.ctx) return;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, time);

    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.18, time);
    overtoneGain.gain.exponentialRampToValueAtTime(0.005, time + duration * 0.45);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc1.connect(gain);
    osc2.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(dest);
    if (this.reverbNode) {
      const wet = this.ctx.createGain();
      wet.gain.value = 0.28;
      gain.connect(wet);
      wet.connect(this.reverbNode);
    }

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + duration + 0.04);
    osc2.stop(time + duration + 0.04);
  }

  private triggerWarmPad(midi: number, time: number, duration: number, dest: AudioNode): void {
    if (!this.ctx) return;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.11, time + 0.14);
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
