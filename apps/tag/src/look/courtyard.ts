/** The courtyard as one sees it: concrete from the level's boxes, and what only decorates it. */
import { type Engine, LightKind, type MeshData, type Rgb, setLight } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import { Kind } from "@vektor/tag-wasm";
import { layDetails } from "./details";
import type { Materials } from "./materials";
import { type Block, blocksOf, Bucket, type Buckets, hash, type Hole, layConcrete } from "./sheets";

const HALF = 24;

/** Rolled steel within the box: two flanges, a web, stiffeners. */
function beam(m: Mesher, b: Block): void {
  const size = b.max.map((v, k) => v - b.min[k]!);
  const long = size.indexOf(Math.max(...size));
  // The web stands between the flanges, along the taller side; of a post it does not matter.
  const tall = long === 1 ? 0 : 1;
  const wide = 3 - long - tall;
  const mid = b.min.map((v, k) => (v + b.max[k]!) / 2);
  const part = (at: [number, number, number], half: [number, number, number], bevel = 0.004) => {
    const [p, h] = [[...mid], [0, 0, 0]];
    [long, tall, wide].forEach((axis, k) => {
      p[axis] = k === 0 ? b.min[long]! + at[0] : mid[axis]! + at[k]!;
      h[axis] = half[k]!;
    });
    m.box(p as unknown as V3, h as unknown as V3, bevel);
  };
  const [L, T, W] = [size[long]! / 2, size[tall]! / 2, size[wide]! / 2];
  const flange = 0.014;
  for (const s of [-1, 1]) part([L, s * (T - flange), 0], [L, flange, W]);
  part([L, 0, 0], [L, T - 2 * flange, 0.008], 0);
  const count = Math.max(2, Math.round((2 * L) / 1.5) + 1);
  for (let i = 0; i < count; i++) {
    const x = 0.012 + ((2 * L - 0.024) * i) / (count - 1);
    part([x, 0, 0], [0.008, T - 2 * flange, W - 0.004], 0);
    if (i === 0 || i === count - 1) continue;
    // A bolted splice now and then.
    if (i % 3 !== 1) continue;
    for (const s of [-1, 1]) part([x + 0.18, 0, s * 0.014], [0.14, T * 0.72, 0.006], 0.002);
    for (const dx of [0.08, 0.18, 0.28])
      for (const dy of [-0.4, 0.4])
        for (const s of [-1, 1]) part([x + dx, dy * T, s * 0.026], [0.011, 0.011, 0.007], 0);
  }
}

/** Panes with a gap, their green edges, cross bars below and steel clamps. */
function walkway(b: Block, buckets: Buckets, steel: Mesher, clamps: Mesher): void {
  const along = b.max[0] - b.min[0] > b.max[2] - b.min[2] ? 0 : 2;
  const across = 2 - along;
  const [a0, a1, c0, c1] = [
    b.min[along]!,
    b.max[along]!,
    b.min[across]! + 0.02,
    b.max[across]! - 0.02,
  ];
  const top = b.max[1];
  const count = Math.max(1, Math.round((a1 - a0) / 1.5));
  const pitch = (a1 - a0) / count;
  const at = (a: number, y: number, c: number): V3 => (along === 0 ? [a, y, c] : [c, y, a]);
  const none = [0, 1, 2, 3].map(() => [0, 0] as const);
  for (let i = 0; i <= count; i++) {
    const a = Math.min(Math.max(a0 + i * pitch, a0 + 0.04), a1 - 0.04);
    const half = at(0.03, 0.06, (c1 - c0) / 2 - 0.2).map(Math.abs) as unknown as V3;
    steel.box(at(a, top - 0.13, (c0 + c1) / 2), half, 0.004);
    for (const c of [c0 + 0.3, c1 - 0.3]) {
      clamps.box(at(a, top + 0.004, c), [0.045, 0.006, 0.045], 0.004);
      clamps.pipe([at(a, top + 0.008, c), at(a, top + 0.016, c)], 0.014, 8);
    }
    if (i === count) break;
    const [p, q] = [a0 + i * pitch + 0.008, a0 + (i + 1) * pitch - 0.008];
    const low = top - 0.05;
    for (const [y, s] of [
      [top, 1],
      [low, -1],
    ] as const) {
      const n: V3 = [0, s, 0];
      buckets("glass").quad(
        [at(p, y, c0), at(q, y, c0), at(q, y, c1), at(p, y, c1)],
        [n, n, n, n],
        none,
        n,
      );
    }
    const edge = (from: [number, number], to: [number, number], n: V3): void =>
      buckets("glassEdge").quad(
        [
          at(from[0], low, from[1]),
          at(to[0], low, to[1]),
          at(to[0], top, to[1]),
          at(from[0], top, from[1]),
        ],
        [n, n, n, n],
        none,
        n,
      );
    edge([p, c0], [q, c0], at(0, 0, -1));
    edge([p, c1], [q, c1], at(0, 0, 1));
    edge([p, c0], [p, c1], at(-1, 0, 0));
    edge([q, c0], [q, c1], at(1, 0, 0));
  }
}

/** A deep-set window in a wall whose room side looks along `axis` towards `side`. */
interface Window {
  axis: 0 | 2;
  side: 1 | -1;
  plane: number;
  /** Middle along the wall, sill, width, height. */
  u: number;
  sill: number;
  w: number;
  h: number;
  depth: number;
  lit: boolean;
}

const holeOf = (o: Window): Hole => {
  const box = (s: number, y: number, d: number): V3 =>
    o.axis === 0 ? [o.plane + d, y, o.u + s] : [o.u + s, y, o.plane + d];
  return { min: box(-o.w / 2, o.sill, -0.01), max: box(o.w / 2, o.sill + o.h, 0.01) };
};

function windowIn(o: Window, buckets: Buckets, frame: Mesher): void {
  const at = (s: number, y: number, d: number): V3 =>
    o.axis === 0 ? [o.plane - o.side * d, y, o.u + s] : [o.u + s, y, o.plane - o.side * d];
  const [w, y0, y1, d] = [o.w / 2, o.sill, o.sill + o.h, o.depth];
  const none = [0, 1, 2, 3].map(() => [0, 0] as const);
  const wall = (p: V3[], n: V3, name = "tread"): void =>
    buckets(name).quad(p, [n, n, n, n], none, n);
  const across = (s: number): V3 => (o.axis === 0 ? [0, 0, s] : [s, 0, 0]);
  wall([at(-w, y0, 0), at(-w, y0, d), at(-w, y1, d), at(-w, y1, 0)], across(1));
  wall([at(w, y0, 0), at(w, y0, d), at(w, y1, d), at(w, y1, 0)], across(-1));
  wall([at(-w, y0, 0), at(w, y0, 0), at(w, y0, d), at(-w, y0, d)], [0, 1, 0]);
  wall([at(-w, y1, 0), at(w, y1, 0), at(w, y1, d), at(-w, y1, d)], [0, -1, 0]);
  const near = Math.abs(o.plane) <= HALF;
  const front: V3 = o.axis === 0 ? [o.side, 0, 0] : [0, 0, o.side];
  wall([at(-w, y0, d), at(w, y0, d), at(w, y1, d), at(-w, y1, d)], front, o.lit ? "lit" : "window");
  const bar = (s: number, y: number, hs: number, hy: number): void =>
    frame.box(
      at(s, y, d - 0.04),
      o.axis === 0 ? [0.035, hy, hs] : [hs, hy, 0.035],
      near ? 0.006 : 0,
    );
  const t = 0.03;
  bar(-w + t, (y0 + y1) / 2, t, o.h / 2);
  bar(w - t, (y0 + y1) / 2, t, o.h / 2);
  bar(0, y0 + t, w, t);
  bar(0, y1 - t, w, t);
  if (o.w > 1.3) bar(0, (y0 + y1) / 2, t * 0.7, o.h / 2);
  if (o.h > 1.8) bar(0, y0 + o.h * 0.3, w, t * 0.7);
}

const share = (part: number, ...keys: number[]): boolean => hash(...keys, 7) < part;

/** What stands behind the walls, seen over them. North and east, so that the sun comes in. */
const TOWERS: readonly Block[] = [
  { min: [-14, 0, -44], max: [4, 34, -32], kind: Kind.concrete },
  { min: [4, 0, -40], max: [7, 38, -35], kind: Kind.concrete },
  { min: [31, 0, -16], max: [44, 27, 6], kind: Kind.concrete },
  { min: [33, 0, 6], max: [38, 31, 10], kind: Kind.concrete },
];

function windows(): Window[] {
  const out: Window[] = [];
  // Slots in the enclosure, above anything a runner reaches.
  for (let z = -17; z <= 13; z += 2) {
    out.push({
      axis: 0,
      side: -1,
      plane: HALF,
      u: z,
      sill: 9.5,
      w: 1,
      h: 2.75,
      depth: 0.6,
      lit: share(0.12, z, 1),
    });
  }
  for (let i = 0; i < 6; i++) {
    const u = -18.7 + 2.6 * i;
    out.push({
      axis: 2,
      side: -1,
      plane: HALF,
      u,
      sill: 10.3,
      w: 1.7,
      h: 2.4,
      depth: 0.5,
      lit: share(0.3, i, 2),
    });
  }
  for (let z = 7; z <= 17; z += 2) {
    out.push({
      axis: 0,
      side: 1,
      plane: -HALF,
      u: z,
      sill: 9.5,
      w: 1,
      h: 2.75,
      depth: 0.6,
      lit: share(0.2, z, 3),
    });
  }
  const grid = (
    axis: 0 | 2,
    side: 1 | -1,
    plane: number,
    from: number,
    to: number,
    high: number,
  ): void => {
    for (let u = from + 1; u < to; u += 2)
      for (let sill = 13; sill < high - 2; sill += 3)
        out.push({
          axis,
          side,
          plane,
          u,
          sill,
          w: 1.4,
          h: 1.9,
          depth: 0.7,
          lit: share(0.05, u, sill),
        });
  };
  grid(2, 1, -32, -14, 4, 34);
  grid(0, -1, 31, -16, 6, 27);
  return out;
}

/** Ivy over an edge: strands of folded leaves, darker inside. `out` points away from the wall. */
function ivy(buckets: Buckets, from: V3, to: V3, out: V3, drop: number, strands: number): void {
  for (let s = 0; s < strands; s++) {
    const r = (k: number): number => hash(from[0], from[2], s, k);
    const t = r(1);
    // Thick in the middle of a clump, thin at its ends.
    const length =
      drop * (0.25 + 0.75 * r(2)) * Math.sin(Math.PI * Math.min(0.97, 0.06 + 0.9 * t)) ** 0.7;
    const p = from.map((v, k) => v + (to[k]! - v) * t) as [number, number, number];
    const side: V3 = [out[2], 0, -out[0]];
    let drift = 0;
    for (let y = -0.12; y < length; y += 0.055) {
      const q = (k: number): number => hash(s, from[0] + from[2], y, k);
      drift += (q(1) - 0.5) * 0.05;
      const lift = 0.05 + 0.12 * q(2) + 0.1 * Math.max(0, 0.3 - y);
      const size = (0.035 + 0.045 * q(3)) * (1 - (0.4 * y) / drop);
      const at: V3 = [
        p[0] + side[0] * (drift + 0.1 * (q(4) - 0.5)) + out[0] * lift,
        p[1] - y + (y < 0 ? 0.02 : 0),
        p[2] + side[2] * (drift + 0.1 * (q(4) - 0.5)) + out[2] * lift,
      ];
      const turn = (q(5) - 0.5) * 2.4;
      const [c, d] = [Math.cos(turn), Math.sin(turn)];
      const wide: V3 = [side[0] * c + out[0] * d, 0.25 * (q(6) - 0.5), side[2] * c + out[2] * d];
      const tilt = 0.35 + 0.7 * q(7);
      const tip: V3 = [out[0] * tilt, -1, out[2] * tilt];
      const corner = (a: number, b: number, fold: number): V3 =>
        [0, 1, 2].map(
          (k) => at[k]! + size * (a * wide[k]! + b * tip[k]! + fold * out[k]!),
        ) as unknown as V3;
      const ring = [
        corner(0, -0.5, 0),
        corner(0.75, 0.25, 0.22),
        corner(0, 1.3, 0.1),
        corner(-0.75, 0.25, 0.22),
      ];
      const up = 0.3 + 0.5 * q(8);
      const n = (x: number, way: number): V3 => {
        const v = [0, 1, 2].map((k) => way * (out[k]! + x * wide[k]!) + (k === 1 ? up : 0));
        const l = Math.hypot(...v);
        return v.map((e) => e / l) as unknown as V3;
      };
      const bucket = buckets(`leaves${lift < 0.09 ? 2 : q(9) < 0.65 ? 0 : 1}`);
      const none = ring.map(() => [0, 0] as const);
      for (const way of [1, -1]) {
        const front = out.map((v) => v * way) as unknown as V3;
        bucket.quad(ring, [n(0, way), n(0.4, way), n(0, way), n(-0.4, way)], none, front);
      }
    }
  }
}

/** A steel door, flat on the wall so that nobody takes it for a way out. */
function door(
  frame: Mesher,
  metal: Mesher,
  axis: 0 | 2,
  plane: number,
  side: number,
  u: number,
  y: number,
): void {
  const at = (s: number, h: number, d: number): V3 =>
    axis === 0 ? [plane + side * d, y + h, u + s] : [u + s, y + h, plane + side * d];
  const half = (s: number, h: number, d: number): V3 => (axis === 0 ? [d, h, s] : [s, h, d]);
  frame.box(at(-0.53, 1.06, 0.02), half(0.04, 1.06, 0.03), 0.005);
  frame.box(at(0.53, 1.06, 0.02), half(0.04, 1.06, 0.03), 0.005);
  frame.box(at(0, 2.14, 0.02), half(0.57, 0.04, 0.03), 0.005);
  metal.box(at(0, 1.05, 0.008), half(0.48, 1.04, 0.012), 0.003);
  for (let i = 0; i < 9; i++)
    frame.box(at(0, 0.3 + i * 0.045, 0.024), half(0.3, 0.012, 0.008), 0.002);
  frame.box(at(0.38, 1.05, 0.035), half(0.02, 0.09, 0.018), 0.004);
  frame.box(at(0.33, 1.05, 0.06), half(0.07, 0.011, 0.011), 0.004);
}

/** Lamps under the terraces: position and which way is open. */
export function lampSpots(): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < 12; i++) out.push([-22 + 4 * i, 2.5, -20.6]);
  for (const z of [-15, -10.4, -6, 7.5, 11, 14.6]) out.push([-19.6, 2.5, z]);
  for (let i = 0; i < 6; i++) out.push([18.5, 2.5, -14.6 + 5.8 * i]);
  return out;
}

/** Everything but the lights, by the name of its material. */
export function courtyardMeshes(solids: Float32Array): Map<string, MeshData> {
  const made = new Map<string, Bucket>();
  const buckets: Buckets = (name) => {
    let b = made.get(name);
    if (!b) made.set(name, (b = new Bucket()));
    return b;
  };
  const [steel, frame, clamp, lamp, doors, bars] = [0, 1, 2, 3, 4, 5].map(() => new Mesher()) as [
    Mesher,
    Mesher,
    Mesher,
    Mesher,
    Mesher,
    Mesher,
  ];

  const blocks = blocksOf(solids);
  const slots = windows();
  const holes = slots.map(holeOf);
  layConcrete(blocks, buckets, holes);
  layConcrete(TOWERS, (name) => buckets(`far ${name}`), holes);
  for (const o of slots) {
    if (Math.abs(o.plane) > HALF) windowIn(o, (name) => buckets(`far ${name}`), bars);
    else windowIn(o, buckets, frame);
  }
  for (const b of blocks) {
    if (b.kind === Kind.steel) beam(steel, b);
    else if (b.kind === Kind.glass) walkway(b, buckets, steel, clamp);
  }

  for (const [x, y, z] of lampSpots()) {
    frame.box([x, y - 0.03, z], [0.17, 0.03, 0.09], 0.01);
    lamp.box([x, y - 0.075, z], [0.145, 0.022, 0.065], 0.015);
    for (const s of [-0.09, 0, 0.09]) frame.box([x + s, y - 0.1, z], [0.005, 0.006, 0.09], 0.002);
    // Its conduit along the soffit.
    frame.pipe(
      [
        [x, y - 0.015, z - 0.09],
        [x, y - 0.015, z - (y > 0 ? 1.6 : 0)],
      ],
      0.011,
      6,
    );
  }
  for (const x of [-14, -2, 10, 18]) door(frame, doors, 2, -HALF, 1, x, 0);
  for (const z of [-12, 14.4]) door(frame, doors, 0, -21, 1, z, 0);
  for (const z of [-9, 4, 15]) door(frame, doors, 0, 19.5, -1, z, 0);
  // Rain pipes in the corners.
  for (const [x, z] of [
    [23.88, 18.6],
    [-23.88, -17.2],
    [23.88, -23.8],
  ] as const) {
    frame.pipe(
      [
        [x, 3, z],
        [x, 13.7, z],
      ],
      0.055,
      12,
    );
    for (let y = 4; y < 13; y += 3)
      frame.pipe(
        [
          [x, y, z],
          [x, y + 0.05, z],
        ],
        0.068,
        12,
      );
    frame.box([x, 13.75, z], [0.11, 0.12, 0.11], 0.02);
  }

  const clump = (from: V3, to: V3, out: V3, drop: number, strands: number): void =>
    ivy(buckets, from, to, out, drop, strands);
  clump([-23, 11.6, -17.5], [-13, 11.6, -17.5], [0, 0, 1], 2.4, 60);
  clump([2, 11.6, -17.5], [8.5, 11.6, -17.5], [0, 0, 1], 1.6, 34);
  clump([13, 14, -24], [22, 14, -24], [0, 0, 1], 5, 60);
  clump([24, 14, 13.6], [24, 14, 18.8], [-1, 0, 0], 4.2, 40);
  clump([-20, 14, -9], [-20, 14, -2], [1, 0, 0], 2.8, 46);
  clump([-24, 14, 17], [-24, 14, 23.5], [1, 0, 0], 4.5, 40);
  clump([4, 14, 24], [16, 14, 24], [0, 0, -1], 4.5, 60);
  clump([19, 14, 19.4], [19, 14, 22], [-1, 0, 0], 5, 22);

  layDetails(buckets);
  buckets("steel").add(steel.build(35));
  buckets("far frame").add(bars.build(35));
  buckets("frame").add(frame.build(35));
  buckets("clamp").add(clamp.build(35));
  buckets("door").add(doors.build(35));
  buckets("lamp").add(lamp.build(35));
  return new Map([...made].map(([name, b]) => [name, b.build()]));
}

const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

export function createCourtyard(engine: Engine, solids: Float32Array, look: Materials): void {
  const transforms = engine.createTransforms(1);
  transforms.write(IDENTITY);
  const instances = new Uint32Array([0]);
  for (const [name, data] of courtyardMeshes(solids)) {
    // "board2" is the third of its kind; what is far stays out of the shadow maps.
    const [, far, base, digit] = /^(far )?(\D+)(\d?)$/.exec(name)!;
    const found = look[base as keyof Materials];
    const material = typeof found === "object" ? found[Number(digit)]! : found;
    const castsShadow = !far && !/^(lamp|clamp|white|yellow|black|plate|grate|litter)/.test(name);
    engine.addBatch({ mesh: engine.addMesh(data), material, transforms, instances, castsShadow });
  }

  const { environment, lights } = engine;
  // Four in the afternoon: the sun stands in the south-west, 36 degrees high.
  const sun: Rgb = [-0.62, 0.59, 0.52];
  const l = Math.hypot(...sun);
  environment.sun.direction = [sun[0] / l, sun[1] / l, sun[2] / l];
  environment.sun.color = [3.2, 2.65, 1.95];
  environment.exposure = 1;
  environment.sky = 3.2;
  environment.rain = 0;
  environment.wetness = 0.7; // it rained in the morning
  environment.fogColor = [0, 0, 0]; // the haze takes its light from the sun and the sky
  environment.fogDensity = 0.0015;
  lampSpots().forEach(([x, y, z], i) =>
    setLight(lights, i, {
      kind: LightKind.spot,
      position: [x, y - 0.12, z],
      direction: [0, -1, 0],
      color: [2.4, 1.5, 0.72],
      range: 6.5,
      inner: 0.5,
      outer: 1.35,
    }),
  );
  engine.setLightVolume({ min: [-HALF, 0, -HALF], max: [HALF, 14, HALF] });
  engine.setReflectionProbes([
    { position: [0, 4.5, 1], min: [-24, 0, -17], max: [24, 14, 24] },
    { position: [-4, 1.4, -20.5], min: [-24, 0, -24], max: [24, 2.5, -17] },
    { position: [-19.4, 1.4, -10], min: [-21, 0, -17], max: [-17, 2.5, -4] },
    { position: [-19.4, 1.4, 11], min: [-21, 0, 5], max: [-17, 2.5, 17] },
    { position: [18.3, 1.4, 0], min: [17, 0, -17], max: [19.5, 2.5, 17] },
    { position: [-6, 8.3, -20], min: [-24, 6.5, -24], max: [12, 10.6, -17.5] },
    { position: [0, 1.6, 0], min: [-2.1, 0, -6], max: [2.1, 7.5, 6] },
    { position: [20.5, 4.6, 8], min: [17, 3, 3], max: [24, 6.1, 13] },
  ]);
}
