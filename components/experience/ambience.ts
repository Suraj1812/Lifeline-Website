/**
 * Quiet music, made live in the browser: slow warm chords, now and then a soft bowl, and a little moving air.
 * Written for this site, so there is no recording to license and nothing to download.
 * Browsers keep it silent until the visitor's first click, tap or key (isAllowed).
 */

/** Chords from the D major pentatonic world, low to high, in hertz. Each one drifts into the next. */
const CHORDS = [
  [73.42, 146.83, 220.0, 277.18, 329.63],
  [61.74, 123.47, 220.0, 293.66, 369.99],
  [98.0, 146.83, 196.0, 293.66, 369.99],
  [82.41, 164.81, 220.0, 246.94, 329.63],
];
const BOWLS = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33];
const CHORD_SECONDS = 17;
const LEVEL = 0.2;
const FADE_IN_SECONDS = 5;
const FADE_OUT_SECONDS = 1.4;

const between = (low: number, high: number) => low + Math.random() * (high - low);

/** A large soft room: noise that dies away over five seconds. */
function room(context: AudioContext): ConvolverNode {
  const length = context.sampleRate * 5;
  const impulse = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = impulse.getChannelData(channel);
    for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3.2);
  }
  const convolver = context.createConvolver();
  convolver.buffer = impulse;
  return convolver;
}

export class Ambience {
  private readonly context = new AudioContext();
  private readonly master = this.context.createGain();
  private readonly dry = this.context.createGain();
  private readonly wet = this.context.createGain();
  private chord = 0;
  private timers: number[] = [];
  private stopTimer = 0;
  private isWanted = false;

  constructor() {
    const soften = this.context.createBiquadFilter();
    soften.type = 'lowpass';
    soften.frequency.value = 2400;
    const limiter = this.context.createDynamicsCompressor();
    const reverb = room(this.context);
    this.master.gain.value = 0;
    this.dry.gain.value = 0.5;
    this.wet.gain.value = 0.75;
    this.dry.connect(soften);
    this.wet.connect(reverb).connect(soften);
    soften.connect(limiter).connect(this.master).connect(this.context.destination);
    this.air();
  }

  /** Inside a click this always succeeds: browsers allow sound there. */
  async allow(): Promise<void> {
    await this.context.resume();
  }

  /** Asks the browser for sound. Without a click the request may stay open for ever, so the answer is read after a moment. */
  async isAllowed(): Promise<boolean> {
    await Promise.race([this.context.resume(), new Promise((resolve) => { window.setTimeout(resolve, 250); })]);
    return this.context.state === 'running';
  }

  async start(): Promise<void> {
    window.clearTimeout(this.stopTimer);
    this.isWanted = true;
    await this.context.resume();
    if (!this.isWanted) return;
    if (this.timers.length === 0) {
      this.playChord();
      this.timers.push(window.setInterval(() => this.playChord(), CHORD_SECONDS * 1000));
      this.nextBowl();
    }
    this.fadeTo(LEVEL, FADE_IN_SECONDS);
  }

  stop(): void {
    this.isWanted = false;
    this.fadeTo(0, FADE_OUT_SECONDS);
    window.clearTimeout(this.stopTimer);
    this.stopTimer = window.setTimeout(() => {
      this.timers.forEach((timer) => window.clearTimeout(timer));
      this.timers = [];
      void this.context.suspend();
    }, FADE_OUT_SECONDS * 1000 + 200);
  }

  dispose(): void {
    window.clearTimeout(this.stopTimer);
    this.timers.forEach((timer) => window.clearTimeout(timer));
    this.timers = [];
    void this.context.close();
  }

  private fadeTo(level: number, seconds: number): void {
    const { gain } = this.master;
    const now = this.context.currentTime;
    const current = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(current, now);
    // Squared steps: the ear hears loudness in ratios, so this starts from almost nothing.
    const steps = 24;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const eased = level > current ? t * t : 1 - (1 - t) * (1 - t);
      gain.linearRampToValueAtTime(current + (level - current) * eased, now + seconds * t);
    }
  }

  private playChord(): void {
    const notes = CHORDS[this.chord % CHORDS.length];
    this.chord += 1;
    const now = this.context.currentTime;
    const lasts = CHORD_SECONDS * 1.45;
    notes.forEach((frequency, index) => {
      [-4, 4].forEach((detune) => {
        const voice = this.context.createOscillator();
        voice.type = index < 2 ? 'sine' : 'triangle';
        voice.frequency.value = frequency;
        voice.detune.value = detune + between(-2, 2);
        const level = this.context.createGain();
        const peak = [0.2, 0.15, 0.05, 0.034, 0.026][index];
        const starts = now + index * 0.7;
        level.gain.setValueAtTime(0, starts);
        level.gain.linearRampToValueAtTime(peak, starts + lasts * 0.42);
        level.gain.linearRampToValueAtTime(0, now + lasts);
        const side = this.context.createStereoPanner();
        side.pan.value = detune > 0 ? 0.35 : -0.35;
        voice.connect(level).connect(side);
        side.connect(this.dry);
        side.connect(this.wet);
        voice.start(starts);
        voice.stop(now + lasts + 0.1);
      });
    });
  }

  private nextBowl(): void {
    const timer = window.setTimeout(() => {
      this.timers = this.timers.filter((other) => other !== timer);
      this.playBowl(BOWLS[Math.floor(Math.random() * BOWLS.length)]);
      this.nextBowl();
    }, between(5500, 12500));
    this.timers.push(timer);
  }

  private playBowl(frequency: number): void {
    const now = this.context.currentTime + 0.05;
    const side = this.context.createStereoPanner();
    side.pan.value = between(-0.6, 0.6);
    side.connect(this.wet);
    // The overtones of a small metal bowl, the high ones shorter.
    [[1, 0.085, 7], [2.71, 0.022, 4], [5.15, 0.006, 2.2]].forEach(([ratio, peak, seconds]) => {
      const tone = this.context.createOscillator();
      tone.frequency.value = frequency * ratio;
      const level = this.context.createGain();
      level.gain.setValueAtTime(0.0001, now);
      level.gain.exponentialRampToValueAtTime(peak, now + 0.06);
      level.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
      tone.connect(level).connect(side);
      tone.start(now);
      tone.stop(now + seconds + 0.1);
    });
  }

  /** Leaves in a light wind: soft noise that swells and fades. */
  private air(): void {
    const length = this.context.sampleRate * 4;
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const samples = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      last = last * 0.96 + (Math.random() * 2 - 1) * 0.04;
      samples[i] = last * 3;
    }
    const noise = this.context.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const band = this.context.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 620;
    band.Q.value = 0.6;
    const level = this.context.createGain();
    level.gain.value = 0.045;
    const swell = this.context.createOscillator();
    swell.frequency.value = 0.07;
    const depth = this.context.createGain();
    depth.gain.value = 0.03;
    swell.connect(depth).connect(level.gain);
    noise.connect(band).connect(level).connect(this.dry);
    noise.start();
    swell.start();
  }
}
