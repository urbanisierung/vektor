import { type BatchDesc, type Engine } from "@vektor/engine";
import {
  Bolt,
  BOLT_STRIDE,
  BOLTS,
  BOLTS_AT,
  CueKind,
  Gun,
  GUN_STRIDE,
  GUNS_AT,
  LAYOUT,
  Role,
  Seat,
  SEAT_STRIDE,
} from "@vektor/heist-wasm";
import { Cue, CUE_STRIDE, type GameFrame, MAX_CUES, type Sim } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { Kit } from "./kit";
import { createWeapons } from "./weapons";

function stub() {
  const written: Float32Array[] = [];
  const batches: { visible: boolean }[] = [];
  let sparks = 0;
  const engine = {
    lights: { data: new Float32Array(256 * 16), count: 0 },
    effects: { emit: (...args: number[]) => (sparks += args[7]!) },
    addMaterial: () => 0,
    addMesh: () => 0,
    createTransforms: () => ({ write: (m: Float32Array) => written.push(m) }),
    addBatch: (desc: BatchDesc) => {
      const batch = { ...desc, visible: true };
      batches.push(batch);
      return batch;
    },
  } as unknown as Engine;
  const sim = {
    floats: new Float32Array(LAYOUT.floats),
    cues: new Float32Array(MAX_CUES * CUE_STRIDE),
  } as unknown as Sim;
  const weapons = createWeapons(new Kit(engine), sim);
  const run = (time: number, cues = 0) => {
    engine.lights.count = 0;
    weapons.update({ engine, sim, dt: 1 / 60, time, cues } as GameFrame);
    // Colours of rods of light that show: the batches after the orbs'.
    const lines = batches.slice(2).filter((b) => b.visible).length;
    return { lights: engine.lights.count, lines };
  };
  return { sim, run, written, sparks: () => sparks };
}

test("nothing shows while nothing happens", () => {
  const { run } = stub();
  expect(run(1)).toEqual({ lights: 0, lines: 0 });
});

test.each([
  CueKind.empBurst,
  CueKind.crash,
  CueKind.hit,
  CueKind.emp,
  CueKind.ping,
  CueKind.hacked,
  CueKind.escape,
  CueKind.hatch,
])("cue %i lights up and is over within a second", (kind) => {
  const { sim, run } = stub();
  sim.cues[Cue.kind] = kind;
  sim.cues.set([1, 2, 3], Cue.pos);
  expect(run(1, 1).lights).toBe(1);
  expect(run(1.1).lights).toBeGreaterThan(0);
  expect(run(2)).toEqual({ lights: 0, lines: 0 });
});

test("EMPs, charges and stunned drones together stay within the beams", () => {
  const { sim, run, written } = stub();
  const { floats } = sim;
  for (let b = 0; b < BOLTS; b++) {
    floats[BOLTS_AT + b * BOLT_STRIDE + Bolt.from] = 1;
    floats.set([1, 0, 0], BOLTS_AT + b * BOLT_STRIDE + Bolt.dir);
  }
  floats.set([1, 3.4, 1], GUNS_AT + GUN_STRIDE + Gun.pos);
  floats[GUNS_AT + GUN_STRIDE + Gun.charge] = 0.5;
  for (let seat = 0; seat < 3; seat++) {
    floats[seat * SEAT_STRIDE + Seat.role] = Role.drone;
    floats[seat * SEAT_STRIDE + Seat.alive] = 1;
    floats[seat * SEAT_STRIDE + Seat.stunned] = 1;
  }
  const { lines, lights } = run(1);
  expect(lines).toBe(1);
  // The rods of the blue batch: trails, the charge and the stun arcs.
  const blue = written.at(-5)!;
  const rods = blue.filter((v, i) => i % 16 === 15 && v === 1).length;
  expect(rods).toBeGreaterThan(80);
  expect(lights).toBe(BOLTS + 1 + 3);
  expect(written.every((m) => m.every(Number.isFinite))).toBe(true);
});

test("a crash throws sparks and smoke once", () => {
  const { sim, run, sparks } = stub();
  sim.cues[Cue.kind] = CueKind.crash;
  run(1, 1);
  const once = sparks();
  expect(once).toBeGreaterThan(100);
  run(1.1);
  expect(sparks()).toBe(once);
});
