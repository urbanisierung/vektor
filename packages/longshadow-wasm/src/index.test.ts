import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { loadSim } from "@vektor/shell";
import { expect, test, vi } from "vite-plus/test";
import {
  CommandKind,
  Flag,
  flag,
  Hero,
  Hour,
  LAYOUT,
  LIGHT_AT,
  MOVES,
  openValley,
  PartKind,
  Place,
  STREAM_STRIDE,
  stands,
  World,
} from "./index";

// Every test shapes the whole valley, beside the Rust tests in CI.
vi.setConfig({ testTimeout: 30_000 });

const file = (path: string) => new URL(path, import.meta.url);
const load = async () => loadSim(await readFile(file("../dist/sim.wasm")), LAYOUT);

test("the valley can be read, and its memory stays where it is", async () => {
  const sim = await load();
  const valley = openValley(sim);
  expect(valley.heights.length).toBe(1025 * 1025);
  expect(valley.plants.length).toBeGreaterThan(6 * 5000);
  expect(valley.heights.every(Number.isFinite)).toBe(true);
  sim.solo(0, 1, Place.needle, 1);
  for (let i = 0; i < 120; i++) sim.step();
  sim.view(1);
  expect(sim.floats.length).toBe(LAYOUT.floats);
  const [x, y, z] = sim.floats.subarray(Hero.pos, Hero.pos + 3) as unknown as [
    number,
    number,
    number,
  ];
  expect(valley.ray(x, y + 20, z, 0, -1, 0, 50)).toBeCloseTo(20, 0);
});

test("commands turn the light and set flags, a save keeps them", async () => {
  const sim = await load();
  const valley = openValley(sim);
  valley.command(CommandKind.setFlag, Flag.HOURS + Hour.noon);
  valley.command(CommandKind.turnTo, Hour.noon);
  for (let i = 0; i < 200; i++) sim.step();
  sim.view(1);
  expect(sim.words[World.to]).toBe(Hour.noon);
  expect(sim.floats[LIGHT_AT + 1]).toBeGreaterThan(0.7);
  const save = valley.save();
  sim.solo(0, 1, 0, 1);
  sim.view(1);
  expect(flag(sim, Flag.HOURS + Hour.noon)).toBe(false);
  expect(valley.restore(save)).toBe(true);
  sim.view(1);
  expect(flag(sim, Flag.HOURS + Hour.noon)).toBe(true);
  expect(valley.restore(save.subarray(0, 9))).toBe(false);
});

test("both sides know the same flags", async () => {
  const rust = await readFile(file("../../../crates/longshadow/src/flags.rs"), "utf8");
  const found = [...rust.matchAll(/pub const (\w+): u16 = (\d+);/g)].map((m) => [
    m[1],
    Number(m[2]),
  ]);
  expect(Object.fromEntries(found)).toEqual(Flag);
});

test("all streams stand at midnight", async () => {
  const sim = await load();
  const valley = openValley(sim);
  const parts = new Set<number>();
  for (let i = STREAM_STRIDE - 1; i < valley.streams.length; i += STREAM_STRIDE)
    parts.add(valley.streams[i]!);
  const standing = () => [...parts].filter((part) => stands(sim, part)).length;
  sim.solo(0, 1, Place.needle, 1);
  sim.step();
  sim.view(1);
  expect(standing()).toBeGreaterThan(0);
  expect(standing()).toBeLessThan(parts.size / 2);
  valley.command(CommandKind.setFlag, Flag.HOURS + Hour.midnight);
  valley.command(CommandKind.turnTo, Hour.midnight);
  for (let i = 0; i < 500; i++) sim.step();
  sim.view(1);
  expect(standing()).toBe(parts.size);
});

test("both sides know the same parts", async () => {
  const rust = await readFile(file("../../../crates/longshadow/src/places/kit.rs"), "utf8");
  const found = [...rust.matchAll(/pub const (\w+): u8 = (\d+);/g)].map((m) => [
    m[1]!.toLowerCase(),
    Number(m[2]),
  ]);
  expect(PartKind).toMatchObject(Object.fromEntries(found));
});

test("both sides know the same moves", async () => {
  const rust = await readFile(file("../../../crates/longshadow/src/foes/kinds.rs"), "utf8");
  const table = rust.slice(rust.indexOf("pub const MOVES"));
  const found = [...table.matchAll(/act\(\s*\[(\d+), (\d+), (\d+)\]/g)].map((m) =>
    m.slice(1).map(Number),
  );
  const names = [...rust.matchAll(/pub const (\w+): u8 = \d+;/g)].map((m) => m[1]!.toLowerCase());
  expect(Object.fromEntries(names.map((name, i) => [name, found[i]]))).toEqual(MOVES);
});

test("the browser computes the same bits as native code", async () => {
  const soak = file("../../../target/release/examples/longshadow_soak");
  const native = execFileSync(fileURLToPath(soak), ["1800"], { encoding: "utf8" });
  expect((await load()).soakHash(1800)).toBe(Number(native));
});
