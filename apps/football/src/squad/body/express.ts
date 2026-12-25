/** Turns a mood into bones of the face. After the body has been bent, before its matrices are made. */
import { bone, EYES, multiply, type P3, rotate, type Rig } from "@vektor/people";

/**
 * Face bones, borrowed from coats and scarves that no player wears. `at`: rest point from the middle of the head, to
 * the wearer's right (mirrored for L), `r`: how far it reaches. `moods`: metres of movement out, up, forward for
 * effort, joy, anger, pain.
 */
interface FaceBone {
  name: string;
  bone: number;
  at: P3;
  r: number;
  moods: readonly [P3, P3, P3, P3];
}

const PAIRS: readonly [string, P3, number, readonly [P3, P3, P3, P3]][] = [
  // prettier-ignore
  ["browIn", [0.015, 0.02, -0.092], 0.013, [[-1, -2.5, 0], [0, 1.5, 0], [-2, -5, 1], [-2, 4.5, 0]]],
  [
    "browOut",
    [0.043, 0.023, -0.077],
    0.015,
    [
      [0, -1, 0],
      [0, 2, 0],
      [0, 0.5, 0],
      [0, -2.5, 0],
    ],
  ],
  [
    "corner",
    [0.027, -0.069, -0.088],
    0.012,
    [
      [3, -0.5, -1],
      [4.5, 5, -2.5],
      [0.5, -3, 0],
      [4, -2.5, -1],
    ],
  ],
  [
    "upperLip",
    [0.01, -0.063, -0.099],
    0.009,
    [
      [0.5, 2.5, 0],
      [1.5, 1, -1],
      [0, 3, 0],
      [1, 3, 0],
    ],
  ],
  [
    "cheek",
    [0.043, -0.03, -0.075],
    0.019,
    [
      [0.5, 1.5, 0.5],
      [1.5, 4, 1.5],
      [0, 1.5, 0],
      [0.5, 4, 0.5],
    ],
  ],
  [
    "nostril",
    [0.014, -0.043, -0.099],
    0.008,
    [
      [1.4, 0.5, 0],
      [0.8, 0.5, 0],
      [1.8, 1.5, 0],
      [0.6, 1.5, 0],
    ],
  ],
];
const SLOTS = [
  ...Array.from({ length: 10 }, (_, c) => `hem${c}_2`),
  ...["scarfA", "scarfB"].flatMap((t) => [0, 1, 2, 3].map((r) => `${t}${r}`)),
];
export const FACE_BONES: readonly FaceBone[] = PAIRS.flatMap(([name, at, r, moods], i) =>
  (["L", "R"] as const).map((side, k) => ({
    name: `${name}${side}`,
    bone: bone(SLOTS[i * 2 + k]!),
    at: [k ? at[0] : -at[0], at[1], at[2]] as P3,
    r,
    moods,
  })),
);
/** How far the jaw drops, radians. */
const JAW = [0.1, 0.08, 0.07, 0.12] as const;

/** The head bone of a body moulded 1.8 m high, as `restPose` puts it. */
const HEAD_Y = (1.525 * 1.8) / 1.7;

/** Puts the face bones into a rest pose as moulded; `head` is the size of the head. */
export function restFace(rest: Float32Array, head: number): void {
  const o = bone("head") * 3;
  const size = (head * 1.8) / 1.7;
  const middle = [0, rest[o + 1]! + EYES * size, rest[o + 2]! - 0.004];
  for (const f of FACE_BONES)
    for (let c = 0; c < 3; c++) rest[f.bone * 3 + c] = middle[c]! + f.at[c]! * size;
}

const HEAD = bone("head");
const JAWBONE = bone("jaw");
const open = new Float32Array([0, 0, 0, 1]);
const local = new Float32Array(4);

const EYEBALLS = [bone("eyeL"), bone("eyeR")] as const;
const LIDS = [bone("lidL"), bone("lidR")] as const;
const less = new Float32Array(4);

/** Eyes at ease: a little aside and up or down, the upper lids lower; radians. */
export type Gaze = readonly [aside: number, up: number, lids: number];

function atEase({ world }: Rig, [aside, up, lids]: Gaze): void {
  for (const e of EYEBALLS) {
    local.set([up / 2, aside / 2, 0, 1]);
    multiply(less, 0, world, e * 4, local, 0);
    const l = Math.hypot(less[0]!, less[1]!, less[2]!, less[3]!);
    for (let c = 0; c < 4; c++) world[e * 4 + c] = less[c]! / l;
  }
  local.set([-Math.sin(lids / 2), 0, 0, Math.cos(lids / 2)]);
  for (const e of LIDS) {
    multiply(less, 0, world, e * 4, local, 0);
    for (let c = 0; c < 4; c++) world[e * 4 + c] = less[c]!;
  }
}

/** `mood`: effort, joy, anger, pain, 0..1 each. */
export function express(rig: Rig, mood: ArrayLike<number>, gaze?: Gaze): void {
  if (gaze) atEase(rig, gaze);
  const { rest, turn, world, at } = rig;
  const h = HEAD * 3;
  const scale = rest[h + 1]! / HEAD_Y;
  for (let i = 0; i < FACE_BONES.length; i++) {
    const f = FACE_BONES[i]!;
    const side = f.at[0] < 0 ? -1 : 1;
    let x = 0;
    let y = 0;
    let z = 0;
    for (let k = 0; k < 4; k++) {
      const m = mood[k]!;
      const d = f.moods[k]!;
      x += m * d[0] * side;
      y += m * d[1];
      z -= m * d[2];
    }
    // A face at rest is not quite even: the right brow and the left corner of the mouth sit a little higher.
    if (i === 3 || i === 4) y += 0.5;
    const b = f.bone;
    const o = b * 3;
    rotate(
      at,
      o,
      world,
      HEAD * 4,
      rest[o]! - rest[h]! + x * 0.001 * scale,
      rest[o + 1]! - rest[h + 1]! + y * 0.001 * scale,
      rest[o + 2]! - rest[h + 2]! + z * 0.001 * scale,
    );
    for (let c = 0; c < 3; c++) at[o + c]! += at[h + c]!;
    for (let c = 0; c < 4; c++) world[b * 4 + c] = world[HEAD * 4 + c]!;
  }
  let drop = 0;
  for (let k = 0; k < 4; k++) drop = Math.max(drop, mood[k]! * JAW[k]!);
  // The chin is in front of the hinge and goes down with a turn about -x.
  open[0] = -Math.sin(drop / 2);
  open[3] = Math.cos(drop / 2);
  multiply(local, 0, turn, JAWBONE * 4, open, 0);
  multiply(world, JAWBONE * 4, world, HEAD * 4, local, 0);
}
