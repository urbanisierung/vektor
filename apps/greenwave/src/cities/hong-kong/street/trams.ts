/**
 * The double-deck trams of the island: two tracks in the asphalt of Des Voeux Road, Hennessy Road and King's Road, their wires
 * overhead, and trams that wait beside the course (`trams.json`, from `make-trams.ts`). Its own model: the nose towards -z, the
 * road at y 0, the doors on the left.
 */
import type { Material, MeshData } from "@vektor/engine";
import { strip } from "@vektor/racing";
import { Mesher, type V3 } from "@vektor/shell";
import { Shape } from "@vektor/shell/shape";
import { placeAt } from "../../../course/course";
import { type Part, shine, type Stage } from "../../../part";
import { along, merge, wide } from "../../../street/along";
import { GAP } from "../../../street/walls";
import waiting from "./trams.json";

/** Of a track's middle from that of the street, and of a rail from that of the track (1067 mm gauge). */
const TRACK = 1.7;
const RAIL = 0.533;
export const RAILS: readonly number[] = [-1, 1].flatMap((t) =>
  [-1, 1].map((r) => t * TRACK + r * RAIL),
);
/** Metres of the course where the line runs. */
export const LINES: readonly (readonly [number, number])[] = [
  [20, 300],
  [1000, 3500],
  [3640, 5000],
];

const WIDE = 0.99;
const LONG = 4.15;
/** Half the way round, seen from above: x of the points of a curved end, in half widths. */
const BOW = [1, 0.82, 0.55, 0.2, -0.2, -0.55, -0.82, -1] as const;
type P2 = readonly [number, number];
const nose = (u: number): number => LONG - 0.02 - 0.36 * u * u;
/** The outline, x and z: the right side, the front, the left side, the back. */
const RING: readonly P2[] = [
  ...BOW.map((u): P2 => [u * WIDE, -nose(u)]),
  ...BOW.map((u): P2 => [-u * WIDE, nose(u)]),
];
const ringAt = (y: number, inset: number): V3[] =>
  RING.map(([x, z]) => [(x * (WIDE - inset)) / WIDE, y, (z * (LONG - inset)) / LONG]);

/** A skin around the tram between two rings. */
function band(m: Mesher, y0: number, y1: number, inset = 0.012, into = inset): void {
  const [low, high] = [ringAt(y0, inset), ringAt(y1, into)];
  RING.forEach((_, i) => {
    const j = (i + 1) % RING.length;
    const out: V3 = [low[i]![0] + low[j]![0], 0, (low[i]![2] + low[j]![2]) / 6];
    m.face([low[i]!, low[j]!, high[j]!, high[i]!], out);
  });
}

export function tramModel() {
  const [paint, accent, cream, dark, warm, ceiling, head, tail, sign] = Array.from(
    { length: 9 },
    () => new Mesher(),
  ) as [Mesher, Mesher, Mesher, Mesher, Mesher, Mesher, Mesher, Mesher, Mesher];
  // The skirt over the wheels, and the dark below it.
  band(dark, 0.14, 0.4, 0.1);
  band(paint, 0.38, 1.36);
  band(paint, 2.24, 2.98);
  band(paint, 3.82, 4.08);
  for (const y of [0.38, 1.36, 2.24, 2.98, 3.82]) band(cream, y - 0.025, y + 0.025, 0);
  // The roof, rounded.
  band(cream, 4.08, 4.28, 0.012, 0.08);
  band(cream, 4.28, 4.41, 0.08, 0.26);
  band(cream, 4.41, 4.48, 0.26, 0.55);
  cream.face(ringAt(4.48, 0.55), [0, 1, 0]);
  dark.face(ringAt(0.4, 0.05), [0, -1, 0]);

  // Two decks: a warm room behind the posts, the lamps under its ceiling, the upper sash let down.
  for (const [floor, top] of [
    [1.36, 2.24],
    [2.98, 3.82],
  ] as const) {
    band(warm, floor, top - 0.14, 0.08);
    band(ceiling, top - 0.14, top, 0.08);
    band(dark, top - 0.33, top - 0.27, 0.035);
    const mid = (floor + top) / 2;
    const half = (top - floor) / 2;
    for (const side of [-1, 1]) {
      for (let i = 0; i <= 10; i++)
        paint.box([side * (WIDE - 0.047), mid, -3.72 + i * 0.744], [0.035, half, 0.04]);
      // Those who ride: heads and shoulders against the light.
      for (let i = 0; i < 10; i++) {
        if ((i * 7 + side * 3 + Math.round(floor * 5)) % 3 === 0) continue;
        const z = -3.35 + i * 0.744 + ((i * 5) % 3) * 0.07;
        const x = side * (WIDE - 0.068);
        const y = floor + 0.3 + ((i * 3) % 4) * 0.035;
        const flat = (points: readonly P2[]): void =>
          dark.face(
            points.map(([dz, dy]): V3 => [x, y + dy, z + dz]),
            [side, 0, 0],
          );
        flat([
          [-0.19, -0.3],
          [0.19, -0.3],
          [0.15, -0.06],
          [0.06, 0],
          [-0.06, 0],
          [-0.15, -0.06],
        ]);
        flat([
          [-0.05, 0],
          [0.05, 0],
          [0.095, 0.08],
          [0.075, 0.18],
          [0, 0.22],
          [-0.075, 0.18],
          [-0.095, 0.08],
        ]);
      }
    }
    for (const end of [-1, 1])
      for (const u of [-1, -0.34, 0.34, 1]) {
        const x = u * (WIDE - 0.05);
        paint.box([x, mid, end * (nose(u) - 0.045)], [0.035, half, 0.035]);
      }
  }

  // Abstract strokes of paint, other ones on each side.
  for (const side of [-1, 1]) {
    const x = side * (WIDE - 0.006);
    const stroke = (m: Mesher, z: number, w: number, lean: number, low: number, high: number) =>
      m.face(
        [
          [x, low, z],
          [x, low, z + w],
          [x, high, z + w + lean],
          [x, high, z + lean],
        ],
        [side, 0, 0],
      );
    for (const [z, w, lean] of [
      [-3.3, 0.7, 0.6],
      [-2.35, 0.22, 0.6],
      [0.4, 1.25, -0.5],
      [2.55, 0.35, 0.5],
    ] as const) {
      stroke(accent, z * side, w, lean * side, 0.42, 1.33);
      stroke(accent, -z * side * 0.8 - 0.4, w * 0.7, -lean * side, 2.28, 2.94);
    }
    stroke(cream, -1.2 * side, 0.12, 0.6 * side, 0.42, 1.33);
    stroke(cream, 1.5 * side, 0.1, -0.5 * side, 2.28, 2.94);
  }

  // The doors: in at the back, out at the front, both on the left.
  for (const [z, w] of [
    [3.1, 0.55],
    [-3.15, 0.42],
  ] as const) {
    dark.box([-WIDE + 0.008, 1.33, z], [0.006, 0.93, w / 2 + 0.05]);
    warm.box([-WIDE + 0.001, 1.38, z], [0.001, 0.82, w / 2]);
    cream.box([-WIDE + 0.006, 1.4, z], [0.006, 0.82, 0.018]);
  }

  // Faces: the board between the decks, one headlight, tail lamps, bumpers.
  for (const end of [-1, 1]) {
    const z = end * (LONG - 0.035);
    dark.box([0, 2.61, z], [0.56, 0.27, 0.012], 0.01);
    sign.box([0, 2.61, z + end * 0.014], [0.5, 0.21, 0.004]);
    dark.box([0, 0.5, end * (LONG - 0.06)], [0.6, 0.09, 0.06], 0.04);
  }
  // The headlight, round, in its chrome ring.
  for (const [m, r, z] of [
    [cream, 0.19, -LONG + 0.012],
    [head, 0.135, -LONG + 0.004],
  ] as const)
    m.face(
      Array.from({ length: 12 }, (_, i): V3 => {
        const a = (i / 12) * Math.PI * 2;
        return [Math.cos(a) * r, 1.03 + Math.sin(a) * r, z];
      }),
      [0, 0, -1],
    );
  cream.box([0, 0.73, -LONG + 0.015], [0.3, 0.05, 0.008]);
  for (const x of [-0.62, 0.62]) tail.box([x, 0.82, LONG - 0.12], [0.07, 0.09, 0.02], 0.02);
  // The number's box over the front of the roof.
  dark.box([0, 4.575, -3.25], [0.55, 0.175, 0.14], 0.03);
  sign.box([0, 4.57, -3.4], [0.46, 0.12, 0.006]);
  sign.box([0, 4.57, -3.1], [0.46, 0.12, 0.006]);

  // The pole to the wire.
  const pole = new Mesher();
  pole.box([0, 4.55, 0.4], [0.22, 0.08, 0.3], 0.04);
  pole.pipe(
    [
      [0, 4.6, 0.3],
      [0, 5.58, 2.7],
    ],
    0.028,
    5,
  );
  pole.box([0, 5.59, 2.7], [0.04, 0.025, 0.09]);

  const body = [paint, accent, cream, dark, warm, ceiling, head, tail, sign];
  return { paint, accent, cream, dark, warm, ceiling, head, tail, sign, pole, body };
}

/** Paint and strokes: the old dark green, and three bright ones. */
const LIVERIES = [
  [
    [0.006, 0.085, 0.045],
    [0.62, 0.5, 0.24],
  ],
  [
    [0.42, 0.012, 0.09],
    [0.85, 0.36, 0.02],
  ],
  [
    [0.012, 0.09, 0.4],
    [0.02, 0.55, 0.5],
  ],
  [
    [0.75, 0.36, 0.006],
    [0.12, 0.015, 0.25],
  ],
] as const;

const one = (engine: Stage["engine"]) => {
  const place = engine.createTransforms(1);
  place.write(Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1));
  return place;
};
/** Metres of the line in one batch. */
const PIECE = 160;

/** The beds, the rails and the wires along the course, and the posts that carry them. */
function line({ engine, course, ground }: Stage): void {
  const road = along(course);
  const place = one(engine);
  const flat = (middle: number, half: number, lift: number, columns: number) => {
    return (from: number, to: number): MeshData => {
      const mesh = strip(road, from, to, 2, columns, (_, out) => {
        for (let c = 0; c < columns; c++) out[c] = middle + half * ((2 * c) / (columns - 1) - 1);
      });
      const { vertices } = mesh;
      for (let i = 0; i < vertices.length; i += 8)
        vertices[i + 1] = ground(vertices[i]!, vertices[i + 2]!) + lift;
      return mesh;
    };
  };
  const pieces = LINES.flatMap(([from, to]) =>
    Array.from({ length: Math.ceil((to - from) / PIECE) }, (_, i): P2 => [
      from + i * PIECE,
      Math.min(to, from + (i + 1) * PIECE),
    ]),
  );
  const lay = (material: Material, make: (from: number, to: number) => MeshData): void => {
    const id = engine.addMaterial(material);
    for (const [from, to] of pieces)
      engine.addBatch({
        mesh: engine.addMesh(make(from, to)),
        material: id,
        transforms: place,
        instances: Uint32Array.of(0),
        castsShadow: false,
      });
  };
  const beds = [-1, 1].map((t) => flat(t * TRACK, 0.95, 0.035, 3));
  lay({ baseColor: [0.19, 0.18, 0.165], roughness: 0.85, porosity: 0.9 }, (from, to) =>
    merge(beds.map((bed) => bed(from, to))),
  );
  const rails = RAILS.map((d) => flat(d, 0.036, 0.055, 2));
  lay({ baseColor: [0.7, 0.7, 0.72], roughness: 0.38, metallic: 0.55 }, (from, to) =>
    merge(rails.map((rail) => rail(from, to))),
  );

  /** `d` to the right of the middle at `s`, `high` over the road. */
  const at = (s: number, d: number, high: number): V3 => {
    const [x, y, z, way] = placeAt(course, s, [0, 0, 0, 0]);
    const [px, pz] = [x - Math.cos(way) * d, z + Math.sin(way) * d];
    return [px, (Math.abs(d) > 4 ? y : ground(px, pz)) + high, pz];
  };
  const posts: number[] = [];
  lay({ baseColor: [0.12, 0.12, 0.13], roughness: 0.4, metallic: 0.8, lines: true }, (from, to) => {
    const wires = new Shape([4, 4], null, true);
    const stations = Math.ceil((to - from) / 8);
    for (const track of [-TRACK, TRACK])
      wires.line(
        Array.from({ length: stations + 1 }, (_, i) =>
          at(from + ((to - from) * i) / stations, track, 5.6),
        ),
        0.011,
      );
    for (let s = from + 12; s < to; s += 35) {
      if (course.signals.some((q) => Math.abs(q.s - s) < GAP + 2)) continue;
      const half = wide(course, s) + 0.65;
      wires.line(
        [at(s, -half, 6.35), at(s, -TRACK, 5.82), at(s, TRACK, 5.82), at(s, half, 6.35)],
        0.008,
      );
      for (const track of [-TRACK, TRACK])
        wires.line([at(s, track, 5.82), at(s, track, 5.6)], 0.008);
      for (const side of [-1, 1]) posts.push(...at(s, side * half, 0));
    }
    return wires.build();
  });
  const post = new Mesher();
  post.pipe(
    [
      [0, 0, 0],
      [0, 6.45, 0],
    ],
    0.06,
    6,
  );
  const count = posts.length / 3;
  const transforms = engine.createTransforms(count);
  transforms.write(
    Float32Array.from(
      Array.from({ length: count }, (_, i) => [
        1,
        0,
        0,
        0,
        0,
        1,
        0,
        0,
        0,
        0,
        1,
        0,
        ...posts.slice(i * 3, i * 3 + 3),
        1,
      ]).flat(),
    ),
  );
  engine.addBatch({
    mesh: engine.addMesh(post.build(40)),
    material: engine.addMaterial({
      baseColor: [0.09, 0.1, 0.1],
      roughness: 0.45,
      metallic: 0.5,
    }),
    transforms,
    instances: Uint32Array.from({ length: count }, (_, i) => i),
    castsShadow: false,
  });
}

/** Those that wait beside the course, on short pieces of their own track, and the light that falls out of them. */
function standing({ engine, ground }: Stage): Part {
  const count = waiting.length;
  const transforms = engine.createTransforms(count);
  /** x, y, z of each and the unit vector ahead. */
  const where = new Float32Array(count * 5);
  const matrices = new Float32Array(count * 16);
  waiting.forEach(([x = 0, z = 0, heading = 0], i) => {
    const [hx, hz] = [Math.sin(heading), Math.cos(heading)];
    const y = ground(x, z) + 0.04;
    matrices.set([-hz, 0, hx, 0, 0, 1, 0, 0, -hx, 0, -hz, 0, x, y, z, 1], i * 16);
    where.set([x, y, z, hx, hz], i * 5);
  });
  transforms.write(matrices);
  const all = Uint32Array.from({ length: count }, (_, i) => i);
  const add = (mesh: MeshData, material: Material, instances = all): void => {
    engine.addBatch({
      mesh: engine.addMesh(mesh),
      material: engine.addMaterial(material),
      transforms,
      instances,
    });
  };
  const model = tramModel();
  const meshes = { paint: model.paint.build(30), accent: model.accent.build(30) };
  LIVERIES.forEach(([paint, accent], k) => {
    const these = all.filter((i) => i % LIVERIES.length === k);
    if (these.length === 0) return;
    add(meshes.paint, { baseColor: [...paint], roughness: 0.32, clearcoat: 1 }, these);
    add(meshes.accent, { baseColor: [...accent], roughness: 0.35, clearcoat: 1 }, these);
  });
  const rails = new Mesher();
  for (const x of [-RAIL, RAIL]) rails.box([x, -0.005, 0], [0.035, 0.015, 7]);
  const others: [Mesher, Material][] = [
    [model.cream, { baseColor: [0.66, 0.6, 0.45], roughness: 0.4, clearcoat: 0.6 }],
    [model.dark, { baseColor: [0.012, 0.011, 0.01], roughness: 0.6 }],
    [model.warm, { baseColor: [0.3, 0.2, 0.1], emissive: [1.05, 0.58, 0.22] }],
    [model.ceiling, { baseColor: [0.5, 0.45, 0.35], emissive: [3.4, 2.4, 1.25] }],
    [model.head, { baseColor: [0.5, 0.5, 0.45], emissive: [34, 29, 19] }],
    [model.tail, { baseColor: [0.2, 0.01, 0.01], emissive: [7, 0.1, 0.05] }],
    [model.sign, { baseColor: [0.4, 0.4, 0.36], emissive: [6.5, 6, 4.6] }],
    [model.pole, { baseColor: [0.08, 0.08, 0.09], roughness: 0.4, metallic: 0.7 }],
    [rails, { baseColor: [0.55, 0.55, 0.57], roughness: 0.2, metallic: 1 }],
  ];
  for (const [mesh, material] of others) add(mesh.build(30), material);

  const { camera, lights } = engine;
  return {
    update() {
      for (let i = 0; i < count; i++) {
        const o = i * 5;
        const [x, y, z] = [where[o]!, where[o + 1]!, where[o + 2]!];
        const [dx, dz] = [camera.position[0]! - x, camera.position[2]! - z];
        if (dx * dx + dz * dz > 180 * 180) continue;
        const [hx, hz] = [where[o + 3]!, where[o + 4]!];
        // Out of the windows, on the side of the camera; and the headlight on the wet road.
        const side = dx * -hz + dz * hx < 0 ? -1 : 1;
        shine(lights, x - hz * side * 3.8, y + 1.6, z + hx * side * 3.8, 9, 10, 6.5, 3.2);
        shine(
          lights,
          x + hx * 4.4,
          y + 1.05,
          z + hz * 4.4,
          22,
          75,
          64,
          42,
          hx,
          -0.14,
          hz,
          0.8,
          0.96,
        );
      }
    },
  };
}

export function createTrams(stage: Stage): Part {
  line(stage);
  return standing(stage);
}
