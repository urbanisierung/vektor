import { type BatchDesc, type Engine } from "@vektor/engine";
import { CueKind, FIRST_PANE, Kind, LAYOUT, Match, PANE_COUNT } from "@vektor/heist-wasm";
import { Cue, CUE_STRIDE, type GameFrame, MAX_CUES, type Sim, SOLID_STRIDE } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { createGlass, SHARDS } from "./glass";
import { Kit } from "./kit";

/** A level of one flat pane and one case; returns what each batch drew last. */
function stub() {
  const groups: { last: Float32Array }[] = [];
  const batches: { visible: boolean }[] = [];
  const engine = {
    effects: { emit: () => {} },
    addMaterial: () => 0,
    addMesh: () => 0,
    createTransforms: (n: number) => {
      const group = {
        last: new Float32Array(n * 16),
        write: (m: Float32Array) => group.last.set(m),
      };
      groups.push(group);
      return group;
    },
    addBatch: (desc: BatchDesc) => {
      const batch = { ...desc, visible: true };
      batches.push(batch);
      return batch;
    },
  } as unknown as Engine;
  const solidCount = FIRST_PANE + PANE_COUNT;
  const solids = new Float32Array(solidCount * SOLID_STRIDE);
  const put = (n: number, values: number[]) => solids.set(values, (FIRST_PANE + n) * SOLID_STRIDE);
  put(0, [-7, 1.25, 3, 0.02, 1.25, 0.9, 0, 0, 0, 1, Kind.pane]);
  put(22, [2, 1.4, 9, 0.5, 0.5, 0.5, 0, 0, 0, 1, Kind.case]);
  const sim = {
    words: new Uint32Array(LAYOUT.words),
    cues: new Float32Array(MAX_CUES * CUE_STRIDE),
    solids,
    solidCount,
  } as unknown as Sim;
  const glass = createGlass(new Kit(engine), sim);
  let time = 0;
  const run = (seconds: number, cues = 0) => {
    for (let i = 0; i <= seconds * 60; i++, time += 1 / 60)
      glass.update({ engine, sim, dt: 1 / 60, time, cues: i ? 0 : cues } as GameFrame);
  };
  /** The groups in the order of createGlass: panes, edges, hoods, rims, rest, stubs, shards. */
  const drawn = (group: number): Float32Array[] => {
    const data = groups[group]!.last;
    return Array.from({ length: data.length / 16 }, (_, i) =>
      data.subarray(i * 16, i * 16 + 16),
    ).filter((m) => m[15] === 1);
  };
  return { sim, run, drawn, shards: () => batches[6]! };
}

test("whole panes show as glass with edges, cases as hoods", () => {
  const { run, drawn, shards } = stub();
  run(0);
  expect(drawn(4)).toHaveLength(0);
  expect(drawn(0).length).toBeGreaterThan(0);
  expect(drawn(2).length).toBeGreaterThan(0);
  expect(shards().visible).toBe(false);
});

test("a pane already broken at the start only shows what is left in its frame", () => {
  const { sim, run, drawn, shards } = stub();
  sim.words[Match.panes] = 1;
  run(0);
  expect(drawn(4)).toHaveLength(1);
  expect(shards().visible).toBe(false);
});

test.each([
  ["a pane", 0],
  ["a case", 22],
])("%s that breaks flies apart, lies on the floor and goes", (_, pane) => {
  const { sim, run, drawn, shards } = stub();
  run(0);
  sim.words[Match.panes] = 1 << pane;
  sim.cues[Cue.kind] = CueKind.glass;
  sim.cues[Cue.seat] = pane;
  sim.cues.set([1, 0, 0], Cue.dir);
  run(0, 1);
  const pieces = drawn(6);
  expect(pieces.length).toBeGreaterThanOrEqual(40);
  expect(pieces.length).toBeLessThanOrEqual(SHARDS);
  run(3);
  const floor = pane === 22 ? 0.9 : 0;
  for (const m of drawn(6)) {
    expect(m.every(Number.isFinite)).toBe(true);
    expect(m[13]).toBeLessThan(floor + 0.05);
    expect(m[13]).toBeGreaterThan(0);
  }
  expect(shards().visible).toBe(true);
  run(7);
  expect(shards().visible).toBe(false);
  expect(drawn(6)).toHaveLength(0);
});
