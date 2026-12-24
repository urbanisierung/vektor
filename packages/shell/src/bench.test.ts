import type { Stats } from "@vektor/engine";
import { describe, expect, test } from "vite-plus/test";
import {
  createRecorder,
  flightAt,
  lookAround,
  phoneReport,
  type Point,
  poseAt,
  report,
  summary,
} from "./bench";

const POINTS: readonly Point[] = [
  { name: "Harbour", eye: [0, 100, 0], at: [0, 100, 10] },
  { name: "Town", eye: [10, 100, 0], at: [10, 100, 10] },
  { name: "Park", eye: [20, 100, 10], at: [20, 90, 20] },
  { name: "", eye: [30, 200, 30], at: [30, 90, 40] },
];

describe("the flight", () => {
  test("warms up on the first point, then gives each leg its share", () => {
    expect(flightAt(0, 30, 3, 3)).toEqual({ leg: -1, t: 0 });
    expect(flightAt(3, 30, 3, 3)).toEqual({ leg: 0, t: 0 });
    expect(flightAt(18, 30, 3, 3)).toEqual({ leg: 1, t: 0.5 });
    expect(flightAt(33, 30, 3, 3)).toEqual({ leg: 3, t: 1 });
  });

  test("goes through every point without a jump or a kink", () => {
    const eye = new Float32Array(3);
    const at = new Float32Array(3);
    for (let leg = 0; leg < 3; leg++) {
      poseAt(POINTS, leg, 0, eye, at);
      expect([...eye]).toEqual([...POINTS[leg]!.eye]);
      expect([...at]).toEqual([...POINTS[leg]!.at]);
      poseAt(POINTS, leg, 1, eye, at);
      expect([...eye]).toEqual([...POINTS[leg + 1]!.eye]);
    }
    const speed = (leg: number, a: number, b: number): number => {
      poseAt(POINTS, leg, a, eye, at);
      const x = eye[0]!;
      poseAt(POINTS, leg, b, eye, at);
      return (eye[0]! - x) / (b - a);
    };
    expect(speed(0, 0.99, 1)).toBeCloseTo(speed(1, 0, 0.01), 0);
  });
  test("a leg with its own end goes straight there", () => {
    const eye = new Float32Array(3);
    const at = new Float32Array(3);
    const cut: Point = { ...POINTS[0]!, to: { eye: [0, 50, 4], at: [2, 100, 10] } };
    poseAt([cut, ...POINTS.slice(1)], 0, 0.5, eye, at);
    expect([...eye, ...at]).toEqual([0, 75, 2, 1, 100, 10]);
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
  for (let leg = 0; leg < 3; leg++)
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
  title: "Hudson",
  legs: ["Harbour", "Town", "Park"],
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
    expect(data.interval.length).toBe(6);
    expect(data.gpuSpan.length).toBe(3);
    expect(data.passes.get("opaque")!.length).toBe(3);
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
    expect(text).toMatch(/^Hudson speed test 2026-12-23T12:00:00.000Z\n/);
    expect(text).toContain("2560x1440");
    for (const row of ["frame interval", "main thread", "sim ticks", "first to last", "sum of"])
      expect(text).toContain(row);
    expect(text.indexOf("\nshadow ")).toBeLessThan(text.indexOf("\nopaque "));
    expect(text).toMatch(/Harbour +7\.03 +7\.03 +16\.70 +1\.50 +250 +30/);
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
    expect(text).toMatch(/Harbour +16\.70 +16\.70 +1\.50 +250 +30/);
  });

  test("warns of a hidden window and of rounded timestamps", () => {
    const text = report({ ...info, hidden: true }, record(true, 0.3).data());
    expect(text).toContain("The window was in the background for a while: please run it again.");
    expect(text).toContain("chrome://flags/#enable-webgpu-developer-features");
  });
});

describe("the phone's report", () => {
  const phone = {
    ...info,
    tier: "phone",
    memory: { now: 201.4e6, peak: 260e6 },
    features: ["shader-f16", "timestamp-query", "texture-compression-astc"],
    limits: {
      maxStorageBufferBindingSize: 2 ** 27,
      maxBufferSize: 2 ** 28,
      maxTextureDimension2D: 8192,
    },
  };

  test("fits a small screen and has what matters", () => {
    const text = phoneReport(phone, record().data());
    for (const line of text.split("\n")) expect(line.length).toBeLessThanOrEqual(46);
    expect(text).toContain("GPU memory 201 MB, at most 260 MB");
    expect(text).toMatch(/frame +16\.7 +16\.7 +16\.7/);
    expect(text).toContain("0.0 % of");
    expect(text).toMatch(/Harbour +16\.7 +7\.0 +250 +30/);
    expect(text).toContain("binding 134 MB, buffer 268 MB");
    expect(text).toContain("timestamp-query");
  });

  test("without GPU times it says nothing of the GPU's", () => {
    const text = phoneReport(phone, record(false).data());
    expect(text).not.toContain("Slowest");
    expect(text).toMatch(/Harbour +16\.7 +250 +30/);
  });
});

test("looks around from where it stands", () => {
  const [eye, at] = [new Float32Array(3), new Float32Array(3)];
  const point = { name: "a", eye: [1, 2, 3], at: [1, 2, -7] } as const;
  lookAround(point, 0.5, eye, at);
  expect([...at]).toEqual([1, 2, -7]);
  lookAround(point, 1, eye, at);
  expect([...eye]).toEqual([1, 2, 3]);
  expect(at[0]).toBeGreaterThan(3);
});
