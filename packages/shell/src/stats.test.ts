import type { Stats } from "@vektor/engine";
import { expect, test } from "vite-plus/test";
import { createStats, type Line } from "./stats";

function setup() {
  let shown: readonly Line[] = [];
  let refreshes = 0;
  const stats = createStats((lines) => {
    shown = lines;
    refreshes++;
  });
  const engine: Stats = {
    drawCalls: 10,
    culled: 4,
    rooms: 0,
    lamps: 0,
    triangles: 0,
    gpu: new Map(),
    gpuFrame: new Map(),
    gpuFrames: 0,
    gpuSpan: 0,
  };
  let now = 1000;
  stats.frame(now, 0, engine, 1); // starts the clock
  const frame = (main = 1, scale = 1): void => stats.frame((now += 100), main, engine, scale);
  const text = (start: string): string => shown.find((l) => l.text.startsWith(start))?.text ?? "";
  const over = (): string[] => shown.filter((l) => l.over).map((l) => l.text.split(/ {2,}/)[0]!);
  return { stats, engine, frame, text, over, refreshes: () => refreshes };
}

test("refreshes twice a second from averages and peaks since the last one", () => {
  const h = setup();
  for (let i = 0; i < 4; i++) {
    h.stats.ticks(i === 2 ? 1.4 : 0.2);
    h.stats.packet(0.25);
    h.stats.packet(i === 1 ? 1.25 : 0.25);
    h.frame();
  }
  expect(h.refreshes()).toBe(0);
  h.engine.drawCalls = 20;
  h.stats.ticks(0.5);
  h.frame(1, 0.85);
  expect(h.refreshes()).toBe(1);
  expect(h.text("fps")).toMatch(/fps +10$/);
  expect(h.text("sim ticks")).toContain("0.50 ms, peak 1.40");
  expect(h.text("packets")).toContain("0.60 ms, peak 1.50");
  // Packets are main thread work too.
  expect(h.text("main")).toContain("1.60 / 2.0 ms");
  expect(h.text("draw calls")).toMatch(/12$/);
  expect(h.text("culled")).toMatch(/4$/);
  expect(h.text("render scale")).toContain("0.85");

  for (let i = 0; i < 5; i++) h.frame(3);
  expect(h.text("sim ticks")).toContain("0.00 ms, peak 0.00");
  expect(h.over()).toContain("main");
});

test("GPU passes are summed into budget groups, red when over", () => {
  const h = setup();
  for (const [label, ms] of [
    ["shadow", 1],
    ["shadowmap", 0.5],
    ["cull", 0.1],
    ["pyramid late", 0.1],
    ["prepass", 0.2],
    ["occlusion", 0.5],
    ["opaque", 1],
    ["fog composite", 0.1],
    ["skid marks", 0.1],
    ["taa", 0.4],
    ["probe face 3", 0.3],
  ] as const)
    h.engine.gpu.set(label, ms);
  for (let i = 0; i < 5; i++) h.frame();
  expect(h.text("gpu shadow")).toContain("1.50 / 1.2");
  expect(h.text("gpu prepass")).toContain("0.40 / 0.6");
  expect(h.text("gpu screen")).toContain("0.50 / 2.0");
  expect(h.text("gpu opaque")).toContain("1.00 / 2.2");
  expect(h.text("gpu fog")).toContain("0.10 / 0.6");
  expect(h.text("gpu particles")).toContain("0.10 / 0.7");
  expect(h.text("gpu post")).toContain("0.40 / 1.0");
  expect(h.text("gpu other")).toContain("0.30");
  expect(h.text("gpu total")).toContain("4.30 / 8.3");
  expect(h.over()).toEqual(["gpu shadow"]);
});

test("shows a decimal below 10 fps", () => {
  const h = setup();
  h.stats.frame(3500, 1, h.engine, 1);
  expect(h.text("fps")).toMatch(/fps +0\.4$/);
});

test("says so when there is no GPU timing", () => {
  const h = setup();
  for (let i = 0; i < 5; i++) h.frame();
  expect(h.text("GPU timing")).toBe("GPU timing not available in this browser");
  expect(h.text("gpu ")).toBe("");
});
