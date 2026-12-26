/** Loops of one car made sample by sample. Everything allocates and is for making buffers only. */
import type { EngineSheet } from "./sheet";

export type Samples = Float32Array<ArrayBuffer>;
export type Dice = () => number;

export function random(seed: number): Dice {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Two-pole resonance around `hz`, `width` hertz wide. */
export function resonator(rate: number, hz: number, width: number): (x: number) => number {
  const r = Math.exp((-Math.PI * width) / rate);
  const a = 2 * r * Math.cos((2 * Math.PI * Math.min(hz, rate * 0.45)) / rate);
  const b = r * r;
  const g = (1 - r) * 2;
  let y1 = 0;
  let y2 = 0;
  return (x) => {
    const y = g * x + a * y1 - b * y2;
    y2 = y1;
    y1 = y;
    return y;
  };
}

export const onePole = (rate: number, hz: number): ((x: number) => number) => {
  const k = 1 - Math.exp((-2 * Math.PI * hz) / rate);
  let y = 0;
  return (x) => (y += k * (x - y));
};

/** Scales to the peak. */
export function peakAt(out: Samples, peak = 0.9): Samples {
  let max = 0;
  for (const x of out) max = Math.max(max, Math.abs(x));
  const k = max > 0 ? peak / max : 0;
  for (let i = 0; i < out.length; i++) out[i] = out[i]! * k;
  return out;
}

/** Runs `raw` through `filter` twice and keeps the second pass, so the loop has no seam. */
export function looped(raw: Samples, filter: (x: number) => number): Samples {
  const out = new Float32Array(raw.length);
  for (const x of raw) filter(x);
  for (let i = 0; i < raw.length; i++) out[i] = filter(raw[i]!);
  return out;
}

/** Noise that loops: its end fades into what follows its start. */
export function seamless(n: number, rate: number, make: () => number): Samples {
  const fade = Math.floor(rate / 8);
  const raw = new Float32Array(n + fade);
  for (let i = 0; i < raw.length; i++) raw[i] = make();
  const out = raw.slice(0, n);
  for (let i = 0; i < fade; i++) {
    const k = i / fade;
    out[i] = raw[i]! * Math.sqrt(k) + raw[n + i]! * Math.sqrt(1 - k);
  }
  return out;
}

/**
 * About a second of the engine at `rpm`, `load` 1 pulling and 0 dragging: one pressure pulse per
 * firing, uneven from cylinder to cylinder, through the pipes. Whole engine cycles, so it loops.
 */
export function engineLoop(rate: number, sheet: EngineSheet, rpm: number, load: number): Samples {
  const dice = random(Math.round(rpm) * 2 + load);
  const cycles = Math.max(1, Math.round(rpm / 120));
  // Four strokes: a cycle is two revolutions. The length is what holds whole cycles.
  const n = Math.round((cycles * 120 * rate) / rpm);
  const fires = cycles * sheet.cylinders;
  const gap = n / fires;
  const raw = new Float32Array(n);
  const hiss = onePole(rate, 2500 + 5000 * load);
  for (let f = 0; f < fires; f++) {
    const [loud, late] = sheet.uneven[f % sheet.uneven.length]!;
    const start = (f + late + (dice() - 0.5) * 0.02) * gap;
    const strength = loud * (1 + (dice() - 0.5) * (0.14 + 0.2 * (1 - load)));
    // The valve opens sharply on load and lazily off it; the pipe answers with suction.
    const rise = gap * (0.04 + 0.16 * (1 - load));
    const fall = gap * (0.18 + 0.12 * (1 - load));
    const from = Math.ceil(start);
    for (let i = from; i < from + gap * 1.6; i++) {
      const t = i - start;
      const pulse = t < rise ? t / rise : Math.exp(-(t - rise) / fall);
      const k = ((i % n) + n) % n;
      const grit = hiss(dice() * 2 - 1) * pulse * (0.5 * load + 0.25);
      raw[k] = raw[k]! + (pulse - 0.35 * Math.exp(-t / (fall * 3))) * strength + grit * strength;
    }
  }
  const bands = sheet.pipes.map(([hz, width, share], i) => ({
    band: resonator(rate, hz, width),
    share: share * (i < 2 ? 1 : 0.25 + 0.75 * load),
  }));
  const body = onePole(rate, 1400 + 5600 * load);
  const out = looped(raw, (x) => {
    let y = x * (0.25 + 0.2 * load);
    for (const { band, share } of bands) y += band(x) * share * 2.2;
    return body(y);
  });
  let mean = 0;
  for (const x of out) mean += x / n;
  for (let i = 0; i < n; i++) out[i] = out[i]! - mean;
  peakAt(out, 1);
  // Pressed against full scale it gets the rasp of a hard driven engine.
  const drive = 1.2 + 1.6 * load;
  for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i]! * drive);
  return peakAt(out, 0.7 + 0.25 * load);
}

/** A tyre that slides: a few resonances that wander, over rubber torn at random. */
export function squealLoop(rate: number): Samples {
  const dice = random(11);
  const n = rate * 2;
  const tones = [
    { band: resonator(rate, 780, 60), share: 1 },
    { band: resonator(rate, 1130, 90), share: 0.6 },
    { band: resonator(rate, 1720, 200), share: 0.35 },
  ];
  const slow = onePole(rate, 18);
  const raw = seamless(n, rate, () => {
    const wobble = 1 + slow(dice() - 0.5) * 9;
    let y = 0;
    const x = (dice() * 2 - 1) * wobble;
    for (const { band, share } of tones) y += band(x) * share;
    return y;
  });
  return peakAt(raw, 0.8);
}

/** Stones against the floor and in the wheel arches. */
export function gravelLoop(rate: number): Samples {
  const dice = random(23);
  const n = rate * 2;
  const out = new Float32Array(n);
  for (let stone = 0; stone < 520; stone++) {
    const at = Math.floor(dice() * n);
    const long = 30 + dice() * 260;
    const loud = dice() ** 3 + 0.05;
    const dull = onePole(rate, 500 + dice() * 4500);
    for (let i = 0; i < long * 4; i++) {
      const k = (at + i) % n;
      out[k] = out[k]! + dull(dice() * 2 - 1) * loud * Math.exp(-i / long);
    }
  }
  return peakAt(out, 0.85);
}

/** Ribs of a kerb, `KERB_RIBS` a second at playback speed 1. */
export const KERB_RIBS = 30;
export function kerbLoop(rate: number): Samples {
  const dice = random(31);
  const n = rate;
  const raw = new Float32Array(n);
  for (let rib = 0; rib < KERB_RIBS; rib++) {
    const at = Math.round((rib * n) / KERB_RIBS);
    const loud = 0.8 + 0.2 * dice();
    let phase = 0;
    for (let i = 0; i < n / KERB_RIBS; i++) {
      phase += (90 + 110 * Math.exp(-i / (0.004 * rate))) / rate;
      const hit = Math.sin(2 * Math.PI * phase) * Math.exp(-i / (0.008 * rate));
      const click = (dice() * 2 - 1) * Math.exp(-i / (0.0012 * rate)) * 0.5;
      raw[(at + i) % n] = (hit + click) * loud * Math.min(1, i / (0.001 * rate));
    }
  }
  return peakAt(raw, 0.9);
}
