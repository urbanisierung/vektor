/**
 * Where the course lies on bridges the map leaves its roads to the game: the roadway with its girder and piers along the course, and
 * the other roads of the low bridges over the canals as flat ground beside it (`overhead/make.ts`).
 */
import type { MaterialId, MeshData } from "@vektor/engine";
import { extrude, strip } from "@vektor/racing";
import { type Course, SPACING } from "../../../course/course";
import type { Stage } from "../../../part";
import { along, merge, wide } from "../../../street/along";
import file from "../overhead/overhead.json";

const STEP = 4;
/** Metres of one mesh. */
const PART = 160;
/** From the course's edge to the outside of the deck, and the girder's depth. */
const LIP = 0.45;
const GIRDER = 1.5;
/** The right half, seen from behind: down the side, in under the bracket, to the middle and beyond. */
const HALF = [
  [LIP, 0.02],
  [LIP, -0.55],
  [-1.5, -0.8],
  [-1.7, -GIRDER],
  [-7, -GIRDER],
] as const;
const LEFT = HALF.map(([u, v]) => [-u, v] as const).toReversed();
/** Metres between piers, and the least height that needs them. */
const EVERY = 36;
const HIGH = 5.5;

interface Deck {
  from: number;
  to: number;
  /** On the Rainbow Bridge, whose model carries it. */
  carried: boolean;
}
/** Middle of the bridge, its direction, and half its length. */
const [X, Z, DX, DZ, LONG] = [3150.8, 2552.9, 0.932, 0.3625, 401];

/** From where to where the course lies on bridges. */
export function decksOf({ points }: Course): Deck[] {
  const out: Deck[] = [];
  points.forEach(({ deck, x, z }, i) => {
    if (!deck) return;
    const [dx, dz] = [x - X, z - Z];
    const carried = Math.abs(dx * DX + dz * DZ) < LONG && Math.abs(dz * DX - dx * DZ) < 25;
    const last = out.at(-1);
    const joins = last?.to === i * SPACING;
    if (joins && last.carried === carried) last.to += SPACING;
    // A step onto the street before and after.
    else out.push({ from: (joins ? i : i - 1) * SPACING, to: (i + 1) * SPACING, carried });
  });
  const end = (points.length - 1) * SPACING;
  return out.map((d) => ({ ...d, from: Math.max(0, d.from), to: Math.min(end, d.to) }));
}

type V3 = readonly [x: number, y: number, z: number];
/** Flat faces with their own corners, counter-clockwise from their front. */
function faces(): { quad(a: V3, b: V3, c: V3, d: V3): void; mesh(): MeshData } {
  const vertices: number[] = [];
  const indices: number[] = [];
  return {
    quad(a, b, c, d) {
      const [u, v] = [0, 1, 2].reduce<[number[], number[]]>(
        ([p, q], k) => [
          [...p, c[k]! - a[k]!],
          [...q, d[k]! - b[k]!],
        ],
        [[], []],
      ) as [[number, number, number], [number, number, number]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const size = Math.hypot(...n) || 1;
      const first = vertices.length / 8;
      for (const p of [a, b, c, d])
        vertices.push(...p, n[0]! / size, n[1]! / size, n[2]! / size, p[0], p[2] + p[1]);
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    },
    mesh: () => ({ vertices: new Float32Array(vertices), indices: new Uint32Array(indices) }),
  };
}
const triples = (list: readonly number[]): V3[] =>
  Array.from(
    { length: list.length / 3 },
    (_, i) => [list[i * 3]!, list[i * 3 + 1]!, list[i * 3 + 2]!] as const,
  );
const up = ([x, y, z]: V3, by: number): V3 => [x, y + by, z];

/** The other roads of the low bridges, and their walls. */
function flats(): { ground: MeshData; walls: MeshData } {
  const [ground, walls] = [faces(), faces()];
  file.flats.forEach((list, n) => {
    // A few millimetres apart where they cross.
    const all = triples(list).map((p) => up(p, (n % 7) * 0.006));
    for (let r = 3; r < all.length; r += 3) {
      const [a, b, c, d] = [all[r - 3]!, all[r - 1]!, all[r + 2]!, all[r]!];
      const [m, o] = [all[r - 2]!, all[r + 1]!];
      ground.quad(a, m, o, d);
      ground.quad(m, b, c, o);
      walls.quad(up(b, -1.2), up(a, -1.2), up(d, -1.2), up(c, -1.2));
    }
  });
  for (const rail of file.rails) {
    const all = triples(rail);
    for (let i = 1; i < all.length; i++) {
      const [a, b] = [all[i - 1]!, all[i]!];
      const long = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      const inward = ([x, y, z]: V3, by: number): V3 => [
        x + ((b[2] - a[2]) / long) * 0.25,
        y + by,
        z - ((b[0] - a[0]) / long) * 0.25,
      ];
      walls.quad(up(a, -1.2), up(b, -1.2), up(b, 0.9), up(a, 0.9));
      walls.quad(up(a, 0.9), up(b, 0.9), inward(b, 0.9), inward(a, 0.9));
      walls.quad(inward(b, -0.1), inward(a, -0.1), inward(a, 0.9), inward(b, 0.9));
    }
  }
  return { ground: ground.mesh(), walls: walls.mesh() };
}

/** Where the course needs a pier: not over itself. */
export function piersOf({ points }: Course, { from, to, carried }: Deck): number[] {
  const out: number[] = [];
  if (carried) return out;
  for (let s = from + EVERY / 2; s < to; s += EVERY) {
    const i = Math.round(s / SPACING);
    const p = points[i]!;
    const below = points.some(
      (q, j) =>
        Math.abs(i - j) > 12 && q.y < p.y && Math.hypot(q.x - p.x, q.z - p.z) < q.half + 3.5,
    );
    if (p.y > HIGH && !below) out.push(i);
  }
  return out;
}

function piers({ points }: Course, which: readonly number[]): MeshData {
  const { quad, mesh } = faces();
  for (const i of which) {
    const [p, q] = [points[i]!, points[Math.min(points.length - 1, i + 1)]!];
    const long = Math.hypot(q.x - p.x, q.z - p.z) || 1;
    const [ax, az] = [(q.x - p.x) / long, (q.z - p.z) / long];
    const at = (across: number, y: number, ahead: number): V3 => [
      p.x - az * across + ax * ahead,
      y,
      p.z + ax * across + az * ahead,
    ];
    const top = p.y - GIRDER;
    // The leg reaches below any ground; the head is wider upwards.
    for (const [low, high, foot, head, deep] of [
      [-4, top - 2, 1.3, 1.3, 0.9],
      [top - 2, top, 1.3, p.half - 1.6, 0.9],
    ] as const) {
      const ring = (y: number, half: number): V3[] => [
        at(-half, y, -deep),
        at(half, y, -deep),
        at(half, y, deep),
        at(-half, y, deep),
      ];
      const [a, b] = [ring(low, foot), ring(high, head)];
      for (let k = 0; k < 4; k++) quad(a[k]!, a[(k + 1) % 4]!, b[(k + 1) % 4]!, b[k]!);
    }
  }
  return mesh();
}

export function createDeck({ engine, course }: Stage): void {
  const road = along(course).lifted(0.02);
  const paint = along(course).lifted(0.035);
  const place = engine.createTransforms(1);
  place.write(Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1));
  const asphalt = engine.addMaterial({
    baseColor: [0.085, 0.085, 0.09],
    roughness: 0.82,
    porosity: 1,
  });
  const concrete = engine.addMaterial({
    baseColor: [0.36, 0.35, 0.33],
    roughness: 0.9,
    porosity: 0.6,
  });
  const white = engine.addMaterial({ baseColor: [0.62, 0.62, 0.6], roughness: 0.6 });
  const add = (mesh: MeshData, material: MaterialId): void => {
    if (mesh.indices.length === 0) return;
    engine.addBatch({
      mesh: engine.addMesh(mesh),
      material,
      transforms: place,
      instances: Uint32Array.of(0),
    });
  };
  /** A line `d` metres from the middle; `d` may follow the edge. */
  const line = (a: number, b: number, d: (s: number) => number, half: number): MeshData =>
    strip(paint, a, b, Math.min(STEP, b - a), 2, (s, out) => {
      out[0] = d(s) - half;
      out[1] = d(s) + half;
    });
  for (const deck of decksOf(course)) {
    const { from, to, carried } = deck;
    const legs = piersOf(course, deck);
    for (let s = from; s < to; s += PART) {
      const end = Math.min(to, s + PART);
      add(
        strip(road, s, end, STEP, 5, (at, out) => {
          const half = wide(course, at) + LIP;
          for (let c = 0; c < 5; c++) out[c] = half * (c / 2 - 1);
        }),
        asphalt,
      );
      if (!carried)
        add(
          merge([
            extrude(road, s, end, STEP, (at) => wide(course, at), HALF),
            extrude(road, s, end, STEP, (at) => -wide(course, at), LEFT),
            piers(
              course,
              legs.filter((i) => i * SPACING >= s && i * SPACING < end),
            ),
          ]),
          concrete,
        );
      const lines = [-1, 1].map((side) =>
        line(s, end, (at) => side * (wide(course, at) - 0.55), 0.08),
      );
      for (let at = s; at + 6 <= end; at += 15) lines.push(line(at, at + 6, () => 0, 0.075));
      add(merge(lines), white);
    }
  }
  const others = flats();
  add(others.ground, asphalt);
  add(others.walls, concrete);
}
