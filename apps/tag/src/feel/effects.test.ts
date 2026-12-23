import { type Effects, ParticleKind } from "@vektor/engine";
import { Cue, CUE_STRIDE, MAX_CUES, type Sim, Solid, SOLID_STRIDE } from "@vektor/shell";
import { Kind, Move, Runner, RUNNER_STRIDE, SEATS } from "@vektor/tag-wasm";
import { expect, test } from "vite-plus/test";
import { CueKind } from "@vektor/tag-wasm";
import { createEffects } from "./effects";

const DT = 1 / 60;

function setup() {
  const floats = new Float32Array(SEATS * RUNNER_STRIDE);
  floats[Runner.active] = 1;
  const solids = new Float32Array(SOLID_STRIDE);
  solids.set([0, -0.5, 0, 20, 0.5, 20, 0, 0, 0, 1], Solid.center);
  solids[Solid.kind] = Kind.concrete;
  const cues = new Float32Array(MAX_CUES * CUE_STRIDE);
  const strikes = new Uint8Array(SEATS);
  const sim = { seat: 0, floats, solids, solidCount: 1, cues } as unknown as Sim;
  const emitted: number[][] = [];
  const sink: Effects = {
    emit: (...args) => void emitted.push(args),
    skid: () => {},
  };
  const effects = createEffects();
  const run = (count = 0) => {
    emitted.length = 0;
    effects.update(sink, sim, count, strikes, DT);
    return emitted;
  };
  const cue = (kind: number, strength = 0, dir = [0, 0, 0]) => {
    cues.fill(0, 0, CUE_STRIDE);
    cues[Cue.kind] = kind;
    cues.set(dir, Cue.dir);
    cues[Cue.strength] = strength;
    return run(1);
  };
  const amount = () => emitted.reduce((sum, e) => sum + e[7]!, 0);
  return { floats, solids, strikes, emitted, run, cue, amount };
}

test("nothing when idle", () => {
  const s = setup();
  for (let i = 0; i < 5; i++) expect(s.run()).toEqual([]);
});

test("cues emit, harder landings more", () => {
  const s = setup();
  for (const kind of [CueKind.land, CueKind.wallRun, CueKind.kick, CueKind.lunge, CueKind.tag]) {
    expect(s.cue(kind, 6, [1, 0, 0]).length).toBeGreaterThan(0);
  }
  s.cue(CueKind.land, 4);
  const soft = s.amount();
  s.cue(CueKind.land, 15);
  expect(s.amount()).toBeGreaterThan(soft);
  expect(s.cue(CueKind.tag, 1).every((e) => e[0] === ParticleKind.spark)).toBe(true);
  for (const e of s.cue(CueKind.kick, 0, [1, 0, 0])) expect(e[4]).toBeGreaterThan(0);
  expect(s.cue(CueKind.countdown, 3)).toEqual([]);
});

test("steps puff on concrete when running, not on steel", () => {
  const s = setup();
  s.strikes[0] = 1;
  s.floats[Runner.vel] = 2;
  expect(s.run()).toEqual([]);
  s.floats[Runner.vel] = 8;
  expect(s.run().length).toBe(1);
  s.solids[Solid.kind] = Kind.steel;
  expect(s.run()).toEqual([]);
});

test("slide trail, wall scuffs away from the wall, lunge streak", () => {
  const s = setup();
  s.floats[Runner.vel + 2] = -9;
  s.floats[Runner.move] = Move.slide;
  expect(s.run().length).toBeGreaterThan(0);
  s.floats[Runner.move] = Move.wallLeft;
  s.strikes[0] = 2;
  expect(s.run()[0]![4]).toBeGreaterThan(0);
  s.floats[Runner.move] = Move.wallRight;
  expect(s.run()[0]![4]).toBeLessThan(0);
  s.strikes[0] = 0;
  s.floats[Runner.move] = Move.air;
  s.floats[Runner.lunge] = 0.02;
  expect(s.run().length).toBeGreaterThan(2);
});
