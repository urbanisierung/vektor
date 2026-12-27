/** What stands on London's pavements: red telephone boxes, pillar boxes, black bollards. Behind the walls of the course, in nobody's way. */
import type { Material } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import { placeAt } from "../../course/course";
import type { Stage } from "../../part";
import { wide } from "../../street/along";
import { GAP } from "../../street/walls";

const RED: Material = { baseColor: [0.4, 0.012, 0.014], roughness: 0.35, clearcoat: 0.6 };
const BLACK: Material = { baseColor: [0.012, 0.012, 0.013], roughness: 0.45 };
const LIT: Material = { baseColor: [0.4, 0.38, 0.32], emissive: [3.4, 2.7, 1.7], atNight: true };

/** 90 cm square, 2.5 m high: a door of 24 panes on three sides, a dome over four small signs. */
function telephone(): readonly (readonly [Mesher, Material])[] {
  const [red, lit, black] = [new Mesher(), new Mesher(), new Mesher()];
  const h = 0.45;
  black.box([0, 0.06, 0], [h + 0.04, 0.06, h + 0.04], 0.01);
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      red.box([x * (h - 0.055), 1.1, z * (h - 0.055)], [0.055, 1.0, 0.055], 0.012);
  red.box([0, 2.16, 0], [h + 0.02, 0.15, h + 0.02], 0.015);
  red.box([0, 2.33, 0], [h + 0.05, 0.025, h + 0.05], 0.01);
  // The dome: four bent gables that meet.
  const dome = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 5) * (Math.PI / 2);
    const r = Math.cos(a) * h;
    const y = 2.35 + Math.sin(a) * 0.17;
    return [
      [-r, y, -r],
      [r, y, -r],
      [r, y, r],
      [-r, y, r],
    ] as V3[];
  });
  for (let i = 1; i < dome.length; i++)
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4;
      const mid = [dome[i - 1]![k]!, dome[i - 1]![n]!];
      red.face(
        [dome[i - 1]![k]!, dome[i - 1]![n]!, dome[i]![n]!, dome[i]![k]!],
        [(mid[0]![0] + mid[1]![0]) / 2, 0.3 + i * 0.1, (mid[0]![2] + mid[1]![2]) / 2],
      );
    }
  for (let side = 0; side < 4; side++) {
    const [c, s] = [
      Math.round(Math.cos((side * Math.PI) / 2)),
      Math.round(Math.sin((side * Math.PI) / 2)),
    ];
    const put = (x: number, y: number, z: number): V3 => [x * c + z * s, y, -x * s + z * c];
    const quad = (m: Mesher, x0: number, x1: number, y0: number, y1: number, z: number): void =>
      m.face([put(x0, y0, z), put(x1, y0, z), put(x1, y1, z), put(x0, y1, z)], put(0, 0, 1));
    quad(lit, -h + 0.11, h - 0.11, 0.36, 1.98, h - 0.05);
    quad(red, -h + 0.11, h - 0.11, 0.12, 0.36, h - 0.02);
    quad(lit, -h + 0.08, h - 0.08, 2.1, 2.24, h + 0.024);
    for (let i = 1; i < 8; i++) {
      const y = 0.36 + (i * 1.62) / 8;
      quad(red, -h + 0.11, h - 0.11, y - 0.012, y + 0.012, h - 0.04);
    }
    for (const x of [-0.2, 0.2]) quad(red, x - 0.014, x + 0.014, 0.36, 1.98, h - 0.038);
  }
  return [
    [red, RED],
    [lit, LIT],
    [black, BLACK],
  ];
}
function pillarBox(): readonly (readonly [Mesher, Material])[] {
  const [red, black] = [new Mesher(), new Mesher()];
  black.lathe(
    [
      [0, 0.27],
      [0.22, 0.27],
      [0.23, 0.24],
    ],
    20,
    [0, 0, 0],
    "y",
  );
  red.lathe(
    [
      [0.22, 0.235],
      [1.32, 0.235],
      [1.33, 0.285],
      [1.42, 0.29],
      [1.47, 0.24],
      [1.56, 0.1],
      [1.58, 0],
    ],
    20,
    [0, 0, 0],
    "y",
  );
  black.box([0, 1.2, 0.235], [0.13, 0.025, 0.012], 0.004);
  return [
    [red, RED],
    [black, BLACK],
  ];
}
function bollard(): readonly (readonly [Mesher, Material])[] {
  const [black, white] = [new Mesher(), new Mesher()];
  black.lathe(
    [
      [0, 0.13],
      [0.1, 0.12],
      [0.8, 0.085],
      [0.84, 0.11],
      [0.92, 0.11],
      [0.98, 0.08],
      [1.08, 0],
    ],
    10,
    [0, 0, 0],
    "y",
  );
  white.lathe(
    [
      [0.62, 0.1],
      [0.72, 0.096],
    ],
    10,
    [0, 0, 0],
    "y",
  );
  return [
    [black, BLACK],
    [white, { baseColor: [0.7, 0.7, 0.68], roughness: 0.5 }],
  ];
}

/** Along the course: s, metres behind the wall, side, turned towards the road. */
export function createFurniture({ engine, course }: Stage): void {
  const spots: [number[], number[], number[]] = [[], [], []];
  const add = (list: number[], s: number, side: number, out: number): void => {
    const [x, y, z, way] = placeAt(course, s, [0, 0, 0, 0]);
    const far = (wide(course, s) + out) * side;
    const [rx, rz] = [-Math.cos(way), Math.sin(way)];
    // +z of a thing looks at the road.
    const [zx, zz] = [-rx * side, -rz * side];
    list.push(zz, 0, -zx, 0, 0, 1, 0, 0, zx, 0, zz, 0, x + rx * far, y, z + rz * far, 1);
  };
  const deck = (s: number): boolean => course.points[Math.round(s / 4)]?.deck ?? true;
  course.signals.forEach((signal, i) => {
    const s = signal.s + GAP + 5;
    if (s > course.length - 20 || deck(s) || deck(s + 12)) return;
    const side = i % 2 ? 1 : -1;
    // In pairs, as one meets them; the pillar box not far away.
    if (i % 2 === 0) {
      add(spots[0], s, side, 0.95);
      if (i % 4 === 0) add(spots[0], s + 1.25, side, 0.95);
    }
    if (i % 3 !== 1) add(spots[1], s + 3.4, i % 5 < 2 ? -side : side, 0.75);
    if (signal.through)
      for (const end of [-1, 1])
        for (const out of [0.7, 2.1, 3.5])
          for (const at of [-1, 1]) add(spots[2], signal.s + end * (GAP - 0.4), at, out);
  });
  [telephone(), pillarBox(), bollard()].forEach((parts, kind) => {
    const matrices = spots[kind]!;
    const count = matrices.length / 16;
    if (!count) return;
    const transforms = engine.createTransforms(count);
    transforms.write(Float32Array.from(matrices));
    const instances = Uint32Array.from({ length: count }, (_, i) => i);
    for (const [mesh, material] of parts)
      engine.addBatch({
        mesh: engine.addMesh(mesh.build(35)),
        material: engine.addMaterial(material),
        transforms,
        instances,
        castsShadow: false,
      });
  });
}
