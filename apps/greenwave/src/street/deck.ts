/** The road over the Manhattan Bridge and its ramps: the city's own model has steel beams in the middle, where the course runs. */
import type { Material, MaterialId, MeshData } from "@vektor/engine";
import { SURFACES } from "@vektor/hudson/surfaces";
import { extrude, strip } from "@vektor/racing";
import { type Course, SPACING } from "../course/course";
import type { Stage } from "../part";
import { along, merge, wide } from "./along";

/** Metres that one repeat of the painted roadway covers: four lanes. */
const REPEAT = 14.4;
const STEP = 4;
/** Ground between two bridges that is bridged as well, metres. */
const SHORT = 12;

const BLUE_STEEL: Material = {
  baseColor: [0.12, 0.2, 0.3],
  roughness: 1,
  layer: SURFACES["lm-steel"]!,
  tiling: 0.5,
};

/** From where to where the course runs on bridges and ramps, metres; what lies on the ground between two is the city's. */
export function decksOf({ points }: Pick<Course, "points">): (readonly [number, number])[] {
  const out: [number, number][] = [];
  points.forEach((p, i) => {
    if (!p.deck) return;
    const last = out.at(-1);
    if (last && i * SPACING - last[1] <= SHORT) last[1] = i * SPACING;
    else out.push([i * SPACING, i * SPACING]);
  });
  return out.filter(([from, to]) => to > from);
}

export function createDeck({ engine, course }: Stage, girders: Material = BLUE_STEEL): void {
  const decks = decksOf(course);
  if (decks.length === 0) return;
  // A little over what the city has there.
  const road = along(course).lifted(0.03);
  const place = engine.createTransforms(1);
  place.write(Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1));
  const asphalt = engine.addMaterial({
    baseColor: [1, 1, 1],
    roughness: 1,
    layer: SURFACES["lm-road"]!,
    porosity: 1,
  });
  const steel = engine.addMaterial(girders);
  const add = (mesh: MeshData, material: MaterialId): void => {
    engine.addBatch({
      mesh: engine.addMesh(mesh),
      material,
      transforms: place,
      instances: Uint32Array.of(0),
    });
  };
  // In pieces, so that what is far away can be left out.
  const pieces = decks.flatMap(([from, to]) =>
    Array.from(
      { length: Math.ceil((to - from) / 160) },
      (_, i) => [from + i * 160, Math.min(to, from + i * 160 + 160)] as const,
    ),
  );
  for (const [s, end] of pieces) {
    const top = strip(road, s, end, STEP, 5, (at, out) => {
      const half = wide(course, at) + 0.35;
      for (let c = 0; c < 5; c++) out[c] = half * (c / 2 - 1);
    });
    for (let i = 0; i < top.vertices.length; i += 8) {
      top.vertices[i + 6] = top.vertices[i + 6]! / REPEAT + 0.5;
      top.vertices[i + 7] = top.vertices[i + 7]! / REPEAT;
    }
    add(top, asphalt);
    // Girders hang below the edges.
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
