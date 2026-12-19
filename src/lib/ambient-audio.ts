export type AmbientSoundKey = "off" | "brown_noise" | "soft_rain" | "lofi_chords";

/**
 * Zero-asset Web Audio API Ambient Focus Soundscape Synthesizer.
 * Generates warm Brown Noise, Soft Rain texture, or mellow Lo-Fi Major-7th Chords.
 */
class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private chordTimer: number | null = null;
  private mode: AmbientSoundKey = "off";
  private volume = 0.28;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public stop() {
    if (this.chordTimer !== null) {
      window.clearInterval(this.chordTimer);
      this.chordTimer = null;
    }
    for (const node of this.activeNodes) {
      try {
        if ("stop" in node && typeof (node as AudioScheduledSourceNode).stop === "function") {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore already stopped audio nodes
      }
    }
    this.activeNodes = [];
    this.mode = "off";
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.volume,
        this.ctx.currentTime,
        0.08
      );
    }
  }

  public getMode(): AmbientSoundKey {
    return this.mode;
  }

  public start(mode: AmbientSoundKey, volume?: number) {
    this.stop();
    if (typeof volume === "number") this.volume = Math.max(0, Math.min(1, volume));
    if (mode === "off") return;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.masterGain.gain.setValueAtTime(this.volume, ctx.currentTime);
    this.mode = mode;

    if (mode === "brown_noise" || mode === "soft_rain") {
      const bufferSize = ctx.sampleRate * 3;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        if (mode === "brown_noise") {
          data[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = data[i];
          data[i] *= 2.4;
        } else {
          // Pink-ish rain noise with soft amplitude variation
          lastOut = 0.72 * lastOut + 0.28 * white;
          data[i] = lastOut * 0.65;
        }
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = mode === "brown_noise" ? "lowpass" : "bandpass";
      filter.frequency.value = mode === "brown_noise" ? 420 : 1250;
      filter.Q.value = mode === "brown_noise" ? 0.7 : 0.6;

      src.connect(filter);
      filter.connect(this.masterGain);
      src.start();
      this.activeNodes.push(src, filter);
      return;
    }

    // Mellow Lo-Fi Major-7th Electric Piano Chord Loop
    const chords = [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 349.23], // G7
    ];
    let step = 0;

    const playChord = () => {
      if (!this.ctx || !this.masterGain || this.mode !== "lofi_chords") return;
      const now = this.ctx.currentTime;
      const notes = chords[step % chords.length];
      step++;

      const lpf = this.ctx.createBiquadFilter();
      lpf.type = "lowpass";
      lpf.frequency.value = 920;
      lpf.connect(this.masterGain);

      notes.forEach((freq) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.value = freq;
        env.gain.setValueAtTime(0.0001, now);
        env.gain.exponentialRampToValueAtTime(0.11, now + 0.35);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);
        osc.connect(env);
        env.connect(lpf);
        osc.start(now);
        osc.stop(now + 3.5);
      });
    };

    playChord();
    this.chordTimer = window.setInterval(playChord, 3400);
  }
}

export const ambientAudio = new AmbientAudioEngine();
