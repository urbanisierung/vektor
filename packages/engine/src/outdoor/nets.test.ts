import { expect, test } from "vite-plus/test";
import type { EngineContext, Stats } from "../api";
import { createNets, netCover } from "./nets";

const MESH = 0.12;
const CORD = 0.004;
const share = 1 - (1 - CORD / MESH) ** 2;

/** Mean over many places, as pixels of width `w` side by side. */
const mean = (w: number): number => {
  let sum = 0;
  for (let i = 0; i < 200; i++)
    for (let j = 0; j < 200; j++)
      sum += netCover((i / 200) * MESH, (j / 200) * MESH, MESH, CORD, w, w);
  return sum / 40000;
};

test("a pixel on a cord is full, between cords empty", () => {
  expect(netCover(0, MESH / 2, MESH, CORD, 0.0005, 0.0005)).toBeCloseTo(1, 5);
  expect(netCover(MESH / 2, 3 * MESH, MESH, CORD, 0.0005, 0.0005)).toBeCloseTo(1, 5);
  expect(netCover(MESH / 2, MESH / 2, MESH, CORD, 0.0005, 0.0005)).toBeCloseTo(0, 5);
  // Half a pixel on the cord's edge.
  expect(netCover(CORD / 2, MESH / 2, MESH, CORD, 0.001, 0.001)).toBeCloseTo(0.5, 3);
});

test("the mean opacity is the cord's share at every distance", () => {
  for (const w of [0.001, 0.01, 0.05, 0.3]) expect(mean(w)).toBeCloseTo(share, 2);
});

test("far away it is an even veil", () => {
  for (let i = 0; i < 50; i++)
    expect(netCover(i * 0.0137, i * 0.0291, MESH, CORD, 0.13, 0.4)).toBeCloseTo(share, 6);
});

test("nothing is created before the first net", () => {
  const device = new Proxy({}, { get: () => expect.unreachable("touched the device") });
  const nets = createNets({ device } as unknown as EngineContext, {} as Stats);
  nets.feature.passes.transparent!({} as never);
  nets.feature.destroy!();
});
