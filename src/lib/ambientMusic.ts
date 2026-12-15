// Procedural warm Jazz Piano & Tenor Saxophone ambient soundtrack via Web Audio API

class PianoSaxAmbientEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private timerId: number | null = null;
  private playing = false;
  private volume = 0.32;
  private step = 0;

  // Warm jazz chord progression in D minor / C major (frequencies in Hz)
  // Dm9 -> G13 -> Cmaj9 -> A7b9
  private readonly chords: number[][] = [
    [146.83, 174.61, 220.0, 261.63, 329.63], // Dm9
    [196.0, 246.94, 329.63, 349.23, 440.0], // G13
    [130.81, 164.81, 196.0, 246.94, 293.66], // Cmaj9
    [110.0, 138.59, 196.0, 233.08, 261.63], // A7b9
  ];

  // Expressive saxophone phrases (note freq or null for breath/rest)
  private readonly saxPhrases: Array<Array<{ freq: number; dur: number; offset: number }>> = [
    [
      { freq: 440.0, dur: 1.4, offset: 0.4 },
      { freq: 392.0, dur: 0.7, offset: 2.0 },
      { freq: 349.23, dur: 1.2, offset: 2.8 },
    ],
    [
      { freq: 329.63, dur: 1.5, offset: 0.6 },
      { freq: 392.0, dur: 0.8, offset: 2.3 },
      { freq: 440.0, dur: 1.3, offset: 3.2 },
    ],
    [
      { freq: 493.88, dur: 1.6, offset: 0.5 },
      { freq: 440.0, dur: 0.9, offset: 2.3 },
      { freq: 392.0, dur: 1.4, offset: 3.3 },
    ],
    [
      { freq: 349.23, dur: 1.1, offset: 0.5 },
      { freq: 329.63, dur: 1.0, offset: 1.8 },
      { freq: 293.66, dur: 1.7, offset: 3.0 },
    ],
  ];

  private ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      // Subtle warm lounge echo/reverb network
      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.34;
      const feedback = this.ctx.createGain();
      feedback.gain.value = 0.28;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 1400;

      this.delayNode.connect(delayFilter);
      delayFilter.connect(feedback);
      feedback.connect(this.delayNode);
      delayFilter.connect(this.masterGain);

      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private playPianoNote(freq: number, startTime: number, duration: number, velocity: number) {
    if (!this.ctx || !this.masterGain || !this.delayNode) return;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, startTime);
    osc2.frequency.setValueAtTime(freq * 2, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1900, startTime);
    filter.frequency.exponentialRampToValueAtTime(620, startTime + duration);

    const osc2Gain = this.ctx.createGain();
    osc2Gain.gain.value = 0.16;

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(velocity, startTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(velocity * 0.42, startTime + 0.45);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    gain.connect(this.delayNode);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + duration + 0.05);
    osc2.stop(startTime + duration + 0.05);
  }

  private playSaxNote(freq: number, startTime: number, duration: number) {
    if (!this.ctx || !this.masterGain || !this.delayNode) return;

    const osc = this.ctx.createOscillator();
    const subOsc = this.ctx.createOscillator();
    const vibrato = this.ctx.createOscillator();
    const vibratoGain = this.ctx.createGain();
    const formant = this.ctx.createBiquadFilter();
    const warmth = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    // Breathy tenor saxophone voice
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq * 0.985, startTime);
    osc.frequency.exponentialRampToValueAtTime(freq, startTime + 0.09);

    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(freq, startTime);

    vibrato.type = 'sine';
    vibrato.frequency.value = 4.6;
    vibratoGain.gain.setValueAtTime(0, startTime);
    vibratoGain.gain.linearRampToValueAtTime(3.2, startTime + 0.4);
    vibrato.connect(vibratoGain);
    vibratoGain.connect(osc.frequency);
    vibratoGain.connect(subOsc.frequency);

    formant.type = 'bandpass';
    formant.frequency.value = 920;
    formant.Q.value = 1.4;

    warmth.type = 'lowpass';
    warmth.frequency.setValueAtTime(1350, startTime);
    warmth.frequency.linearRampToValueAtTime(980, startTime + duration);

    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.55;

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(0.11, startTime + 0.16);
    gain.gain.setValueAtTime(0.095, startTime + Math.max(0.2, duration - 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(formant);
    formant.connect(warmth);
    subOsc.connect(subGain);
    subGain.connect(warmth);
    warmth.connect(gain);

    gain.connect(this.masterGain);
    gain.connect(this.delayNode);

    osc.start(startTime);
    subOsc.start(startTime);
    vibrato.start(startTime);
    osc.stop(startTime + duration + 0.08);
    subOsc.stop(startTime + duration + 0.08);
    vibrato.stop(startTime + duration + 0.08);
  }

  private scheduleMeasure() {
    if (!this.playing || !this.ctx) return;

    const now = this.ctx.currentTime + 0.08;
    const barDuration = 4.8; // Slow, atmospheric ~50 BPM jazz pulse
    const chord = this.chords[this.step % this.chords.length];
    const saxPhrase = this.saxPhrases[this.step % this.saxPhrases.length];

    // Roll piano chord gracefully
    chord.forEach((freq, idx) => {
      this.playPianoNote(freq, now + idx * 0.055, barDuration * 0.92, 0.075);
    });

    // Soft secondary piano comping on beat 3
    chord.slice(1, 4).forEach((freq, idx) => {
      this.playPianoNote(freq, now + 2.4 + idx * 0.04, 1.9, 0.045);
    });

    // Tenor saxophone lyrical melody
    saxPhrase.forEach((note) => {
      this.playSaxNote(note.freq, now + note.offset, note.dur);
    });

    this.step += 1;
    this.timerId = window.setTimeout(() => this.scheduleMeasure(), barDuration * 1000);
  }

  public start() {
    if (this.playing) return;
    this.ensureContext();
    this.playing = true;
    this.scheduleMeasure();
  }

  public stop() {
    this.playing = false;
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend();
    }
  }

  public toggle(): boolean {
    if (this.playing) {
      this.stop();
    } else {
      this.start();
    }
    return this.playing;
  }

  public setVolume(val: number) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  public isPlaying(): boolean {
    return this.playing;
  }
}

export const ambientMusic = new PianoSaxAmbientEngine();
