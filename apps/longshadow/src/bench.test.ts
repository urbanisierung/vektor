import type { Stats } from "@vektor/engine";
import { Hour, LAYOUT, openValley, Place, PLANT_STRIDE } from "@vektor/longshadow-wasm";
import wasm from "@vektor/longshadow-wasm/sim.wasm?url&inline";
import { loadSim } from "@vektor/shell";
import { describe, expect, test } from "vite-plus/test";
import { createRecorder, flightAt, LEGS, poseAt, report, summary } from "./bench";

describe("the flight", () => {
  test("eight legs see every place and every hour, and the first one turns the light", () => {
    expect(LEGS.map((l) => l.place).toSorted()).toEqual(Object.values(Place).toSorted());
    expect(new Set(LEGS.map((l) => l.hour))).toEqual(new Set(Object.values(Hour)));
    expect(LEGS[0]!.hour).not.toBe(Hour.held);
  });

  test("warms up on the first leg, then gives each leg its share", () => {
    expect(flightAt(0, 40)).toEqual({ leg: -1, t: 0 });
    expect(flightAt(2.9, 40).leg).toBe(-1);
    expect(flightAt(3, 40)).toEqual({ leg: 0, t: 0 });
    expect(flightAt(3 + 12.5, 40)).toEqual({ leg: 2, t: 0.5 });
    expect(flightAt(42.9, 40).leg).toBe(7);
    expect(flightAt(43, 40)).toEqual({ leg: 8, t: 1 });
    // A shorter flight has a shorter warm-up.
    expect(flightAt(1.2, 16)).toEqual({ leg: 0, t: 0 });
  });

  test("eases from one pose to the other", () => {
    const eye = new Float32Array(3);
    const at = new Float32Array(3);
    const leg = LEGS[0]!;
    poseAt(leg, 0, eye, at);
    expect([...eye]).toEqual([...leg.from.eye]);
    poseAt(leg, 1, eye, at);
    expect([...at]).toEqual([...leg.to.at]);
    poseAt(leg, 0.1, eye, at);
    const moved = (eye[0]! - leg.from.eye[0]) / (leg.to.eye[0] - leg.from.eye[0]);
    expect(moved).toBeGreaterThan(0);
    expect(moved).toBeLessThan(0.1);
  });

  test("the camera stays above the ground and out of the plants", async () => {
    const valley = openValley(await loadSim(fetch(wasm), LAYOUT));
    const { side, spacing, heights, plants } = valley;
    const ground = (x: number, z: number): number => {
      const gx = x / spacing + (side - 1) / 2;
      const gz = z / spacing + (side - 1) / 2;
      const [i, j] = [Math.floor(gx), Math.floor(gz)];
      const h = (a: number, b: number) => heights[b * side + a]!;
      return Math.max(h(i, j), h(i + 1, j), h(i, j + 1), h(i + 1, j + 1));
    };
    const eye = new Float32Array(3);
    const at = new Float32Array(3);
    const bad: string[] = [];
    for (const leg of LEGS)
      for (let k = 0; k <= 40; k++) {
        poseAt(leg, k / 40, eye, at);
        const [x, y, z] = eye as unknown as [number, number, number];
        if (y < ground(x, z) + 3) bad.push(`${leg.name} ${k}: ${y - ground(x, z)} m up`);
        for (let p = 0; p < plants.length; p += PLANT_STRIDE) {
          const scale = plants[p + 5]!;
          const near = Math.hypot(plants[p + 1]! - x, plants[p + 3]! - z) < 4.5 * scale;
          if (near && y < plants[p + 2]! + 15 * scale) bad.push(`${leg.name} ${k}: in a plant`);
        }
      }
    expect(bad).toEqual([]);
  });
});

const stats = (): Stats => ({
  drawCalls: 30,
  culled: 0,
  rooms: 0,
  lamps: 0,
  triangles: 250_000,
  gpu: new Map(),
  gpuFrame: new Map(),
  gpuFrames: 0,
  gpuSpan: 0,
});

/** Two frames per leg, the GPU's answer for every other one. */
function record(timed = true, ms = 2.345) {
  const recorder = createRecorder(64);
  const s = stats();
  for (let leg = 0; leg < 8; leg++)
    for (let i = 0; i < 2; i++) {
      recorder.ticks(0.25);
      if (timed && i === 0) {
        s.gpuFrames++;
        s.gpuSpan = 3 * ms;
        s.gpuFrame.set("opaque", ms);
        s.gpuFrame.set("shadow", 2 * ms);
      }
      recorder.frame(leg, 16.7, 1.5, s);
    }
  return recorder;
}

const info = {
  date: "2026-12-23T12:00:00.000Z",
  gpu: "ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Ti SUPER Direct3D11 vs_5_0 ps_5_0, D3D11)",
  browser: "Chrome/141 (Windows NT 10.0)",
  tier: "high",
  width: 2560,
  height: 1440,
  scale: 1,
  dpr: 1.5,
  hidden: false,
};

describe("the recorder", () => {
  test("takes a GPU sample only when a new frame has been read back", () => {
    const data = record().data();
    expect(data.interval.length).toBe(16);
    expect(data.gpuSpan.length).toBe(8);
    expect(data.passes.get("opaque")!.length).toBe(8);
    expect(data.gpuSum[0]).toBeCloseTo(3 * 2.345);
    expect(data.ticks[0]).toBeCloseTo(0.25);
  });

  test("leaves the warm-up out, its ticks too", () => {
    const recorder = createRecorder(8);
    recorder.ticks(9);
    recorder.frame(-1, 100, 50, stats());
    recorder.frame(0, 16, 1, stats());
    expect([...recorder.data().interval]).toEqual([16]);
    expect([...recorder.data().ticks]).toEqual([0]);
  });
});

describe("the report", () => {
  test("mean, median, 95 % and worst", () => {
    const values = Float32Array.from({ length: 100 }, (_, i) => 100 - i);
    expect(summary(values)).toEqual({ mean: 50.5, median: 51, p95: 96, worst: 100 });
  });

  test("has both tables, fits 78 columns and lists passes by their mean", () => {
    const text = report(info, record().data());
    for (const line of text.split("\n")) expect(line.length).toBeLessThanOrEqual(78);
    expect(text).toMatch(/^Longshadow speed test 2026-12-23T12:00:00.000Z\n/);
    expect(text).toContain("2560x1440");
    for (const row of ["frame interval", "main thread", "sim ticks", "first to last", "sum of"])
      expect(text).toContain(row);
    expect(text.indexOf("\nshadow ")).toBeLessThan(text.indexOf("\nopaque "));
    expect(text).toMatch(/Haverley +six +7\.03 +7\.03 +16\.70 +1\.50 +250 +30/);
    expect(text).not.toContain("background");
    expect(text).not.toContain("rounds");
  });

  test("wraps a long GPU name instead of cutting it", () => {
    const text = report({ ...info, gpu: `${"x".repeat(90)} D3D11` }, record().data());
    expect(text).toMatch(/x\n +x+ D3D11\n/);
  });

  test("without GPU timing it says so and keeps the frame times", () => {
    const text = report(info, record(false).data());
    expect(text).toContain("No GPU timing");
    expect(text).not.toContain("GPU, sum");
    expect(text).not.toContain("opaque");
    expect(text).toMatch(/Haverley +six +16\.70 +16\.70 +1\.50 +250 +30/);
  });

  test("warns of a hidden window and of rounded timestamps", () => {
    const text = report({ ...info, hidden: true }, record(true, 0.3).data());
    expect(text).toContain("The window was in the background for a while: please run it again.");
    expect(text).toContain("chrome://flags/#enable-webgpu-developer-features");
  });
});
