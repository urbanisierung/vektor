/**
 * The bones everybody has, and how they turn into matrices. In the rest pose a person looks along -Z with +X to the
 * right, feet on y = 0, arms hanging a little away from the body, and every bone's axes are those of the world.
 */

const SIDES = ["L", "R"] as const;
/** Parents come first. */
const TREE: [name: string, parent: string | null][] = [
  ["hips", null],
  ["spine", "hips"],
  ["chest", "spine"],
  ["neck", "chest"],
  ["head", "neck"],
  ["jaw", "head"],
];
for (const s of SIDES) {
  TREE.push(
    [`eye${s}`, "head"],
    [`lid${s}`, "head"],
    [`clav${s}`, "chest"],
    [`arm${s}`, `clav${s}`],
    [`fore${s}`, `arm${s}`],
    [`twist${s}`, `fore${s}`],
    [`hand${s}`, `fore${s}`],
  );
  for (const f of ["thumb", "index", "middle", "ring", "little"])
    TREE.push([`${f}1${s}`, `hand${s}`], [`${f}2${s}`, `${f}1${s}`]);
  TREE.push(
    [`thigh${s}`, "hips"],
    [`shin${s}`, `thigh${s}`],
    [`foot${s}`, `shin${s}`],
    [`toe${s}`, `foot${s}`],
  );
}
/** Hem of coats and skirts: columns around the hips from the front to the left, none right in front. */
export const COLUMNS = 10;
export const ROWS = 3;
for (let c = 0; c < COLUMNS; c++)
  for (let r = 0; r < ROWS; r++) TREE.push([`hem${c}_${r}`, r ? `hem${c}_${r - 1}` : "hips"]);
/** Two ends of a scarf, and a plait or a veil. */
export const TAIL = 4;
for (const t of ["scarfA", "scarfB", "plait"])
  for (let r = 0; r < TAIL; r++)
    TREE.push([`${t}${r}`, r ? `${t}${r - 1}` : t === "plait" ? "head" : "chest"]);

export const BONES = TREE.length;
const INDEX = new Map(TREE.map(([name], i) => [name, i]));
/** Index of a bone. For setup, not for every frame. */
export function bone(name: string): number {
  const i = INDEX.get(name);
  if (i === undefined) throw new RangeError(`no bone ${name}`);
  return i;
}
export const PARENT = Int16Array.from(TREE, ([, parent]) => (parent ? bone(parent) : -1));

/** What makes one body different from another. Metres, or factors with 1 for the average. */
export interface Build {
  height: number;
  /** Breadth of the shoulders and of the hips. */
  shoulders: number;
  hips: number;
  /** Flesh on limbs and body. */
  weight: number;
  /** Extra girth in front, metres. */
  belly: number;
  bust: number;
  /** Size of the head against the height; children have large ones. */
  head: number;
}
export const AVERAGE: Build = {
  height: 1.7,
  shoulders: 1,
  hips: 1,
  weight: 1,
  belly: 0,
  bust: 0,
  head: 1,
};

export const FINGERS = ["thumb", "index", "middle", "ring", "little"] as const;
/** Knuckle from the wrist along the arm, across towards the thumb, and the length, for a hand of 18 cm. */
const KNUCKLES: Readonly<Record<string, readonly [number, number, number]>> = {
  thumb: [0.032, 0.026, 0.062],
  index: [0.088, 0.027, 0.074],
  middle: [0.092, 0.008, 0.082],
  ring: [0.087, -0.011, 0.075],
  little: [0.078, -0.028, 0.058],
};
/** Unit direction of a hanging arm in the rest pose, to the right. */
export const ARM = [0.42, -Math.sqrt(1 - 0.42 * 0.42), 0] as const;

/** Rest positions, three floats per bone. */
export function restPose(b: Build): Float32Array {
  const rest = new Float32Array(BONES * 3);
  const k = b.height / 1.7;
  const set = (name: string, x: number, y: number, z: number): void => {
    rest.set([x * k, y * k, z * k], bone(name) * 3);
  };
  set("hips", 0, 0.93, 0);
  set("spine", 0, 1.05, 0.005);
  set("chest", 0, 1.2, 0.01);
  set("neck", 0, 1.425, 0.02);
  // The head's pivot is where the skull sits; its own middle is higher.
  set("head", 0, 1.525, 0.004);
  const head = b.head;
  const up = (y: number): number => 1.525 + y * head;
  set("jaw", 0, up(0.045), 0.02 * head);
  for (const s of SIDES) {
    const x = s === "L" ? -1 : 1;
    set(`eye${s}`, x * 0.0315 * head, up(0.07), -0.072 * head);
    set(`lid${s}`, x * 0.0315 * head, up(0.07), -0.072 * head);
    set(`clav${s}`, x * 0.02, 1.4, -0.01);
    const w = 0.158 * b.shoulders;
    const arm = (along: number): [number, number] => [w + ARM[0] * along, 1.372 + ARM[1] * along];
    set(`arm${s}`, x * w, 1.372, 0.01);
    const [ex, ey] = arm(0.28);
    set(`fore${s}`, x * ex, ey, 0.01);
    const [tx, ty] = arm(0.4);
    set(`twist${s}`, x * tx, ty, 0.01);
    const [hx, hy] = arm(0.525);
    set(`hand${s}`, x * hx, hy, 0.01);
    for (const f of FINGERS) {
      const [along, across, length] = KNUCKLES[f]!;
      // Palms look at the thighs: across is towards -Z. The thumb leaves the palm at an angle.
      const [ax, ay] = arm(0.525 + along);
      const spread = f === "thumb" ? 0.6 : 0;
      const [bx, by] = arm(0.525 + along + length * 0.5 * Math.cos(spread));
      set(`${f}1${s}`, x * ax, ay, 0.01 - across);
      set(`${f}2${s}`, x * bx, by, 0.01 - across - length * 0.5 * Math.sin(spread));
    }
    const h = 0.086 * b.hips;
    set(`thigh${s}`, x * h, 0.885, 0.005);
    set(`shin${s}`, x * h * 1.02, 0.485, -0.008);
    set(`foot${s}`, x * h * 1.04, 0.105, 0.012);
    set(`toe${s}`, x * h * 1.12, 0.035, -0.118);
  }
  for (let c = 0; c < COLUMNS; c++) {
    const a = ((c + 0.5) / COLUMNS) * Math.PI * 2;
    for (let r = 0; r < ROWS; r++) {
      const out = 1 + r * 0.12;
      set(
        `hem${c}_${r}`,
        -Math.sin(a) * 0.155 * b.hips * out,
        0.93 - r * 0.17,
        -Math.cos(a) * 0.125 * out - b.belly * Math.max(0, Math.cos(a)) * 0.6,
      );
    }
  }
  for (let r = 0; r < TAIL; r++) {
    set(`scarfA${r}`, -0.055, 1.38 - r * 0.085, -0.125);
    set(`scarfB${r}`, 0.05, 1.38 - r * 0.075, 0.125);
    set(`plait${r}`, 0.012, up(0.02) - r * 0.085, 0.1 * head);
  }
  return rest;
}

/** A body in motion. All arrays are written in place. */
export interface Rig {
  readonly rest: Float32Array;
  /** Rotation of each bone against its parent, quaternions xyzw. */
  readonly turn: Float32Array;
  /** Where the hips are in the world. */
  readonly root: Float32Array;
  /** Results: rotation and position of each bone in the world. */
  readonly world: Float32Array;
  readonly at: Float32Array;
}

export function createRig(rest: Float32Array): Rig {
  const turn = new Float32Array(BONES * 4);
  for (let i = 3; i < turn.length; i += 4) turn[i] = 1;
  return {
    rest,
    turn,
    root: rest.slice(0, 3),
    world: turn.slice(),
    at: rest.slice(),
  };
}

/** World rotation and position of bones `from` up to `to`, whose parents are done. */
export function solve(rig: Rig, from = 0, to = BONES): void {
  const { rest, turn, root, world, at } = rig;
  for (let i = from; i < to; i++) {
    const p = PARENT[i]!;
    const q = i * 4;
    const o = i * 3;
    if (p < 0) {
      for (let c = 0; c < 4; c++) world[q + c] = turn[q + c]!;
      for (let c = 0; c < 3; c++) at[o + c] = root[c]!;
      continue;
    }
    multiply(world, q, world, p * 4, turn, q);
    rotate(
      at,
      o,
      world,
      p * 4,
      rest[o]! - rest[p * 3]!,
      rest[o + 1]! - rest[p * 3 + 1]!,
      rest[o + 2]! - rest[p * 3 + 2]!,
    );
    for (let c = 0; c < 3; c++) at[o + c]! += at[p * 3 + c]!;
  }
}

/** Column-major matrices from the rest pose to the world. */
export function toMatrices(rig: Rig, out: Float32Array): void {
  const { rest, world, at } = rig;
  for (let i = 0; i < BONES; i++) {
    const m = i * 16;
    const o = i * 3;
    const x = world[i * 4]!;
    const y = world[i * 4 + 1]!;
    const z = world[i * 4 + 2]!;
    const w = world[i * 4 + 3]!;
    out[m] = 1 - 2 * (y * y + z * z);
    out[m + 1] = 2 * (x * y + z * w);
    out[m + 2] = 2 * (x * z - y * w);
    out[m + 3] = 0;
    out[m + 4] = 2 * (x * y - z * w);
    out[m + 5] = 1 - 2 * (x * x + z * z);
    out[m + 6] = 2 * (y * z + x * w);
    out[m + 7] = 0;
    out[m + 8] = 2 * (x * z + y * w);
    out[m + 9] = 2 * (y * z - x * w);
    out[m + 10] = 1 - 2 * (x * x + y * y);
    out[m + 11] = 0;
    const rx = rest[o]!;
    const ry = rest[o + 1]!;
    const rz = rest[o + 2]!;
    for (let c = 0; c < 3; c++)
      out[m + 12 + c] =
        at[o + c]! - (out[m + c]! * rx + out[m + 4 + c]! * ry + out[m + 8 + c]! * rz);
    out[m + 15] = 1;
  }
}

/** out = a * b, quaternions at offsets. `out` may be either. */
export function multiply(
  out: Float32Array,
  o: number,
  a: Float32Array,
  i: number,
  b: Float32Array,
  j: number,
): void {
  const ax = a[i]!;
  const ay = a[i + 1]!;
  const az = a[i + 2]!;
  const aw = a[i + 3]!;
  const bx = b[j]!;
  const by = b[j + 1]!;
  const bz = b[j + 2]!;
  const bw = b[j + 3]!;
  out[o] = aw * bx + ax * bw + ay * bz - az * by;
  out[o + 1] = aw * by - ax * bz + ay * bw + az * bx;
  out[o + 2] = aw * bz + ax * by - ay * bx + az * bw;
  out[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
}

/** out = the vector turned by the quaternion at `i`. */
export function rotate(
  out: Float32Array,
  o: number,
  q: Float32Array,
  i: number,
  x: number,
  y: number,
  z: number,
): void {
  const qx = q[i]!;
  const qy = q[i + 1]!;
  const qz = q[i + 2]!;
  const qw = q[i + 3]!;
  const tx = 2 * (qy * z - qz * y);
  const ty = 2 * (qz * x - qx * z);
  const tz = 2 * (qx * y - qy * x);
  out[o] = x + qw * tx + qy * tz - qz * ty;
  out[o + 1] = y + qw * ty + qz * tx - qx * tz;
  out[o + 2] = z + qw * tz + qx * ty - qy * tx;
}
