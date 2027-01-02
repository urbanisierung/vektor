import { describe, expect, it } from "vite-plus/test";
import { FLAT_TURNS, flatLoop, grindLoop, lockLoop, scrubLoop } from "./contact";
import { spool } from "./drive";
import { answer, REACH } from "./echo";
import { doppler, heard, layers, loudest, falloff, type Where } from "./mix";
import { engineLoop, gravelLoop, kerbLoop, squealLoop } from "./synth";
import { SINGLE_SEATER } from "./sheet";

const RATE = 16_000;

/** Strength of one frequency (Goertzel). */
function at(data: Float32Array, rate: number, hz: number): number {
  const k = 2 * Math.cos((2 * Math.PI * hz) / rate);
  let a = 0;
  let b = 0;
  for (const x of data) [a, b] = [x + k * a - b, a];
  return Math.sqrt(Math.max(0, a * a + b * b - k * a * b)) / data.length;
}

/** How much a signal jumps from sample to sample: its brightness and strength. */
const rough = (d: Float32Array): number =>
  d.reduce((s, x, i) => s + (x - (d[i - 1] ?? d.at(-1)!)) ** 2, 0);

/** The same without its strength: where the middle of its tones lies. */
const middle = (d: Float32Array): number => Math.sqrt(rough(d) / d.reduce((s, x) => s + x * x, 0));

describe("layers", () => {
  const anchors = SINGLE_SEATER.anchors;
  const weights = new Float32Array(anchors.length);

  it("blends the two loops around the revolutions, at equal power", () => {
    for (let rpm = 2000; rpm <= 13_000; rpm += 137) {
      layers(rpm, anchors, weights);
      const on = [...weights].filter((w) => w > 1e-6);
      expect(on.length).toBeLessThanOrEqual(2);
      expect(weights.reduce((s, w) => s + w * w, 0)).toBeCloseTo(1, 5);
    }
  });

  it("is one loop alone at its own revolutions", () => {
    layers(anchors[2]!, anchors, weights);
    expect(weights[2]).toBeCloseTo(1, 5);
  });
});

describe("hearing", () => {
  const here: Where = { x: 0, y: 0, z: 0, fx: 0, fz: -1 };
  const out = { level: 0, pan: 0, far: 0, pitch: 1 };

  it("puts what is on the right to the right and fades with distance", () => {
    heard(out, here, 10, 0, 0, 0, 0, 0);
    expect(out.pan).toBeGreaterThan(0.6);
    const near = out.level;
    heard(out, here, 200, 0, 0, 0, 0, 0);
    expect(out.level).toBeLessThan(near / 5);
    expect(falloff(0)).toBe(1);
  });

  it("rises when a car comes and falls when it leaves", () => {
    expect(doppler(60)).toBeGreaterThan(1.15);
    expect(doppler(-60)).toBeLessThan(0.87);
    expect(doppler(0)).toBe(1);
    // Never wild, whatever a car put somewhere else says.
    expect(doppler(5000)).toBeLessThan(2);
    heard(out, here, 0, 0, -50, 0, 0, 60);
    expect(out.pitch).toBeGreaterThan(1.1);
  });

  it("keeps a voice with its car and gives free ones to the loudest", () => {
    const level = Float32Array.of(0.1, 0.9, 0.5, 0.8, 0, 0.7);
    const voices = Int16Array.of(-1, -1, -1);
    loudest(level, level.length, -1, voices);
    expect([...voices].toSorted()).toEqual([1, 3, 5]);
    const before = [...voices];
    level[2] = 0.72; // hardly louder than 5: no change
    loudest(level, level.length, -1, voices);
    expect([...voices]).toEqual(before);
    level[0] = 1;
    loudest(level, level.length, 3, voices); // 3 is the own car now
    expect([...voices]).toContain(0);
    expect([...voices]).not.toContain(3);
  });
});

describe("loops", () => {
  it("engine fires three times a revolution", () => {
    const rpm = 9000;
    const loop = engineLoop(RATE, SINGLE_SEATER, rpm, 1);
    const firing = (rpm / 60) * SINGLE_SEATER.cylinders * 0.5;
    expect(at(loop, RATE, firing)).toBeGreaterThan(8 * at(loop, RATE, firing * 1.29));
  });

  it("is louder and brighter on load than off", () => {
    const on = engineLoop(RATE, SINGLE_SEATER, 9000, 1);
    const off = engineLoop(RATE, SINGLE_SEATER, 9000, 0);
    expect(rough(on)).toBeGreaterThan(rough(off) * 1.3);
  });

  it("every loop is finite, within full scale and without a step at the seam", () => {
    const all = [
      engineLoop(RATE, SINGLE_SEATER, 3600, 0),
      engineLoop(RATE, SINGLE_SEATER, 11_800, 1),
      squealLoop(RATE),
      gravelLoop(RATE),
      kerbLoop(RATE),
      scrubLoop(RATE),
      lockLoop(RATE),
      flatLoop(RATE),
      grindLoop(RATE),
    ];
    for (const loop of all) {
      let step = 0;
      let peak = 0;
      for (let i = 1; i < loop.length; i++)
        step = Math.max(step, Math.abs(loop[i]! - loop[i - 1]!));
      for (const x of loop) peak = Math.max(peak, Math.abs(x));
      expect(peak).toBeGreaterThan(0.3);
      expect(peak).toBeLessThanOrEqual(1);
      expect(Math.abs(loop[0]! - loop.at(-1)!)).toBeLessThanOrEqual(step);
    }
  });

  it("a scrubbing tyre growls, a sliding one sings, a locked one shrieks", () => {
    const [scrub, slide, lock] = [scrubLoop, squealLoop, lockLoop].map((of) => middle(of(32_000)));
    expect(slide).toBeGreaterThan(scrub! * 1.4);
    expect(lock).toBeGreaterThan(slide! * 1.3);
  });

  it("a flat side knocks once a turn", () => {
    const loop = flatLoop(RATE);
    const turn = RATE / FLAT_TURNS;
    const loud = (from: number, to: number): number =>
      loop.subarray(from, to).reduce((s, x) => s + x * x, 0) / (to - from);
    for (let k = 0; k < FLAT_TURNS; k++) {
      const start = Math.round(k * turn);
      expect(loud(start, start + turn / 4)).toBeGreaterThan(
        4 * loud(start + turn / 2, start + turn),
      );
    }
  });
});

describe("around the car", () => {
  it("a wall answers from close by only", () => {
    expect(answer(2)).toBeGreaterThan(4 * answer(14));
    expect(answer(REACH)).toBe(0);
    expect(answer(Infinity)).toBe(0);
  });

  it("a turbo is up in a second and never past its end", () => {
    let turbo = 0;
    for (let i = 0; i < 60; i++) turbo = spool(turbo, 1, 1.2, 1 / 60);
    expect(turbo).toBeGreaterThan(0.9);
    expect(turbo).toBeLessThan(1);
  });
});
