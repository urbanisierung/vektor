/**
 * Bakes packages/people/src/fans/parts.ts: four heads and a hand with few triangles for people in the stands and beside the pitch, from
 * the players' anatomy.bin (MakeHuman, CC0; see README.md). Run from anywhere: `node bake/fans.mjs`, then `vp fmt` in packages/people.
 */
import { readFileSync, writeFileSync } from "node:fs";

const file = readFileSync(new URL("../src/squad/body/anatomy.bin", import.meta.url));
const buffer = file.buffer.slice(file.byteOffset, file.byteOffset + file.length);
const length = file.readUInt32LE(0);
const { count, unit, pieces, morphs } = JSON.parse(file.subarray(4, 4 + length));
let o = 4 + length;
const after = (bytes) => {
  const from = o;
  o += Math.ceil(bytes / 4) * 4;
  return from;
};
const metres = (n) => Float32Array.from(new Int16Array(buffer, after(n * 2), n), (x) => x * unit);
const words = (n) => [...new Uint16Array(buffer, after(n * 2), n)];
const at = metres((count + 2) * 3);
after(count * 4);
after(count * 4);
for (const name of Object.keys(pieces)) pieces[name] = pieces[name].map(words);
for (const name of Object.keys(morphs))
  morphs[name] = { of: words(morphs[name]), by: metres(morphs[name] * 3) };

const sub = (a, b) => a.map((x, i) => x - b[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const threes = (list) =>
  Array.from({ length: list.length / 3 }, (_, i) => list.slice(i * 3, i * 3 + 3));
const point = (p, i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];

/** Collapses the cheapest edge until `want` triangles are left; points stay where they are. `dear`: what a place is worth. */
function simplify(faces, points, want, dear) {
  faces = faces.map((t) => [...t]);
  const Q = new Map();
  const plane = (i, n, d, w) => {
    const q = Q.get(i) ?? Q.set(i, new Float64Array(10)).get(i);
    const v = [...n, d];
    let k = 0;
    for (let a = 0; a < 4; a++) for (let b = a; b < 4; b++) q[k++] += v[a] * v[b] * w;
  };
  const edges = new Map();
  for (const t of faces) {
    const n = cross(sub(points[t[1]], points[t[0]]), sub(points[t[2]], points[t[0]]));
    const l = Math.hypot(...n) || 1e-12;
    const u = n.map((x) => x / l);
    for (let k = 0; k < 3; k++) {
      plane(t[k], u, -dot(u, points[t[0]]), l);
      const [a, b] = [t[k], t[(k + 1) % 3]];
      const key = `${Math.min(a, b)},${Math.max(a, b)}`;
      edges.set(key, edges.has(key) ? null : [a, b, u]);
    }
  }
  // Edges of holes stay in place.
  for (const e of edges.values()) {
    if (!e) continue;
    const [a, b, u] = e;
    const along = sub(points[b], points[a]);
    const n = cross(along, u);
    const l = Math.hypot(...n) || 1e-12;
    const v = n.map((x) => x / l);
    for (const i of [a, b]) plane(i, v, -dot(v, points[a]), 4 * dot(along, along));
  }
  const cost = (i, j) => {
    const [a, b] = [Q.get(i), Q.get(j)];
    const v = [...points[j], 1];
    let [sum, k] = [0, 0];
    for (let r = 0; r < 4; r++)
      for (let c = r; c < 4; c++, k++) sum += (a[k] + b[k]) * v[r] * v[c] * (r === c ? 1 : 2);
    const far = sub(points[i], points[j]);
    return (sum + 1e-7 * dot(far, far)) * dear(points[i]);
  };
  while (faces.length > want) {
    const around = new Map();
    for (const t of faces) for (const i of t) (around.get(i) ?? around.set(i, []).get(i)).push(t);
    const tries = [];
    for (const t of faces)
      for (let k = 0; k < 3; k++)
        for (const [i, j] of [
          [t[k], t[(k + 1) % 3]],
          [t[(k + 1) % 3], t[k]],
        ])
          tries.push([cost(i, j), i, j]);
    tries.sort((a, b) => a[0] - b[0]);
    const touched = new Set();
    let left = faces.length - want;
    for (const [, i, j] of tries) {
      if (left <= 0 || touched.size > faces.length / 6) break;
      const near = around.get(i);
      const all = [...near, ...around.get(j)].flat();
      if (all.some((x) => touched.has(x))) continue;
      const ring = (x) => new Set(around.get(x).flat());
      const both = [...ring(i)].filter((x) => x !== i && x !== j && ring(j).has(x));
      const shared = near.filter((t) => t.includes(j)).length;
      if (both.length !== shared) continue;
      const flips = near.some((t) => {
        if (t.includes(j)) return false;
        const [a, b] = [t, t.map((x) => (x === i ? j : x))].map((s) =>
          cross(sub(points[s[1]], points[s[0]]), sub(points[s[2]], points[s[0]])),
        );
        return dot(a, b) < 0.25 * Math.hypot(...a) * Math.hypot(...b);
      });
      if (flips) continue;
      for (const x of all) touched.add(x);
      for (const t of near) t[t.indexOf(i)] = j;
      Q.get(i).forEach((x, k) => (Q.get(j)[k] += x));
      left -= shared;
    }
    if (!touched.size) break;
    faces = faces.filter((t) => new Set(t).size === 3);
  }
  return faces;
}

const shaped = (shape) => {
  const out = at.slice();
  for (const [name, x] of Object.entries(shape)) {
    const { of, by } = morphs[name];
    for (let i = 0; i < of.length; i++)
      for (let c = 0; c < 3; c++) out[of[i] * 3 + c] += by[i * 3 + c] * x;
  }
  return out;
};
const normalsOf = (p, list) => {
  const n = new Float64Array(p.length);
  for (const t of threes(list)) {
    const [a, b, c] = t.map((i) => point(p, i));
    const u = cross(sub(b, a), sub(c, a));
    for (const i of t) for (let k = 0; k < 3; k++) n[i * 3 + k] += u[k];
  }
  return n;
};

/** In the order of `PEOPLE` in body.ts. */
const FACES = [
  { caucasian: 1, "head-oval": 0.5, "chin-jaw-drop+": 0.2, "nose-hump+": 0.3 },
  {
    caucasian: 0.8,
    asian: 0.2,
    "head-oval": 0.7,
    "chin-width-": 0.8,
    "chin-bones-": 0.8,
    "chin-prominent-": 0.4,
    "nose-scale-horiz-": 0.6,
    "nose-scale-vert-": 0.4,
    "nose-volume-": 0.5,
    "eye-scale+": 0.6,
    "mouth-upperlip-volume+": 0.6,
    "mouth-lowerlip-volume+": 0.6,
    "head-scale-horiz-": 0.3,
    "head-fat-": 0.2,
  },
  {
    caucasian: 0.7,
    african: 0.3,
    "head-round": 0.7,
    "head-fat+": 0.7,
    "cheek-volume+": 0.6,
    "nose-volume+": 0.5,
    "head-age-incr": 0.5,
    "chin-width+": 0.4,
  },
  {
    caucasian: 0.6,
    asian: 0.4,
    "head-rectangular": 0.6,
    "head-age-incr": 0.3,
    "nose-hump+": 0.5,
    "chin-bones+": 0.4,
  },
];
const EYE = [1.6888, -0.07697];
const SIZE = 0.95;
/** From a player of 1.80 m to somebody in the stands, whose eyes are 1.63 m up. */
const seated = ([x, y, z]) => [x * SIZE, 1.63 + (y - EYE[0]) * SIZE, -0.079 + (z - EYE[1]) * SIZE];
const mean = threes([...at]);
const headFaces = simplify(
  threes(pieces.head[1]),
  mean,
  560,
  // The face counts more than the back of the head and the neck.
  ([, y, z]) => (z < -0.04 && y > 1.58 ? 9 : z < 0.02 && y > 1.55 ? 2 : 0.5),
);
/** For the middle distance. */
const farFaces = simplify(threes(pieces.head[0]), mean, 140, ([, y, z]) =>
  z < -0.04 && y > 1.58 ? 4 : y > 1.55 ? 2 : 0.5,
);
/** The nearest way out of the head: how far its skin lies from the middle of the skull in a direction. */
const reach = (p, dir) => {
  const middle = [0, EYE[0], -0.004];
  let best = 0;
  for (const t of threes(pieces.head[1])) {
    const [a, b, c] = t.map((i) => sub(point(p, i), middle));
    const [e, f] = [sub(b, a), sub(c, a)];
    const h = cross(dir, f);
    const det = dot(e, h);
    if (Math.abs(det) < 1e-12) continue;
    const s = a.map((x) => -x);
    const u = dot(s, h) / det;
    const q = cross(s, e);
    const v = dot(dir, q) / det;
    if (u < -1e-3 || v < -1e-3 || u + v > 1.001) continue;
    const r = dot(f, q) / det;
    // Ears are not the skull.
    if (r > 0.05 && r < 0.125 && (best === 0 || r < best)) best = r;
  }
  return best || 0.09;
};
/** Directions of a cap: `SKULL[0]` around from the front to the right, `SKULL[1]` from 0.6 below to the crown. */
const SKULL = [16, 8];

const wrist = [0.408, 0.93, 0.004];
const turn = 0.25;
const hangs = ([x, y, z]) => {
  const [dx, dy] = [x - wrist[0], (y - wrist[1]) * (y < 0.84 ? 0.95 : 1)];
  // Fingers at ease lie side by side.
  const spread = 1 - 0.4 * Math.min(1, Math.max(0, (0.87 - y) / 0.06));
  return [
    0.224 + dx * Math.cos(turn) + dy * Math.sin(turn),
    0.885 + dy * Math.cos(turn) - dx * Math.sin(turn),
    (z - wrist[2]) * spread,
  ];
};
const handAll = threes(pieces.armR[1]).filter((t) => t.every((i) => mean[i][1] < 0.965));
const handFaces = simplify(handAll, mean, 190, () => 1);

const numbers = new Map();
/** Faces with points numbered from 0, and which those were. */
const own = (faces) => {
  numbers.clear();
  const list = faces.flat().map((i) => numbers.get(i) ?? numbers.set(i, numbers.size).get(i));
  return { list, of: [...numbers.keys()] };
};
const packed = (Kind, list) =>
  Buffer.from(new Uint8Array(Kind.from(list).buffer)).toString("base64");
const mesh = (p, finest, of, put, spin = 0) => {
  const n = normalsOf(p, finest);
  return {
    at: packed(
      Int16Array,
      of.flatMap((i) => put(point(p, i)).map((x) => Math.round(x * 10000))),
    ),
    normals: packed(
      Int8Array,
      of.flatMap((i) => {
        const [x, y, z] = point(n, i);
        const l = Math.hypot(x, y, z) || 1;
        const [c, s] = [Math.cos(spin), Math.sin(spin)];
        return [x * c + y * s, y * c - x * s, z].map((v) => Math.round((v / l) * 127));
      }),
    ),
  };
};
const head = own(headFaces);
const far = own(farFaces);
const heads = FACES.map((shape) => {
  const p = shaped(shape);
  const skull = [];
  for (let j = 0; j <= SKULL[1]; j++)
    for (let i = 0; i < SKULL[0]; i++) {
      const az = (i / SKULL[0]) * Math.PI * 2;
      const el = -0.6 + (j / SKULL[1]) * (0.6 + Math.PI / 2);
      const c = Math.cos(el);
      skull.push(
        Math.round(reach(p, [Math.sin(az) * c, Math.sin(el), -Math.cos(az) * c]) * SIZE * 10000),
      );
    }
  const eyes = [count, count + 1].map((i) => seated(point(p, i)).map((x) => Math.round(x * 10000)));
  const finest = pieces.head[2];
  return {
    near: mesh(p, finest, head.of, seated),
    far: mesh(p, finest, far.of, seated),
    skull,
    eyes,
  };
});
const hand = own(handFaces);
const parts = {
  near: packed(Uint16Array, head.list),
  far: packed(Uint16Array, far.list),
  heads,
  hand: {
    indices: packed(Uint16Array, hand.list),
    ...mesh(at, pieces.armR[2], hand.of, hangs, turn),
  },
};
writeFileSync(
  new URL("../../../packages/people/src/fans/parts.ts", import.meta.url),
  `/** Made by apps/football/bake/fans.mjs from MakeHuman's CC0 data; do not edit. Tenths of a millimetre, normals in 127ths, base64. */
export const SKULL = ${JSON.stringify(SKULL)} as const;
export const PARTS = ${JSON.stringify(parts)} as const;
`,
);
console.log(farFaces.length, headFaces.length, head.of.length, handFaces.length, hand.of.length);
