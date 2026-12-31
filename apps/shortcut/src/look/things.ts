/** The mower with its gnome, and what lies in the grass. */
import { type Kit, Model, rgb } from "./kit";
import { clipped, egg, spun } from "./leaves";
import { gnome } from "./props";

type V3 = [number, number, number];
export const COATS = [
  { body: 0xd2452c, hat: 0xe0342a, coat: 0x2f6f9a },
  { body: 0x2f7ab8, hat: 0x3a7be0, coat: 0xb8782f },
] as const;

/** 0 body with the seat, 1 the reel of blades, 2 the wheels, 3 the gnome. */
export function mower(kit: Kit, who: number): Model[] {
  const c = COATS[who]!;
  const paint = kit.of("enamel", c.body, { clearcoat: 0.5 });
  const cream = kit.of("enamel", 0xf2e6c8, { clearcoat: 0.3 });
  const iron = kit.plain(0x2a2c2c, 0.45, { metallic: 0.5 });
  const chrome = kit.plain(0xd8d4cc, 0.18, { metallic: 1 });
  const body = new Model();
  const p = body.round(paint);
  // The hood, round at its nose.
  const rows = [
    [0.5, 0.17, 0.3],
    [0.46, 0.24, 0.5],
    [0.3, 0.27, 0.58],
    [0.05, 0.27, 0.6],
    [-0.02, 0.25, 0.56],
  ].map(([z, w, top]) => {
    // prettier-ignore
    const out: V3[] = [];
    for (let k = 0; k <= 8; k++) {
      const a = (k / 8) * Math.PI;
      out.push([Math.cos(a) * w!, 0.22 + (top! - 0.22) * Math.sin(a) ** 0.6, z!]);
    }
    return out;
  });
  p.grid(rows.map((r2) => r2.toReversed()));
  p.face(rows[0]!, [0, 0, 1]);
  // The tub that one sits in, and the wings over the wheels.
  p.box([0, 0.27, -0.24], [0.27, 0.07, 0.3], 0.03);
  p.box([0, 0.42, -0.5], [0.24, 0.2, 0.045], 0.03);
  for (const s of [-1, 1]) {
    p.pipe(Array.from({ length: 6 }, (_, k): V3 => [s * 0.34, 0.24 + Math.sin((k / 5) * 2.7 + 0.2) * 0.2, -0.28 - Math.cos((k / 5) * 2.7 + 0.2) * 0.25]), 0.055, 7); // prettier-ignore
    body.round(cream).box([s * 0.272, 0.42, 0.24], [0.012, 0.035, 0.2], 0.01);
  }
  const w = body.round(iron);
  w.pipe(
    [
      [0, 0.5, 0.02],
      [0, 0.68, -0.1],
    ],
    0.02,
    6,
  );
  const ring: V3[] = Array.from({ length: 13 }, (_, k) => [Math.cos(k * 0.5236) * 0.13, 0.69 + Math.sin(k * 0.5236) * 0.07, -0.11 - Math.sin(k * 0.5236) * 0.1]); // prettier-ignore
  w.pipe(ring, 0.018, 6);
  body.round(chrome).pipe(
    [
      [0.2, 0.5, 0.2],
      [0.24, 0.72, 0.18],
      [0.24, 0.8, 0.12],
    ],
    0.028,
    7,
  );
  // The lamp on its nose.
  spun(
    body.round(chrome),
    [
      [0.44, 0.05],
      [0.5, 0.09],
      [0.56, 0.095],
    ],
    12,
    [0, 0.47, 0],
  );
  spun(
    body.flat(kit.glow(0xfff0c0, 14)),
    [
      [0.555, 0.082],
      [0.575, 0.001],
    ],
    12,
    [0, 0.47, 0],
  );
  // Arms that hold the reel.
  for (const s of [-1, 1]) p.box([s * 0.4, 0.17, 0.52], [0.022, 0.09, 0.16], 0.015);
  p.box([0, 0.27, 0.56], [0.42, 0.022, 0.08], 0.015);

  const reel = new Model();
  const steel = reel.flat(kit.plain(0xc8d0d4, 0.25, { metallic: 0.9 }));
  for (let k = 0; k < 6; k++) {
    const rowsOf = (d: number): V3[] => Array.from({ length: 7 }, (_, i) => {
      const a = (k / 6) * 6.283 + i * 0.22;
      return [-0.38 + (i / 6) * 0.76, Math.cos(a) * d, Math.sin(a) * d];
    }); // prettier-ignore
    steel.grid([rowsOf(0.06), rowsOf(0.13)]);
    steel.grid([rowsOf(0.13), rowsOf(0.06)]);
  }
  reel.round(iron).pipe(
    [
      [-0.4, 0, 0],
      [0.4, 0, 0],
    ],
    0.025,
    6,
  );
  for (const s of [-1, 1]) reel.round(iron).lathe(s < 0 ? [[-0.4, 0.13], [-0.37, 0.13]] : [[0.37, 0.13], [0.4, 0.13]], 12, [0, 0, 0], "x"); // prettier-ignore

  const wheel = new Model();
  const tyre = wheel.round(kit.plain(0x141414, 0.85));
  tyre.lathe([[-0.05, 0.12], [-0.055, 0.17], [-0.035, 0.19], [0.035, 0.19], [0.055, 0.17], [0.05, 0.12]], 16, [0, 0, 0], "x"); // prettier-ignore
  wheel.round(cream).lathe([[-0.06, 0.001], [-0.055, 0.05], [-0.03, 0.12], [0.03, 0.12], [0.055, 0.05], [0.06, 0.001]], 10, [0, 0, 0], "x"); // prettier-ignore

  const rider = new Model();
  gnome(kit, rider, c.coat, c.hat, 0);
  return [body, reel, wheel, rider];
}
export function croquetBall(kit: Kit, colour: number): Model {
  const m = new Model();
  egg(m.round(kit.of("enamel", colour, { clearcoat: 0.6 })), [0, 0, 0], [0.3, 0.3, 0.3], 18, 12);
  m.round(kit.plain(0xfaf4e4, 0.4)).lathe(
    [
      [-0.045, 0.298],
      [0, 0.306],
      [0.045, 0.298],
    ],
    20,
    [0, 0, 0],
    "x",
  );
  return m;
}
/** The grindstone with its trough and a lamp above it. 0 the frame, 1 the stone. */
export function whetstone(kit: Kit): Model[] {
  const frame = new Model();
  const wood = frame.round(kit.of("plank", 0x9a6a3e));
  for (const s of [-1, 1]) {
    wood.pipe(
      [
        [s * 0.2, 0, 0.28],
        [s * 0.2, 0.52, 0],
      ],
      0.05,
      7,
    );
    wood.pipe(
      [
        [s * 0.2, 0, -0.28],
        [s * 0.2, 0.52, 0],
      ],
      0.05,
      7,
    );
  }
  wood.box([0, 0.12, 0], [0.14, 0.07, 0.34], 0.03);
  wood.pipe(
    [
      [-0.55, 0, 0],
      [-0.55, 1.25, 0],
      [-0.3, 1.42, 0],
    ],
    0.045,
    7,
  );
  const iron = frame.round(kit.plain(0x1b2523, 0.5));
  iron.pipe(
    [
      [0.2, 0.52, 0],
      [0.34, 0.52, 0],
      [0.34, 0.36, 0],
      [0.42, 0.36, 0],
    ],
    0.022,
    6,
  );
  iron.lathe(
    [
      [1.3, 0.13],
      [1.38, 0.05],
      [1.44, 0.02],
    ],
    8,
    [-0.24, 0, 0],
    "y",
  );
  egg(frame.round(kit.glow(0xffcf7a, 9)), [-0.24, 1.22, 0], [0.075, 0.1, 0.075], 8, 6);
  const stone = new Model();
  stone.round(kit.of("stone", 0xb8a890, {}, 0.9)).lathe([[-0.08, 0.001], [-0.08, 0.29], [-0.06, 0.32], [0.06, 0.32], [0.08, 0.29], [0.08, 0.001]], 22, [0, 0, 0], "x"); // prettier-ignore
  return [frame, stone];
}
export function sprinkler(kit: Kit): Model[] {
  const base = new Model();
  const brass = kit.plain(0xc8964a, 0.3, { metallic: 0.9 });
  base.round(brass).lathe([[0, 0.24], [0.05, 0.2], [0.09, 0.07], [0.3, 0.05], [0.34, 0.08], [0.38, 0.001]], 12, [0, 0, 0], "y"); // prettier-ignore
  const arm = new Model();
  arm.round(brass).pipe(
    [
      [-0.34, 0.06, -0.06],
      [-0.26, 0, 0],
      [0.26, 0, 0],
      [0.34, 0.06, 0.06],
    ],
    0.028,
    6,
  );
  egg(arm.round(brass), [0, 0.02, 0], [0.06, 0.05, 0.06], 8, 6);
  return [base, arm];
}
const bow = (z: number): V3[] =>
  Array.from({ length: 13 }, (_, k) => {
    const a = (k / 12) * Math.PI;
    return [Math.cos(a) * 0.86, 0.9 + Math.sin(a) * 0.86 - (k === 0 || k === 12 ? 0.9 : 0), z];
  });
const flat = (t: number, q: number): V3 => [Math.cos(t) * q, 0, Math.sin(t) * q];
/** The way out: an arch of roses with a lamp, and its door. */
export function gate(kit: Kit, leaf: [number, number, number]): Model[] {
  const arch = new Model();
  const iron = arch.round(kit.plain(0x243832, 0.5));
  iron.pipe(bow(-0.16), 0.035, 7);
  iron.pipe(bow(0.16), 0.035, 7);
  const lumps = Array.from({ length: 9 }, (_, k) => {
    const a = (k / 8) * Math.PI;
    return {
      at: [Math.cos(a) * 0.88, 0.85 + Math.sin(a) * 0.88, 0] as V3,
      r: [0.2, 0.2, 0.24] as V3,
    };
  });
  for (const s of [-1, 1]) lumps.push({ at: [s * 0.9, 0.35, 0], r: [0.17, 0.42, 0.22] });
  clipped(arch, kit.leaf(leaf), kit.plain(0x101a10, 1), lumps, 0.24, kit.lean ? 0.6 : 1, 40);
  const rose = arch.round(kit.material({ baseColor: rgb(0xf06a88), roughness: 0.7, emissive: rgb(0xf06a88, 0.05) })); // prettier-ignore
  lumps.forEach(({ at }, i) => {
    for (let k = 0; k < 3; k++) {
      const a = i * 2.1 + k * 2.1;
      egg(
        rose,
        [at[0] + Math.cos(a) * 0.15, at[1] + Math.sin(a) * 0.15, 0.19 + 0.03 * k],
        [0.06, 0.06, 0.045],
        7,
        5,
      );
    }
  });
  const door = new Model();
  const bars = door.round(kit.plain(0x3a5a50, 0.4, { metallic: 0.4 }));
  for (let i = 0; i <= 5; i++) bars.pipe([[0.07 + i * 0.138, 0.05, 0], [0.07 + i * 0.138, 1 + Math.sin((i / 5) * 1.5) * 0.25, 0]], 0.02, 5); // prettier-ignore
  bars.pipe(
    [
      [0.04, 0.12, 0],
      [0.8, 0.12, 0],
    ],
    0.025,
    6,
  );
  bars.pipe(
    [
      [0.04, 0.85, 0],
      [0.8, 0.85, 0],
    ],
    0.025,
    6,
  );
  return [arch, door];
}
/** The last guest, in a bow tie. 0 walking, 1 rolled up. */
export function hedgehog(kit: Kit): Model[] {
  const spine = kit.plain(0x6a4c34, 0.8);
  const pale = kit.plain(0xe8c8a0, 0.7);
  const dark = kit.plain(0x120c0a, 0.3);
  const spikes = (m: Model, all: boolean): void => {
    const s = m.flat(spine);
    egg(
      m.round(kit.plain(0x3a281c, 0.9)),
      [0, 0.32, all ? 0 : -0.05],
      [0.3, 0.28, all ? 0.3 : 0.36],
      12,
      8,
    );
    const n = kit.lean ? 120 : 240;
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n;
      const q = Math.sqrt(1 - y * y);
      const a = i * 2.39996;
      const d: V3 = [Math.cos(a) * q, y, Math.sin(a) * q];
      if (!all && (d[2] > 0.62 || y < -0.35)) continue;
      const o: V3 = [
        d[0] * 0.29,
        0.32 + d[1] * 0.27,
        d[2] * (all ? 0.29 : 0.35) - (all ? 0 : 0.05),
      ];
      const tip: V3 = [o[0] + d[0] * 0.16, o[1] + d[1] * 0.16 + 0.03, o[2] + d[2] * 0.16 - (all ? 0 : 0.06)]; // prettier-ignore
      const u: V3 = [-Math.sin(a) * 0.022, 0, Math.cos(a) * 0.022];
      const v: V3 = [0, 0.024, 0];
      const p = [[u[0], u[1], u[2]], [v[0], v[1], v[2]], [-u[0], -u[1], -u[2]]].map((k) => [o[0] + k[0]!, o[1] + k[1]!, o[2] + k[2]!] as V3); // prettier-ignore
      for (let k = 0; k < 3; k++) s.face([p[k]!, p[(k + 1) % 3]!, tip], [d[0] + p[k]![0] - o[0], d[1] + p[k]![1] - o[1], d[2] + p[k]![2] - o[2]]); // prettier-ignore
    }
  };
  const walk = new Model();
  spikes(walk, false);
  egg(walk.round(pale), [0, 0.27, 0.24], [0.18, 0.17, 0.2], 10, 7);
  egg(walk.round(pale), [0, 0.24, 0.42], [0.08, 0.075, 0.12], 8, 6);
  egg(walk.round(dark), [0, 0.26, 0.54], [0.04, 0.035, 0.035], 7, 5);
  for (const s of [-1, 1]) {
    egg(walk.round(dark), [s * 0.085, 0.33, 0.39], [0.026, 0.03, 0.022], 6, 5);
    egg(walk.round(pale), [s * 0.15, 0.42, 0.22], [0.055, 0.06, 0.03], 7, 5);
    walk.flat(kit.plain(0xd83a4a, 0.5)).face([[0, 0.14, 0.41], [s * 0.13, 0.2, 0.39], [s * 0.13, 0.08, 0.41]], [0, 0, 1]); // prettier-ignore
    for (const z of [-0.2, 0.18])
      egg(walk.round(pale), [s * 0.15, 0.04, z], [0.06, 0.05, 0.09], 7, 5);
  }
  const roll = new Model();
  spikes(roll, true);
  return [walk, roll];
}
/** A heap of leaves with a door and a number on it. */
export function nest(kit: Kit): Model {
  const m = new Model();
  clipped(m, kit.leaf([4, 1.6, 0.5], {}, "twigs"), kit.plain(0x3a2010, 1), [{ at: [0, 0.2, -0.45], r: [0.68, 0.62, 0.42] }], 0.34, 0.9, 41, "beech"); // prettier-ignore
  spun(
    m.round(kit.of("plank", 0x4a8a6a)),
    [
      [-0.1, 0.28],
      [0, 0.27],
      [0.02, 0.24],
      [0.021, 0.001],
    ],
    16,
    [0, 0.3, 0],
  );
  egg(m.round(kit.glow(0xffc870, 6)), [0, 0.86, -0.02], [0.07, 0.07, 0.07], 8, 6);
  return m;
}
/** Marks in the light on the ground: a ring of chalk. */
export function chalk(kit: Kit, colour: number, r: number, wide = 0.05): Model {
  const m = new Model();
  const f = m.flat(kit.material({ baseColor: rgb(colour, 0.6), roughness: 0.95, emissive: rgb(colour, 0.12) })); // prettier-ignore
  const n = 26;
  for (let k = 0; k < n; k++) {
    if (k % 3 === 2) continue;
    const [a, b] = [(k / n) * 6.283, ((k + 0.94) / n) * 6.283];
    f.face([flat(a, r), flat(b, r), flat(b, r - wide), flat(a, r - wide)], [0, 1, 0]);
  }
  return m;
}
