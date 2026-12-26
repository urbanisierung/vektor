/**
 * Low walls along both edges, where the sim's car is stopped, with a line of light in them: it burns in the colour that the next
 * traffic light has now, so the wave is seen running down the avenue. Where others cross there is only the line, on the ground.
 */
import type { Batch, MeshData } from "@vektor/engine";
import { Light, lightAt, Word } from "@vektor/greenwave-wasm";
import { extrude } from "@vektor/racing";
import type { Course } from "../course/course";
import type { Part, Stage } from "../part";
import { along, merge, wide } from "./along";

/** Half of the gap for those who cross, metres. */
export const GAP = 8;
const HIGH = 0.78;
const THICK = 0.22;

type Profile = readonly (readonly [number, number])[];
const WALL: Profile = [
  [0.05, 0],
  [0, 0.16],
  [0, HIGH],
  [THICK, HIGH],
  [THICK, 0],
];
const LINE: Profile = [
  [-0.02, 0.56],
  [-0.03, 0.6],
  [-0.02, 0.64],
];
const LOW: Profile = [
  [-0.05, 0],
  [-0.05, 0.1],
  [0.1, 0.1],
  [0.1, 0],
];
const mirrored = (profile: Profile): Profile =>
  profile.map(([u, v]) => [-u, v] as const).toReversed();

/** From where to where the walls stand between the junctions `i - 1` and `i`. */
export function blocks(course: Course): { from: number; to: number; open: boolean }[] {
  const { signals, length } = course;
  return Array.from({ length: signals.length + 1 }, (_, i) => {
    const [before, next] = [signals[i - 1], signals[i]];
    return {
      from: before ? before.s + (before.through ? GAP : 0) : 0,
      to: next ? next.s - (next.through ? GAP : 0) : length,
      open: next?.through ?? false,
    };
  });
}

export function createWalls(stage: Stage): Part {
  const { engine, course, late, sim } = stage;
  const road = along(course);
  const both = (from: number, to: number, profile: Profile): MeshData[] => {
    const step = Math.max(2, Math.min(4, to - from));
    return [
      extrude(road, from, to, step, (s) => wide(course, s), profile),
      extrude(road, from, to, step, (s) => -wide(course, s), mirrored(profile)),
    ];
  };
  const place = engine.createTransforms(1);
  place.write(Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1));
  const instances = Uint32Array.of(0);
  const concrete = engine.addMaterial({
    baseColor: [0.2, 0.2, 0.21],
    roughness: 0.7,
    porosity: 0.6,
  });
  const colours = [
    engine.addMaterial({ baseColor: [0.2, 0.02, 0.02], emissive: [1.5, 0.05, 0.03] }),
    engine.addMaterial({ baseColor: [0.2, 0.1, 0.02], emissive: [3, 1.2, 0.05] }),
    engine.addMaterial({ baseColor: [0.02, 0.2, 0.08], emissive: [0.12, 4.2, 1.1] }),
  ];
  const lines: Batch[][] = blocks(course).map(({ from, to, open }) => {
    const wall = engine.addMesh(merge(both(from, to, WALL)));
    engine.addBatch({ mesh: wall, material: concrete, transforms: place, instances });
    const parts = both(from, to, LINE);
    if (open) parts.push(...both(to, to + 2 * GAP, LOW));
    const line = engine.addMesh(merge(parts));
    return colours.map((material) =>
      engine.addBatch({ mesh: line, material, transforms: place, instances, castsShadow: false }),
    );
  });
  const shown = new Int8Array(lines.length).fill(-1);
  return {
    update() {
      const tick = sim.words[Word.race]!;
      for (let i = 0; i < lines.length; i++) {
        const light = i < late.length ? lightAt(late[i]!, tick) : Light.green;
        if (light === shown[i]) continue;
        shown[i] = light;
        for (let k = 0; k < 3; k++) lines[i]![k]!.visible = k === light;
      }
    },
  };
}
