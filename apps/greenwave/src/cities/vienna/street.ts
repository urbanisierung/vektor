/** What stands in the streets of Vienna: slim signals, lamps on ropes across the road, trams beside the Ring with rails and wires, advertising columns with a green dome. */
import type { Material } from "@vektor/engine";
import { strip } from "@vektor/racing";
import { Mesher, type V3 } from "@vektor/shell";
import { type Course, placeAt, SPACING } from "../../course/course";
import { type Part, shine, type Stage } from "../../part";
import { along, merge, wide } from "../../street/along";
import { hoods, type SignalLook } from "../../street/signals";
import type { Planted } from "../../street/trees";
import { GAP } from "../../street/walls";

type P2 = readonly [number, number];
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] as const;
/** Three axes and a place as a matrix, upright: `right` and `ahead` are x and z on the ground. */
const upright = ([rx, rz]: P2, x: number, y: number, z: number, scale = 1): number[] => [
  rx * scale,
  0,
  rz * scale,
  0,
  0,
  1,
  0,
  0,
  -rz,
  0,
  rx,
  0,
  x,
  y,
  z,
  1,
];

const HEAD = 3.7;
const HIGH = 5.6;
const ARM = 3.6;
const SIGNAL = { lamp: 0.2, rows: [0.5, 0, -0.5], glass: 0.24 } as const;
/** Grey masts, black heads in a black board with a white edge; one over the road, one beside it. */
export const SIGNALS: SignalLook = {
  behind: 6,
  ...SIGNAL,
  heads: [
    [ARM, HIGH],
    [0, HEAD - 0.6],
  ],
  parts() {
    const [post, head, dark, edge] = [new Mesher(), new Mesher(), new Mesher(), new Mesher()];
    post.pipe(
      [
        [0, 0, 0],
        [0, HIGH + 0.9, 0],
      ],
      0.09,
      10,
    );
    post.pipe(
      [
        [0, HIGH + 0.55, 0],
        [ARM + 0.3, HIGH + 0.85, 0],
      ],
      0.05,
      8,
    );
    post.box([0, 0.5, 0], [0.17, 0.5, 0.17], 0.03);
    for (const at of this.heads) {
      const [x, y] = at;
      head.box([x, y, 0.08], [0.24, 0.8, 0.15], 0.07);
      dark.box([x, y, 0.05], [0.42, 0.98, 0.02], 0.02);
      for (const side of [-1, 1]) {
        edge.box([x + side * 0.44, y, 0.055], [0.03, 1.02, 0.02]);
        edge.box([x, y + side * 1, 0.055], [0.44, 0.03, 0.02]);
      }
      hoods(head, dark, at, SIGNAL);
    }
    return [
      [post, { baseColor: [0.3, 0.31, 0.31], roughness: 0.4, metallic: 0.5 }],
      [head, { baseColor: [0.02, 0.022, 0.022], roughness: 0.4 }],
      [dark, { baseColor: [0.01, 0.01, 0.01], roughness: 0.6 }],
      [edge, { baseColor: [0.7, 0.7, 0.68], emissive: [0.12, 0.12, 0.11], roughness: 0.5 }],
    ];
  },
};

/** Metres of the course beside which trams run: the Ring from the Opera to behind the Stock Exchange. */
export const RING = [4080, 6120] as const;
/** From the course's edge to the middle of the track, and from there to a rail. */
const TRACK = 2.5;
const RAIL = 0.72;
const WIRE = 5.7;

/** From one rope to the next, and how high they hang. */
const EVERY = 27;
const ROPE = 8.6;
const LAMP = ROPE - 0.55;
/** Lamps that give light: so many metres ahead, and behind the camera. */
const [AHEAD, BEHIND] = [150, 45];
const OUTER = Math.cos(1.2);
const INNER = Math.cos(0.55);
const COLOUR = [118, 88, 54] as const;

/** Ropes from mast to mast with two lamps under each, as they hang over most streets of the city. */
export function createRopes({ engine, course }: Stage): Part {
  const posts: number[] = [];
  const ropes: number[] = [];
  const hung: number[] = [];
  const spots: number[] = [];
  for (let s = 14; s < course.length - 8; s += EVERY) {
    const [x, y, z, way] = placeAt(course, s, [0, 0, 0, 0]);
    const right: P2 = [-Math.cos(way), Math.sin(way)];
    const trams = s > RING[0] && s < RING[1];
    const out = wide(course, s) + (trams ? TRACK + 2 : 0.42);
    const crossing = course.signals.some((q) => Math.abs(q.s - s) < GAP + 1);
    for (const side of [-1, 1])
      if (!crossing)
        posts.push(...upright(right, x + right[0] * out * side, y, z + right[1] * out * side));
    ropes.push(...upright(right, x, y, z, out));
    const half = wide(course, s) * 0.46;
    for (const side of [-1, 1]) {
      const [lx, lz] = [x + right[0] * half * side, z + right[1] * half * side];
      hung.push(...upright(right, lx, y + LAMP, lz));
    }
    spots.push(x, y + LAMP - 0.2, z);
  }
  const add = (mesh: Mesher, material: Material, matrices: readonly number[]): void => {
    const count = matrices.length / 16;
    const transforms = engine.createTransforms(count);
    transforms.write(Float32Array.from(matrices));
    engine.addBatch({
      mesh: engine.addMesh(mesh.build(40)),
      material: engine.addMaterial(material),
      transforms,
      instances: Uint32Array.from({ length: count }, (_, i) => i),
      castsShadow: false,
    });
  };
  const post = new Mesher();
  post.lathe(
    [
      [0, 0.2],
      [0.9, 0.18],
      [1, 0.12],
      [ROPE + 0.5, 0.075],
      [ROPE + 0.6, 0],
    ],
    10,
    [0, 0, 0],
    "y",
  );
  const metal: Material = { baseColor: [0.12, 0.15, 0.14], roughness: 0.45, metallic: 0.5 };
  add(post, metal, posts);
  // A metre wide to each side; its matrix stretches it.
  const rope = new Mesher();
  rope.pipe(
    Array.from({ length: 9 }, (_, i): V3 => {
      const t = i / 4 - 1;
      return [t, ROPE + 0.45 * t * t - 0.02, 0];
    }),
    0.022,
    4,
  );
  add(rope, { baseColor: [0.03, 0.03, 0.03], roughness: 0.7 }, ropes);
  const [bell, glass] = [new Mesher(), new Mesher()];
  bell.lathe(
    [
      [0, 0.36],
      [0.06, 0.38],
      [0.2, 0.3],
      [0.32, 0.12],
      [0.52, 0.05],
      [0.66, 0],
    ],
    14,
    [0, 0, 0],
    "y",
  );
  glass.lathe(
    [
      [-0.12, 0],
      [-0.09, 0.2],
      [0.02, 0.33],
    ],
    14,
    [0, 0, 0],
    "y",
  );
  add(bell, { baseColor: [0.3, 0.32, 0.32], roughness: 0.4, metallic: 0.6 }, hung);
  add(glass, { baseColor: [0.4, 0.37, 0.32], emissive: [30, 22, 13], atNight: true }, hung);

  const { camera, environment, lights } = engine;
  const count = spots.length / 3;
  return {
    update() {
      const on = environment.lamps;
      if (on < 0.05) return;
      const [cx, cz] = [camera.position[0]!, camera.position[2]!];
      const [fx, fz] = [camera.target[0]! - cx, camera.target[2]! - cz];
      const size = Math.hypot(fx, fz) || 1;
      for (let i = 0; i < count; i++) {
        const [dx, dz] = [spots[i * 3]! - cx, spots[i * 3 + 2]! - cz];
        const far = dx * dx + dz * dz;
        if (far > AHEAD * AHEAD) continue;
        if ((dx * fx + dz * fz) / size < 0 && far > BEHIND * BEHIND) continue;
        shine(
          lights,
          spots[i * 3]!,
          spots[i * 3 + 1]!,
          spots[i * 3 + 2]!,
          27,
          COLOUR[0] * on,
          COLOUR[1] * on,
          COLOUR[2] * on,
          0,
          -1,
          0,
          OUTER,
          INNER,
        );
      }
    },
  };
}

/** Chestnuts beyond the finish: the first of the long avenue into the Prater, in four rows, and some around the square. */
function avenue(to: number[]): void {
  const put = (x: number, z: number): void => {
    to.push(Math.round(x * 4), Math.round(4.1 * 4), Math.round(z * 4));
  };
  const [ux, uz] = [0.79, 0.613];
  for (let k = 0; k < 30; k++)
    for (const side of [-17, -9, 9, 17]) {
      const s = k * 9 + (Math.abs(side) > 9 ? 4 : 0);
      put(3020 + ux * s - uz * side, -1532 + uz * s + ux * side);
    }
  // Around the station and on the far side of the square.
  for (let k = 0; k < 13; k++) put(3036 + k * 2.2, -1690 + k * 9.5);
  for (let k = 0; k < 9; k++) put(2948 + k * 7.5, -1518 - Math.sin(k) * 1.5);
}

/** The great wheel, and from where to where on the course nothing may hide it: x, z and the wheel's radius. */
const WHEEL = [3256.6, -1515.4, 34] as const;
const SEEN = 8900;

/** The map's trees without those that would stand on the tracks or between the finish and the great wheel. */
export function offTracks({ places }: Planted, { points }: Course): Planted {
  const at = new Int16Array(Uint8Array.from(atob(places), (c) => c.charCodeAt(0)).buffer);
  const near = points.slice(RING[0] / SPACING, RING[1] / SPACING);
  const last = points.slice(SEEN / SPACING);
  const hides = (x: number, z: number): boolean =>
    last.some((p) => {
      const [vx, vz] = [WHEEL[0] - p.x, WHEEL[1] - p.z];
      const long = Math.hypot(vx, vz);
      const share = ((x - p.x) * vx + (z - p.z) * vz) / long / long;
      const beside = Math.abs((x - p.x) * vz - (z - p.z) * vx) / long;
      return share > 0 && share < 0.9 && beside < WHEEL[2] * share + 5;
    });
  const left: number[] = [];
  for (let i = 0; i < at.length; i += 3) {
    const [x, z] = [at[i]! / 4, at[i + 2]! / 4];
    if (near.every((p) => Math.hypot(p.x - x, p.z - z) > p.half + TRACK + 2.2) && !hides(x, z))
      left.push(at[i]!, at[i + 1]!, at[i + 2]!);
  }
  avenue(left);
  const bytes = new Uint8Array(Int16Array.from(left).buffer);
  return { count: left.length / 3, places: btoa(String.fromCharCode(...bytes)) };
}

/** Two cars on one joint, red below and white above, as they have run around the Ring since the seventies. Its front looks to -z. */
export function tram(): readonly (readonly [Mesher, Material])[] {
  const [red, white, glass, lit, dark, lamp, tail] = Array.from(
    { length: 7 },
    () => new Mesher(),
  ) as [Mesher, Mesher, Mesher, Mesher, Mesher, Mesher, Mesher];
  const HALF = 1.1;
  for (const [mid, half] of [
    [-5, 4.75],
    [5, 4.75],
  ] as const) {
    red.box([0, 0.95, mid], [HALF, 0.5, half], 0.1);
    white.box([0, 2.68, mid], [HALF, 0.26, half], 0.12);
    white.box([0, 3.0, mid], [HALF - 0.16, 0.12, half - 0.2], 0.1);
    white.box([0, 1.52, mid], [HALF + 0.004, 0.09, half], 0.03);
    lit.box([0, 2.0, mid], [HALF - 0.05, 0.42, half - 0.12]);
    for (const side of [-1, 1]) {
      for (let i = 0; i <= 6; i++)
        white.box(
          [side * (HALF - 0.02), 2, mid + (i / 3 - 1) * (half - 0.08)],
          [0.035, 0.44, i % 3 ? 0.06 : 0.13],
        );
      // Doors in pairs.
      for (const z of [-2.9, 2.9])
        dark.box([side * (HALF + 0.004), 1.1, mid + z], [0.01, 0.46, 0.62]);
    }
    dark.box([0, 0.32, mid], [HALF - 0.14, 0.16, half - 0.7], 0.03);
    dark.box([0, 3.2, mid], [0.6, 0.1, 1.5], 0.04);
  }
  dark.box([0, 1.75, 0], [HALF - 0.12, 1.2, 0.34], 0.04);
  for (const end of [-1, 1]) {
    // Both ends lean back a little; a wide pane, the line's sign over it.
    const z = end * 9.78;
    red.box([0, 0.95, z], [HALF - 0.12, 0.48, 0.1], 0.08);
    glass.box([0, 2.02, z], [HALF - 0.14, 0.46, 0.05], 0.04);
    white.box([0, 2.66, z], [HALF - 0.12, 0.24, 0.08], 0.08);
    lit.box([0, 2.7, z + end * 0.08], [0.5, 0.13, 0.012]);
    for (const x of [-0.72, 0.72])
      (end < 0 ? lamp : tail).box([x, 0.95, z + end * 0.1], [0.11, 0.11, 0.02], 0.03);
    dark.box([0, 0.45, z], [HALF - 0.2, 0.09, 0.16], 0.04);
  }
  // The bow that takes the current.
  dark.pipe(
    [
      [0, 3.3, -4],
      [0, 4.3, -5.4],
      [0, WIRE - 0.45, -4.2],
    ],
    0.035,
    5,
  );
  dark.box([0, WIRE - 0.44, -4.2], [0.75, 0.025, 0.05]);
  return [
    [red, { baseColor: [0.42, 0.012, 0.014], roughness: 0.32, clearcoat: 0.8 }],
    [white, { baseColor: [0.62, 0.6, 0.54], roughness: 0.4, clearcoat: 0.5 }],
    [glass, { baseColor: [0.01, 0.012, 0.014], roughness: 0.06, clearcoat: 1 }],
    [lit, { baseColor: [0.4, 0.38, 0.32], emissive: [2.7, 2.3, 1.6] }],
    [dark, { baseColor: [0.02, 0.02, 0.022], roughness: 0.6 }],
    [lamp, { baseColor: [0.5, 0.5, 0.45], emissive: [16, 14, 10] }],
    [tail, { baseColor: [0.2, 0.01, 0.01], emissive: [7, 0.1, 0.05] }],
  ];
}
/** Where one stands: metre of the course, and on which side of it. Those on the right look ahead, the others come towards you. */
export const TRAMS: readonly (readonly [number, -1 | 1])[] = [
  [4230, 1],
  [4405, -1],
  [4640, 1],
  [4930, -1],
  [5120, 1],
  [5290, -1],
  [5520, 1],
  [5800, -1],
  [5960, 1],
];

/** Rails in their bed and the wire over them on both sides of the Ring, and the trams. */
export function createTrams({ engine, course }: Stage): Part {
  const road = along(course).lifted(0.05);
  const place = engine.createTransforms(1);
  place.write(Float32Array.from(IDENTITY));
  const PIECE = 136;
  const lay =
    (side: number, off: number, half: number, rise = 0) =>
    (from: number, to: number) => {
      const mesh = strip(road, from, to, 4, 2, (s, out) => {
        const middle = side * (wide(course, s) + TRACK) + off;
        out[0] = middle - half;
        out[1] = middle + half;
      });
      if (rise) for (let i = 1; i < mesh.vertices.length; i += 8) mesh.vertices[i]! += rise;
      return mesh;
    };
  const kinds: [Material, ReturnType<typeof lay>[]][] = [
    [
      { baseColor: [0.105, 0.1, 0.095], roughness: 0.75, porosity: 1 },
      [-1, 1].map((side) => lay(side, 0, 1.35)),
    ],
    [
      { baseColor: [0.5, 0.5, 0.52], roughness: 0.22, metallic: 1 },
      [-1, 1].flatMap((side) => [-RAIL, RAIL].map((r) => lay(side, r, 0.035, 0.012))),
    ],
  ];
  const { signals } = course;
  // Junctions stay free: the walls have gaps there, and others cross.
  const stretches: P2[] = [];
  let from: number = RING[0];
  for (const { s } of signals)
    if (s > RING[0] && s < RING[1]) {
      if (s - GAP > from + 8) stretches.push([from, s - GAP]);
      from = s + GAP;
    }
  stretches.push([from, RING[1]]);
  const pieces = stretches.flatMap(([a, b]) =>
    Array.from({ length: Math.ceil((b - a) / PIECE) }, (_, i): P2 => [
      a + i * PIECE,
      Math.min(b, a + (i + 1) * PIECE),
    ]),
  );
  for (const [look, strips] of kinds) {
    const material = engine.addMaterial(look);
    for (const [a, b] of pieces)
      engine.addBatch({
        mesh: engine.addMesh(merge(strips.map((one) => one(a, b)))),
        material,
        transforms: place,
        instances: Uint32Array.of(0),
        castsShadow: false,
      });
  }
  const wires = new Mesher();
  for (const side of [-1, 1]) {
    const path: V3[] = [];
    for (let s: number = RING[0]; s <= RING[1]; s += 12) {
      const [x, y, z, way] = placeAt(course, s, [0, 0, 0, 0]);
      const out = side * (wide(course, s) + TRACK);
      path.push([x - Math.cos(way) * out, y + WIRE, z + Math.sin(way) * out]);
    }
    wires.pipe(path, 0.018, 3);
  }
  engine.addBatch({
    mesh: engine.addMesh(wires.build()),
    material: engine.addMaterial({ baseColor: [0.03, 0.025, 0.02], roughness: 0.6 }),
    transforms: place,
    instances: Uint32Array.of(0),
    castsShadow: false,
  });

  const transforms = engine.createTransforms(TRAMS.length);
  const spots: number[] = [];
  transforms.write(
    Float32Array.from(
      TRAMS.flatMap(([s, side]) => {
        const [x, y, z, way] = placeAt(course, s, [0, 0, 0, 0]);
        const right: P2 = [-Math.cos(way), Math.sin(way)];
        const out = side * (wide(course, s) + TRACK);
        const at: V3 = [x + right[0] * out, y + 0.06, z + right[1] * out];
        const ahead: P2 = [Math.sin(way) * side, Math.cos(way) * side];
        spots.push(...at, ...ahead);
        // -z of the model looks ahead.
        return [-ahead[1], 0, ahead[0], 0, 0, 1, 0, 0, -ahead[0], 0, -ahead[1], 0, ...at, 1];
      }),
    ),
  );
  for (const [mesh, material] of tram())
    engine.addBatch({
      mesh: engine.addMesh(mesh.build(35)),
      material: engine.addMaterial(material),
      transforms,
      instances: Uint32Array.from(TRAMS, (_, i) => i),
    });
  const { camera, lights } = engine;
  return {
    update() {
      for (let i = 0; i < TRAMS.length; i++) {
        const o = i * 5;
        const [x, y, z] = [spots[o]!, spots[o + 1]!, spots[o + 2]!];
        if (Math.hypot(camera.position[0]! - x, camera.position[2]! - z) > 170) continue;
        const [ax, az] = [spots[o + 3]!, spots[o + 4]!];
        // Its windows light the ground beside it, its lamps the rails ahead.
        shine(lights, x + ax * 4, y + 2, z + az * 4, 10, 13, 11, 7.5);
        shine(lights, x - ax * 5, y + 2, z - az * 5, 10, 13, 11, 7.5);
        shine(lights, x + ax * 10, y + 1, z + az * 10, 28, 50, 42, 28, ax, -0.12, az, 0.8, 0.97);
      }
    },
  };
}

const paper = (r: number, g: number, b: number): Material => ({
  baseColor: [r, g, b],
  emissive: [r * 0.16, g * 0.15, b * 0.13],
  roughness: 0.7,
});
/** Round pillars with posters, a cornice and a little dome: as old as the Ring. */
export function createPillars({ engine, course }: Stage): void {
  const matrices: number[] = [];
  let left = false;
  for (let s = 3050; s < course.length - 60; s += 190) {
    const at = course.signals.some((q) => Math.abs(q.s - s) < GAP + 3) ? s + 24 : s;
    const [x, y, z, way] = placeAt(course, at, [0, 0, 0, 0]);
    const right: P2 = [-Math.cos(way), Math.sin(way)];
    const trams = at > RING[0] && at < RING[1];
    const out = (wide(course, at) + (trams ? TRACK * 2 + 0.6 : 1.5)) * (left ? -1 : 1);
    matrices.push(...upright(right, x + right[0] * out, y, z + right[1] * out));
    left = !left;
  }
  const [body, dome] = [new Mesher(), new Mesher()];
  const posters = [new Mesher(), new Mesher(), new Mesher(), new Mesher()] as const;
  const R = 0.72;
  dome.lathe(
    [
      [0, R + 0.1],
      [0.35, R + 0.1],
      [0.42, R],
    ],
    20,
    [0, 0, 0],
    "y",
  );
  body.lathe(
    [
      [0.4, R],
      [3.1, R],
    ],
    20,
    [0, 0, 0],
    "y",
  );
  dome.lathe(
    [
      [3.08, R],
      [3.12, R + 0.16],
      [3.3, R + 0.18],
      [3.36, R],
      [3.6, R * 0.86],
      [3.85, R * 0.5],
      [3.95, 0.14],
      [4.15, 0.07],
      [4.4, 0],
    ],
    20,
    [0, 0, 0],
    "y",
  );
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < 8; i++) {
      const [a, b] = [(i + 0.06) / 8, (i + 0.94) / 8].map((t) => t * Math.PI * 2) as [
        number,
        number,
      ];
      const [low, high] = row ? [1.85, 2.95] : [0.6, 1.72];
      const r = R + 0.012;
      const mid = (a + b) / 2;
      // Two halves, so that they follow the round.
      for (const [p, q] of [
        [a, mid],
        [mid, b],
      ] as const)
        posters[(i * 3 + row * 2) % 4]!.face(
          [
            [Math.cos(p) * r, low, Math.sin(p) * r],
            [Math.cos(p) * r, high, Math.sin(p) * r],
            [Math.cos(q) * r, high, Math.sin(q) * r],
            [Math.cos(q) * r, low, Math.sin(q) * r],
          ],
          [Math.cos(mid), 0, Math.sin(mid)],
        );
    }
  const transforms = engine.createTransforms(matrices.length / 16);
  transforms.write(Float32Array.from(matrices));
  for (const [mesh, material] of [
    [body, { baseColor: [0.42, 0.4, 0.35], roughness: 0.8 }],
    [dome, { baseColor: [0.03, 0.085, 0.06], roughness: 0.45, metallic: 0.2 }],
    [posters[0], paper(0.55, 0.1, 0.07)],
    [posters[1], paper(0.62, 0.5, 0.16)],
    [posters[2], paper(0.07, 0.2, 0.36)],
    [posters[3], paper(0.6, 0.57, 0.5)],
  ] as const)
    engine.addBatch({
      mesh: engine.addMesh(mesh.build(35)),
      material: engine.addMaterial(material),
      transforms,
      instances: Uint32Array.from({ length: matrices.length / 16 }, (_, i) => i),
      castsShadow: false,
    });
}
