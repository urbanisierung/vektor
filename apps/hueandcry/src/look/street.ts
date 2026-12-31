/** What stands and lies about: trees, lamps, lights at the crossings, signs over roofs, boats at the quays, pictures on the ground. */
import type { Batch, MaterialId } from "@vektor/engine";
import { breathe } from "@vektor/shell";
import { Chance } from "../core/chance";
import { type City, Ground, WATER } from "../core/city";
import { block, footing, Frame, type Palette } from "./houses";
import { type Kit, Model } from "./kit";
import { letters } from "./places";

type V3 = [number, number, number];
const TAU = Math.PI * 2;
export interface Street {
  /** Pictures on the ground: faded ones, and what they were. */
  faded: Batch[][];
  bright: Batch[][];
  /** Chimneys that smoke: x, y, z. */
  smoke: number[];
  signs: number[];
  /** First slots of the three glasses, a slot for each signal. */
  glass: readonly [number, number, number];
  signals: { x: number; y: number; z: number; node: number; phase: number }[];
  ferry: number;
}

function trees(kit: Kit, city: City): void {
  const chance = new Chance(77);
  const bark = kit.of("wood", 0x6d5440);
  const greens = [0x5f8a3e, 0x4c7a3c, 0x7c9a44].map((c) => kit.of("leaf", c, { translucency: 0.3, sway: 0.05 })); // prettier-ignore
  const blossom = kit.of("leaf", 0xe7a9b4, { translucency: 0.4, sway: 0.05 });
  const models: Model[] = [];
  const crowned = (leaf: MaterialId, seed: number): Model => {
    const m = new Model();
    const c = new Chance(seed);
    m.round(bark).pipe(
      [
        [0, 0, 0],
        [0.05, 1.4, 0],
        [0, 2.6, 0.05],
      ],
      0.17,
      6,
    );
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + c.next();
      const r = i === 0 ? 0 : c.between(0.8, 1.15);
      const size = i === 0 ? 1.55 : c.between(0.95, 1.3);
      const y = i === 0 ? 3.9 : c.between(2.7, 3.5);
      m.round(leaf).lathe([[-size * 0.75, 0], [-size * 0.55, size * 0.7], [0, size], [size * 0.5, size * 0.78], [size * 0.82, 0]], 9, [Math.cos(a) * r, y, Math.sin(a) * r], "y"); // prettier-ignore
    }
    return m;
  };
  models.push(crowned(greens[0]!, 3), crowned(greens[2]!, 9));
  const spire = new Model();
  spire.round(bark).pipe(
    [
      [0, 0, 0],
      [0, 1, 0],
    ],
    0.15,
    6,
  );
  spire.round(greens[1]!).lathe([[0.5, 0], [0.7, 0.75], [2.2, 0.95], [4.4, 0.6], [6.2, 0]], 9, [0, 0, 0], "y"); // prettier-ignore
  models.push(spire, crowned(blossom, 21));
  const lists: number[][] = models.map(() => []);
  for (const t of city.trees) {
    const which = t.kind === 1 ? 2 : t.kind === 2 ? (chance.next() < 0.5 ? 3 : 1) : 0;
    lists[which]!.push(t.x, city.land(t.x, t.z), t.z, chance.next() * TAU, t.size * chance.between(0.9, 1.12)); // prettier-ignore
  }
  models.forEach((m, i) => kit.many(m, lists[i]!));
}

function lamps(kit: Kit, city: City): void {
  const iron = kit.plain(0x2f3a38, 0.6);
  const bulb = kit.plain(0xfff0cf, 0.4, { emissive: [16, 10.5, 5], atNight: true });
  const mast = new Model();
  mast.round(iron).pipe(
    [
      [0, 0, 0],
      [0, 6.2, 0],
      [0.5, 7, 0],
      [2.6, 7.2, 0],
    ],
    0.09,
    6,
  );
  mast.flat(iron).box([2.7, 7.22, 0], [0.5, 0.06, 0.16], 0.03);
  mast.flat(bulb).box([2.75, 7.13, 0], [0.4, 0.04, 0.12], 0);
  const old = new Model();
  old.round(iron).pipe(
    [
      [0, 0, 0],
      [0, 3.5, 0],
    ],
    0.07,
    6,
  );
  old.round(iron).lathe(
    [
      [0, 0.2],
      [0.5, 0.1],
      [0.55, 0],
    ],
    8,
    [0, 0, 0],
    "y",
  );
  old.round(bulb).lathe(
    [
      [3.5, 0],
      [3.5, 0.16],
      [3.95, 0.24],
      [3.95, 0],
    ],
    6,
    [0, 0, 0],
    "y",
  );
  old.round(iron).lathe(
    [
      [3.95, 0.32],
      [4.1, 0.22],
      [4.3, 0.04],
      [4.45, 0],
    ],
    6,
    [0, 0, 0],
    "y",
  );
  const lists: [number[], number[]] = [[], []];
  for (const l of city.lamps) lists[l.kind].push(l.x, city.high(l.x, l.z), l.z, -Math.atan2(l.dz, l.dx), 1); // prettier-ignore
  kit.many(mast, lists[0]);
  kit.many(old, lists[1]);
}

function signals(kit: Kit, city: City, out: Street): void {
  const iron = kit.plain(0x2b3130, 0.6);
  const post = new Model();
  post.round(iron).pipe(
    [
      [0, 0, 0],
      [0, 3.4, 0],
    ],
    0.07,
    6,
  );
  post.flat(iron).box([0, 3.75, 0], [0.2, 0.62, 0.2], 0.04);
  const at: number[] = [];
  for (const n of city.nodes) {
    if (!n.lit) continue;
    for (const i of n.edges) {
      const e = city.edges[i]!;
      // Seen from here the street goes away from the crossing; who comes along it stops on its right.
      const dir = e.a === n.id ? 1 : -1;
      const [dx, dz] = [e.dx * dir, e.dz * dir];
      const s = n.size + 1.4;
      const off = -(e.half + 0.7);
      const [x, z] = [n.x + dx * s - dz * off, n.z + dz * s + dx * off];
      const y = city.high(x, z);
      at.push(x, y, z, Math.atan2(-dz, dx), 1);
      out.signals.push({ x, y, z, node: n.id, phase: dir > 0 ? e.phaseA : e.phaseB });
    }
  }
  kit.many(post, at);
  const glass = [0xff2a1c, 0xffa01c, 0x2cff8a].map((c) => {
    const m = new Model();
    m.round(kit.glow(c, 9)).lathe([[-0.17, 0], [-0.1, 0.19], [0.1, 0.19], [0.17, 0]], 10, [0, 0, 0], "y"); // prettier-ignore
    return kit.mover(m, out.signals.length, false);
  });
  out.glass = glass as [number, number, number];
}

/** Boats on the water beside the quays: nobody can drive there. */
function boats(kit: Kit, city: City, p: Palette): void {
  const chance = new Chance(5);
  const hulls = [0xc9503a, 0x2f6d8a, 0xf0e6cf, 0x3f7a5a, 0xe0a53a].map((c) => kit.of("wood", c));
  const deck = kit.of("wood", 0xc49a68);
  const cutter = (hull: MaterialId, l: number, w: number, kind: number): Model => {
    const m = new Model();
    const n = 8;
    const at = (t: number, side: number, y: number): V3 => {
      const x = -l / 2 + t * l;
      const half = t < 0.6 ? w / 2 - (0.6 - t) * w * 0.12 : (w / 2) * Math.cos(((t - 0.6) / 0.4) * 1.45);
      return [x, y + (t > 0.5 ? (t - 0.5) ** 2 * 2.6 : 0), side * half * (y < 0 ? 0.8 : 1)];
    }; // prettier-ignore
    for (let i = 0; i < n; i++) {
      const [a, b] = [i / n, (i + 1) / n];
      for (const s of [-1, 1]) m.round(hull).face([at(a, s, -0.7), at(b, s, -0.7), at(b, s, 0.95), at(a, s, 0.95)], [0, 0, s]); // prettier-ignore
      m.flat(deck).face(
        [at(a, -1, 0.72), at(b, -1, 0.72), at(b, 1, 0.72), at(a, 1, 0.72)],
        [0, 1, 0],
      );
    }
    m.flat(hull).face([at(0, -1, -0.7), at(0, 1, -0.7), at(0, 1, 0.95), at(0, -1, 0.95)], [-1, 0, 0]); // prettier-ignore
    if (kind === 0) {
      // A fishing boat: wheelhouse, net, mast.
      m.flat(p.white).box([-l * 0.18, 1.6, 0], [l * 0.12, 0.9, w * 0.27], 0.05);
      m.flat(p.glass).box([-l * 0.06, 1.95, 0], [0.04, 0.3, w * 0.22], 0);
      m.flat(hull).box([-l * 0.18, 2.55, 0], [l * 0.14, 0.07, w * 0.32], 0.03);
      m.round(p.dark).pipe(
        [
          [l * 0.12, 0.8, 0],
          [l * 0.12, 5, 0],
        ],
        0.08,
        5,
      );
      m.round(p.dark).pipe(
        [
          [l * 0.12, 1.6, 0],
          [l * 0.38, 3.8, 0],
        ],
        0.06,
        5,
      );
      m.round(p.leaf).lathe(
        [
          [0, 0.9],
          [0.3, 0.7],
          [0.45, 0],
        ],
        9,
        [l * 0.24, 0.7, 0],
        "y",
      );
      for (const o of [-0.35, 0, 0.35]) m.flat(p.wood).box([-l * 0.38, 0.95, o * w], [0.35, 0.22, 0.25], 0.02); // prettier-ignore
    } else if (kind === 1) {
      // A sailing boat with its sail made fast.
      m.flat(deck).box([-l * 0.05, 1.02, 0], [l * 0.18, 0.3, w * 0.25], 0.08);
      m.round(p.wood).pipe(
        [
          [l * 0.12, 0.7, 0],
          [l * 0.12, l * 1.15, 0],
        ],
        0.07,
        5,
      );
      m.round(p.white).pipe(
        [
          [l * 0.1, 1.9, 0],
          [-l * 0.36, 1.85, 0],
        ],
        0.2,
        7,
      );
    } else {
      // A barge full of boxes.
      const c = new Chance(l * 10);
      for (let i = 0; i < 9; i++) {
        const [x, z] = [-l * 0.36 + (i % 5) * l * 0.15, i < 5 ? -w * 0.2 : w * 0.2];
        const h = c.between(0.4, 0.9);
        m.flat(c.next() < 0.4 ? c.of(p.awnings) : p.wood).box([x, 0.75 + h, z], [l * 0.065, h, w * 0.17], 0.03, c.between(-0.08, 0.08)); // prettier-ignore
      }
      m.flat(p.white).box([-l * 0.44, 1.5, 0], [l * 0.04, 0.8, w * 0.3], 0.05);
    }
    return m;
  };
  const kinds: [Model, number[], number, number][] = [
    [cutter(hulls[0]!, 9, 3.2, 0), [], 9, 3.2],
    [cutter(hulls[1]!, 11, 3.6, 0), [], 11, 3.6],
    [cutter(hulls[2]!, 8, 2.6, 1), [], 8, 2.6],
    [cutter(hulls[3]!, 17, 5, 2), [], 17, 5],
    [cutter(hulls[4]!, 7, 2.6, 0), [], 7, 2.6],
  ];
  const taken: number[] = [];
  const wet = (x: number, z: number): boolean => city.groundAt(x, z) === Ground.water && city.high(x, z) <= WATER + 0.01; // prettier-ignore
  for (let i = 0; i < 2600; i++) {
    const [x, z] = [chance.between(-262, 425), chance.between(-400, 170)];
    if (!wet(x, z)) continue;
    const [, list, l, w] = chance.of(kinds);
    // Along the nearest quay.
    let [yaw, least] = [0, 0];
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU;
      let d = 0;
      while (d < 14 && wet(x + Math.cos(a) * d, z + Math.sin(a) * d)) d += 0.5;
      if (d < 14 && (least === 0 || d < least)) [yaw, least] = [a + Math.PI / 2, d];
    }
    if (least < w / 2 + 0.4 || least > w / 2 + 1.6) continue;
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    let ok = true;
    for (let k = -1; k <= 1; k += 0.25) for (const o of [-1, 0, 1]) if (!wet(x + c * k * l * 0.55 - s * o * w * 0.6, z + s * k * l * 0.55 + c * o * w * 0.6)) ok = false; // prettier-ignore
    for (let k = 0; k < taken.length; k += 3) if (Math.hypot(taken[k]! - x, taken[k + 1]! - z) < taken[k + 2]! + l / 2 + 1.5) ok = false; // prettier-ignore
    // Not where the ferry goes, nor under the boards.
    if (!ok || (x > 250 && x < 315 && z > 50 && z < 115) || city.ramps.some((r) => { const a = (x - r.x) * r.dx + (z - r.z) * r.dz; return a > 0 && a < 45 && Math.abs(-(x - r.x) * r.dz + (z - r.z) * r.dx) < 9; })) continue; // prettier-ignore
    taken.push(x, z, l / 2);
    list.push(x, WATER, z, -yaw + (chance.next() < 0.5 ? Math.PI : 0), 1);
  }
  for (const [model, list] of kinds) kit.many(model, list);
}

const NEON = ["BAR", "JAZZ", "TEA", "HATS", "RADIO", "DANCE", "BOOKS", "CAFE", "SHOES", "LIDO", "OYSTERS", "PHOTO", "CIGARS", "MAMBO", "SODA", "PIANOS"]; // prettier-ignore
/** Words in light on the edges of roofs, leaning back a little, for those who look from above. */
async function neon(kit: Kit, city: City, p: Palette, out: Street): Promise<void> {
  const hues = [0xff4f6d, 0xffb02e, 0x35d6c8, 0x8a7bff, 0xff7a3c];
  const rgb = [
    [1, 0.2, 0.3],
    [1, 0.6, 0.15],
    [0.15, 0.85, 0.75],
    [0.45, 0.4, 1],
    [1, 0.42, 0.18],
  ];
  const tubes = hues.map((c) => kit.glow(c, 7, { atNight: true, baseColor: [0.55, 0.5, 0.44] }));
  const m = new Model();
  let n = 0;
  for (const b of city.buildings) {
    if (b.place || b.hw < 4.5 || b.floors < 2 || b.seed % 3) continue;
    const where = city.district(b.x, b.z);
    if (where !== "lines" && !(where === "cuff" && b.seed % 2)) continue;
    // Only fronts that look south, or nearly: the others would show their backs.
    if (Math.cos(b.yaw) < 0.2) continue;
    const f = new Frame(b.x, city.land(b.x, b.z), b.z, b.yaw);
    const c = n % hues.length;
    const text = NEON[n++ % NEON.length]!;
    const size = Math.min(2, (b.hw * 2 - 1.4) / (text.length * 0.78));
    const top = b.style === "deco" ? b.high - 3.4 : b.high;
    letters(m, tubes[c]!, text, size, f.at(0, top + 0.75, b.hd - 0.15), f.out(1, 0, 0), f.out(0, 0.78, -0.62)); // prettier-ignore
    for (const s of [-1, 1]) block(m, p.dark, f, s * b.hw * 0.5, top + 0.6 + size * 0.3, b.hd - 0.4 - size * 0.3, 0.05, size * 0.45, 0.05); // prettier-ignore
    const at = f.at(0, top + 1.2, b.hd + 1.2);
    out.signs.push(...at, ...rgb[c]!);
  }
  kit.place(m, false);
  await breathe();
}
/** Hedges, tables, stalls of flowers and fruit: only where nobody can drive, against the fronts. */
function yards(kit: Kit, city: City, p: Palette): void {
  const chance = new Chance(41);
  const m = new Model();
  const table = kit.plain(0xf3ecd9, 0.5);
  for (const b of city.buildings) {
    if (b.place) continue;
    const f = new Frame(b.x, footing(city, b), b.z, b.yaw);
    if (b.style === "villa") {
      for (const s of [-1, 1]) {
        const at = f.at(s * (b.hw + 0.8), 0, 0);
        if (city.groundAt(at[0], at[2]) === Ground.road) continue;
        m.flat(p.leaf).box([at[0], city.land(at[0], at[2]) + 0.45, at[2]], [0.4, 0.7, b.hd], 0.15, f.yaw); // prettier-ignore
      }
    } else if ((b.style === "town" || b.style === "deco") && chance.next() < 0.3) {
      // Three small tables under parasols, close to the wall.
      for (const x of [-b.hw * 0.6, b.hw * 0.6]) {
        const at = f.at(x, 0.05, b.hd + 0.75);
        if (city.groundAt(at[0], at[2]) !== Ground.pave && city.groundAt(at[0], at[2]) !== Ground.yard) continue; // prettier-ignore
        at[1] = city.land(at[0], at[2]) + 0.05;
        m.round(table).lathe(
          [
            [0, 0.06],
            [0.72, 0.06],
            [0.74, 0.36],
            [0.78, 0],
          ],
          10,
          at,
          "y",
        );
      }
    }
  }
  kit.place(m);
}

/** Twelve pictures on the ground, each from a few flat shapes. `x` to the right, `y` up, a square from -1 to 1. */
type Paint = (hex: number, points: readonly (readonly [number, number])[]) => void;
const disc = (x: number, y: number, r: number, sq = 1, from = 0, to = TAU, n = 20): [number, number][] => Array.from({ length: n }, (_, i) => { const a = from + ((to - from) * i) / (to - from >= TAU ? n : n - 1); return [x + Math.cos(a) * r, y + Math.sin(a) * r * sq]; }); // prettier-ignore
const fish = (
  q: Paint,
  hex: number,
  eye: number,
  x: number,
  y: number,
  r: number,
  way = 1,
): void => {
  q(hex, [[x - way * r * 0.7, y], [x - way * r * 1.25, y + r * 0.42], [x - way * r * 1.25, y - r * 0.42]]); // prettier-ignore
  q(hex, disc(x, y, r, 0.42));
  q(eye, disc(x + way * r * 0.62, y + r * 0.08, r * 0.09));
};
// prettier-ignore
const PICTURES: readonly ((q: Paint) => void)[] = [
  (q) => { q(0x1f5f78, [[-1, -1], [1, -1], [1, 1], [-1, 1]]); q(0xf2bf27, disc(0, 0.1, 0.86)); fish(q, 0xb9ccd6, 0x1b1d22, 0.05, 0, 0.68); q(0xc62a1e, [[0.18, 0.28], [0.72, 0.28], [0.78, 0.62], [0.6, 0.42], [0.46, 0.68], [0.3, 0.42], [0.12, 0.62]]); },
  (q) => { q(0x7fc3cf, [[-1, -1], [1, -1], [1, 1], [-1, 1]]); for (const s of [-1, 1]) { q(0xf3efe2, disc(s * 0.5, -0.3, 0.42, 0.55)); q(0xf3efe2, [[s * 0.18, -0.3], [s * 0.3, -0.3], [s * 0.16, 0.42], [s * 0.04, 0.42]]); q(0xe8741a, [[s * 0.02, 0.36], [s * 0.18, 0.44], [s * 0.18, 0.3]]); } q(0x1b1d22, disc(0, 0.5, 0.34, 0.2)); q(0x1b1d22, [[-0.2, 0.5], [0.2, 0.5], [0.17, 0.86], [-0.17, 0.86]]); q(0xc62a1e, [[-0.2, 0.52], [0.2, 0.52], [0.195, 0.61], [-0.195, 0.61]]); },
  (q) => { q(0xf0a04a, [[-1, -1], [1, -1], [1, 1], [-1, 1]]); for (let i = 0; i < 5; i++) { const y = -0.75 + i * 0.36; q([0xf3efe2, 0x2867a8, 0xf3efe2, 0xc62a1e, 0xf3efe2][i]!, [[-1, y], [-0.3, y + 0.12], [0.3, y - 0.02], [0.95, y + 0.16], [0.3, y + 0.14], [-0.3, y + 0.28], [-1, y + 0.16]]); } q(0xe98f86, disc(-0.72, 0.72, 0.24)); },
  (q) => { q(0x2867a8, [[-1, -1], [1, -1], [1, 1], [-1, 1]]); q(0x173a63, [[-1, -1], [1, -1], [1, -0.4], [-1, -0.4]]); q(0x1b1d22, [[-0.2, -0.45], [0.95, -0.45], [0.8, -0.72], [-0.1, -0.72]]); q(0xf3efe2, [[0.05, -0.45], [0.7, -0.45], [0.66, -0.2], [0.09, -0.2]]); q(0xc62a1e, [[0.3, -0.2], [0.48, -0.2], [0.48, 0.22], [0.3, 0.22]]); q(0xf3efe2, [[-0.8, -0.5], [-0.62, -0.5], [-0.58, 0.05], [-0.84, 0.05]]); q(0xe2ad86, disc(-0.71, 0.18, 0.12)); q(0xf3efe2, [[-0.5, 0.1], [-0.22, 0.32], [-0.3, 0.06]]); q(0xf2bf27, disc(0.62, 0.68, 0.18)); },
  (q) => { q(0xf3efe2, [[-1, -1], [1, -1], [1, 1], [-1, 1]]); for (const [x, y] of [[-0.45, -0.35], [0.4, 0.42], [0.42, -0.45], [-0.42, 0.45]] as const) { q(0xf2bf27, disc(x, y, 0.36, 0.76)); q(0x2f7d4a, [[x + 0.3, y + 0.12], [x + 0.62, y + 0.34], [x + 0.36, y + 0.32]]); } q(0xffe27a, disc(0, 0, 0.2)); },
  (q) => { q(0xc97fae, [[-1, -1], [1, -1], [1, 1], [-1, 1]]); q(0x1b1d22, disc(0, -0.5, 0.62, 0.9)); q(0x1b1d22, disc(0, 0.28, 0.44)); for (const s of [-1, 1]) { q(0x1b1d22, [[s * 0.4, 0.4], [s * 0.42, 0.88], [s * 0.08, 0.64]]); q(0xf2bf27, disc(s * 0.17, 0.32, 0.11, 0.7)); q(0x1b1d22, disc(s * 0.17, 0.32, 0.035, 2)); } q(0xf08ca8, [[-0.05, 0.16], [0.05, 0.16], [0, 0.09]]); },
  (q) => { q(0x5f7f95, [[-1, -1], [1, -1], [1, 1], [-1, 1]]); q(0x86a9bb, disc(0.02, -0.66, 0.86, 0.26)); q(0xa9c8d4, disc(0.02, -0.66, 0.6, 0.24)); for (const x of [-0.34, 0.24]) { q(0xc62a1e, [[x - 0.17, -0.62], [x + 0.17, -0.62], [x + 0.19, 0.42], [x - 0.19, 0.42]]); q(0xc62a1e, disc(x + 0.2, -0.55, 0.24, 0.62)); q(0x8a1a14, [[x - 0.2, -0.72], [x + 0.46, -0.72], [x + 0.46, -0.64], [x - 0.2, -0.64]]); q(0xf3efe2, [[x - 0.2, 0.42], [x + 0.2, 0.42], [x + 0.2, 0.56], [x - 0.2, 0.56]]); } for (const [x, y] of [[-0.8, 0.8], [-0.72, 0.05], [0.72, 0.1], [0.8, 0.78], [0.1, 0.86], [-0.3, 0.74], [0.42, 0.74]] as const) q(0xbfe0ea, [[x, y + 0.16], [x + 0.05, y - 0.02], [x, y - 0.08], [x - 0.05, y - 0.02]]); },
  (q) => { q(0xe0a02e, [[-1, -1], [1, -1], [1, 1], [-1, 1]]); q(0xc62a1e, [[-0.8, -0.5], [-0.42, -0.42], [-0.42, 0.42], [-0.8, 0.5]]); q(0xc62a1e, [[0.8, -0.5], [0.42, -0.42], [0.42, 0.42], [0.8, 0.5]]); for (let i = 0; i < 7; i++) q(i % 2 ? 0xf3efe2 : 0x1b1d22, [[-0.42 + i * 0.12, -0.42], [-0.3 + i * 0.12, -0.42], [-0.3 + i * 0.12, 0.42], [-0.42 + i * 0.12, 0.42]]); for (let i = 0; i < 5; i++) q(0xf3efe2, disc(0.62, -0.32 + i * 0.16, 0.045)); },
  (q) => { q(0x3a2f5c, [[-1, -1], [1, -1], [1, 1], [-1, 1]]); q(0x6f4a98, [[-1, -0.6], [-0.2, 0.3], [0.2, -0.1], [0.55, 0.25], [1, -0.4], [1, -1], [-1, -1]]); q(0xf3d9a0, disc(0.45, 0.55, 0.24)); q(0x3a2f5c, disc(0.55, 0.62, 0.21)); for (const [x, y] of [[-0.7, 0.7], [-0.3, 0.8], [-0.75, 0.25], [0.05, 0.62], [0.85, 0.85]] as const) q(0xf3efe2, [[x, y + 0.08], [x + 0.03, y], [x, y - 0.08], [x - 0.03, y]]); q(0xf2bf27, [[-0.3, -0.72], [-0.12, -0.72], [-0.12, -0.5], [-0.3, -0.5]]); },
  (q) => { q(0x24466b, [[-1, -1], [1, -1], [1, 1], [-1, 1]]); q(0xf3e3b0, disc(0, 0.35, 0.5)); q(0xc49a68, [[-0.9, -0.85], [0.9, -0.85], [0.9, -0.62], [-0.9, -0.62]]); for (const x of [-0.5, 0, 0.5]) { q(x ? 0x9ab04a : 0xc9b04a, disc(x, -0.42, 0.21)); q(x ? 0x9ab04a : 0xc9b04a, disc(x, -0.14, 0.12, 1.3)); q(0x5a3c22, [[x - 0.02, 0], [x + 0.02, 0], [x + 0.06, 0.14], [x + 0.02, 0.14]]); } },
  (q) => { q(0xd8cdb0, [[-1, -1], [1, -1], [1, 1], [-1, 1]]); q(0x1b1d22, disc(0, 0.12, 0.66)); q(0xf3efe2, disc(0, 0.12, 0.58)); q(0x1b1d22, [[-0.03, 0.12], [0.03, 0.12], [0.38, 0.38], [0.34, 0.42]]); q(0x1b1d22, [[-0.03, 0.09], [-0.03, 0.15], [-0.34, 0.06], [-0.34, 0]]); for (let i = 0; i < 12; i++) q(0xc62a1e, disc(Math.cos(i * TAU / 12) * 0.5, 0.12 + Math.sin(i * TAU / 12) * 0.5, 0.03)); q(0x2f7d4a, [[-0.9, -0.9], [0.9, -0.9], [0.9, -0.66], [-0.9, -0.66]]); },
  (q) => { q(0xf08ca8, [[-1, -1], [1, -1], [1, 1], [-1, 1]]); for (let i = 0; i < 8; i++) q(i % 2 ? 0xf3efe2 : 0xc62a1e, [[0, 0.95], [-0.88 + i * 0.22, 0.42], [-0.66 + i * 0.22, 0.42]]); q(0xf2bf27, [[-0.04, 0.42], [0.04, 0.42], [0.04, -0.75], [-0.04, -0.75]]); for (const x of [-0.55, 0.5]) { q(0xf3efe2, disc(x, -0.2, 0.27, 0.55)); q(0xf3efe2, [[x + 0.14, -0.15], [x + 0.28, -0.1], [x + 0.36, 0.22], [x + 0.2, 0.2]]); for (const d of [-0.18, 0.12]) q(0xf3efe2, [[x + d, -0.3], [x + d + 0.07, -0.3], [x + d + 0.1, -0.62], [x + d + 0.04, -0.62]]); } q(0x2867a8, [[-0.9, -0.75], [0.9, -0.75], [0.9, -0.9], [-0.9, -0.9]]); },
];
const HALF = 4.6;
function murals(kit: Kit, city: City, out: Street): void {
  const chalk = 0xa79f8e;
  const mix = (hex: number, k: number): number => [16, 8, 0].reduce((s, o) => s | (Math.round(((hex >> o) & 255) * (1 - k) + ((chalk >> o) & 255) * k) << o), 0); // prettier-ignore
  city.murals.forEach((mural, i) => {
    for (const [list, fade] of [
      [out.faded, 0.72],
      [out.bright, 0],
    ] as const) {
      const m = new Model();
      let layer = 0;
      const paint: Paint = (hex, points) => {
        const y = 0.05 + layer++ * 0.004;
        const what = kit.of("plaster", mix(hex, fade), { porosity: 0.5 });
        // As fans around their middle, in small pieces: the ground is not quite flat.
        m.flat(what).face(points.map(([x, v]): V3 => { const [px, pz] = [mural.x + x * HALF, mural.z - v * HALF]; return [px, city.land(px, pz) + y, pz]; }), [0, 1, 0]); // prettier-ignore
      };
      paint(0xf3efe2, [
        [-1.06, -1.06],
        [1.06, -1.06],
        [1.06, 1.06],
        [-1.06, 1.06],
      ]);
      PICTURES[i % PICTURES.length]!(paint);
      list.push(kit.place(m, false));
    }
  });
}
function ferry(kit: Kit, p: Palette): number {
  const m = new Model();
  const hull = kit.of("sheet", 0x2f6d8a);
  const deck = kit.of("wood", 0xb58a5a);
  const [h, w] = [9, 4.2];
  const o: [number, number][] = [[-h, -w * 0.72], [-h + 1.6, -w], [h - 1.6, -w], [h, -w * 0.72], [h, w * 0.72], [h - 1.6, w], [-h + 1.6, w], [-h, w * 0.72]]; // prettier-ignore
  m.flat(hull).prism(o, [0, 0.1, 0], [1, 0, 0], [0, 0, 1], 0.85);
  m.flat(deck).prism(o.map(([a, b]) => [a * 0.96, b * 0.95]), [0, 0.98, 0], [1, 0, 0], [0, 0, 1], 0.05); // prettier-ignore
  for (const s of [-1, 1]) {
    m.flat(p.white).box([0, 1.5, s * (w - 0.12)], [h - 2, 0.5, 0.08], 0.02);
    for (let i = 0; i < 6; i++) m.flat(kit.plain(0xe2ac3c, 0.7)).box([-6 + i * 2.4, 1.04, s * 1.7], [0.7, 0.01, 0.07], 0); // prettier-ignore
    m.round(kit.plain(0xc9402f, 0.6)).pipe([[-2, 1.75, s * (w - 0.02)], [-0.9, 1.75, s * (w - 0.02)]], 0.3, 10); // prettier-ignore
  }
  // The bridge on one side, so that the cars go under the open sky.
  m.flat(p.white).box([2.5, 2.4, -w + 0.9], [1.7, 1.4, 0.8], 0.08);
  m.flat(p.glass).box([2.5, 3, -w + 0.9], [1.73, 0.4, 0.83], 0.02);
  m.flat(hull).box([2.5, 3.9, -w + 0.9], [1.9, 0.1, 1], 0.03);
  m.round(kit.plain(0xe2ac3c, 0.6)).lathe([[0, 0.45], [2.4, 0.42], [2.4, 0]], 12, [-2, 1, -w + 0.8], "y"); // prettier-ignore
  return kit.mover(m);
}
export async function street(kit: Kit, city: City, p: Palette): Promise<Street> {
  const out: Street = { faded: [], bright: [], smoke: [], signs: [], glass: [0, 0, 0], signals: [], ferry: 0 }; // prettier-ignore
  trees(kit, city);
  await breathe();
  lamps(kit, city);
  signals(kit, city, out);
  await breathe();
  boats(kit, city, p);
  await breathe();
  await neon(kit, city, p, out);
  yards(kit, city, p);
  await breathe();
  murals(kit, city, out);
  await breathe();
  out.ferry = ferry(kit, p);
  for (const b of city.buildings) {
    if (!["gable", "cottage", "villa", "warehouse"].includes(b.style) || b.seed % 7) continue;
    const f = new Frame(b.x, city.land(b.x, b.z), b.z, b.yaw);
    out.smoke.push(...f.at(b.hw * 0.45, b.high + 3, 0));
  }
  return out;
}
