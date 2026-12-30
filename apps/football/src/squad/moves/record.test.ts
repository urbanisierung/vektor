import { expect, test } from "vite-plus/test";
import { flight, S, stride, STRIDE_WIDTH } from "./record";
import { MANNERS } from "./recorded";

const nobody = MANNERS.map(() => 0);
const at = (speed: number, phase: number, manner = nobody) => {
  const [out, mean] = [new Float32Array(STRIDE_WIDTH), new Float32Array(STRIDE_WIDTH)];
  stride(out, mean, speed, phase, manner, 1);
  return { out, mean };
};

const reach = (speed: number) => Math.hypot(...at(speed, 0).mean.slice(S.wrist, S.wrist + 3));

test("a stride closes, and goes on without a jump through all speeds", () => {
  for (let speed = 0.5; speed < 9; speed += 0.5) {
    expect([...at(speed, 1).out]).toEqual([...at(speed, 0).out]);
    for (let phase = 0; phase < 1; phase += 0.01) {
      const [a, b] = [at(speed, phase), at(speed + 0.01, phase + 0.01)];
      for (let c = 0; c < STRIDE_WIDTH; c++) {
        expect(Math.abs(b.out[c]! + b.mean[c]! - a.out[c]! - a.mean[c]!)).toBeLessThan(0.1);
      }
    }
  }
});

test("a runner bends the arms, a walker lets them hang", () => {
  expect(reach(4)).toBeLessThan(reach(1.2) - 0.05);
});

test("everybody runs in a manner of their own", () => {
  const own = MANNERS.map((_, i) => (i ? -0.6 : 0.8));
  expect([...at(4, 0.3, own).out]).not.toEqual([...at(4, 0.3).out]);
});

test("a foot leaves where it stood and lands where it is wanted", () => {
  const out = new Float32Array(3);
  for (const speed of [1.2, 2.5, 4.2]) {
    flight(out, speed, 0);
    expect(out[0]).toBeCloseTo(0, 1);
    flight(out, speed, 1);
    expect(out[0]).toBeCloseTo(1, 1);
    flight(out, speed, 0.5);
    expect(out[0]).toBeGreaterThan(0.2);
    expect(out[0]).toBeLessThan(0.8);
  }
});
