/** The roadway on London's bridges and their ramps: asphalt as wide as the course, girders in the colour of the bridge. Between them the map's streets are seen. */
import type { MaterialId, MeshData, Rgb } from "@vektor/engine";
import { SURFACES } from "@vektor/hudson/surfaces";
import { extrude, strip } from "@vektor/racing";
import { type Course, SPACING } from "../../course/course";
import type { Stage } from "../../part";
import { along, merge, wide } from "../../street/along";

/** Metres that one repeat of the painted roadway covers: four lanes. */
const REPEAT = 14.4;
const STEP = 4;
/** Metres before and after a bridge: there the course climbs above the ground. */
const RAMP = 28;
/** Green as the benches of the Commons, blue as Tower Bridge, stone. */
const [GREEN, BLUE, STONE]: readonly Rgb[] = [
  [0.07, 0.17, 0.11],
  [0.12, 0.24, 0.32],
  [0.2, 0.19, 0.17],
];

/** Less than this above the ground, metres, and the map's own street is seen. */
const LIES = 0.12;

/** From where to where the course is on a bridge, and on its ramps as far as they are above the ground. */
export function decks(
  { points, length }: Course,
  ground: Stage["ground"],
): { from: number; to: number }[] {
  const above = (s: number): boolean => {
    const p = points[Math.round(s / SPACING)]!;
    return p.y - ground(p.x, p.z) > LIES;
  };

  const out: { from: number; to: number }[] = [];
  points.forEach(({ deck }, i) => {
    if (!deck) return;
    const [from, to] = [Math.max(0, i * SPACING - RAMP), Math.min(length, i * SPACING + RAMP)];
    const last = out.at(-1);
    if (last && from <= last.to) last.to = to;
    else out.push({ from, to });
  });
  for (const deck of out) {
    while (deck.from < deck.to && !above(deck.from)) deck.from += SPACING;
    while (deck.to > deck.from && !above(deck.to)) deck.to -= SPACING;
  }
  return out;
}

export function createDeck({ engine, course, ground }: Stage): void {
  const road = along(course).lifted(0.035);
  const place = engine.createTransforms(1);
  place.write(Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1));
  const asphalt = engine.addMaterial({
    baseColor: [1, 1, 1],
    roughness: 1,
    layer: SURFACES["lm-road"]!,
    porosity: 1,
  });
  const add = (mesh: MeshData, material: MaterialId): void => {
    engine.addBatch({
      mesh: engine.addMesh(mesh),
      material,
      transforms: place,
      instances: Uint32Array.of(0),
    });
  };
  for (const { from, to } of decks(course, ground)) {
    const [x] = [course.points[Math.round((from + to) / 2 / SPACING)]!.x];
    const steel = engine.addMaterial({
      baseColor: x < 0 ? GREEN! : x > 2300 ? BLUE! : STONE!,
      roughness: 1,
      layer: SURFACES["lm-steel"]!,
      tiling: 0.5,
    });
    // In pieces, so that what is far away can be left out.
    for (let s = from; s < to; s += 160) {
      const end = Math.min(to, s + 160);
      const top = strip(road, s, end, STEP, 5, (at, out) => {
        const half = wide(course, at) + 0.35;
        for (let c = 0; c < 5; c++) out[c] = half * (c / 2 - 1);
      });
      for (let i = 0; i < top.vertices.length; i += 8) {
        top.vertices[i + 6] = top.vertices[i + 6]! / REPEAT + 0.5;
        top.vertices[i + 7] = top.vertices[i + 7]! / REPEAT;
      }
      add(top, asphalt);
      const girder = [
        [0, 0.02],
        [0.18, 0.02],
        [0.18, -1.5],
        [-0.5, -1.5],
      ] as const;
      const mirrored = girder.map(([u, v]) => [-u, v] as const).toReversed();
      add(
        merge([
          extrude(road, s, end, STEP, (at) => wide(course, at) + 0.3, girder),
          extrude(road, s, end, STEP, (at) => -wide(course, at) - 0.3, mirrored),
        ]),
        steel,
      );
    }
  }
}
