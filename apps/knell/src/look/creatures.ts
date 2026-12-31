/** Those that do not walk on two legs. Each is made of rigid pieces on one root, and leans, hops and swings as a whole. */
import type { Character, Engine, MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Foe } from "../core/foe";
import type { World } from "../core/world";
import { lerp, lerpAngle } from "./actors";
import { blob, both, cone, meet, sculpt, toSkin } from "./clay";
import { type Kit, Model } from "./kit";
import { clamp, smooth } from "./moves";
import { bell, lathe, ribbon, TAU } from "./shapes";
import type { Stuff } from "./stuff";
import { cradleParts } from "./works";

const { sin, cos, max, min, exp, hypot, abs, PI } = Math;

/** A place and a turn that others hang on: column by column, 3 axes and a point. */
export class Joint {
  readonly m = new Float32Array(12);
  set(x: number, y: number, z: number, yaw: number, pitch = 0, roll = 0, size = 1): this {
    const { m } = this;
    turned(m, yaw, pitch, roll, size);
    m[9] = x;
    m[10] = y;
    m[11] = z;
    return this;
  }
  /** This one, hung on another. */
  on(to: Joint, x: number, y: number, z: number, yaw = 0, pitch = 0, roll = 0, size = 1): this {
    turned(own, yaw, pitch, roll, size);
    const { m } = this;
    const a = to.m;
    for (let c = 0; c < 3; c++) {
      const [u, v, w] = [own[c * 3]!, own[c * 3 + 1]!, own[c * 3 + 2]!];
      for (let i = 0; i < 3; i++) m[c * 3 + i] = a[i]! * u + a[3 + i]! * v + a[6 + i]! * w;
    }
    for (let i = 0; i < 3; i++) m[9 + i] = a[i]! * x + a[3 + i]! * y + a[6 + i]! * z + a[9 + i]!;
    return this;
  }
  to(kit: Kit, slot: number): void {
    const [{ m }, { matrices: o }, k] = [this, kit, slot * 16];
    for (let c = 0; c < 4; c++) {
      for (let i = 0; i < 3; i++) o[k + c * 4 + i] = m[c * 3 + i]!;
      o[k + c * 4 + 3] = c === 3 ? 1 : 0;
    }
  }
}
const own = new Float32Array(12);
function turned(m: Float32Array, yaw: number, pitch: number, roll: number, size: number): void {
  const [sy, cy, sp, cp, sr, cr] = [
    sin(yaw),
    cos(yaw),
    sin(pitch),
    cos(pitch),
    sin(roll),
    cos(roll),
  ];
  m[0] = (cy * cr + sy * sp * sr) * size;
  m[1] = cp * sr * size;
  m[2] = (cy * sp * sr - sy * cr) * size;
  m[3] = (sy * sp * cr - cy * sr) * size;
  m[4] = cp * cr * size;
  m[5] = (sy * sr + cy * sp * cr) * size;
  m[6] = sy * cp * size;
  m[7] = -sp * size;
  m[8] = cy * cp * size;
}
const [root, a, b] = [new Joint(), new Joint(), new Joint()];

/** How far a blow is along: `up` 0 to 1 wound up, `hit` 0 to 1 coming down, `after` 0 to 1 back again; `beat` just now. */
interface Along {
  up: number;
  hit: number;
  after: number;
  beat: number;
}
const along: Along = { up: 0, hit: 0, after: 0, beat: 0 };
export function readBlow(f: Foe, alpha: number, whip = 10): Along {
  along.up = along.hit = along.after = along.beat = 0;
  const { now } = f;
  if (!now) return along;
  const t = f.t + (alpha - 1) * f.pace;
  if (f.doing === "wind") {
    along.up = smooth(t / max(1, min(24, f.toll - whip)));
    along.hit = clamp((t - f.toll + whip) / whip) ** 1.7;
    let last = 0;
    for (const at of now.beats) if (at <= t) last = at;
    along.beat = exp(-(t - last) * 0.17);
  } else if (f.doing === "strike") along.up = along.hit = 1;
  else if (f.doing === "rest") {
    along.up = along.hit = 1;
    along.after = clamp(t / max(12, now.rest));
  }
  return along;
}
export interface Creature {
  hide(): void;
  show(w: World, f: Foe, alpha: number, dt: number, time: number): void;
  /** Where its bell is. */
  readonly bell: Float32Array;
}
/** Of one that falls: tips over sideways and lies. 0 to 1. */
const felled = (f: Foe): number =>
  f.doing === "fall" ? smooth(f.t / 26) ** 1.4 : f.doing === "gone" ? 1 : 0;

type Maker = (kit: Kit, s: Stuff, count: number) => () => Creature;
/** Pieces of one kind, `count` of each; every creature takes the next. */
function pieces(
  kit: Kit,
  count: number,
  models: readonly [Model, number][],
): { next(): number[][]; hide(slots: number[][]): void } {
  // prettier-ignore
  const firsts = models.map(([m, n]) => kit.mover(m, count * n));
  let taken = 0;
  return {
    next() {
      const i = taken++;
      return models.map(([, n], k) => Array.from({ length: n }, (_, j) => firsts[k]! + i * n + j));
    },
    hide(slots) {
      for (const list of slots) for (const slot of list) kit.hide(slot);
    },
  };
}
const eyes = (
  m: Model,
  kit: Kit,
  at: V3,
  wide: number,
  r: number,
  colour = 0xffc070,
  times = 6,
): void => {
  for (const k of [-1, 1]) m.round(kit.glow(colour, times)).lathe([[-r, 0], [-r * 0.6, r * 0.8], [r * 0.6, r * 0.8], [r, 0]], 7, [at[0] + k * wide, at[1], at[2]], "y"); // prettier-ignore
};

/** A small bell on two bare feet; what looks out from under it has two lights for eyes. */
const choirling: Maker = (kit, s, count) => {
  const [cap, leg] = [new Model(), new Model()];
  bell(cap.round(s.bronze), [0, 0, 0], 0.72, 20);
  cap.round(s.black).lathe(
    [
      [0.02, 0],
      [0.03, 0.29],
      [0.1, 0.27],
    ],
    16,
    [0, 0, 0],
    "y",
  );
  // A ruff of cloth under the lip.
  cap.round(s.cloth[2]!).grid([0.31, 0.27, 0.2].map((r, i) => Array.from({ length: 24 }, (_, k): V3 => [sin((k / 24) * TAU) * (r + (k % 2) * 0.03), 0.04 - i * 0.07 + (k % 2) * 0.012, cos((k / 24) * TAU) * (r + (k % 2) * 0.03)])).toReversed(), true); // prettier-ignore
  eyes(cap, kit, [0, 0.0, 0.29], 0.075, 0.026);
  leg.round(s.bronzeDark).pipe(
    [
      [0, 0, 0],
      [0.01, -0.16, 0.03],
      [0, -0.33, 0],
    ],
    0.035,
    7,
  );
  leg.round(s.bronzeDark).pipe(
    [
      [0, -0.33, -0.03],
      [0, -0.345, 0.05],
      [0, -0.35, 0.12],
    ],
    0.036,
    7,
  );
  const set = pieces(kit, count, [
    [cap, 1],
    [leg, 2],
  ]);
  return () => {
    const slots = set.next();
    const at = new Float32Array(3);
    let [walk, lean] = [0, 0];
    return {
      bell: at,
      hide: () => set.hide(slots),
      show(_w, f, alpha, dt, time) {
        const [x, z] = [lerp(f.px, f.x, alpha), lerp(f.pz, f.z, alpha)];
        const speed = hypot(f.x - f.px, f.z - f.pz) * 60;
        walk += speed * dt * 5.2;
        const go = clamp(speed / 1.2) * Number(f.doing === "come" || f.doing === "rest");
        const { up, hit, after, beat } = readBlow(f, alpha, 14);
        const yaw = lerpAngle(f.pyaw, f.yaw, alpha);
        const fall = felled(f);
        const dazed = f.doing === "hushed" ? 1 : 0;
        const hop = up * sin(clamp(hit) * PI) * 0.55 + abs(sin(walk)) * 0.07 * go;
        const squat = up * (1 - hit) * 0.13 + beat * 0.05 + (after > 0 ? 0.12 * (1 - after) : 0);
        lean += ((f.hit > 0 ? -0.6 : f.doing === "reel" ? -0.35 : 0) - lean) * (1 - exp(-dt * 16));
        const pitch =
          lean + up * (-0.25 * (1 - hit) + 0.7 * hit) * (1 - smooth(after)) + dazed * 0.22;
        const roll = sin(walk) * 0.16 * go + dazed * sin(time * 5) * 0.2 + fall * 1.5;
        const y = f.y + 0.36 - squat + hop - fall * 0.14;
        root.set(x, y, z, yaw, pitch, roll).to(kit, slots[0]![0]!);
        for (const i of [0, 1]) {
          const k = i ? 1 : -1;
          a.on(
            root,
            k * 0.12,
            0.02,
            0,
            0,
            sin(walk + i * PI) * 0.7 * go - pitch * 0.8 + hop * 1.2 - fall * k * 0.6,
          );
          a.to(kit, slots[1]![i]!);
        }
        at.set([x, y + 0.3, z]);
      },
    };
  };
};

/** Adrift from its chain: a cage of iron with a bell in it, a hand above the ground. */
const buoy: Maker = (kit, s, count) => {
  const [cage, tongue] = [new Model(), new Model()];
  cage.round(s.iron).lathe(
    [
      [-0.34, 0],
      [-0.3, 0.3],
      [-0.16, 0.52],
      [0, 0.6],
      [0.14, 0.52],
      [0.2, 0.3],
      [0.2, 0],
    ],
    20,
    [0, 0.45, 0],
    "y",
  );
  cage.round(s.cloth[0]!).lathe(
    [
      [-0.05, 0.585],
      [-0.04, 0.612],
      [0.05, 0.612],
      [0.06, 0.585],
    ],
    20,
    [0, 0.45, 0],
    "y",
  );
  for (let i = 0; i < 5; i++) {
    const t = (i / 5) * TAU;
    cage.round(s.iron).pipe([[sin(t) * 0.48, 0.55, cos(t) * 0.48], [sin(t) * 0.5, 1.3, cos(t) * 0.5], [sin(t) * 0.3, 1.95, cos(t) * 0.3], [0, 2.1, 0]], 0.026, 6); // prettier-ignore
  }
  cage.round(s.iron).lathe(
    [
      [-0.02, 0.47],
      [0, 0.515],
      [0.02, 0.47],
    ],
    20,
    [0, 1.3, 0],
    "y",
  );
  bell(cage.round(s.bronze), [0, 1.12, 0], 0.72, 22);
  cage.round(kit.glow(0xffc070, 7)).lathe(
    [
      [0, 0],
      [0.03, 0.05],
      [0.1, 0.055],
      [0.15, 0],
    ],
    8,
    [0, 2.12, 0],
    "y",
  );
  for (let i = 0; i < 7; i++)
    cage.round(s.iron).pipe(
      [
        [0.03, 0.12 - i * 0.05, 0],
        [-0.03, 0.09 - i * 0.05, 0.02],
      ],
      0.02,
      5,
    );
  for (let i = 0; i < 6; i++) {
    const t = i * 1.05;
    const path = Array.from({ length: 6 }, (_, k): V3 => [sin(t) * (0.45 - k * 0.02), 0.3 - k * 0.06, cos(t) * (0.45 - k * 0.02) + sin(k + i) * 0.03]); // prettier-ignore
    ribbon(cage.round(s.weed), path, () => [cos(t) * 0.05, 0, -sin(t) * 0.05]);
  }
  tongue.round(s.iron).lathe([[-0.62, 0], [-0.58, 0.075], [-0.48, 0.085], [-0.42, 0.03], [0, 0.02], [0, 0]], 10, [0, 0, 0], "y"); // prettier-ignore
  const set = pieces(kit, count, [
    [cage, 1],
    [tongue, 1],
  ]);
  return () => {
    const slots = set.next();
    const at = new Float32Array(3);
    let lean = 0;
    return {
      bell: at,
      hide: () => set.hide(slots),
      show(_w, f, alpha, dt, time) {
        const [x, z] = [lerp(f.px, f.x, alpha), lerp(f.pz, f.z, alpha)];
        const { up, hit, after, beat } = readBlow(f, alpha);
        const fall = felled(f);
        const bob = sin(time * 1.3 + f.id) * 0.07;
        lean += ((f.hit > 0 || f.doing === "reel" ? -0.5 : 0) - lean) * (1 - exp(-dt * 10));
        const pitch =
          lean +
          up * (-0.42 * (1 - hit) + 0.6 * hit * (1 - smooth(after))) +
          sin(time * 1.1 + f.id) * 0.05;
        const y = f.y + 0.34 + bob + up * (1 - hit) * 0.3 - fall * 0.5;
        const roll =
          sin(time * 0.9 + f.id) * 0.06 +
          (f.doing === "hushed" ? sin(time * 4) * 0.22 : 0) +
          fall * 1.35;
        root.set(x, y, z, lerpAngle(f.pyaw, f.yaw, alpha), pitch, roll).to(kit, slots[0]![0]!);
        a.on(root, 0, 1.74, 0, 0, sin(time * 2.2) * 0.12 + beat * 0.7).to(kit, slots[1]![0]!);
        at.set([a.m[9]!, a.m[10]! - 0.35, a.m[11]!]);
      },
    };
  };
};

/** A bell on its rope, which ends somewhere in the dark above. */
const sally: Maker = (kit, s, count) => {
  const [body, tongue] = [new Model(), new Model()];
  bell(body.round(s.bronze), [0, -0.5, 0], 1, 26);
  body.round(s.rope).pipe(
    [
      [0, 0.45, 0],
      [0, 4, 0],
      [0, 9, 0],
    ],
    0.028,
    6,
  );
  // The woollen part that ringers hold, in three colours.
  for (let i = 0; i < 9; i++) body.round(s.cloth[i % 3]!).lathe([[-0.075, 0.03], [-0.055, 0.07], [0.055, 0.07], [0.075, 0.03]], 10, [0, 0.85 + i * 0.14, 0], "y"); // prettier-ignore
  eyes(body, kit, [0, -0.36, 0.42], 0.11, 0.03, 0xff9a50);
  tongue.round(s.iron).lathe(
    [
      [-0.98, 0],
      [-0.93, 0.09],
      [-0.8, 0.1],
      [-0.72, 0.035],
      [0, 0.025],
      [0, 0],
    ],
    12,
    [0, 0, 0],
    "y",
  );
  tongue.round(s.cloth[0]!).lathe(
    [
      [-1.35, 0.02],
      [-1.25, 0.06],
      [-1.0, 0.03],
    ],
    8,
    [0, 0, 0],
    "y",
  );
  const set = pieces(kit, count, [
    [body, 1],
    [tongue, 1],
  ]);
  return () => {
    const slots = set.next();
    const at = new Float32Array(3);
    let [high, lean, side] = [2.6, 0, 0];
    return {
      bell: at,
      hide: () => set.hide(slots),
      show(_w, f, alpha, dt, time) {
        const [x, z] = [lerp(f.px, f.x, alpha), lerp(f.pz, f.z, alpha)];
        const { up, hit, after, beat } = readBlow(f, alpha, 15);
        const fall = felled(f);
        const go = f.doing === "sleep" ? 3.1 : 1.15;
        high += (go - high) * (1 - exp(-dt * (go < high ? 5 : 1.5)));
        const speed = hypot(f.x - f.px, f.z - f.pz) * 60;
        lean +=
          ((f.hit > 0 || f.doing === "reel" ? -0.55 : clamp(speed / 5) * 0.2) - lean) *
          (1 - exp(-dt * 9));
        side += ((f.doing === "hushed" ? 0.24 : 0.05) - side) * (1 - exp(-dt * 4));
        const pitch = lean + up * (0.75 * (1 - hit) - 1.05 * hit * (1 - smooth(after)));
        const y = f.y + high + up * (1 - hit) * 0.35 - fall * 0.72 + sin(time * 1.1 + f.id) * 0.04;
        root.set(
          x,
          y,
          z,
          lerpAngle(f.pyaw, f.yaw, alpha),
          pitch,
          sin(time * 1.9 + f.id) * side + fall * 1.45,
        );
        root.to(kit, slots[0]![0]!);
        a.on(root, 0, 0.3, 0, 0, sin(time * 2.6 + f.id) * 0.15 - pitch * 0.7 + beat * 0.8).to(
          kit,
          slots[1]![0]!,
        );
        at.set([x, y - 0.2, z]);
      },
    };
  };
};

const lying = (
  m: Model,
  stuff: MaterialId,
  y: number,
  p: readonly (readonly [number, number])[],
): void =>
  lathe(m.round(stuff), p, 14, ([x, h, z]) => [x * 0.82, y + z * 1.1 - (h - 0.1) * 0.06, h]);

/** A lean dog of iron, whose head is the tongue of a bell; the bell hangs at its neck. */
const hound: Maker = (kit, s, count) => {
  const [trunk, head, thigh, shin, tail] = [
    new Model(),
    new Model(),
    new Model(),
    new Model(),
    new Model(),
  ];
  const hide = kit.of("leather", 0x343a3c, { tiling: 1.6 });
  lying(trunk, hide, 0, [[-0.5, 0], [-0.48, 0.09], [-0.36, 0.15], [-0.1, 0.12], [0.16, 0.18], [0.36, 0.2], [0.5, 0.13], [0.56, 0]]); // prettier-ignore
  for (let i = 0; i < 6; i++) lying(trunk, s.iron, 0, [[-0.02 + i * 0.075, 0.1], [0 + i * 0.075, 0.168 + i * 0.007], [0.02 + i * 0.075, 0.168 + i * 0.007], [0.04 + i * 0.075, 0.1]]); // prettier-ignore
  head.round(hide).pipe(
    [
      [0, -0.08, -0.1],
      [0, 0.05, 0.08],
      [0, 0.12, 0.22],
    ],
    0.09,
    9,
  );
  lathe(head.round(s.iron), [[0.12, 0], [0.14, 0.09], [0.24, 0.135], [0.36, 0.125], [0.46, 0.06], [0.62, 0.045], [0.66, 0]], 14, ([x, h, z]) => [x, 0.13 + z, h]); // prettier-ignore
  for (const k of [-1, 1])
    head.round(s.bronze).pipe(
      [
        [k * 0.08, 0.22, 0.24],
        [k * 0.12, 0.34, 0.16],
        [k * 0.13, 0.4, 0.06],
      ],
      0.024,
      6,
    );
  eyes(head, kit, [0, 0.19, 0.375], 0.075, 0.024, 0xffa040, 8);
  bell(head.round(s.bronze), [0, -0.4, 0.13], 0.34, 16);
  head.round(s.cloth[0]!).lathe(
    [
      [-0.03, 0.09],
      [-0.02, 0.115],
      [0.02, 0.115],
      [0.03, 0.09],
    ],
    12,
    [0, -0.02, 0.05],
    "y",
  );
  thigh.round(hide).pipe(
    [
      [0, 0.04, 0],
      [0, -0.12, 0.03],
      [0, -0.3, 0],
    ],
    0.058,
    8,
  );
  shin.round(s.iron).pipe(
    [
      [0, 0, 0],
      [0, -0.16, -0.03],
      [0, -0.3, 0.01],
      [0, -0.32, 0.07],
    ],
    0.032,
    7,
  );
  for (let i = 0; i < 6; i++) tail.round(s.iron).pipe([[0.02, -i * 0.02, -i * 0.085], [-0.02, -0.01 - i * 0.02, -0.06 - i * 0.085]], 0.019, 5); // prettier-ignore
  const set = pieces(kit, count, [
    [trunk, 1],
    [head, 1],
    [thigh, 4],
    [shin, 4],
    [tail, 1],
  ]);
  return () => {
    const slots = set.next();
    const at = new Float32Array(3);
    let [walk, lean] = [0, 0];
    return {
      bell: at,
      hide: () => set.hide(slots),
      show(_w, f, alpha, dt, time) {
        const [x, z] = [lerp(f.px, f.x, alpha), lerp(f.pz, f.z, alpha)];
        const speed = hypot(f.x - f.px, f.z - f.pz) * 60;
        walk += speed * dt * 2.7;
        const go = clamp(speed / 1.5) * Number(f.doing === "come" || f.doing === "rest");
        const run = clamp((speed - 2) / 2.5);
        const { up, hit, after, beat } = readBlow(f, alpha, 15);
        const fall = felled(f);
        const back = smooth(after);
        lean += ((f.hit > 0 || f.doing === "reel" ? -0.35 : 0) - lean) * (1 - exp(-dt * 14));
        const crouch =
          up * (1 - hit) * 0.2 +
          (f.doing === "hushed" ? 0.24 : 0) +
          (f.doing === "sleep" ? 0.27 : 0);
        const jump = up * sin(clamp(hit) * PI) * 0.4 * (after ? 0 : 1);
        const y = f.y + 0.62 - crouch + jump + abs(sin(walk)) * 0.05 * go - fall * 0.46;
        const pitch =
          lean + up * ((1 - hit) * 0.22 - hit * (1 - back) * 0.12) + sin(walk * 1) * 0.1 * run * go;
        const sway = f.doing === "hushed" ? sin(time * 4.4) * 0.16 : 0;
        root
          .set(x, y, z, lerpAngle(f.pyaw, f.yaw, alpha), pitch, sway + fall * 1.5)
          .to(kit, slots[0]![0]!);
        const nod =
          f.doing === "sleep"
            ? 0.7
            : -0.1 + up * ((1 - hit) * 0.5 - hit * (1 - back) * 0.4) - beat * 0.45;
        a.on(
          root,
          0,
          0.1,
          0.46,
          sin(time * 1.7 + f.id) * 0.14,
          nod - pitch * 0.7 + sin(walk) * 0.09 * go,
        );
        a.to(kit, slots[1]![0]!);
        at.set([a.m[9]! + a.m[6]! * 0.2, a.m[10]! - 0.1, a.m[11]! + a.m[8]! * 0.2]);
        for (let i = 0; i < 4; i++) {
          const [front, k] = [i < 2, i % 2 ? 1 : -1];
          // Trot, and faster than that front and back together.
          const p = walk + (i === 1 || i === 2 ? PI : 0) * (1 - run) + (front ? 0 : PI * 0.8) * run;
          const swing = sin(p) * (0.55 + 0.3 * run) * go;
          const fold = crouch * 2.2;
          const reach = jump * (front ? -1.6 : 1.5);
          b.on(
            root,
            k * 0.12,
            -0.02,
            front ? 0.36 : -0.38,
            0,
            swing + reach - pitch + (front ? fold : -fold) * 0.9 - fall * 0.4,
          );
          b.to(kit, slots[2]![i]!);
          const bend = max(0, cos(p)) * 0.7 * go + fold * 1.9 + jump * 1.2;
          root2.on(b, 0, -0.29, 0, 0, front ? -bend + fold * 0.3 : bend).to(kit, slots[3]![i]!);
        }
        b.on(root, 0, 0.06, -0.48, sin(time * 3 + f.id) * 0.4, 0.4 - up * 0.7).to(
          kit,
          slots[4]![0]!,
        );
      },
    };
  };
};
const root2 = new Joint();

/** Looks like a cradle that has gone out, until one is close. */
const stray: Maker = (kit, s, count) => {
  const { leg, ring, pot } = cradleParts(s, true);
  eyes(pot, kit, [0, -0.12, 0.27], 0.09, 0.03, 0xff7030);
  const set = pieces(kit, count, [
    [leg, 3],
    [ring, 1],
    [pot, 1],
  ]);
  return () => {
    const slots = set.next();
    const at = new Float32Array(3);
    let [walk, lean, wake] = [0, 0, 0];
    return {
      bell: at,
      hide: () => set.hide(slots),
      show(_w, f, alpha, dt, time) {
        const [x, z] = [lerp(f.px, f.x, alpha), lerp(f.pz, f.z, alpha)];
        const speed = hypot(f.x - f.px, f.z - f.pz) * 60;
        walk += speed * dt * 2.6;
        const go = clamp(speed / 1);
        const { up, hit, after, beat } = readBlow(f, alpha, 14);
        const fall = felled(f);
        const back = 1 - smooth(after);
        wake += (Number(f.doing !== "sleep") - wake) * (1 - exp(-dt * 5));
        lean += ((f.hit > 0 || f.doing === "reel" ? -0.3 : 0) - lean) * (1 - exp(-dt * 12));
        const spin =
          f.now?.pose === "sweep" ? (up * -0.5 * (1 - hit) + hit * TAU) * (after ? 1 : 1) : 0;
        const jump = f.now?.pose === "leap" ? up * sin(clamp(hit) * PI) * 0.7 * (after ? 0 : 1) : 0;
        const y =
          f.y +
          1.62 +
          wake * 0.08 +
          jump -
          up * (1 - hit) * 0.35 -
          beat * 0.05 -
          hit * back * 0.35 -
          fall * 1.15;
        const roll =
          sin(walk) * 0.08 * go + (f.doing === "hushed" ? sin(time * 3.8) * 0.16 : 0) + fall * 0.5;
        const pitch = lean + up * (hit * back * 0.35 - (1 - hit) * 0.18);
        root.set(x, y, z, lerpAngle(f.pyaw, f.yaw, alpha) + spin, pitch, roll);
        root.to(kit, slots[1]![0]!);
        for (let i = 0; i < 3; i++) {
          const step = sin(walk + (i / 3) * TAU) * 0.3 * go;
          a.on(
            root,
            0,
            0,
            0,
            (i / 3) * TAU,
            -step - fall * 0.8 - up * hit * back * 0.35 - wake * 0.05,
          ).to(kit, slots[0]![i]!);
        }
        a.on(
          root,
          0,
          -0.9,
          0,
          0,
          sin(time * 2.4) * 0.05 * wake - pitch * 1.3 + beat * 0.3,
          sin(walk) * 0.12 * go,
        ).to(kit, slots[2]![0]!);
        at.set([a.m[9]!, a.m[10]! - 0.1, a.m[11]!]);
      },
    };
  };
};
export const SMALL = { choirling, buoy, sally, hound, stray } as const;

// ---------------------------------------------------------------- Merrow

const LINKS = 12;
const STEP = 0.62;
const at = (i: number): number => -i * STEP;
const half = (up: number): V3[][] =>
  [
    [-0.25, 0.44, 0.42],
    [0.1, 0.52, 0.46],
    [0.5, 0.5, 0.36],
    [0.9, 0.36, 0.24],
    [1.25, 0.2, 0.14],
    [1.4, 0.02, 0.02],
  ].map(([z, w, h]) =>
    // prettier-ignore
    Array.from({ length: 13 }, (_, i): V3 => {
      const t = (i / 12) * PI;
      return [cos(t) * w! * up, sin(t) * h! * up * (up > 0 ? 1 : 0.6), z!];
    }),
  );
/** A great eel with a bell in its throat; the body follows where the head has been. */
export class Merrow implements Creature {
  readonly bell = new Float32Array(3);
  private readonly body: Character[];
  private readonly slots: { skull: number; jaw: number; bell: number };
  private readonly way = new Float32Array(LINKS * 3);
  private started = false;
  constructor(
    engine: Engine,
    private readonly kit: Kit,
    s: Stuff,
  ) {
    const thick = [0.42, 0.56, 0.66, 0.64, 0.55, 0.47, 0.4, 0.33, 0.26, 0.19, 0.12, 0.05];
    const trunk = meet(
      0.2,
      ...thick.slice(0, -1).map((r, i) => cone([0, 0, at(i)], r, [0, 0, at(i + 1)], thick[i + 1]!)),
    );
    // A fin along the back, and two beside the throat.
    const fin = (x: number, y: number, z: number): number => {
      const t = clamp(-z / (LINKS * STEP));
      const high = 0.55 + 0.42 * sin(t * 2.6 + 0.4) + 0.05 * sin(z * 17);
      return max(abs(x) - 0.035, y - high, -y, z - 0.2, -z - (LINKS - 0.6) * STEP) * 0.7;
    };
    const wings = both(blob([0.82, -0.12, at(1.4)], [0.55, 0.05, 0.34]));
    const clay = sculpt(
      meet(0.12, trunk, fin, wings),
      [-1.5, -0.8, at(LINKS - 1) - 0.5],
      [1.5, 1.2, 0.6],
      0.062,
    );
    const carry = (_x: number, _y: number, z: number, out: number[]): void => {
      const t = max(0, min(LINKS - 1.001, -z / STEP));
      const i = Math.floor(t);
      out.push(i, 1 - (t - i), i + 1, t - i);
    };
    const skin = engine.addSkin(toSkin([{ clay, carry }], LINKS, 1.2));
    this.body = [
      engine.addCharacter(skin, kit.of("scale", 0x5b7a72, { tiling: 0, roughness: 0.8 })),
    ];
    this.body[0]!.visible = false;

    const [skull, jaw, storm] = [new Model(), new Model(), new Model()];
    const hide = kit.of("scale", 0x6f8d80, { tiling: 0.9, roughness: 0.8 });
    const teeth = kit.of("render", 0xe6dcc0);
    const lid = (m: Model, up: number): void => {
      m.round(hide).grid(half(up));
      m.round(kit.of("leather", 0x5a2320, { tiling: 0.8 })).grid(half(up).map((r) => r.map(([x, y, z]): V3 => [x * 0.94, y * 0.5, z * 0.97])).toReversed()); // prettier-ignore
      for (let i = 0; i < 9; i++)
        for (const k of [-1, 1]) {
          const z = 0.15 + i * 0.135;
          const w = 0.5 * Math.sqrt(max(0, 1 - ((z - 0.1) / 1.32) ** 2)) * 0.95;
          const long = 0.13 + 0.08 * ((i * 7) % 3) * 0.5;
          m.round(teeth).pipe([[k * w, 0, z], [k * w * 0.96, -up * long * 0.5, z + 0.01], [k * w * 0.9, -up * long, z + 0.04]], 0.026 - i * 0.001, 5); // prettier-ignore
        }
    };
    lid(skull, 1);
    lid(jaw, -1);
    // Two pale eyes, and a light on a stalk.
    eyes(skull, kit, [0, 0.3, 0.52], 0.4, 0.07, 0xd8ffe0, 3);
    skull.round(hide).pipe(
      [
        [0, 0.42, 0.1],
        [0, 0.85, 0.35],
        [0, 0.95, 0.85],
        [0, 0.72, 1.2],
      ],
      0.03,
      6,
    );
    skull.round(kit.glow(0x8effd8, 8)).lathe(
      [
        [-0.09, 0],
        [-0.05, 0.075],
        [0.05, 0.075],
        [0.09, 0],
      ],
      9,
      [0, 0.66, 1.22],
      "y",
    );
    bell(storm.round(s.bronze), [0, -0.42, 0], 0.95, 24);
    this.slots = { skull: kit.mover(skull), jaw: kit.mover(jaw), bell: kit.mover(storm) };
    this.hide();
  }
  hide(): void {
    for (const c of this.body) c.visible = false;
    for (const slot of Object.values(this.slots)) this.kit.hide(slot);
    this.started = false;
  }
  show(_w: World, f: Foe, alpha: number, dt: number, time: number): void {
    const { way, kit, slots } = this;
    const [x, z] = [lerp(f.px, f.x, alpha), lerp(f.pz, f.z, alpha)];
    const yaw = lerpAngle(f.pyaw, f.yaw, alpha);
    const { up, hit, after, beat } = readBlow(f, alpha, 15);
    const back = 1 - smooth(after);
    const swims = f.doing === "dive" || f.under > 0.05;
    const water = f.y - 1.15;
    const limp = f.doing === "hushed" ? 1 : felled(f);
    let y = swims ? lerp(f.y + 0.75, water - 0.25 + sin(time * 1.4) * 0.12, f.under) : f.y + 0.8;
    const rear = up * (1 - hit) * 1.45 + (f.doing === "reel" ? 0.5 : 0);
    y += rear + beat * 0.1 * (1 - hit) - limp * 0.3;
    const lunge = up * hit * back;
    // The head, and then each link behind the one before.
    const lead = 0.35 + lunge * 0.5 - rear * 0.25;
    const [hx, hz] = [x + sin(yaw) * lead, z + cos(yaw) * lead];
    if (!this.started) {
      for (let i = 0; i < LINKS; i++)
        way.set([hx - sin(yaw) * i * STEP, y, hz - cos(yaw) * i * STEP], i * 3);
      this.started = true;
    }
    way.set([hx, y, hz], 0);
    for (let i = 1; i < LINKS; i++) {
      const o = i * 3;
      let [px, py, pz] = [way[o]!, way[o + 1]!, way[o + 2]!];
      const r = hypot(px + 108, pz + 74);
      const ground = r < 11.6 ? f.y + 0.42 : water - 0.15;
      const goal = i < 4 ? lerp(y, ground, i / 4) : ground;
      py += (goal - py) * (1 - exp(-dt * 7));
      const wave = sin(time * 3.1 - i * 0.75) * 0.5 * dt * (swims ? 2.2 : 0.7);
      px += cos(yaw) * wave;
      pz -= sin(yaw) * wave;
      const [dx, dy, dz] = [px - way[o - 3]!, py - way[o - 2]!, pz - way[o - 1]!];
      const k = STEP / (hypot(dx, dy, dz) || 1);
      way[o] = way[o - 3]! + dx * k;
      way[o + 1] = way[o - 2]! + dy * k;
      way[o + 2] = way[o - 1]! + dz * k;
    }
    const m = this.body[0]!.matrices as Float32Array;
    for (let i = 0; i < LINKS; i++) {
      const [p, q] = [max(0, i - 1) * 3, min(LINKS - 1, i + 1) * 3];
      const [dx, dy, dz] = [
        way[p]! - way[q]!,
        way[p + 1]! - way[q + 1]!,
        way[p + 2]! - way[q + 2]!,
      ];
      const l = hypot(dx, dy, dz) || 1;
      const flat = hypot(dx, dz) || 1e-3;
      const [ux, uy, uz] = [dx / l, dy / l, dz / l];
      const [sx, sz] = [dz / flat, -dx / flat];
      const o = i * 16;
      const roll = limp * 0.9 * min(1, i / 3);
      const [vx, vy, vz] = [uy * sz, uz * sx - ux * sz, -uy * sx];
      const [cr, sr] = [cos(roll), sin(roll)];
      m[o] = sx * cr + vx * sr;
      m[o + 1] = vy * sr;
      m[o + 2] = sz * cr + vz * sr;
      m[o + 4] = vx * cr - sx * sr;
      m[o + 5] = vy * cr;
      m[o + 6] = vz * cr - sz * sr;
      m[o + 8] = ux;
      m[o + 9] = uy;
      m[o + 10] = uz;
      // Links lie at (0, 0, -i * STEP) at rest.
      m[o + 12] = way[i * 3]! + ux * i * STEP;
      m[o + 13] = way[i * 3 + 1]! + uy * i * STEP;
      m[o + 14] = way[i * 3 + 2]! + uz * i * STEP;
      m[o + 15] = 1;
    }
    this.body[0]!.visible = true;
    const open =
      up * (1 - hit) * 0.95 +
      lunge * 0.12 +
      (f.doing === "hushed" ? 0.55 : 0.1) +
      beat * 0.2 +
      (f.hit > 0 ? 0.3 : 0);
    const nod = -rear * 0.18 + lunge * 0.1 + limp * 0.25;
    root.set(hx, y, hz, yaw, nod, limp * 0.3);
    a.on(root, 0, 0.02, 0.12, 0, -open * 0.45).to(kit, slots.skull);
    a.on(root, 0, -0.03, 0.1, 0, open * 0.6).to(kit, slots.jaw);
    b.on(root, 0, 0.02, 0.22, 0, 1.45 + sin(time * 2.2) * 0.1, 0, 0.8).to(kit, slots.bell);
    this.bell.set([hx + sin(yaw) * 0.35, y, hz + cos(yaw) * 0.35]);
  }
}

// ---------------------------------------------------------------- The Cantor

/** Nine pipes grown into one robe, a small pale face, and two long arms that end in bells. */
export class Cantor implements Creature {
  readonly bell = new Float32Array(3);
  private readonly pipes: number;
  private readonly robe: number;
  private readonly head: number;
  private readonly upper: number;
  private readonly lower: number;
  private readonly fists: number;
  private lean = 0;
  constructor(
    _engine: Engine,
    private readonly kit: Kit,
    s: Stuff,
  ) {
    const [robe, head, upper, lower, fist] = [
      new Model(),
      new Model(),
      new Model(),
      new Model(),
      new Model(),
    ];
    // Folds of cloth that spread over the floor.
    const cloth = kit.of("cloth", 0x3d3346);
    const rows = [
      [2.95, 0],
      [2.6, 0.12],
      [2.05, 0.5],
      [1.7, 1.2],
      [1.45, 2.1],
      [1.3, 2.9],
      [1.0, 3.5],
      [0.5, 3.8],
      [0, 3.85],
    ].map(([r, y]) =>
      // prettier-ignore
      Array.from({ length: 56 }, (_, k): V3 => {
        const t = (k / 56) * TAU;
        const deep = (0.14 + 0.05 * sin(k * 2.7)) * min(1, r! / 2);
        const q = r! * (1 + deep * sin(t * 13 + y! * 0.6));
        return [sin(t) * q, y!, cos(t) * q * 0.8];
      }),
    );
    robe.round(cloth).grid(rows, true);
    robe.round(s.gold).pipe(Array.from({ length: 25 }, (_, i): V3 => [sin((i / 24) * TAU) * 1.22, 3.1 - 0.35 * cos((i / 24) * TAU), cos((i / 24) * TAU) * 1.02]), 0.05, 6); // prettier-ignore
    for (let i = 0; i < 5; i++) bell(robe.round(s.bronze), [(i - 2) * 0.42, 1.75 - 0.12 * abs(i - 2), 1.45 - 0.06 * abs(i - 2) ** 2], 0.42, 14, 0.2); // prettier-ignore
    const n = 0;
    head.round(s.pale).lathe(
      [
        [-0.5, 0],
        [-0.42, 0.16],
        [-0.1, 0.3],
        [0.15, 0.32],
        [0.4, 0.22],
        [0.5, 0],
      ],
      16,
      [0, n, 0],
      "y",
    );
    const dark = kit.material({ baseColor: [0.008, 0.008, 0.01], roughness: 0.6 });
    for (const k of [-1, 1]) head.round(dark).lathe([[-0.07, 0], [-0.03, 0.06], [0.04, 0.06], [0.08, 0]], 8, [k * 0.12, 0.08, 0.27], "y"); // prettier-ignore
    // It sings: an open mouth with light in it.
    head.round(kit.glow(0xffb860, 6)).lathe(
      [
        [-0.13, 0],
        [-0.07, 0.07],
        [0.05, 0.075],
        [0.1, 0],
      ],
      9,
      [0, -0.2, 0.235],
      "y",
    );
    head.round(cloth).lathe(
      [
        [-0.7, 0.62],
        [-0.4, 0.5],
        [0, 0.4],
        [0.35, 0.36],
        [0.62, 0.2],
        [0.72, 0],
      ],
      18,
      [0, 0, -0.17],
      "y",
    );
    const pipe = (long: number, r: number): Model => {
      const m = new Model();
      m.round(s.bronze).lathe([[0, r * 0.3], [0.8, r], [1.15, r], [1.17, r * 0.72], [1.5, r * 0.72], [1.52, r], [long, r], [long + 0.16, r * 1.5], [long + 0.2, r * 1.48], [long, r * 0.86], [long - 0.7, 0]], 18, [0, 0, 0], "y"); // prettier-ignore
      m.round(kit.glow(0xffa850, 4)).lathe([[1.16, r * 0.74], [1.18, r * 0.8], [1.49, r * 0.8], [1.51, r * 0.74]], 18, [0, 0, 0], "y"); // prettier-ignore
      m.flat(s.gold).box([0, 1.56, r * 0.8], [r * 0.62, 0.05, r * 0.32], 0.01);
      return m;
    };
    this.pipes = -1;
    for (let i = 0; i < 9; i++) {
      const slot = kit.mover(
        pipe(2.6 + 2.6 * cos((i - 4) * 0.33) + (i % 2) * 0.5, 0.25 + 0.05 * (4 - abs(i - 4)) * 0.5),
      );
      if (i === 0) this.pipes = slot;
    }
    const sleeve = cloth;
    upper.round(sleeve).lathe(
      [
        [-2.55, 0.17],
        [-2.2, 0.24],
        [-0.5, 0.42],
        [0.1, 0.44],
        [0.4, 0.2],
        [0.45, 0],
      ],
      14,
      [0, 0, 0],
      "y",
    );
    lower.round(s.bronzeDark).lathe([[-2.5, 0.1], [-2.4, 0.13], [-1.2, 0.11], [-0.2, 0.17], [0.05, 0.2], [0.2, 0]], 12, [0, 0, 0], "y"); // prettier-ignore
    for (const y of [-0.6, -1.2, -1.8]) lower.round(s.gold).lathe([[-0.05, 0.13], [-0.03, 0.17], [0.03, 0.17], [0.05, 0.13]], 12, [0, y, 0], "y"); // prettier-ignore
    bell(fist.round(s.bronze), [0, -1.45, 0], 1.5, 30);
    fist.round(s.iron).lathe(
      [
        [-1.75, 0],
        [-1.68, 0.16],
        [-1.5, 0.18],
        [-1.4, 0.07],
        [-0.4, 0.05],
      ],
      10,
      [0, 0, 0],
      "y",
    );
    this.robe = kit.mover(robe);
    this.head = kit.mover(head);
    this.upper = kit.mover(upper, 2);
    this.lower = kit.mover(lower, 2);
    this.fists = kit.mover(fist, 2);
    this.hide();
  }
  hide(): void {
    const { kit } = this;
    for (let i = 0; i < 9; i++) kit.hide(this.pipes + i);
    for (const slot of [this.robe, this.head]) kit.hide(slot);
    for (const slot of [this.upper, this.lower, this.fists])
      for (const k of [0, 1]) kit.hide(slot + k);
  }
  show(_w: World, f: Foe, alpha: number, dt: number, time: number): void {
    const { kit } = this;
    const { up, hit, after, beat } = readBlow(f, alpha, 13);
    const back = 1 - smooth(after);
    const yaw = lerpAngle(f.pyaw, f.yaw, alpha);
    const down = f.doing === "fall" ? smooth(f.t / 90) : f.doing === "gone" ? 1 : 0;
    const limp = max(down, f.doing === "hushed" ? 1 : 0);
    const kind = f.now?.pose ?? "cast";
    this.lean +=
      ((f.hit > 0 || f.doing === "reel" ? -0.12 : limp * 0.24) - this.lean) * (1 - exp(-dt * 6));
    const breath = sin(time * 0.9) * 0.5 + 0.5;
    const blows = kind === "slam" || kind === "swing";
    const lean =
      this.lean + (blows ? up * ((1 - hit) * -0.1 + hit * back * 0.26) : up * (1 - hit) * -0.08);
    const sink = down * 1.3;
    root.set(f.x, f.y - sink, f.z, yaw, lean, sin(time * 0.45) * 0.02);
    b.on(root, 0, 0, 0, 0, 0, 0);
    b.to(kit, this.robe);
    for (let i = 0; i < 9; i++) {
      const k = i - 4;
      const puff = kind === "cast" || kind === "ring" ? up * (0.1 * (1 - hit)) + beat * 0.12 * Number((i + f.beat) % 3 === 0) : beat * 0.04; // prettier-ignore
      a.on(root, k * 0.36, 2.5 + 0.1 * breath + puff, -0.35 - 0.05 * k * k, 0, -0.1 - limp * 0.16 * (1 + (i % 3) * 0.5), -k * 0.13 - limp * k * 0.09 + sin(time * 0.8 + i) * 0.012, 1 + puff * 0.35); // prettier-ignore
      a.to(kit, this.pipes + i);
    }
    a.on(
      root,
      0,
      3.95 + 0.05 * breath,
      0.78,
      sin(time * 0.5) * 0.14,
      -0.1 * up * (1 - hit) + limp * 0.55 + beat * 0.12,
    ).to(kit, this.head);
    this.bell.set([a.m[9]!, a.m[10]!, a.m[11]!]);
    for (const i of [0, 1]) {
      const side = i ? 1 : -1;
      // Swings begin with the right arm (-x), slams with both.
      const mine =
        kind === "slam" || kind === "ring" || (kind === "swing" && i === 0) || kind === "cast"
          ? 1
          : 0;
      const [u, h] = [up * mine, hit * mine];
      let raise = 0.5 + 0.06 * sin(time * 0.9 + i);
      let turn = side * 0.5;
      let bend = -0.95;
      if (kind === "slam" || kind === "ring") {
        raise = lerp(raise, lerp(-2.7, -1.12, h), u * (h > 0 ? max(back, 0) : 1));
        bend = lerp(bend, lerp(-0.7, -0.06, h), u * back);
        turn = lerp(turn, side * 0.12, u * back);
      } else if (kind === "swing") {
        raise = lerp(raise, -1.05, u * back);
        turn = lerp(turn, lerp(side * 1.9, -side * 0.9, h), u * back);
        bend = lerp(bend, -0.1, u * back);
      } else {
        raise = lerp(raise, lerp(-2.2, -1.2, h), u * back);
        turn = lerp(turn, lerp(side * 1.0, side * 0.7, h), u * back);
        bend = lerp(bend, -0.35, u * back);
      }
      raise = lerp(raise, 0.05, limp);
      bend = lerp(bend, -0.3, limp);
      a.on(root, side * 1.12, 3.15, 0.15, turn, raise).to(kit, this.upper + i);
      b.on(a, 0, -2.5, 0, 0, bend).to(kit, this.lower + i);
      root2
        .on(
          b,
          0,
          -2.45,
          0,
          0,
          sin(time * 1.3 + i) * 0.08 + beat * 0.2 - (raise + bend) * 0.25 * (1 - u),
        )
        .to(kit, this.fists + i);
    }
  }
}
