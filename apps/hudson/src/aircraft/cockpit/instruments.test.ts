import { describe, expect, it } from "vite-plus/test";
import { altimeterHands, compassStep, lagged, needleAngle, SCALES, STANDARD_RATE } from "./scales";

const DEG = 180 / Math.PI;

describe("needle angles, degrees clockwise from twelve", () => {
  it.each([
    ["airspeed", 0, 0],
    ["airspeed", 40, 30],
    ["airspeed", 200, 320],
    ["vsi", 0, 270],
    ["vsi", 2000, 440],
    ["vsi", -2000, 100],
    ["turn", 0, 0],
    ["turn", STANDARD_RATE, 20],
    ["rpm", 0, 225],
    ["rpm", 3500, 495],
    ["oilTemperature", 80, 12],
    ["oilPressure", 4, 0],
    ["fuel", 0, -60],
    ["fuel", 1, 60],
    ["amps", 0, 0],
    ["hours", 3, 90],
    ["minutes", 45, 270],
  ] as const)("%s at %d", (scale, value, degrees) => {
    expect(needleAngle(SCALES[scale], value) * DEG).toBeCloseTo(degrees, 4);
  });

  it("stops at the pegs", () => {
    expect(needleAngle(SCALES.airspeed, 900) * DEG).toBeCloseTo(320, 4);
    expect(needleAngle(SCALES.vsi, -9000) * DEG).toBeCloseTo(100, 4);
  });
});

describe("altimeter", () => {
  it("turns its three hands once per 1000, 10000 and 100000 feet", () => {
    const out = new Float64Array(3);
    altimeterHands(out, 2500);
    expect([...out].map((a) => ((a * DEG) % 360).toFixed(2))).toEqual(["180.00", "90.00", "9.00"]);
  });
});

describe("lag", () => {
  it("closes on the target and never passes it", () => {
    let shown = 0;
    for (let i = 0; i < 60; i++) shown = lagged(shown, 10, 0.2, 1 / 60);
    expect(shown).toBeGreaterThan(9.8);
    expect(shown).toBeLessThanOrEqual(10);
  });
});

/** The card, turning from `from` towards `to` for some seconds. */
const run = (from: number, to: number, seconds: number, state = new Float64Array([from, 0])) => {
  let most = -Infinity;
  for (let i = 0; i < seconds * 60; i++) {
    compassStep(state, to, 1 / 60);
    most = Math.max(most, state[0]!);
  }
  return { at: state[0]!, most };
};

describe("compass card", () => {
  it("lags, swings past and settles", () => {
    expect(run(0, 1, 0.2).at).toBeLessThan(0.5);
    const { at, most } = run(0, 1, 12);
    expect(most).toBeGreaterThan(1.02);
    expect(at).toBeCloseTo(1, 2);
  });

  it("goes the short way over north", () => {
    const { at } = run(6.2, 0.1, 12);
    expect(Math.cos(at - 0.1)).toBeCloseTo(1, 3);
    expect(at).toBeGreaterThan(6.2);
  });

  it("stays finite after a long frame", () => {
    const state = new Float64Array([0, 0]);
    compassStep(state, 2, 3);
    expect(Math.abs(state[0]!)).toBeLessThan(4);
  });
});
