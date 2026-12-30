/**
 * Pim, a hazel dormouse in blue dungarees with goggles on the forehead. Every part is a shape about its own joint; Pim looks along +z,
 * y is up, the left side is +x.
 */
import { isLean, type MaterialId, type MeshData } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import { THINGS } from "../core/level";
import type { Shown } from "../core/sim";
import { type Event, MOVE, type World } from "../core/world";
import { Bones } from "../look/bones";
import { ball, limb, smooth, turned } from "../look/forms";
import { type Coat, fur } from "../look/fur";
import { type Kit, Model } from "../look/kit";

const TAU = Math.PI * 2;
type Shape = [MaterialId, MeshData][];
/** How much larger than drawn. */
const SIZE = 1.3;
/** Lane in front of what lies about. */
export const LANE = 0.95;
const HIP = 0.27;
const LEG = 0.13;
const NECK = 0.3;
const ARM = 0.13;
const EYE: V3 = [0.135, 0.2, 0.185];
const TAIL = [0.12, 0.13, 0.14, 0.14, 0.13, 0.12] as const;
/** Turned out of the side view, so that one sees the face. */
const SIDE = Math.PI / 2 - 0.6;

export interface Pim {
  show(event: Event): void;
  /** Puts the matrix of a thing that is carried. Before `update`, a frame late, which nobody sees. */
  carries(slot: number): void;
  update(dt: number, time: number): void;
}

const skin = (make: (m: Mesher) => void): MeshData => {
  const m = new Mesher();
  make(m);
  return m.build(180);
};
const all = (...lists: (Shape | Model)[]): Shape =>
  lists.flatMap((l) => (l instanceof Model ? l.meshes(50) : l));

const pale = ([x, y, z]: V3): boolean => z > -0.04 && y < 0.145 - Math.abs(x) * 0.12;

const rings = (grow: number) =>
  smooth<readonly [number, number, number, number]>(
    [
      [-0.13, 0.03 + grow, 0.03 + grow, 0],
      [-0.115, 0.13 + grow, 0.13 + grow, 0],
      [-0.03, 0.205 + grow, 0.195 + grow, 0.004],
      [0.08, 0.2 + grow, 0.19 + grow, 0.008],
      [0.19, 0.155 + grow, 0.145 + grow, 0.004],
      [0.28, 0.11 + grow, 0.105 + grow, 0],
      [0.34, 0.085, 0.085, 0],
    ],
    4,
  );

const pair = (one: (side: number) => number): [number, number] => [one(1), one(-1)];

function parts(kit: Kit) {
  const { stuff } = kit;
  const soft = (r: number, g: number, b: number): MaterialId =>
    stuff.plain({ baseColor: [r, g, b], roughness: 0.86 });
  const c = {
    gold: soft(0.55, 0.245, 0.065),
    light: soft(0.72, 0.38, 0.12),
    dark: soft(0.33, 0.13, 0.035),
    cream: soft(0.86, 0.69, 0.45),
    pale: soft(0.94, 0.83, 0.64),
    pink: soft(0.72, 0.33, 0.25),
    paw: soft(0.78, 0.42, 0.3),
    jeans: stuff.of("cloth", 0x2f7f9c, { tiling: 2.4 }),
    seam: soft(0.86, 0.6, 0.25),
    scarf: stuff.of("cloth", 0xd2392b, { tiling: 2.4 }),
    dot: soft(0.92, 0.86, 0.74),
    brass: stuff.plain({ baseColor: [0.86, 0.55, 0.2], roughness: 0.25, metallic: 1 }),
    leather: stuff.plain({ baseColor: [0.2, 0.075, 0.025], roughness: 0.5 }),
    lens: stuff.plain({ baseColor: [0.07, 0.2, 0.24], roughness: 0.05, clearcoat: 1 }),
    black: stuff.plain({ baseColor: [0.01, 0.007, 0.006], roughness: 0.08, clearcoat: 1 }),
    nose: stuff.plain({ baseColor: [0.5, 0.15, 0.12], roughness: 0.3, clearcoat: 0.7 }),
    shine: stuff.plain({ baseColor: [0.9, 0.9, 0.9], roughness: 0.3, emissive: [1.6, 1.5, 1.4] }),
    whisker: soft(0.85, 0.78, 0.66),
    mouth: soft(0.16, 0.035, 0.025),
    tongue: soft(0.8, 0.27, 0.24),
  };
  const lean = isLean(kit.engine.context.quality.tier);
  const mix = {
    [c.gold]: [
      [c.light, 0.36],
      [c.dark, 0.16],
    ],
    [c.cream]: [[c.pale, 0.45]],
  } satisfies Coat["mix"];
  let seed = 3;
  const furry = (mesh: MeshData, plain: Coat): Shape => {
    const coat = { mix, ...plain };
    return fur(
      mesh,
      lean ? { ...coat, hairs: Math.round(coat.hairs * 0.4), wide: coat.wide * 1.5 } : coat,
      ++seed,
    );
  };

  /** Joint: the top of the neck. */
  const head = (): Shape => {
    const at: V3 = [0, 0.2, 0.0];
    const skull = skin((m) =>
      ball(m, at, [0.262, 0.225, 0.24], 36, 0.96, ([x, y, z]) => {
        const low = Math.max(0, -y / 0.225);
        return [
          x * (1 + 0.1 * Math.sin(Math.min(1, low * 1.4) * Math.PI)),
          y,
          z * (1 + 0.04 * low),
        ];
      }),
    );
    const snout = skin((m) => {
      ball(m, [0, 0.135, 0.215], [0.095, 0.075, 0.105], 24);
      for (const k of [-1, 1]) ball(m, [k * 0.042, 0.125, 0.27], [0.054, 0.048, 0.056], 18);
    });
    const m = new Model();
    ball(m.round(c.nose), [0, 0.17, 0.325], [0.034, 0.025, 0.024], 18, 0.9);
    ball(m.round(c.shine), [0.01, 0.183, 0.342], [0.007, 0.005, 0.004], 8);
    for (const k of [-1, 1])
      for (const [y, dy, long] of [
        [0.145, 0.09, 0.26],
        [0.132, 0.03, 0.3],
        [0.118, -0.04, 0.26],
      ] as const)
        limb(
          m.round(c.whisker),
          [
            [k * 0.075, y, 0.292],
            [k * (0.075 + long * 0.55), y + dy * 0.8, 0.285],
            [k * (0.075 + long), y + dy * 0.7, 0.21],
          ],
          [0.004, 0.0028, 0.001],
          4,
        );
    // Goggles, pushed up: a strap around the head, two rims of brass.
    const strap = Array.from({ length: 41 }, (_, i): V3 => {
      const a = (i / 40) * TAU;
      return [Math.sin(a) * 0.252, 0.325 + 0.055 * Math.cos(a), Math.cos(a) * 0.21 - 0.005];
    });
    limb(m.round(c.leather), strap, () => 0.021, 8);
    for (const k of [-1, 1]) {
      const p: V3 = [k * 0.088, 0.392, 0.178];
      const n: V3 = [k * 0.25, 0.55, 0.8];
      const l = Math.hypot(...n);
      const q = (h: number): V3 => [
        p[0] + (n[0] / l) * h,
        p[1] + (n[1] / l) * h,
        p[2] + (n[2] / l) * h,
      ];
      limb(m.round(c.leather), [q(-0.03), q(0.0), q(0.02)], [0.082, 0.08, 0.074], 24);
      limb(
        m.round(c.brass),
        [q(0.012), q(0.02), q(0.042), q(0.05)],
        [0.07, 0.083, 0.083, 0.066],
        28,
      );
      limb(
        m.round(c.lens),
        [q(0.03), q(0.046), q(0.053), q(0.056)],
        [0.066, 0.064, 0.045, 0.001],
        24,
      );
    }
    ball(m.round(c.brass), [0, 0.392, 0.205], [0.026, 0.012, 0.012], 10);
    return all(
      furry(skull, {
        hairs: 8000,
        long: 0.045,
        wide: 0.008,
        blend: 0.02,
        comb: [0, -0.45, -0.88],
        flat: 0.8,
        tone: (p) => (pale(p) ? c.cream : c.gold),
        grow: ([x, y, z]) => {
          const near = Math.hypot(Math.abs(x) - EYE[0], y - EYE[1], z - EYE[2]);
          if (near < 0.075) return 0;
          return Math.min(1, 0.35 + (near - 0.075) * 5) * (y < 0.16 ? 1.25 : 0.85);
        },
      }),
      furry(snout, {
        hairs: 1900,
        long: 0.018,
        wide: 0.0055,
        blend: 0.01,
        comb: [0, -0.4, -0.9],
        flat: 0.85,
        tone: ([x, y]) => (y > 0.165 + Math.abs(x) * 0.25 ? c.gold : c.cream),
      }),
      m,
    );
  };
  /** Joint: its foot. Large, round and thin. */
  const ear = (side: number): Shape => {
    const cup = skin((m) => ball(m, [0, 0.085, 0], [0.118, 0.115, 0.032], 26));
    const inner = new Model();
    ball(inner.round(c.pink), [side * 0.004, 0.085, 0.02], [0.088, 0.086, 0.02], 22);
    return all(
      furry(cup, {
        hairs: 900,
        long: 0.024,
        wide: 0.0065,
        comb: [side * 0.3, 0.7, -0.4],
        flat: 0.75,
        tone: () => c.gold,
        grow: ([, , z]) => (z > 0.018 ? 0.3 : 1),
      }),
      inner,
    );
  };
  /** Joint: the middle of the ball. Large and black, as nocturnal animals have them. */
  const eye = (): Shape => {
    const m = new Model();
    ball(m.round(c.black), [0, 0, 0], [0.066, 0.07, 0.056], 26);
    ball(m.round(c.shine), [0.017, 0.027, 0.045], [0.018, 0.02, 0.01], 12);
    ball(m.round(c.shine), [-0.021, -0.022, 0.047], [0.008, 0.009, 0.005], 8);
    return all(m);
  };
  /** Shut eyes: a merry bow. */
  const shut = (): Shape => {
    const m = new Model();
    limb(m.round(c.dark), Array.from({ length: 13 }, (_, i): V3 => {
      const a = (i / 12 - 0.5) * 2.5;
      return [Math.sin(a) * 0.062, 0.028 * Math.cos(a) - 0.008, 0.044 + 0.014 * Math.cos(a)];
    }), (t) => 0.004 + 0.007 * Math.sin(t * Math.PI), 7); // prettier-ignore
    return all(m);
  };
  const mouth = (open: boolean): Shape => {
    const m = new Model();
    if (open) {
      ball(m.round(c.mouth), [0, -0.018, 0], [0.05, 0.044, 0.022], 22, 0.95, ([x, y, z]) => [
        x,
        (y > 0 ? y * 0.25 : y) + x * x * 6,
        z,
      ]);
      ball(m.round(c.tongue), [0, -0.042, 0.01], [0.027, 0.014, 0.014], 12);
      for (const k of [-1, 1]) m.flat(c.pale).box([k * 0.0095, -0.016, 0.02], [0.0085, 0.014, 0.004], 0.003); // prettier-ignore
    } else
      for (const k of [-1, 1])
        limb(
          m.round(c.dark),
          [
            [0, 0.012, 0.012],
            [0, -0.004, 0.012],
            [k * 0.018, -0.017, 0.01],
            [k * 0.044, -0.012, -0.002],
            [k * 0.062, 0.006, -0.022],
          ],
          [0.004, 0.0045, 0.0055, 0.0045, 0.002],
          6,
        );
    return all(m);
  };
  /** Joint: the middle of the hips. A pear in dungarees. */
  const body = (): Shape => {
    // oxlint-disable-next-line unicorn/consistent-function-scoping
    const hull = (m: Mesher, from: number, to: number, grow: number, half = Math.PI): void => {
      const rows = rings(grow).slice(from, to);
      const n = 40;
      const full = half > 3.14;
      m.grid(
        rows.map(([y, rx, rz, z]) =>
          Array.from({ length: full ? n : n + 1 }, (_, k): V3 => {
            const a = full ? (k / n) * TAU : -half + (2 * half * k) / n;
            const fold = 1 + 0.012 * Math.sin(a * 9 + y * 20);
            return [Math.sin(a) * rx * fold, y, z + Math.cos(a) * rz * fold];
          }),
        ),
        full,
      );
    };
    const m = new Model();
    hull(m.round(c.jeans), 0, 14, 0.013);
    // Bib and its pocket.
    hull(m.round(c.jeans), 12, 20, 0.02, 0.62);
    // oxlint-disable-next-line unicorn/consistent-function-scoping
    const edge = (row: number, a: number, grow: number): V3 => {
      const [y, rx, rz, z] = rings(grow)[row]!;
      return [Math.sin(a) * rx, y, z + Math.cos(a) * rz];
    };
    const hem = Array.from({ length: 41 }, (_, k) => edge(13, (k / 40) * TAU, 0.014));
    limb(m.round(c.jeans), hem, () => 0.011, 8);
    for (const k of [-1, 1])
      limb(m.round(c.jeans), Array.from({ length: 8 }, (_, i) => edge(12 + i, k * 0.62, 0.018)), () => 0.009, 7); // prettier-ignore
    limb(m.round(c.seam), Array.from({ length: 15 }, (_, i) => edge(18, -0.6 + (i / 14) * 1.2, 0.024)), () => 0.0035, 5); // prettier-ignore
    limb(m.round(c.seam), Array.from({ length: 15 }, (_, i) => edge(14, -0.3 + (i / 14) * 0.6, 0.03)), () => 0.0035, 5); // prettier-ignore
    for (const k of [-1, 1]) {
      const strap = [edge(19, k * 0.5, 0.02), edge(21, k * 0.62, 0.024), edge(23, k * 0.9, 0.03), edge(23, k * 1.7, 0.03), edge(20, k * 2.4, 0.024), edge(13, k * 2.75, 0.016)]; // prettier-ignore
      limb(m.round(c.jeans), smooth(strap, 4), () => 0.017, 8);
      const p = edge(18, k * 0.5, 0.034);
      ball(m.round(c.brass), p, [0.021, 0.021, 0.011], 12);
    }
    // Neckerchief with a knot in front.
    turned(m.round(c.scarf), [0, 0.262, 0], [[-0.012, 0.13], [0.0, 0.148], [0.022, 0.14], [0.044, 0.112], [0.05, 0.09]], 28); // prettier-ignore
    ball(m.round(c.scarf), [0, 0.262, 0.142], [0.034, 0.028, 0.024], 14);
    for (const k of [-1, 1])
      limb(m.round(c.scarf), [[k * 0.01, 0.258, 0.148], [k * 0.045, 0.215, 0.17], [k * 0.07, 0.165, 0.182]], [0.014, 0.027, 0.004], 9); // prettier-ignore
    const inside = skin((w) => hull(w, 6, 25, 0));
    return all(
      furry(inside, {
        hairs: 3600,
        long: 0.04,
        wide: 0.0075,
        grow: ([, y, z]) => (y < (z > 0.03 ? 0.18 : 0.12) ? 0 : 1),
        tone: ([, y], n) => (y < 0.06 ? null : n[2] > 0.35 ? c.cream : c.gold),
      }),
      m,
    );
  };
  /** Joint: the shoulder; the paw is at its end. */
  const arm = (side: number): Shape => {
    const sleeve = skin(
      (m) =>
      limb(m, [[0, 0.02, 0], [0, -0.03, 0], [0, -ARM, 0.004]], [0.045, 0.052, 0.043], 16), // prettier-ignore
    );
    void side;
    return furry(sleeve, { hairs: 700, long: 0.03, wide: 0.007, flat: 0.85, tone: () => c.gold });
  };
  const fore = (side: number): Shape => {
    const sleeve = skin((m) => {
      ball(m, [0, 0, 0], [0.043, 0.043, 0.043], 14);
      limb(m, [[0, 0, 0], [0, -0.06, 0], [0, -ARM + 0.01, 0]], [0.042, 0.038, 0.03], 14); // prettier-ignore
    });
    const m = new Model();
    ball(m.round(c.paw), [0, -ARM - 0.012, 0.004], [0.026, 0.034, 0.032], 14);
    for (let i = 0; i < 4; i++) {
      const z = -0.02 + i * 0.015;
      limb(m.round(c.paw), [[0, -ARM - 0.03, z], [side * -0.006, -ARM - 0.056, z * 1.35], [side * -0.016, -ARM - 0.072, z * 1.5]], [0.011, 0.0105, 0.008], 7); // prettier-ignore
    }
    limb(
      m.round(c.paw),
      [
        [0, -ARM, 0.022],
        [side * -0.012, -ARM - 0.02, 0.046],
      ],
      [0.012, 0.009],
      7,
    );
    return all(
      furry(sleeve, { hairs: 650, long: 0.026, wide: 0.0065, flat: 0.88, tone: () => c.gold }),
      m,
    );
  };
  /** Joint: the hip. Short and in the cloth. */
  const leg = (): Shape => {
    const m = new Model();
    limb(m.round(c.jeans), [[0, 0.03, 0], [0, -0.05, 0], [0, -LEG, 0]], [0.09, 0.088, 0.078], 18); // prettier-ignore
    turned(m.round(c.jeans), [0, -LEG, 0], [[-0.012, 0.07], [-0.014, 0.088], [0.012, 0.094], [0.034, 0.09], [0.036, 0.076]], 22); // prettier-ignore
    return all(m);
  };
  /** Joint: the ankle, 0.1 over the sole. Long pink feet. */
  const foot = (side: number): Shape => {
    const m = new Model();
    limb(
      m.round(c.paw),
      [
        [0, 0.05, 0],
        [0, -0.05, 0.0],
      ],
      [0.036, 0.034],
      12,
    );
    ball(m.round(c.paw), [side * 0.004, -0.07, 0.05], [0.046, 0.03, 0.1], 18, 0.9);
    for (let i = 0; i < 5; i++) {
      const x = -0.034 + i * 0.017;
      limb(m.round(c.paw), [[x, -0.074, 0.11], [x * 1.4, -0.07, 0.152], [x * 1.55, -0.086, 0.178]], [0.013, 0.0125, 0.008], 7); // prettier-ignore
    }
    return all(m);
  };
  /** Joint: where the last piece ends; it points back. As bushy as a bottle brush. */
  const tail = (i: number): Shape => {
    const long = TAIL[i]!;
    const thick = [0.045, 0.05, 0.054, 0.056, 0.05, 0.036, 0.012];
    const piece = skin((m) => {
      const rows = Array.from({ length: 9 }, (_, k) => {
        const t = k / 8;
        const r = thick[i]! + (thick[i + 1]! - thick[i]!) * t;
        return Array.from({ length: 14 }, (__, q): V3 => {
          const a = (q / 14) * TAU;
          return [Math.cos(a) * r, Math.sin(a) * r, 0.02 - (long + 0.03) * t];
        });
      });
      m.grid(rows.toReversed(), true);
      if (i === TAIL.length - 1) ball(m, [0, 0, -long], [0.02, 0.02, 0.03], 10);
    });
    return furry(piece, {
      hairs: 900,
      long: 0.075 + 0.012 * i,
      wide: 0.008,
      comb: [0, 0, -1],
      flat: 0.62,
      tone: (_, n) => (n[1] < -0.5 ? c.light : i > 4 ? c.dark : c.gold),
    });
  };
  return { head, ear, eye, shut, mouth, body, arm, fore, leg, foot, tail };
}

const ease = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

export function createPim(kit: Kit, world: World, shown: Shown): Pim {
  const make = parts(kit);
  const bones = new Bones(kit);
  const part = (shape: Shape, casts = true): number => kit.moverOf(shape, 1, casts);
  const root = bones.add(-1, 0, 0, 0);
  const middle = bones.add(root, 0, HIP, 0);
  const body = bones.add(middle, 0, 0, 0, part(make.body()));
  const head = bones.add(body, 0, NECK, 0.01, part(make.head()));
  const ears = pair((s) => bones.add(head, s * 0.165, 0.345, -0.05, part(make.ear(s))));
  const eyes = pair((s) => bones.add(head, s * EYE[0], EYE[1], EYE[2], part(make.eye(), false)));
  const shuts = pair((s) => bones.add(head, s * EYE[0], EYE[1], EYE[2], part(make.shut(), false)));
  const smile = bones.add(head, 0, 0.098, 0.31, part(make.mouth(false), false));
  const laugh = bones.add(head, 0, 0.1, 0.305, part(make.mouth(true), false));
  const arms = pair((s) => bones.add(body, s * 0.15, 0.215, 0.01, part(make.arm(s))));
  const fores = pair((s) => bones.add(arms[s > 0 ? 0 : 1]!, 0, -ARM, 0, part(make.fore(s))));
  const legs = pair((s) => bones.add(middle, s * 0.095, -0.04, 0, part(make.leg())));
  const feet = pair((s) => bones.add(root, s * 0.095, 0.1, 0, part(make.foot(s))));
  const tail: number[] = [];
  TAIL.forEach((_, i) =>
    tail.push(
      bones.add(
        i ? tail[i - 1]! : middle,
        0,
        i ? 0 : -0.03,
        i ? -TAIL[i - 1]! : -0.16,
        part(make.tail(i)),
      ),
    ),
  );

  let yaw = SIDE;
  let stride = 0;
  let run = 0;
  let arm = [0, 0];
  let out = 0.2;
  let elbow = -0.4;
  let bend = 0;
  let squash = 0;
  let squashing = 0;
  let glad = 0;
  let sorry = 0;
  let carry = 0;
  let still = 0;
  let lookUp = 0;
  const top = new Float32Array(3);

  return {
    show(event) {
      switch (event.kind) {
        case "hop":
          squashing += 4;
          break;
        case "land":
          squashing -= 5;
          break;
        case "lift":
          squashing -= 3.4;
          break;
        case "throw":
          squashing += 5;
          glad = 0.9;
          break;
        case "drop":
          squashing += 2;
          break;
        case "cut":
          glad = 2.2;
          squashing += 4;
          break;
        case "no":
          sorry = 0.9;
          break;
        case "light":
          glad = 1e9;
          break;
        case "back":
          glad = sorry = 0;
      }
    },
    carries(slot) {
      const { half } = THINGS[world.held]!;
      kit.put(slot, top[0]!, top[1]! + half, top[2]!, 0, 0, shown.lean * 0.6);
    },
    update(dt, time) {
      const { hopping, face, held, done, stop } = world;
      const laden = held >= 0;
      run += (Math.min(1, world.speed / MOVE.speed) - run) * ease(14, dt);
      stride += world.speed * dt * 2.8;
      still = run < 0.05 && !hopping ? still + dt : 0;
      glad = done ? 1 : Math.max(0, glad - dt);
      sorry = Math.max(0, sorry - dt);
      const cheers = done > 40;
      const wanted = cheers ? 0.15 : face * (still > 3.5 && !laden ? 0.5 : SIDE);
      yaw += (wanted - yaw) * ease(12, dt);
      squashing += (-squash * 210 - squashing * 17) * dt;
      squash += squashing * dt;
      const pull = Math.max(-0.26, Math.min(0.26, squash));
      carry += (Number(laden) - carry) * ease(13, dt);
      const [sin, cos] = [Math.sin(stride), Math.cos(stride)];
      const breath = Math.sin(time * 2.3);
      const t = hopping ? 1 - hopping / MOVE.hop : 0;
      const hop = cheers ? Math.abs(Math.sin(time * 6.5)) * 0.3 : 0;

      // How far the ground leans, Pim stands against it.
      bones.move(root, shown.x, shown.y + hop, LANE);
      bones.turn(root, 0, yaw, shown.lean * 0.5);
      const thin = SIZE / Math.sqrt(1 + pull);
      bones.size(root, thin, SIZE * (1 + pull), thin);
      const bob = hopping ? 0 : Math.abs(sin) * 0.035 * run;
      bones.move(middle, 0, HIP + bob - 0.02 * carry, 0);
      const against = -shown.lean * face * 0.7;
      const lean = hopping ? 0.35 - 0.5 * t : 0.05 + 0.2 * run * (1 - 0.6 * carry) - 0.05 * carry;
      bend += (lean + against - bend) * ease(13, dt);
      bones.turn(middle, bend * 0.5);
      bones.turn(body, bend * 0.5, -0.1 * sin * run, 0.045 * cos * run + (cheers ? 0.09 * Math.sin(time * 6.5) : 0)); // prettier-ignore
      const b = 1 + 0.013 * breath;
      bones.size(body, b, 1, b);

      for (const i of [0, 1] as const) {
        const way = i ? -1 : 1;
        const up = hopping ? 0.06 : Math.max(0, cos * way) * 0.1 * run;
        const z = hopping ? (i ? -0.1 : 0.12) * Math.sin(t * Math.PI) : sin * way * 0.17 * run;
        bones.move(feet[i], way * 0.095, 0.1 + up + (cheers ? hop * 0.12 : 0), z);
        bones.turn(
          feet[i],
          hopping ? 0.5 : Math.max(0, -sin * way) * 0.7 * run - 0.25 * up,
          way * 0.16,
        );
        // The leg reaches for its foot.
        const dy = HIP + bob - 0.04 - (0.1 + up);
        bones.turn(legs[i], -Math.atan2(z, dy), 0, way * 0.05);
        bones.size(legs[i], 1, Math.max(0.6, (dy + 0.02) / LEG));

        // Arms: forward is negative.
        const waves = still > 5 && (still - 5) % 8 < 2 && i === (face > 0 ? 1 : 0) && !laden;
        const goal =
          cheers || (glad > 0.3 && !laden)
            ? -2.7 + 0.2 * Math.sin(time * 13 + i)
            : laden
              ? -2.95
              : waves
                ? -2.4
                : hopping
                  ? -1.5
                  : sorry > 0
                    ? -0.9
                    : 0.05 - sin * way * 0.85 * run;
        arm[i]! += (goal - arm[i]!) * ease(19, dt);
        const wide = laden ? 0.5 : cheers || hopping ? 0.6 : waves ? 0.9 : sorry > 0 ? 0.9 : 0.24;
        out += (wide - out) * ease(9, dt);
        const crook = laden ? -0.12 : waves ? -0.6 - 0.5 * Math.sin(time * 11) : -0.45 - 0.7 * run;
        elbow += (crook - elbow) * ease(9, dt);
        bones.turn(arms[i], arm[i]!, 0, way * out);
        // Up to what lies on the head it is a long way.
        bones.size(arms[i], 1, 1 + 0.75 * carry, 1);
        bones.turn(fores[i], elbow, 0, laden ? -way * 0.1 : 0);
      }

      // Pim looks where the next island is.
      const high = stop === "high" ? -0.5 : stop === "deep" ? 0.5 : laden ? 0.12 : 0;
      lookUp += (high - lookUp) * ease(7, dt);
      const glance = still > 1.4 ? Math.sin(time * 0.8) * Math.max(0, Math.sin(time * 0.27)) : 0;
      bones.turn(
        head,
        -bend * 0.8 + lookUp + 0.03 * Math.sin(stride * 2) * run,
        -face * 0.14 + glance * 0.5 + (sorry > 0 ? 0.25 * Math.sin(sorry * 16) : 0),
        0.05 * glance + (cheers ? 0.1 * Math.sin(time * 6.5) : 0),
      );
      for (const i of [0, 1] as const) {
        const way = i ? -1 : 1;
        const twitch = (time * 0.41 + i * 0.35) % 1 < 0.04 ? 0.35 : 0;
        bones.turn(ears[i], -0.22 * run - (hopping ? 0.35 : 0) - twitch, way * 0.42, -way * 0.42);
        const closed = cheers || (glad > 0.4 && !hopping) || (time * 0.27) % 1 < 0.03;
        bones.turn(eyes[i], -0.05, way * 0.52);
        bones.turn(shuts[i], -0.05, way * 0.52);
        bones.size(eyes[i], closed ? 0.0001 : 1);
        bones.size(shuts[i], closed ? 1 : 0.0001);
      }
      const open = glad > 0.2 || hopping > 0;
      bones.size(laugh, open ? 1 : 0.0001);
      bones.size(smile, open ? 0.0001 : sorry > 0 ? 0.7 : 1);

      TAIL.forEach((_, i) => {
        const lag = time * (cheers ? 8 : 1.9) - i * 0.7;
        bones.turn(
          tail[i]!,
          (i ? 0.3 - 0.16 * run : -0.1 + 0.25 * run) + 0.05 * Math.sin(stride * 2 - i),
          (cheers ? 0.3 : 0.12) * Math.sin(lag),
        );
      });
      bones.settle();
      bones.at(head, 0, 0.44, 0, top);
    },
  };
}
