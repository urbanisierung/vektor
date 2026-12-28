/** Stalls: small ones whose snowy roofs one jumps on, and the big ones of the market behind. */
import { breathe, type V3 } from "@vektor/shell";
import type { Ledge, Level } from "../../core/level";
import { type Kit, Model } from "../../look/kit";
import { dice } from "../../look/noise";
import { ground } from "../foes/perch";
import { limb } from "../foes/shape";
import {
  awning,
  bauble,
  candle,
  cookies,
  cracker,
  garland,
  heart,
  horse,
  mug,
  rings,
} from "./goods";
import {
  blanket,
  bulbs,
  FOOT,
  fringe,
  lantern,
  pad,
  type Palette,
  paperStar,
  slab,
  squareAt,
  Y,
  Z,
} from "./plan";

/** Where a lamp has to be, and how strong. */
export type Glow = readonly [number, number, number, number];

/** A roof of striped canvas with snow on it, level where one lands; under it a counter, or over a gap only its poles. */
export function smallStall(
  m: Model,
  p: Palette,
  l: Ledge,
  level: Level,
  seed: number,
  glows: Glow[],
): void {
  const r = dice(seed * 11 + 3);
  const [x0, x1, y] = [l.x, l.x + l.w, l.y];
  const cloth = ([p.red, p.green, p.blue, p.red] as const)[seed % 4]!;
  // Boards carry the snow, the canvas goes over them and falls to the front and the back.
  slab(m, p.dark, [x0 + 0.08, x1 - 0.08], [y - 0.36, y - 0.2], [-1.35, 0.5], 0.03);
  blanket(m, p.snow, [x0 + 0.12, x1 - 0.12], () => y, [-1.45, 0.86], {
    deep: 0.27,
    bank: 0.12,
    lip: 0.24,
    seed: seed + 30,
    step: 0.3,
  });
  awning(m, [cloth, p.cream], [x0, x1], [y - 0.14, 0.2], [y - 0.3, 1.3], 0.56, 0.52);
  awning(m, [cloth, p.cream], [x0, x1], [y - 0.4, -1.75], [y - 0.14, 0.2], 0, 0.52);
  const over = ground(level, x0 + 0.4, y, FOOT);
  const other = ground(level, x1 - 0.4, y, FOOT);
  const foot = Math.max(over, other);
  const back = -1.5;
  for (const [x, low] of [
    [x0 + 0.24, Math.max(over, FOOT)],
    [x1 - 0.24, Math.max(other, FOOT)],
  ] as const) {
    slab(m, p.oak, [x - 0.13, x + 0.13], [low, y - 0.3], [back - 0.13, back + 0.13], 0.03);
    m.flat(p.oak).prism(
      [
        [back + 0.1, y - 1.35],
        [back + 0.1, y - 1.1],
        [0.7, y - 0.38],
        [0.9, y - 0.38],
      ],
      [x, 0, 0],
      Z,
      Y,
      0.07,
    );
    if (low > FOOT) pad(m, p, [x, low, back + 0.05], 0.3, 0.28, 0.16, x);
  }
  // Under its front edge a string of bulbs.
  bulbs(m, p, [x0 + 0.15, y - 0.78, 1.1], [x1 - 0.15, y - 0.78, 1.1], 0.12, 0.62, 0.075);
  fringe(m, p, [x0 + 0.1, y - 0.24, 1.0], [x1 - 0.1, y - 0.24, 1.0], seed, 0.24, 0.5);
  const xm = (x0 + x1) / 2;
  if (foot === FOOT || y - foot > 5.4) {
    // Over a gap, or high up: braces between the poles, a shelf with goods, hearts that hang.
    const at = y - 2.5;
    slab(m, p.pale, [x0 + 0.05, x1 - 0.05], [at - 0.12, at], [back - 0.5, back + 0.75], 0.03);
    wares(m, p, [x0 + 0.5, x1 - 0.5], at, back + 0.2, seed, r);
    for (const [a, b] of [
      [x0 + 0.24, x1 - 0.24],
      [x1 - 0.24, x0 + 0.24],
    ] as const)
      for (let q = at - 0.3; q > Math.max(foot, FOOT) + 1; q -= 3.4)
        limb(
          m.round(p.dark),
          [
            [a, q, back - 0.2],
            [b, Math.max(foot, q - 3), back - 0.2],
          ],
          [0.09, 0.09],
          6,
        );
  } else {
    const top = foot + Math.min(1.25, (y - foot) * 0.36);
    for (let i = 0; i * 0.5 < l.w - 0.4; i++)
      slab(
        m,
        i % 2 ? p.pale : p.oak,
        [x0 + 0.2 + i * 0.5, Math.min(x1 - 0.2, x0 + 0.68 + i * 0.5)],
        [foot, top - 0.12],
        [back - 0.2, back - 0.05 + 0.02 * (i % 2)],
        0.02,
      );
    slab(m, p.pale, [x0 + 0.05, x1 - 0.05], [top - 0.12, top], [back - 0.7, back + 0.35], 0.03);
    wares(m, p, [x0 + 0.5, x1 - 0.5], top, back - 0.2, seed, r);
    garland(
      m,
      p,
      Array.from({ length: 9 }, (_, i): V3 => [
        x0 + 0.2 + ((l.w - 0.4) * i) / 8,
        top - 0.2 - 0.18 * Math.sin((i / 8) * Math.PI * 3) ** 2,
        back + 0.38,
      ]),
      0.17,
      r,
    );
  }
  for (let x = x0 + 0.75, i = seed; x < x1 - 0.5; x += 0.8, i++) {
    if (Math.abs(x - xm) < 0.45) continue;
    if (i % 3) heart(m, p, [x, y - 0.4, back + 0.45], 0.27, i % 2 ? p.red : p.cream);
    else bauble(m, p, [x, y - 0.4, back + 0.45], 0.2, i, 0.25);
  }
  lantern(m, p, [xm, y - 0.42, back + 0.55], 0.9, false);
  glows.push([xm, y - 1.15, back + 1.5, 1]);
}

function wares(
  m: Model,
  p: Palette,
  [x0, x1]: readonly [number, number],
  y: number,
  z: number,
  kind: number,
  r: ReturnType<typeof dice>,
): void {
  let i = kind;
  for (let x = x0; x <= x1 + 0.01; x += 0.55, i++) {
    const at: V3 = [x, y, z + r(-0.1, 0.2)];
    switch (i % 6) {
      case 0:
        candle(m, p, at, 0.13, r(0.4, 0.7), i % 4 === 0);
        break;
      case 1:
        cracker(m, p, at, 1, i % 4 === 1 ? p.enamelRed : p.enamelBlue);
        break;
      case 2:
        cookies(m, p, at, 0.62);
        x += 0.12;
        break;
      case 3:
        rings(m, p, at, 0.85);
        break;
      case 4:
        candle(m, p, at, 0.1, r(0.5, 0.8), true);
        break;
      default:
        horse(m, p, [x + 0.1, y, at[2]], 0.55, p.enamelCream);
        x += 0.2;
    }
  }
}

const [W, H] = [4.6, 7.4];
/** A stall of the market, 9 wide, its origin in the middle of its foot; `kind`: candles and stars, gingerbread, toys and glass. */
function bigStall(p: Palette, kind: number): Model {
  const m = new Model();
  const r = dice(kind * 5 + 9);
  const cloth = [p.red, p.green, p.blue][kind]!;
  for (const x of [-W + 0.25, W - 0.25])
    for (const z of [-2.4, 1.7])
      slab(
        m,
        p.oak,
        [x - 0.17, x + 0.17],
        [0, z > 0 ? H - 1.1 : H - 0.2],
        [z - 0.17, z + 0.17],
        0.04,
      );
  // Walls of boards, dark within.
  for (let i = 0; i < 12; i++)
    slab(m, p.dark, [-W + 0.4 + i * 0.7, -W + 1.08 + i * 0.7], [0, H - 0.5], [-2.6, -2.5]);
  for (const s of [-1, 1])
    slab(m, p.dark, [s * (W - 0.3) - 0.06, s * (W - 0.3) + 0.06], [0, H - 0.7], [-2.4, 0.6]);
  for (let i = 0; i < 17; i++)
    slab(
      m,
      i % 3 ? p.oak : p.pale,
      [-W + 0.1 + i * 0.54, -W + 0.61 + i * 0.54],
      [0.1, 2.75],
      [1.7, 1.84 + 0.03 * (i % 2)],
      0.025,
    );
  slab(m, p.pale, [-W - 0.15, W + 0.15], [2.75, 2.95], [0.2, 2.3], 0.05);
  garland(
    m,
    p,
    Array.from({ length: 19 }, (_, i): V3 => [
      -W + (2 * W * i) / 18,
      2.55 - 0.42 * Math.abs(Math.sin((i / 18) * Math.PI * 3)),
      2.02,
    ]),
    0.3,
    r,
  );
  const goods = (y: number, z: number, big: number, from: number): void => {
    for (let x = -W + 0.9, i = from; x < W - 0.7; i++) {
      const at: V3 = [x, y, z + r(-0.15, 0.15)];
      if (kind === 0) {
        if (i % 5 === 4) lantern(m, p, [x, y + 1.02 * big, z], big, false);
        else candle(m, p, at, r(0.13, 0.22) * big, r(0.45, 1.25) * big, i % 3 === 0, i % 2 === 0);
        x += r(0.5, 0.75) * big;
      } else if (kind === 1) {
        if (i % 3 === 0) mug(m, at, big, i % 2 ? p.enamelBlue : p.enamelRed, p.waxRed);
        else cookies(m, p, at, big * 0.95);
        x += r(0.95, 1.15) * big;
      } else {
        if (i % 3 === 0) horse(m, p, at, big * 0.8, i % 2 ? p.enamelCream : p.pale);
        else if (i % 3 === 1) cracker(m, p, at, 1.45 * big, i % 2 ? p.enamelRed : p.enamelBlue);
        else rings(m, p, at, big);
        x += r(0.95, 1.2) * big;
      }
    }
  };
  goods(2.95, 1.35, 1, 0);
  for (const y of [3.9, 5.2]) {
    slab(m, p.oak, [-W + 0.4, W - 0.4], [y - 0.1, y], [-2.5, -1.6], 0.02);
    goods(y, -2.05, 0.8, Math.round(y * 3));
  }
  // What hangs from the beam in front.
  slab(m, p.oak, [-W - 0.1, W + 0.1], [H - 1.35, H - 1.1], [1.6, 1.84], 0.04);
  for (let i = 0; i < 11; i++) {
    const at: V3 = [-W + 0.75 + i * 0.77, H - 1.36, 1.75];
    if (kind === 1 || (kind === 0 && i % 4 === 1))
      heart(m, p, at, 0.36 + 0.06 * (i % 2), i % 2 ? p.red : p.green);
    else if (kind === 0)
      paperStar(m, i % 3 ? p.paper : p.paperRed, [at[0], at[1] - 0.7, at[2]], 0.42, i);
    else bauble(m, p, at, 0.24 + 0.07 * (i % 3), i, 0.2 + 0.25 * (i % 2));
  }
  // Roof: canvas, and snow that slides off it a little.
  awning(m, [cloth, p.cream], [-W - 0.45, W + 0.45], [H + 0.65, -2.6], [H - 0.75, 2.9], 0.8, 0.82);
  const fall = (z: number): number => H + 0.65 - ((z + 2.6) * 1.4) / 5.5;
  const rows = [2.35, 2.62, 2.6, 2.3, 1.2, 0, -1.4, -2.7];
  const high = [-0.03, 0.02, 0.24, 0.4, 0.46, 0.44, 0.42, 0.3];
  m.round(p.snow).grid(
    rows.map((z, k) =>
      Array.from({ length: 25 }, (_, i): V3 => {
        const x = -W - 0.4 + ((2 * W + 0.8) * i) / 24;
        const e = i === 0 || i === 24 ? 0 : 1;
        const wave = 0.28 * Math.sin(x * 1.3 + kind) + 0.16 * Math.sin(x * 2.9);
        const q = k < 4 ? z + wave : z;
        return [x, fall(q) + high[k]! * e + 0.02, q];
      }),
    ),
  );
  bulbs(m, p, [-W - 0.4, H - 1.0, 3.05], [W + 0.4, H - 1.0, 3.05], 0.5, 0.78, 0.13);
  paperStar(m, kind === 1 ? p.paperRed : p.paper, [0, H + 1.55, 0.6], 1.05);
  limb(
    m.round(p.iron),
    [
      [0, H + 0.2, 0.4],
      [0, H + 1.2, 0.5],
    ],
    [0.05, 0.04],
    6,
  );
  // A lamp under the roof.
  m.round(p.iron).lathe(
    [
      [0, 0.5],
      [0.28, 0.14],
      [0.34, 0],
    ],
    14,
    [0, H - 1.6, 0.1],
    "y",
  );
  m.round(p.bulb).lathe(
    [
      [-0.22, 0],
      [-0.16, 0.16],
      [0, 0.2],
      [0.02, 0],
    ],
    12,
    [0, H - 1.6, 0.1],
    "y",
  );
  // Snow has blown against its foot.
  blanket(m, p.snow, [-W - 0.3, W + 0.3], (x) => 0.32 + 0.14 * Math.sin(x * 1.1), [1.4, 2.3], {
    deep: 0.6,
    lip: 0.2,
    bank: 0,
    seed: kind + 2,
    step: 0.8,
  });
  return m;
}

/** x, z, turned by, which. They leave room where the picture has to be calm. */
const MARKET: readonly (readonly [number, number, number, number])[] = [
  [-9, -10.5, 0.22, 1],
  [7.5, -11.5, 0.05, 0],
  [27, -12.5, -0.08, 1],
  [40, -16, -0.2, 2],
  [62, -12.5, 0.08, 0],
  [86, -13, 0.1, 2],
  [122, -13.5, -0.1, 1],
  [137, -12.5, 0.15, 0],
  [160, -14, -0.05, 2],
  [178, -13, 0.1, 1],
  [196, -14, 0.1, 0],
  [230.5, -13, -0.12, 2],
  [241.5, -13.5, 0.2, 1],
  [266.5, -11.5, -0.2, 0],
];
export async function market(kit: Kit, level: Level, p: Palette, glows: Glow[]): Promise<void> {
  for (let kind = 0; kind < 3; kind++) {
    await breathe();
    const spots = MARKET.filter((s) => s[3] === kind).map(([x, z, yaw]) => {
      const y = squareAt(level, x, z) - 0.15;
      glows.push([x, y + H - 2.2, z + 0.9, 2.6], [x, y + 3.6, z + 4.4, 1.5]);
      return [x, y, z, yaw, 1] as const;
    });
    kit.many(bigStall(p, kind), spots, { castsShadow: false });
  }
}
