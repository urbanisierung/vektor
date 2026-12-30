/** All sound is made here: struck glass in one scale, so that any way through a case is a tune. */
const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];

export class Sound {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private hall!: ConvolverNode;
  private dust?: AudioBuffer;
  muted: boolean;

  constructor(muted: boolean) {
    this.muted = muted;
  }

  /** Browsers allow sound only after a touch: called from one. */
  wake(): void {
    if (this.ctx) {
      if (this.ctx.state !== "running") void this.ctx.resume();
      return;
    }
    if (!("AudioContext" in globalThis)) return;
    const ctx = (this.ctx = new AudioContext());
    this.out = ctx.createGain();
    this.out.gain.value = this.muted ? 0 : 0.5;
    this.out.connect(ctx.destination);
    this.hall = ctx.createConvolver();
    const length = ctx.sampleRate * 3.2;
    const echo = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let side = 0; side < 2; side++) {
      const data = echo.getChannelData(side);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3.4;
    }
    this.hall.buffer = echo;
    const wet = ctx.createGain();
    wet.gain.value = 0.34;
    this.hall.connect(wet).connect(this.out);
    this.hum();
  }

  mute(on: boolean): void {
    this.muted = on;
    if (this.ctx) this.out.gain.setTargetAtTime(on ? 0 : 0.5, this.ctx.currentTime, 0.05);
  }

  /** Water and wind far away: low notes that drift against each other. */
  private hum(): void {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(0.03, ctx.currentTime + 6);
    const filter = ctx.createBiquadFilter();
    filter.frequency.value = 320;
    filter.connect(gain).connect(this.out);
    gain.connect(this.hall);
    for (const f of [73.4, 73.9, 110.2, 146.5]) {
      const o = ctx.createOscillator();
      o.type = "triangle";
      o.frequency.value = f;
      o.connect(filter);
      o.start();
    }
  }

  private strike(note: number, volume = 0.2, length = 1.6, delay = 0, bright = 1): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const f = 220 * 2 ** (note / 12);
    for (const [ratio, amount] of [
      [1, 1],
      [2.76, 0.28 * bright],
      [5.4, 0.1 * bright],
    ] as const) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f * ratio;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(volume * amount, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + length / ratio ** 0.5);
      o.connect(g);
      g.connect(this.out);
      g.connect(this.hall);
      o.start(t);
      o.stop(t + length);
    }
  }

  private slide(from: number, to: number, length: number, volume: number): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g).connect(this.out);
    g.connect(this.hall);
    o.start(t);
    o.stop(t + length);
  }

  /** Something soft on stone. */
  private thud(volume: number, tone: number): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    this.dust ??= (() => {
      const b = ctx.createBuffer(1, ctx.sampleRate * 0.09, ctx.sampleRate);
      const data = b.getChannelData(0);
      for (let i = 0; i < data.length; i++)
        data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
      return b;
    })();
    const s = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    s.buffer = this.dust;
    f.frequency.value = tone * (0.8 + Math.random() * 0.4);
    g.gain.setValueAtTime(volume, t);
    s.connect(f).connect(g).connect(this.out);
    s.start(t);
  }

  /** `height`: 0 at the top of the picture, 1 at its foot. Lower places sound lower. */
  play(name: string, height = 0.5): void {
    if (!this.ctx || this.muted) return;
    const step = Math.round((1 - height) * (SCALE.length - 1));
    const note = (n: number): number => SCALE[Math.max(0, Math.min(SCALE.length - 1, n))]!;
    switch (name) {
      case "arrive":
        return this.strike(note(step), 0.17);
      case "gain":
        [0, 2, 4].forEach((n, i) => this.strike(note(step + n) + 12, 0.1, 1.3, i * 0.07));
        return;
      case "lose":
        return this.slide(330, 110, 0.5, 0.1);
      case "bell":
        for (let i = 0; i < 3; i++) this.strike(24, 0.16, 2.4, i * 0.16, 2);
        return;
      case "message":
        return this.slide(300, 1200, 0.5, 0.06);
      case "snatch":
        return this.slide(700, 70, 0.6, 0.2);
      case "split":
        this.strike(12, 0.16, 2.6);
        return this.strike(19, 0.16, 2.6, 0.12);
      case "join":
        this.strike(19, 0.16, 2.2);
        return this.strike(12, 0.2, 3, 0.12);
      case "wrong":
        [7, 6, 3, 0].forEach((n, i) => this.strike(n, 0.13, 1.6, i * 0.2, 0.3));
        return;
      case "closed":
        [0, 7, 12, 15, 19, 24, 27, 31].forEach((n, i) => this.strike(n, 0.15, 3.4, i * 0.11));
        return;
      case "flip":
        return this.slide(180, 520, 0.35, 0.05);
      case "tie":
        this.strike(0, 0.12, 0.3, 0, 3);
        return this.strike(12, 0.1, 0.9, 0.07);
      case "step":
        return this.thud(0.035, 900);
      case "hop":
        return this.slide(260, 520, 0.16, 0.05);
      case "no":
        return this.strike(-12, 0.16, 0.25, 0, 0.2);
    }
  }
}
