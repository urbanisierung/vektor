import { describe, expect, test } from "vite-plus/test";
import { SOUNDS } from "./names";
import { BEDS, SURFACES } from "./score";
import { bed, effect, footstep, MUSIC_SECONDS, music, siren } from "./synth";

const peak = (samples: Float32Array): number => {
  let most = 0;
  for (const s of samples) most = Math.max(most, Math.abs(s));
  return most;
};
const sound = (samples: Float32Array): void => {
  expect(samples.every(Number.isFinite)).toBe(true);
  expect(peak(samples)).toBeGreaterThan(0.02);
  expect(peak(samples)).toBeLessThan(0.98);
};

describe("synthesis", () => {
  test("every one-shot has a sound that starts and ends quietly", () => {
    for (const name of SOUNDS) {
      const { samples, rate } = effect(name);
      sound(samples);
      expect(samples.length / rate).toBeLessThan(7);
      expect(Math.abs(samples[0]!), name).toBeLessThan(0.05);
      expect(Math.abs(samples.at(-1)!), name).toBeLessThan(0.01);
    }
    expect(effect("victory").samples.length / effect("victory").rate).toBeCloseTo(6, 0);
  });

  test("every floor has four different steps", () => {
    for (const surface of SURFACES) {
      for (let i = 0; i < 4; i++) sound(footstep(surface, i).samples);
      expect(footstep(surface, 0).samples).not.toEqual(footstep(surface, 1).samples);
    }
  });

  test("every room loops without a click", () => {
    for (const name of BEDS) {
      const { samples } = bed(name);
      sound(samples);
      let step = 0;
      for (let i = 1; i < samples.length; i++)
        step = Math.max(step, Math.abs(samples[i]! - samples[i - 1]!));
      expect(Math.abs(samples[0]! - samples.at(-1)!), name).toBeLessThanOrEqual(step);
    }
  });

  test("the siren and the elevator", () => {
    sound(siren().samples);
    const { samples, rate } = music();
    sound(samples);
    expect(samples.length / rate).toBeCloseTo(MUSIC_SECONDS, 2);
  });
});
