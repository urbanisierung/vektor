/** The topiary: hedge that has got up and walks. Each kind out of a few leafy parts that move by code. */
import type { HunterKind } from "../core/maze";
import { type Kit, luck, Model, rgb } from "./kit";
import { card, clipped, egg, type Lump, spun } from "./leaves";

type V3 = [number, number, number];
/** Factors on the green of the leaves. */
const COATS: Readonly<Record<HunterKind, [number, number, number]>> = {
  fox: [5.2, 1.15, 0.5],
  heron: [6.4, 2.5, 13],
  boar: [3.4, 1.35, 2.6],
  goose: [1.5, 1.7, 1.3],
  mole: [3.0, 1.9, 7.5],
};
export const TINT: Readonly<Record<HunterKind, number>> = {
  fox: 0xff7a2e,
  heron: 0xa8d8ff,
  boar: 0xff4a3a,
  goose: 0xfff0b8,
  mole: 0xc08bff,
};
/** A little light of their own, so that nobody is a black hole in the shade. */
const GLIMMER: Readonly<Record<HunterKind, [number, number, number]>> = {
  fox: [0.02, 0.005, 0.002],
  heron: [0.05, 0.058, 0.075],
  boar: [0.045, 0.017, 0.024],
  goose: [0.02, 0.02, 0.016],
  mole: [0.024, 0.018, 0.055],
};
const EYE = 0xffc23a;

interface Shape {
  parts: Model[];
}
export interface Pose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Metres walked, for the gait. */
  walked: number;
  /** 0 stands .. 1 runs. */
  run: number;
  time: number;
  size: number;
  /** Boar: how much it paws; heron: turn of its head; goose: how wide it calls; mole: how far it is out, 0..1. */
  extra: number;
  /** -1 none, else 0 a ball .. 1 grown. */
  ball: number;
  mode: number;
}

const HEARTS: Readonly<Record<HunterKind, number>> = { fox: 0x7a2a10, heron: 0x7c8a94, boar: 0x4a3038, goose: 0x5c6a50, mole: 0x3a3454 }; // prettier-ignore
/** What stands behind the leaves. They keep the light off it: a little of its own, or every gap is a black hole. */
const heartOf = (kit: Kit, k: HunterKind): ReturnType<Kit["plain"]> =>
  kit.plain(HEARTS[k], 1, { emissive: rgb(HEARTS[k], 0.09) });

function shapes(kit: Kit): Record<HunterKind, Shape> {
  const dense = kit.lean ? 0.6 : 1.1;
  const heart = (k: HunterKind): ReturnType<Kit["plain"]> => heartOf(kit, k);
  const coat = (k: HunterKind): ReturnType<Kit["leaf"]> =>
    kit.leaf(COATS[k], { translucency: 0.3, emissive: GLIMMER[k] });
  const twig = kit.of("plank", 0x6b4a30);
  const bone = kit.plain(0xf0e2c0, 0.45);
  const nose = kit.plain(0x140c0a, 0.25);
  const lit = kit.glow(EYE, 7);
  const eyes = (m: Model, at: V3, r: number, side: number): void => {
    for (const s of [-1, 1]) egg(m.round(lit), [at[0] + s * side, at[1], at[2]], [r, r * 1.15, r * 0.7], 7, 5); // prettier-ignore
  };
  const make = (
    k: HunterKind,
    lumps: readonly Lump[],
    size: number,
    seed: number,
    more = 1,
  ): Model => {
    const m = new Model();
    clipped(m, coat(k), heart(k), lumps, size, dense * more, seed);
    return m;
  };
  /** An ear or a wing: one row of cards. */
  const leg = (k: HunterKind, high: number, thick: number): Model => {
    const m = make(k, [{ at: [0, -high * 0.3, 0], r: [thick, high * 0.38, thick] }], 0.17, 9);
    m.round(twig).pipe(
      [
        [0, -high * 0.5, 0],
        [0, -high, 0.02],
      ],
      thick * 0.42,
      6,
    );
    return m;
  };

  // Fox: 0 body, 1 head, 2 tail, 3 to 6 legs.
  const fox = make("fox", [
    { at: [0, 0.02, 0.28], r: [0.29, 0.29, 0.33] },
    { at: [0, 0, -0.14], r: [0.22, 0.22, 0.34] },
    { at: [0, 0.13, 0.58], r: [0.17, 0.2, 0.18] },
  ], 0.19, 1); // prettier-ignore
  const foxHead = make("fox", [{ at: [0, 0.02, 0.05], r: [0.28, 0.24, 0.24] }, { at: [0, -0.05, 0.34], r: [0.11, 0.1, 0.24] }], 0.15, 2, 1.2); // prettier-ignore
  egg(foxHead.round(nose), [0, -0.04, 0.58], [0.055, 0.05, 0.045], 7, 5);
  eyes(foxHead, [0, 0.07, 0.27], 0.042, 0.125);
  for (const s of [-1, 1]) {
    foxHead
      .flat(heart("fox"))
      .tri([s * 0.05, 0.15, 0.03], [s * 0.21, 0.12, 0.0], [s * 0.17, 0.42, -0.03]);
    foxHead
      .flat(heart("fox"))
      .tri([s * 0.21, 0.12, 0.0], [s * 0.05, 0.15, 0.03], [s * 0.17, 0.42, -0.03]);
    const soup = foxHead.soup(coat("fox"));
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      card(soup, [s * (0.13 + 0.04 * t), 0.14 + 0.22 * t, 0.02 - 0.03 * t], [s * 0.3 * (i % 2 ? 1 : -1), 0.1, i % 3 ? 1 : -1], [s * 0.15, 1, 0], 0.15, 0.15 * (1.1 - t * 0.7)); // prettier-ignore
    }
  }
  const foxTail = make("fox", [{ at: [0, 0.02, -0.25], r: [0.13, 0.13, 0.28] }, { at: [0, 0.06, -0.55], r: [0.19, 0.19, 0.27] }], 0.19, 3); // prettier-ignore
  clipped(foxTail, kit.leaf([9, 4.2, 9]), heart("fox"), [{ at: [0, 0.1, -0.82], r: [0.12, 0.12, 0.16] }], 0.15, dense * 1.2, 4); // prettier-ignore

  // Heron: 0 body, 1 neck, 2 head, 3 and 4 legs.
  const heron = make("heron", [{ at: [0, 0, 0], r: [0.24, 0.26, 0.46] }, { at: [0, 0.03, -0.42], r: [0.12, 0.12, 0.26] }], 0.17, 5, 1.3); // prettier-ignore
  const neck = make("heron", [{ at: [0, 0.16, 0.05], r: [0.11, 0.24, 0.12] }, { at: [0, 0.46, 0.02], r: [0.085, 0.24, 0.09] }], 0.14, 6); // prettier-ignore
  const beak = make("heron", [{ at: [0, 0, 0], r: [0.11, 0.1, 0.16] }], 0.12, 7, 1.2);
  spun(beak.round(kit.plain(0xe8a53c, 0.4)), [[0.1, 0.05], [0.56, 0.001]], 7, [0, -0.01, 0]); // prettier-ignore
  eyes(beak, [0, 0.03, 0.08], 0.03, 0.085);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) card(beak.soup(kit.leaf([0.4, 0.5, 0.9])), [s * 0.04, 0.05 + 0.02 * i, -0.18 - 0.09 * i], [s, 0.8, 0], [0, 0.2, -1], 0.24, 0.09); // prettier-ignore
  const stilt = (): Model => {
    const m = new Model();
    const w = m.round(kit.plain(0xb8864a, 0.6));
    w.pipe(
      [
        [0, 0.05, 0],
        [0, -0.38, -0.05],
        [0, -0.78, 0.0],
      ],
      0.032,
      6,
    );
    for (const a of [-0.6, 0, 0.6]) w.pipe([[0, -0.77, 0], [Math.sin(a) * 0.18, -0.79, Math.cos(a) * 0.18]], 0.018, 5); // prettier-ignore
    w.pipe(
      [
        [0, -0.77, 0],
        [0, -0.79, -0.12],
      ],
      0.018,
      5,
    );
    return m;
  };

  // Boar: 0 body, 1 head, 2 to 5 legs.
  const boar = make("boar", [
    { at: [0, 0.06, 0.2], r: [0.42, 0.44, 0.44] },
    { at: [0, -0.02, -0.28], r: [0.34, 0.34, 0.42] },
  ], 0.24, 8); // prettier-ignore
  for (let i = 0; i < 16; i++) card(boar.soup(kit.leaf([1.5, 0.8, 0.8])), [luck(i)(-0.05, 0.05), 0.5 - 0.02 * Math.abs(i - 5), 0.55 - i * 0.075], [1, 0, 0], [0, 1, -0.5], 0.26, 0.14); // prettier-ignore
  boar.round(twig).pipe(
    [
      [0, 0.12, -0.66],
      [0.05, 0.24, -0.76],
      [-0.03, 0.3, -0.78],
    ],
    0.02,
    5,
  );
  const boarHead = make("boar", [{ at: [0, 0, 0.05], r: [0.28, 0.28, 0.3] }, { at: [0, -0.08, 0.36], r: [0.16, 0.15, 0.22] }], 0.18, 10, 1.1); // prettier-ignore
  spun(boarHead.round(kit.plain(0x7a4a48, 0.5)), [[0.5, 0.13], [0.6, 0.12], [0.605, 0.001]], 10, [0, -0.08, 0]); // prettier-ignore
  eyes(boarHead, [0, 0.08, 0.3], 0.036, 0.13);
  for (const s of [-1, 1]) {
    boarHead.round(bone).pipe([[s * 0.13, -0.14, 0.46], [s * 0.24, -0.06, 0.54], [s * 0.25, 0.1, 0.55], [s * 0.21, 0.18, 0.53]], 0.032, 6); // prettier-ignore
    for (let i = 0; i < 4; i++) card(boarHead.soup(coat("boar")), [s * (0.2 + 0.02 * i), 0.26 + 0.05 * i, 0], [s * 0.3, 0, i % 2 ? 1 : -1], [s * 0.5, 1, -0.2], 0.2, 0.16); // prettier-ignore
  }

  // Goose: 0 body, 1 neck with head, 2 and 3 wings, 4 and 5 feet.
  const goose = make("goose", [{ at: [0, 0, 0.06], r: [0.29, 0.27, 0.4] }, { at: [0, 0.08, -0.34], r: [0.17, 0.14, 0.24] }], 0.2, 11); // prettier-ignore
  blossom(kit, goose, [[0, 0, 0.06, 0.3, 0.28, 0.41], [0, 0.08, -0.34, 0.18, 0.15, 0.25]], kit.lean ? 90 : 200); // prettier-ignore
  const gooseNeck = make("goose", [{ at: [0, 0.18, 0.02], r: [0.1, 0.26, 0.11] }, { at: [0, 0.5, 0.06], r: [0.13, 0.12, 0.16] }], 0.14, 12); // prettier-ignore
  blossom(
    kit,
    gooseNeck,
    [
      [0, 0.18, 0.02, 0.11, 0.27, 0.12],
      [0, 0.5, 0.06, 0.14, 0.13, 0.17],
    ],
    70,
  );
  spun(gooseNeck.round(kit.plain(0xf08a24, 0.4)), [[0.18, 0.075], [0.3, 0.05], [0.4, 0.04], [0.405, 0.001]], 8, [0, 0.49, 0]); // prettier-ignore
  eyes(gooseNeck, [0, 0.54, 0.17], 0.028, 0.095);
  const wing = make("goose", [{ at: [0, -0.02, -0.12], r: [0.07, 0.19, 0.34] }], 0.18, 13);
  blossom(kit, wing, [[0, -0.02, -0.12, 0.08, 0.2, 0.35]], 60);
  const foot = new Model();
  foot.round(kit.plain(0xf08a24, 0.5)).pipe(
    [
      [0, 0.02, 0],
      [0, -0.24, 0],
    ],
    0.03,
    6,
  );
  foot.flat(kit.plain(0xf08a24, 0.5)).box([0, -0.25, 0.08], [0.09, 0.015, 0.12]);

  // Mole: 0 its hill, 1 the mole, 2 and 3 its hands.
  const hill = new Model();
  const earth = hill.round(kit.of("turf", 0xa08060, {}, 1));
  egg(earth, [0, 0, 0], [0.62, 0.26, 0.62], 12, 6);
  const r = luck(3);
  for (let i = 0; i < 26; i++) {
    const [a, d, s] = [r(0, 6.28), r(0.15, 0.8), r(0.05, 0.13)];
    egg(earth, [Math.cos(a) * d, 0.26 * Math.sqrt(Math.max(0, 1 - (d / 0.62) ** 2)) + s * 0.3, Math.sin(a) * d], [s, s * 0.8, s], 6, 4); // prettier-ignore
  }
  const mole = make("mole", [{ at: [0, 0, 0], r: [0.36, 0.42, 0.35] }, { at: [0, 0.16, 0.24], r: [0.21, 0.18, 0.24] }], 0.2, 14); // prettier-ignore
  egg(mole.round(kit.plain(0xf08a9a, 0.35)), [0, 0.18, 0.5], [0.075, 0.06, 0.06], 8, 6);
  for (const s of [-1, 1]) for (const k of [-1, 0, 1]) mole.round(twig).pipe([[s * 0.09, 0.15, 0.42], [s * 0.34, 0.16 + k * 0.08, 0.44]], 0.008, 4); // prettier-ignore
  eyes(mole, [0, 0.27, 0.38], 0.026, 0.1);
  // Spectacles: it does not see well.
  for (const s of [-1, 1]) mole.round(kit.plain(0xd8b060, 0.3, { metallic: 0.8 })).pipe(Array.from({ length: 11 }, (_, k): V3 => [s * 0.1 + Math.cos(k * 0.628) * 0.075, 0.27 + Math.sin(k * 0.628) * 0.075, 0.43]), 0.011, 5); // prettier-ignore
  const hand = new Model();
  const pink = hand.round(kit.plain(0xe88a92, 0.5));
  egg(pink, [0, 0, 0.06], [0.13, 0.06, 0.13], 9, 6);
  for (let k = 0; k < 4; k++) hand.round(bone).pipe([[-0.09 + k * 0.06, 0.02, 0.14], [-0.11 + k * 0.073, 0.0, 0.29]], 0.02, 5); // prettier-ignore

  const quad = (k: HunterKind, high: number, thick: number): Model[] => [0, 1, 2, 3].map(() => leg(k, high, thick)); // prettier-ignore
  return {
    fox: { parts: [fox, foxHead, foxTail, ...quad("fox", 0.42, 0.1)] },
    heron: { parts: [heron, neck, beak, stilt(), stilt()] },
    boar: { parts: [boar, boarHead, ...quad("boar", 0.4, 0.14)] },
    goose: { parts: [goose, gooseNeck, wing, wing, foot, foot] },
    mole: { parts: [hill, mole, hand, hand] },
  };
}
/** White blossom over eggs: x, y, z and three radii each. */
function blossom(kit: Kit, m: Model, eggs: readonly (readonly number[])[], n: number): void {
  const soup = m.soup(kit.material({ baseColor: [0.95, 0.93, 0.86], roughness: 0.8, translucency: 0.3, emissive: [0.02, 0.02, 0.018] })); // prettier-ignore
  const r = luck(n);
  for (let i = 0; i < n; i++) {
    const e = eggs[i % eggs.length]!;
    const y = r(-0.75, 1);
    const [a, s] = [r(0, 6.283), Math.sqrt(1 - y * y)];
    const d: V3 = [Math.cos(a) * s, y, Math.sin(a) * s];
    const at: V3 = [
      e[0]! + d[0] * e[3]! * 1.06,
      e[1]! + d[1] * e[4]! * 1.06,
      e[2]! + d[2] * e[5]! * 1.06,
    ];
    const q = r(0.028, 0.05);
    const u: V3 = [-Math.sin(a), 0, Math.cos(a)];
    const v: V3 = [d[1] * u[2], d[2] * u[0] - d[0] * u[2], -d[1] * u[0]];
    const mid = soup.vertex(at[0], at[1], at[2], ...d, 0.5, 0);
    const ring = Array.from({ length: 5 }, (_, k) => {
      const [c, w] = [Math.cos(k * 1.2566) * q, Math.sin(k * 1.2566) * q];
      return soup.vertex(at[0] + u[0] * c + v[0] * w + d[0] * 0.012, at[1] + v[1] * w + d[1] * 0.012, at[2] + u[2] * c + v[2] * w + d[2] * 0.012, ...d, 0.5, 1); // prettier-ignore
    });
    for (let k = 0; k < 5; k++) {
      soup.tri(mid, ring[k]!, ring[(k + 1) % 5]!);
      soup.tri(mid, ring[(k + 1) % 5]!, ring[k]!);
    }
  }
}

const HERD = 2;
const PAIR = [0, 1] as const;
const TROT = [0, 3.14, 3.6, 0.5] as const;
const GALLOP = [0, 0.6, 3.14, 3.7] as const;
export class Animals {
  private readonly first = {} as Record<HunterKind, number[]>;
  private readonly balls = {} as Record<HunterKind, number>;
  private readonly used = {} as Record<HunterKind, number>;
  constructor(private readonly kit: Kit) {
    const all = shapes(kit);
    for (const k of Object.keys(all) as HunterKind[]) {
      this.first[k] = all[k].parts.map((m) => kit.mover(m, HERD));
      const ball = new Model();
      clipped(ball, kit.leaf(COATS[k], { emissive: GLIMMER[k] }), heartOf(kit, k), [{ at: [0, 0.42, 0], r: [0.42, 0.42, 0.42] }], 0.2, kit.lean ? 0.7 : 1.2, 20); // prettier-ignore
      this.balls[k] = kit.mover(ball, HERD);
      this.used[k] = 0;
    }
  }
  begin(): void {
    for (const k in this.used) this.used[k as HunterKind] = 0;
  }
  /** Hides what nobody took. */
  end(): void {
    for (const k in this.used)
      for (let i = this.used[k as HunterKind]; i < HERD; i++) {
        for (const f of this.first[k as HunterKind]) this.kit.hide(f + i);
        this.kit.hide(this.balls[k as HunterKind] + i);
      }
  }
  draw(kind: HunterKind, p: Pose): void {
    const i = this.used[kind];
    if (i >= HERD) return;
    this.used[kind]++;
    const { kit } = this;
    const f = this.first[kind];
    const ball = this.balls[kind] + i;
    if (p.ball >= 0 && p.ball < 0.9) {
      for (const s of f) kit.hide(s + i);
      // It shivers before it grows out.
      const shiver = p.ball > 0.7 ? Math.sin(p.time * 42) * 0.05 * ((p.ball - 0.7) / 0.2) : 0;
      const g = p.size * (0.82 + 0.3 * p.ball);
      kit.put(ball, p.x + shiver, p.y, p.z, p.yaw, shiver, shiver, g, g * (1 - 0.06 * Math.abs(Math.sin(p.time * 2))), g); // prettier-ignore
      return;
    }
    kit.hide(ball);
    const grown = p.ball >= 0 ? (p.ball - 0.9) * 10 : 1;
    const s = p.size * (0.4 + 0.6 * grown);
    const c = Math.cos(p.yaw);
    const n = Math.sin(p.yaw);
    /** A part at `x, y, z` in the animal's own room. */
    const at = (part: number, x: number, y: number, z: number, yaw = 0, pitch = 0, roll = 0, size = 1): void => // prettier-ignore
      kit.put(f[part]! + i, p.x + (c * x + n * z) * s, p.y + y * s, p.z + (c * z - n * x) * s, p.yaw + yaw, pitch, roll, s * size); // prettier-ignore
    const w = p.walked;
    const breath = Math.sin(p.time * 2.2 + i) * 0.012;
    switch (kind) {
      case "fox": {
        const g = w * 5.2;
        const hop = Math.abs(Math.sin(g)) * 0.07 * p.run;
        const low = p.mode === 1 ? -0.06 : 0;
        const y = 0.52 + hop + breath + low;
        at(0, 0, y, 0, Math.sin(g) * 0.06 * p.run, Math.sin(g * 2) * 0.05 * p.run);
        // Nose to the ground while it follows a track.
        at(1, Math.sin(p.time * 5) * 0.05, y + 0.24 - (p.mode === 1 ? 0.22 : 0), 0.72, Math.sin(p.time * 5) * 0.22, p.mode === 1 ? 0.5 : 0.05); // prettier-ignore
        at(2, 0, y + 0.04, -0.44, Math.sin(p.time * 3 + w) * 0.4, 0.55 + (p.mode === 1 ? -0.4 : 0));
        for (let k = 0; k < 4; k++) at(3 + k, k % 2 ? 0.15 : -0.15, y - 0.09, k < 2 ? 0.38 : -0.32, 0, Math.sin(g + TROT[k]!) * 0.7 * p.run); // prettier-ignore
        break;
      }
      case "heron": {
        const g = w * 3.1;
        const y = 0.98 + breath + Math.abs(Math.sin(g)) * 0.05 * p.run;
        at(0, 0, y, -0.05, 0, -0.18 + 0.12 * p.run);
        const nod = Math.sin(g * 2) * 0.12 * p.run;
        const turn = p.extra;
        const lean = 0.12 + p.run * 0.45;
        at(1, 0, y + 0.1, 0.3, turn * 0.4, lean);
        const hy = y + 0.1 + Math.cos(lean) * 0.72;
        const hz = 0.3 + Math.sin(lean) * 0.72 + nod;
        at(2, Math.sin(turn * 0.4) * 0.72 * Math.sin(lean), hy, hz, turn, 0.08 + p.run * 0.1);
        for (const k of PAIR) {
          const swing = Math.sin(g + k * Math.PI);
          at(3 + k, k ? 0.11 : -0.11, y - 0.17 + Math.max(0, swing) * 0.1 * p.run, -0.05, 0, swing * 0.55 * p.run); // prettier-ignore
        }
        break;
      }
      case "boar": {
        const g = w * 5;
        const y = 0.56 + Math.abs(Math.sin(g)) * 0.08 * p.run + breath;
        const paw = p.extra;
        at(0, 0, y, -paw * 0.12, 0, Math.sin(g) * 0.09 * p.run + paw * 0.1);
        at(1, 0, y + 0.02 - paw * 0.1, 0.55 - paw * 0.12, Math.sin(p.time * 24) * 0.05 * paw, 0.12 + paw * 0.35 + p.run * 0.1); // prettier-ignore
        for (let k = 0; k < 4; k++) at(2 + k, k % 2 ? 0.22 : -0.22, y - 0.14, k < 2 ? 0.3 : -0.36, 0, k === 0 && paw ? Math.sin(p.time * 16) * 0.8 : Math.sin(g + GALLOP[k]!) * 0.65 * p.run); // prettier-ignore
        break;
      }
      case "goose": {
        const g = w * 5.6;
        const sway = Math.sin(g) * 0.16 * p.run;
        const y = 0.52 + breath;
        const call = p.extra;
        at(0, sway * 0.3, y, 0, 0, -0.1 - call * 0.25, sway);
        at(1, sway * 0.2, y + 0.12, 0.34, Math.sin(p.time * 1.3) * 0.5 * (1 - call), 0.08 - call * 0.3 + Math.sin(p.time * 40) * 0.05 * call, 0, 1 + call * 0.08); // prettier-ignore
        for (const k of PAIR) {
          const e = k ? 1 : -1;
          at(2 + k, e * (0.27 + call * 0.14), y + 0.07 + call * 0.16, 0, e * call * -0.5, 0, e * (0.12 + call * (1.1 + 0.3 * Math.sin(p.time * 30)))); // prettier-ignore
          at(4 + k, e * 0.12, y - 0.25 + Math.max(0, Math.sin(g + k * 3.14)) * 0.08 * p.run, Math.cos(g + k * 3.14) * 0.12 * p.run); // prettier-ignore
        }
        break;
      }
      default: {
        // Under the grass only its hill can be seen, wandering.
        const out = p.extra;
        const shake = p.mode === 2 ? Math.sin(p.time * 50) * 0.04 : 0;
        const h = p.mode === 0 ? 0.42 : 0.9 + out * 0.15;
        kit.put(f[0]! + i, p.x + shake, p.y - 0.02, p.z - shake, 0, 0, 0, s * (p.mode === 0 ? 0.6 : 1), s * h, s * (p.mode === 0 ? 0.6 : 1)); // prettier-ignore
        if (out < 0.02) for (let k = 1; k < 4; k++) kit.hide(f[k]! + i);
        else {
          const y = -0.45 + out * 0.95 + breath;
          at(1, 0, y, 0, Math.sin(p.time * 2.4) * 0.35, -0.1);
          for (const k of PAIR) at(2 + k, k ? 0.36 : -0.36, 0.05 + out * 0.3 + Math.sin(p.time * 7 + k * 2) * 0.05, 0.24, k ? 0.35 : -0.35, 0.5); // prettier-ignore
        }
      }
    }
  }
}

/** The dragon: a head, and pieces of hedge with spines. */
export function dragonParts(kit: Kit): { head: Model; jaw: Model; body: Model } {
  const dense = kit.lean ? 0.6 : 1;
  const coat = kit.leaf([2.0, 2.6, 0.7]);
  const heart = kit.plain(0x1e3a14, 1, { emissive: rgb(0x1e3a14, 0.12) });
  const head = new Model();
  clipped(head, coat, heart, [
    { at: [0, 0.95, 0], r: [0.72, 0.6, 0.75] },
    { at: [0, 0.86, 0.75], r: [0.46, 0.34, 0.6] },
    { at: [-0.34, 1.35, 0.25], r: [0.24, 0.2, 0.26] },
    { at: [0.34, 1.35, 0.25], r: [0.24, 0.2, 0.26] },
  ], 0.3, dense, 30); // prettier-ignore
  const bone = head.round(kit.plain(0xf2e4c4, 0.4));
  for (const s of [-1, 1]) {
    egg(head.round(kit.glow(0xff9a24, 9)), [s * 0.34, 1.34, 0.46], [0.13, 0.12, 0.08], 10, 7);
    egg(head.round(kit.plain(0x080404, 0.3)), [s * 0.34, 1.34, 0.535], [0.028, 0.1, 0.02], 6, 5);
    bone.pipe(
      [
        [s * 0.36, 1.4, -0.1],
        [s * 0.6, 1.8, -0.35],
        [s * 0.62, 2.15, -0.75],
      ],
      0.075,
      7,
    );
    for (let k = 0; k < 4; k++) bone.lathe([[0.62, 0.055], [0.42, 0.001]].map(([a, b]) => [a!, b!] as const).toReversed(), 6, [s * (0.36 - k * 0.05), 0, 0.72 + k * 0.17], "y"); // prettier-ignore
    egg(head.round(kit.plain(0x2a1410, 0.5)), [s * 0.16, 1.02, 1.3], [0.05, 0.04, 0.04], 6, 5);
  }
  const jaw = new Model();
  clipped(jaw, coat, heart, [{ at: [0, 0, 0.5], r: [0.4, 0.14, 0.58] }], 0.26, dense, 31);
  jaw.round(kit.plain(0xc83a4a, 0.4)).box([0, 0.13, 0.55], [0.2, 0.03, 0.45], 0.02);
  const body = new Model();
  clipped(body, coat, heart, [{ at: [0, 0.62, 0], r: [0.78, 0.68, 1.2] }], 0.34, dense, 32);
  // Roses along its back, and thorns.
  const petal = body.flat(kit.material({ baseColor: rgb(0xf0405f), roughness: 0.6, translucency: 0.3, emissive: rgb(0xf0405f, 0.12) })); // prettier-ignore
  for (let k = 0; k < 4; k++) {
    const z = -0.8 + k * 0.52;
    for (const s of [-1, 1]) {
      const [a, b, t]: V3[] = [
        [s * 0.16, 1.16, z - 0.24],
        [s * 0.16, 1.2, z + 0.22],
        [s * 0.4, 1.95, z - 0.34],
      ];
      petal.tri(a!, b!, t!);
      petal.tri(b!, a!, t!);
    }
  }
  blossom(kit, body, [[0, 0.62, 0, 0.8, 0.7, 1.22]], kit.lean ? 24 : 60);
  blossom(kit, head, [[0, 0.95, 0, 0.74, 0.62, 0.77]], 24);
  return { head, jaw, body };
}
export { rgb };
