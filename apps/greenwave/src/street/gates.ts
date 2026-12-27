/** The gates over start and finish: a truss across the road with the letters in light. */
import { glyphs, Mesher, textWidth, type V3 } from "@vektor/shell";
import { placeAt, SPACING } from "../course/course";
import type { Stage } from "../part";
import { wide } from "./along";

/** `START` and `RUN_OUT` in crates/greenwave/src/course.rs. */
export const START = 60;
export const RUN_OUT = 150;

const HIGH = 6.4;

export function createGates({ engine, course, ground }: Stage): void {
  const steel = engine.addMaterial({
    baseColor: [0.03, 0.032, 0.035],
    roughness: 0.4,
    metallic: 0.7,
  });
  const board = engine.addMaterial({ baseColor: [0.006, 0.008, 0.008], roughness: 0.25 });
  const light = engine.addMaterial({ baseColor: [0.1, 0.4, 0.2], emissive: [0.8, 17, 5.2] });
  const checks = engine.addMaterial({ baseColor: [0.75, 0.75, 0.75], emissive: [1.6, 1.6, 1.6] });
  for (const [s, text] of [
    [START + 4, "GREEN WAVE"],
    [course.length - RUN_OUT, "FINISH"],
  ] as const) {
    const [x, y, z, way] = placeAt(course, s, [0, 0, 0, 0]);
    const half = wide(course, s) + 0.7;
    const [frame, back, letters, flags] = [new Mesher(), new Mesher(), new Mesher(), new Mesher()];
    for (const side of [-1, 1])
      for (const dz of [-0.3, 0.3]) {
        frame.pipe(
          [
            [side * half, 0, dz],
            [side * half, HIGH + 1.6, dz],
          ],
          0.06,
          8,
        );
        for (let h = 0.4; h < HIGH; h += 0.8)
          frame.pipe(
            [
              [side * half, h, -dz],
              [side * half, h + 0.8, dz],
            ],
            0.025,
            5,
          );
      }
    for (const h of [HIGH, HIGH + 1.6])
      for (const dz of [-0.3, 0.3])
        frame.pipe(
          [
            [-half, h, dz],
            [half, h, dz],
          ],
          0.05,
          8,
        );
    back.box([0, HIGH + 0.8, 0], [half - 0.1, 0.76, 0.2], 0.03);
    // Facing +z, towards those who come.
    const size = 1.05;
    const left = -textWidth(text, size) / 2;
    for (const outline of glyphs(text, size))
      letters.face(
        outline.map(([u, v]): V3 => [left + u, HIGH + 0.8 - size / 2 + v, 0.215]),
        [0, 0, 1],
      );
    for (const h of [HIGH + 0.08, HIGH + 1.52])
      letters.box([0, h, 0.21], [half - 0.2, 0.025, 0.02]);
    // Squares on the ground, which slopes; on a bridge on its road.
    const [c, n] = [-Math.cos(way), -Math.sin(way)];
    const deck = course.points[Math.round(s / SPACING)]!.deck;
    const on = (u: number, w: number): V3 => [
      u,
      (deck ? 0 : ground(x + c * u + n * w, z - n * u + c * w) - y) + 0.03,
      w,
    ];
    const square = 0.5;
    for (let u = -half + 0.75; u < half - 0.75; u += square)
      for (const row of [0, 1])
        if ((Math.round((u + half) / square) + row) % 2 === 0) {
          const dz = row * square;
          flags.face(
            [on(u, dz), on(u + square, dz), on(u + square, dz + square), on(u, dz + square)],
            [0, 1, 0],
          );
        }
    const place = engine.createTransforms(1);
    place.write(Float32Array.of(c, 0, -n, 0, 0, 1, 0, 0, n, 0, c, 0, x, y, z, 1));
    for (const [mesh, material, crease] of [
      [frame, steel, 40],
      [back, board, 0],
      [letters, light, 0],
      [flags, checks, 0],
    ] as const)
      engine.addBatch({
        mesh: engine.addMesh(mesh.build(crease)),
        material,
        transforms: place,
        instances: Uint32Array.of(0),
        castsShadow: false,
      });
  }
}
