/** What stands beside the streets of Paris: slim signals without an arm, cast-iron lamps with lanterns, and the road over its bridges with a kerb of stone. */
import type { MaterialId, MeshData } from "@vektor/engine";
import { SURFACES } from "@vektor/hudson/surfaces";
import { extrude, strip } from "@vektor/racing";
import { Mesher, type V3 } from "@vektor/shell";
import { SPACING } from "../../course/course";
import type { Stage } from "../../part";
import { along, merge, wide } from "../../street/along";
import type { LampLook } from "../../street/lamps";
import { hoods, type SignalLook } from "../../street/signals";

type P2 = readonly [number, number];
const ring = (r: number, y: number, n = 8): V3[] =>
  Array.from({ length: n }, (_, i): V3 => {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
/** A turned post: heights and radii from the ground up. */
function turned(m: Mesher, profile: readonly P2[], x = 0, n = 10): void {
  const rows = profile.map(([y, r]) => {
    const row = ring(r, y, n).map(([px, py, pz]): V3 => [px + x, py, pz]);
    return [...row, row[0]!];
  });
  m.grid(rows.map((row) => row.toReversed()));
}

const HEAD = 3.9;
const SIGNAL = { lamp: 0.2, rows: [0.52, 0, -0.52], glass: 0.24 } as const;
export const SIGNALS: SignalLook = {
  // Before the junction, at the line where one stops.
  behind: -5,
  ...SIGNAL,
  heads: [
    [0, HEAD],
    [0, 1.55],
  ],
  parts() {
    const [post, head, dark] = [new Mesher(), new Mesher(), new Mesher()];
    turned(post, [
      [0, 0.17],
      [0.5, 0.15],
      [0.6, 0.09],
      [HEAD + 0.95, 0.075],
      [HEAD + 1.05, 0.11],
      [HEAD + 1.16, 0],
    ]);
    for (const y of [HEAD, 1.55]) {
      head.box([0, y, 0.08], [0.25, 0.84, 0.15], 0.09);
      if (y === HEAD) dark.box([0, y, 0.06], [0.36, 0.95, 0.02], 0.02);
      hoods(head, dark, [0, y], SIGNAL);
    }
    return [
      [post, { baseColor: [0.115, 0.125, 0.12], roughness: 0.45, metallic: 0.3 }],
      [head, { baseColor: [0.035, 0.045, 0.04], roughness: 0.4 }],
      [dark, { baseColor: [0.01, 0.01, 0.01], roughness: 0.6 }],
    ];
  },
};

const [ARM, LANTERN] = [0.95, 5.7];
/** A lantern of four panes, wider at its top. */
const PANES: readonly P2[] = [
  [LANTERN, 0.17],
  [LANTERN + 0.62, 0.29],
];
export const LAMPS: LampLook = {
  every: 24,
  light: [ARM, LANTERN + 0.2],
  colour: [80, 52, 26],
  post() {
    const m = new Mesher();
    turned(
      m,
      [
        [0, 0.34],
        [0.25, 0.34],
        [0.32, 0.25],
        [0.95, 0.22],
        [1.05, 0.28],
        [1.15, 0.17],
        [1.7, 0.12],
        [1.8, 0.15],
        [1.9, 0.1],
        [4.7, 0.07],
        [4.85, 0.13],
        [5, 0.07],
        [6.3, 0.05],
        [6.5, 0.12],
        [6.75, 0],
      ],
      0,
      12,
    );
    for (const side of [-1, 1]) {
      // A volute carries the lantern.
      m.pipe(
        Array.from({ length: 9 }, (_, i): V3 => {
          const a = Math.PI * (1 + i / 8);
          return [side * (ARM / 2 - (Math.cos(a) * ARM) / 2) * 1, 5.45 + Math.sin(a) * 0.42, 0];
        }),
        0.035,
        6,
      );
      m.pipe(
        [
          [0, 4.9, 0],
          [side * 0.3, 4.75, 0],
          [side * 0.42, 5.02, 0],
        ],
        0.028,
        5,
      );
      const x = side * ARM;
      turned(
        m,
        [
          [5.4, 0],
          [5.45, 0.06],
          [LANTERN - 0.05, 0.08],
          [LANTERN, 0.19],
        ],
        x,
        4,
      );
      const top = LANTERN + 0.62;
      turned(
        m,
        [
          [top, 0.33],
          [top + 0.05, 0.33],
          [top + 0.26, 0.12],
          [top + 0.36, 0.13],
          [top + 0.55, 0],
        ],
        x,
        4,
      );
      for (let k = 0; k < 4; k++) {
        const [a, b] = [ring(0.18, LANTERN, 4)[k]!, ring(0.3, top, 4)[k]!];
        m.pipe(
          [
            [a[0] + x, a[1], a[2]],
            [b[0] + x, b[1], b[2]],
          ],
          0.016,
          4,
        );
      }
    }
    return m;
  },
  metal: { baseColor: [0.022, 0.04, 0.033], roughness: 0.45, metallic: 0.4 },
  glass() {
    const m = new Mesher();
    for (const side of [-1, 1]) turned(m, PANES, side * ARM, 4);
    return m;
  },
  glow: { baseColor: [0.4, 0.35, 0.3], emissive: [17, 10.5, 5], atNight: true },
};

/** Metres that one repeat of the painted roadway covers: four lanes. */
const REPEAT = 14.4;
const STEP = 4;
/** Bridges closer to each other than this get one road. */
const GAP = 48;
/** Its edge: a kerb, and the cornice of the bridge below it. */
const KERB: readonly P2[] = [
  [0, 0.02],
  [0.05, 0.16],
  [0.42, 0.16],
  [0.42, -0.35],
  [0.2, -0.75],
  [-0.4, -0.95],
];

/** The road where the course runs over a bridge; everywhere else it is the city's own. */
export function createBridges({ engine, course }: Stage): void {
  const spans: [number, number][] = [];
  course.points.forEach((p, i) => {
    if (!p.deck) return;
    const s = i * SPACING;
    const last = spans.at(-1);
    if (last && s - last[1] < GAP) last[1] = s;
    else spans.push([s, s]);
  });
  const road = along(course).lifted(0.03);
  const place = engine.createTransforms(1);
  place.write(Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1));
  const asphalt = engine.addMaterial({
    baseColor: [1, 1, 1],
    roughness: 1,
    layer: SURFACES["lm-road"]!,
    porosity: 1,
  });
  const stone = engine.addMaterial({
    baseColor: [0.5, 0.45, 0.38],
    roughness: 1,
    layer: SURFACES["lm-limestone"]!,
    tiling: 0.25,
  });
  const add = (mesh: MeshData, material: MaterialId): void => {
    engine.addBatch({
      mesh: engine.addMesh(mesh),
      material,
      transforms: place,
      instances: Uint32Array.of(0),
      castsShadow: false,
    });
  };
  const mirrored = KERB.map(([u, v]): P2 => [-u, v]).toReversed();
  for (const [from, to] of spans) {
    if (to - from < STEP) continue;
    const top = strip(road, from, to, STEP, 5, (at, out) => {
      const half = wide(course, at) + 0.35;
      for (let c = 0; c < 5; c++) out[c] = half * (c / 2 - 1);
    });
    for (let i = 0; i < top.vertices.length; i += 8) {
      top.vertices[i + 6] = top.vertices[i + 6]! / REPEAT + 0.5;
      top.vertices[i + 7] = top.vertices[i + 7]! / REPEAT;
    }
    add(top, asphalt);
    add(
      merge([
        extrude(road, from, to, STEP, (at) => wide(course, at) + 0.3, KERB),
        extrude(road, from, to, STEP, (at) => -wide(course, at) - 0.3, mirrored),
      ]),
      stone,
    );
  }
}
