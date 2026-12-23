import { readFile } from "node:fs/promises";
import { expect, test } from "vite-plus/test";
import {
  Box,
  BoxKind,
  BOX_STRIDE,
  Button,
  loadSim,
  MAX_CARS,
  packInput,
  Match,
  MAX_PACKET,
  PARTS,
  Phase,
  Rejected,
  Tel,
} from "./index";

const load = async () => loadSim(await readFile(new URL("../dist/sim.wasm", import.meta.url)));

test("packInput matches the Rust bit layout", () => {
  expect(packInput(-1, 1, 0, Button.handbrake)).toBe(0x01_00_ff_81);
});

test("throttle moves the local car, seen through the memory views", async () => {
  const sim = await load();
  sim.view(1);
  const z = sim.transforms[14] ?? 0;
  sim.setInput(packInput(0, 1, 0, 0));
  for (let i = 0; i < 600; i++) sim.step();
  sim.view(1);
  expect(sim.transforms.byteLength).toBeGreaterThan(0); // memory did not grow
  expect(sim.transforms[14]).toBeLessThan(z - 1); // yaw 0 faces -Z
  expect(sim.telemetry[Tel.active]).toBe(1);
  expect(sim.telemetry[Tel.throttle]).toBe(1);
  expect(sim.transforms[PARTS * 16]).toBe(0); // slot 1 is empty
});

test("the level comes through", async () => {
  const sim = await load();
  let ramps = 0;
  for (let i = 0; i < sim.boxCount; i++) {
    if (sim.boxes[i * BOX_STRIDE + Box.kind] === BoxKind.ramp) ramps++;
  }
  expect(ramps).toBe(3);
});

test("a session starts with hello, and a reject outlives the connection", async () => {
  const sim = await load();
  expect(sim.timeScale).toBe(1);
  expect(sim.transmit()?.[0]).toBe(0x01);
  expect(sim.transmit()).toBeNull();
  sim.receive(new Uint8Array(MAX_PACKET + 1).fill(0x84));
  expect(sim.rejected).toBe(Rejected.none);
  sim.receive(new Uint8Array([0x84, 1]));
  expect(sim.rejected).toBe(Rejected.full);
  sim.disconnect();
  expect(sim.rejected).toBe(Rejected.full);
  expect(sim.transmit()?.[0]).toBe(0x01);
});

test("the name goes out in Hello, cut at a whole character", async () => {
  const sim = await load();
  sim.setName("123456789012345é");
  const hello = sim.transmit();
  expect(hello?.[0]).toBe(0x01);
  expect(new TextDecoder().decode(hello?.subarray(3))).toBe("123456789012345\0");
});

test("a minute with 8 cars gives the same bits as the native build", async () => {
  const wasm = await readFile(new URL("../dist/sim.wasm", import.meta.url));
  const { instance } = await WebAssembly.instantiate(wasm);
  const soakHash = instance.exports["soak_hash"] as (ticks: number) => number;
  // The constant pinned in crates/sim/src/world.rs. Physics tuning changes both.
  expect(soakHash(3600) >>> 0).toBe(2904120484);
});

test("names arrive through the memory view and are counted", async () => {
  const sim = await load();
  expect(sim.namesRevision).toBe(0);
  const packet = new Uint8Array(2 + 16);
  packet.set([0x85, 1 << 3]);
  packet.set(new TextEncoder().encode("Ada"), 2);
  sim.receive(packet);
  expect(sim.namesRevision).toBe(1);
  expect(sim.names.length).toBe(MAX_CARS * 16);
  expect(new TextDecoder().decode(sim.names.subarray(48, 51))).toBe("Ada");
  sim.disconnect();
  expect(sim.namesRevision).toBe(2);
  expect(sim.names.every((b) => b === 0)).toBe(true);
});

test("a solo match against computer drivers", async () => {
  const sim = await load();
  const { buffer } = sim.match;
  sim.setOpponents(7, 1, 1);
  expect(sim.opponents).toBe(7);
  const start = performance.now();
  for (let i = 0; i < 60 * 20; i++) sim.step();
  // Far from the 16 ms of a frame, even on a slow test machine.
  expect((performance.now() - start) / 1200).toBeLessThan(4);
  sim.view(1);
  expect(sim.match.buffer).toBe(buffer);
  expect(sim.match.byteLength).toBeGreaterThan(0);
  expect(sim.match[Match.online]).toBe(0);
  expect(sim.match[Match.phase]).toBeGreaterThanOrEqual(Phase.playing);
  expect(sim.match[Match.infected]).not.toBe(0);
  expect(new TextDecoder().decode(sim.names.subarray(16, 20))).toBe("Juno");
});
