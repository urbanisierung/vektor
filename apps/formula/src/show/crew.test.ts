import type { Batch, BatchDesc, Character, Engine, MeshData, SkinDesc } from "@vektor/engine";
import { Car, CAR_STRIDE, CARS, LAYOUT, Pit, Status, type Road, Word } from "@vektor/formula-wasm";
import { bone } from "@vektor/people";
import { expect, test } from "vite-plus/test";
import { servedBy } from "../cars/service";
import { GROUND } from "../cars/skin";
import type { Stage } from "../part";
import { createChoreography, createCrew, Job, KEPT, mouldPerson } from "./crew";

const USED = KEPT.length;
const times = Array.from({ length: 140 }, (_, i) => i * 0.05);

test("hands really hold what they are on", () => {
  for (const lean of [false, true])
    for (const broken of [false, true]) {
      const stop = createChoreography(lean);
      for (const t of times) {
        stop.pose(t, 1, 0, broken);
        for (let i = 0; i < stop.count; i++)
          for (const s of [0, 1]) {
            // Those on their way to another hold are not there yet.
            if (stop.held[i * 2 + s]! < 0.999) continue;
            const p = i * 6 + s * 3;
            const off = Math.hypot(
              stop.palms[p]! - stop.wants[p]!,
              stop.palms[p + 1]! - stop.wants[p + 1]!,
              stop.palms[p + 2]! - stop.wants[p + 2]!,
            );
            expect(off, `lean ${lean} broken ${broken} t ${t} who ${i} hand ${s}`).toBeLessThan(
              0.07,
            );
          }
      }
    }
});

test("the guns are on the nuts while they loosen and tighten", () => {
  const stop = createChoreography(false);
  for (const t of [0.36, 0.4, 1.6, 1.7]) {
    stop.pose(t, 1, 0, false);
    for (let w = 0; w < 4; w++) {
      expect(Math.abs(stop.guns[w * 4]!), `t ${t}`).toBeLessThan(1);
      expect(Math.abs(stop.guns[w * 4 + 1]! - 0.445), `t ${t}`).toBeLessThan(0.02);
    }
  }
  stop.pose(3.9, 1, 0, false);
  expect(Math.abs(stop.guns[8]!)).toBeLessThan(1);
});

test("gunners' feet do not slide while they work", () => {
  const stop = createChoreography(false);
  const feet = [bone("footL"), bone("footR")];
  stop.pose(0.2, 1, 0, false);
  const first = [0, 1, 2, 3].map((i) =>
    feet.map((f) => [...stop.at[i]!.subarray(f * 3, f * 3 + 3)]),
  );
  for (const t of times.filter((x) => x > 0.2)) {
    stop.pose(t, 1, 0, false);
    for (let i = 0; i < 4; i++)
      for (const [s, f] of feet.entries())
        for (let c = 0; c < 3; c++)
          expect(Math.abs(stop.at[i]![f * 3 + c]! - first[i]![s]![c]!)).toBeLessThan(0.03);
  }
});

test("nobody but those at the jacks stands where the car is", () => {
  for (const lean of [false, true]) {
    const stop = createChoreography(lean);
    for (const t of times) {
      stop.pose(t, 1, 0, t > 2);
      stop.jobs.forEach(([job], i) => {
        if (job === Job.jack) return;
        const [x, z] = [stop.at[i]![0]!, stop.at[i]![2]!];
        expect(Math.abs(x) > 1.05 || Math.abs(z) > 2.8, `t ${t} who ${i} at ${x} ${z}`).toBe(true);
      });
    }
  }
});

test("any time gives numbers, and the same ones after a jump", () => {
  const stop = createChoreography(false);
  for (const t of times) {
    stop.pose(t, t % 1, t % 2, t > 3);
    expect(stop.matrices.every(Number.isFinite), `t ${t}`).toBe(true);
  }
  stop.pose(1.1, 1, 0, false);
  const first = stop.matrices.slice();
  stop.pose(6, 1, 0, true);
  stop.pose(1.1, 1, 0, false);
  expect(stop.matrices).toEqual(first);
});

test("a whole crew is within its triangles, and small in memory on phones", () => {
  for (const lean of [false, true]) {
    const one = mouldPerson(lean);
    const meshes = [one.main, one.side, one.dark].map((s) => s.mesh);
    const people = lean ? 10 : 14;
    // Helmet, stripe and visor: some 600.
    const triangles = people * (meshes.reduce((n, m) => n + m.indices.length / 3, 0) + 600);
    expect(triangles, `lean ${lean}`).toBeLessThan(lean ? 40_000 : 62_000);
    // A vertex bent and before, at rest, and its bones; an index.
    const bytes =
      people *
      meshes.reduce((n, m) => n + (m.vertices.length / 8) * 90 + m.indices.length * 4 * 0.6, 0);
    if (lean) expect(bytes).toBeLessThan(3e6);
  }
});

function fake() {
  const batches: (Batch & { desc: BatchDesc })[] = [];
  const characters: Character[] = [];
  const written: Float32Array[] = [];
  const bones: number[] = [];
  let meshes = 0;
  const engine = {
    context: { quality: { tier: "medium" } },
    camera: { position: new Float32Array(3) },
    addMesh: (m: MeshData) => {
      expect(m.indices.length).toBeGreaterThan(0);
      return meshes++;
    },
    addMaterial: () => 0,
    addSkin: (skin: SkinDesc) => {
      expect(skin.bones).toBeLessThanOrEqual(256);
      return bones.push(skin.bones) - 1;
    },
    createTransforms: () => ({
      write: (m: Float32Array) => void (written.includes(m) || written.push(m)),
    }),
    addBatch: (desc: BatchDesc) => {
      const batch = { visible: true, desc };
      batches.push(batch);
      return batch;
    },
    addCharacter: (skin: number, _: number, like?: Character) => {
      const character = {
        visible: true,
        matrices: like?.matrices ?? new Float32Array(bones[skin]! * 16),
      };
      characters.push(character);
      return character;
    },
  } as unknown as Engine;
  const floats = new Float32Array(LAYOUT.floats);
  const words = new Int32Array(LAYOUT.words);
  words[Word.count] = CARS;
  const sim = { floats, words };
  // A straight road: along -z, right of it +x; box i at 20 m a piece.
  const road = {
    length: 4000,
    facts: { pit: { first: 100, step: 20, boxD: 15 } },
    at(places: ArrayLike<number>) {
      const out = new Float32Array((places.length / 2) * 8);
      for (let i = 0; i < places.length / 2; i++)
        out.set([places[i * 2 + 1]!, 0, -places[i * 2]!], i * 8);
      return out;
    },
  } as unknown as Road;
  const view = { car: 0, team: 0 };
  const stage = { engine, sim, road, view } as unknown as Stage;
  /** Car `car` in a state of the pits, so far before its box. */
  const put = (car: number, state: number, before = 0, stood = 0) => {
    const o = car * CAR_STRIDE;
    words[Word.status + car] = state << Status.pit;
    floats.set([15, -GROUND, -(100 + 20 * (car % 10)) + before], o + Car.pos);
    floats[o + Car.rot + 3] = 1;
    floats[o + Car.aero] = 1;
    floats[o + Car.stood] = stood;
  };
  const eye = engine.camera.position;
  eye.set([20, 2, -110]);
  const shown = () => [...batches, ...characters].filter((x) => x.visible).length;
  const finite = () =>
    written.every((m) => m.every(Number.isFinite)) &&
    characters.every((c) => c.matrices.every(Number.isFinite));
  return { stage, sim, put, eye, shown, finite, characters, batches, view };
}
const run = (part: { update(dt: number, time: number, cues: number): void }) =>
  // The meshes are made in slices.
  [1, 2, 3, 4].forEach(() => part.update(1 / 60, 0, 0));

test("a crew comes for a car at its box, and goes when it has left", () => {
  const { stage, put, shown, finite, sim } = fake();
  const crew = createCrew(stage, false);
  run(crew);
  expect(shown()).toBe(0);
  put(0, Pit.in, 200);
  run(crew);
  expect(shown()).toBe(0);
  put(0, Pit.in, 40);
  run(crew);
  expect(shown()).toBeGreaterThan(10);
  expect(servedBy(sim)[0]).toBe(1);
  put(0, Pit.standing, 0, 1);
  run(crew);
  expect(finite()).toBe(true);
  put(0, Pit.out, -10, 2.4);
  run(crew);
  expect(shown()).toBeGreaterThan(10);
  put(0, Pit.out, -60, 2.4);
  run(crew);
  expect(shown()).toBe(0);
  expect(servedBy(sim)[0]).toBe(0);
});

test("nothing is done far from the camera", () => {
  const { stage, put, shown, eye } = fake();
  const crew = createCrew(stage, false);
  eye.set([600, 2, -110]);
  put(0, Pit.standing, 0, 1);
  run(crew);
  expect(shown()).toBe(0);
});

test("two stops have two crews, on phones one, for the car that is followed", () => {
  for (const lean of [false, true]) {
    const { stage, put, characters, sim, view } = fake();
    const crew = createCrew(stage, lean);
    put(0, Pit.standing, 0, 1);
    put(3, Pit.standing, 0, 1);
    view.car = 3;
    run(crew);
    expect(characters.filter((c) => c.visible).length).toBe(lean ? 6 : 12);
    expect([servedBy(sim)[0], servedBy(sim)[3]]).toEqual([lean ? 0 : 1, 1]);
    // The next stop of the same teams makes nothing new.
    const made = characters.length;
    put(0, Pit.none);
    put(3, Pit.none);
    run(crew);
    put(0, Pit.standing, 0, 0.5);
    put(3, Pit.standing, 0, 0.5);
    run(crew);
    expect(characters.length).toBe(made);
  }
});

test("a crew stands around where its car stands", () => {
  const { stage, put, characters } = fake();
  const crew = createCrew(stage, false);
  put(0, Pit.standing, 0.5, 1);
  run(crew);
  const [first] = characters;
  // The hips of the first of them, near the front left wheel.
  const hips = first!.matrices.subarray(12, 15);
  expect(Math.hypot(hips[0]! - 15, hips[2]! - (-99.5 - 1.8))).toBeLessThan(2.2);
});

test("a crew's bones are all in one skin, 10 or 14 people in two", () => {
  expect(createChoreography(false).count).toBe(14);
  expect(createChoreography(true).count).toBe(10);
  expect(USED * 7).toBeLessThanOrEqual(256);
});
