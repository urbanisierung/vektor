/** What stands about in Tolmere: columns, stalls, bells, tombs, weed. */
import type { MaterialId } from "@vektor/engine";
import type { Mesher, V3 } from "@vektor/shell";
import { type Block, BLOCKS, floorOf, type Region, regionOf } from "../core/map";
import type { City } from "./city";
import type { Model } from "./kit";
import { bell, lathe, type P2, pointed, ribbon, rubble, TAU } from "./shapes";

const { sin, cos, max, PI, round } = Math;
/** Out of the space of a thing into the world. */
export const placed = (x: number, y: number, z: number, yaw = 0) => {
  const [s, c] = [sin(yaw), cos(yaw)];
  return (px: number, py: number, pz: number): V3 => [
    x + px * c + pz * s,
    y + py,
    z + pz * c - px * s,
  ];
};
type Put = ReturnType<typeof placed>;
const boxIn = (m: Mesher, put: Put, at: V3, half: V3, yaw: number, bevel = 0.02): void =>
  m.box(put(...at), half, bevel, yaw);

const FOOT: readonly P2[] = [[0, 0], [0, 1.45], [0.14, 1.45], [0.2, 1.25], [0.3, 1.3], [0.38, 1.05], [0.46, 1]]; // prettier-ignore
function column(
  m: Mesher,
  x: number,
  y: number,
  z: number,
  r: number,
  high: number,
  sides = 14,
): void {
  const cap: P2[] = [[high - 0.9, 1], [high - 0.82, 1.12], [high - 0.74, 1], [high - 0.4, 1.35], [high - 0.22, 1.6], [high - 0.2, 1.7], [high, 1.7], [high, 0]]; // prettier-ignore
  m.lathe(
    [...FOOT, ...cap].map(([h, k]): [number, number] => [h, k * r]),
    sides,
    [x, y, z],
    "y",
  );
}
const folds = (k: number, t: number): number => 1 + 0.07 * sin(k * 5 + t * 3) + 0.04 * sin(k * 9);
/** Someone in a long cloak, of stone: saints without names. */
function statue(
  m: Model,
  stuff: MaterialId,
  foot: MaterialId,
  x: number,
  y: number,
  z: number,
  yaw: number,
  high: number,
  r = 0.55,
): void {
  // prettier-ignore
  const put = placed(x, y, z, yaw);
  m.flat(foot).box([x, y + 0.45, z], [r * 1.2, 0.45, r * 1.2], 0.05, yaw);
  m.flat(foot).box([x, y + 0.95, z], [r * 1.05, 0.07, r * 1.05], 0.03, yaw);
  const h = high - 1;
  const g = m.round(stuff);
  const body: P2[] = [
    [0, 0.42],
    [0.1, 0.4],
    [0.4, 0.31],
    [0.62, 0.27],
    [0.76, 0.3],
    [0.8, 0.24],
    [0.83, 0.1],
  ];
  g.grid(
    body.map(([t, w]) =>
      Array.from({ length: 22 }, (_, i): V3 => {
        const a = (i / 22) * TAU;
        const k = w * r * 1.7 * folds(a, t);
        return put(sin(a) * k, 1 + t * h, cos(a) * k * 0.8);
      }),
    ),
    true,
  );
  // A bowed hood, and hands around a small bell.
  const head: P2[] = [
    [-0.16, 0.05],
    [-0.13, 0.12],
    [0, 0.17],
    [0.1, 0.15],
    [0.18, 0.08],
    [0.22, 0],
  ];
  lathe(g, head, 12, ([a, b, c]) => put(a, 1 + h * 0.9 + b * cos(0.4) - c * sin(0.4), 0.06 + c * cos(0.4) + b * sin(0.4)), h * 0.42); // prettier-ignore
  for (const k of [-1, 1]) g.pipe([put(k * r * 0.48, 1 + h * 0.74, 0), put(k * r * 0.5, 1 + h * 0.55, r * 0.4), put(k * 0.05, 1 + h * 0.52, r * 0.75)], 0.036 * h, 7); // prettier-ignore
  bell(g, put(0, 1 + h * 0.42, r * 0.8), h * 0.13, 12);
}

export type ModelOf = (r: Region) => Model;

/** Height of the bridge's arch over the canal. */
const overCanal = (z: number): number => -1.5 + 1.15 * pointed(((z + 43) / 3) * 0.98);
export class Props {
  constructor(private readonly city: City) {}

  *build(of: ModelOf): Generator<void> {
    let n = 0;
    for (const b of BLOCKS) {
      const r = regionOf(b.region);
      this.block(of(r), b, r);
      if (++n % 24 === 0) yield;
    }
    this.edges(of);
    yield;
    yield* this.small(of);
  }

  private block(m: Model, b: Block, r: Region): void {
    const { s, chance } = this.city;
    const y = floorOf(r, b.x, b.z);
    const { x, z, high } = b;
    const yaw = b.yaw ?? 0;
    const next = (): number => chance.next();
    const [w, d] = typeof b.r === "number" ? [b.r, b.r] : b.r;
    const put = placed(x, y, z, yaw);
    switch (b.what) {
      case "column":
        if (r.style === "cistern") {
          column(m.round(s.dark), x, y, z, 0.46, 3.7, 16);
          m.flat(s.dark).box([x, y + 0.12, z], [0.62, 0.12, 0.62], 0.03);
          return;
        }
        // Two slim ones, one behind the other.
        for (const k of [-0.2, 0.2]) {
          const acrossX = Math.abs(z + 97) < 0.1 || Math.abs(z + 67) < 0.1;
          column(
            m.round(s.pale),
            x + (acrossX ? 0 : k),
            y + 0.6,
            z + (acrossX ? k : 0),
            0.115,
            2.5,
            10,
          );
        }
        m.flat(s.pale).box([x, y + 0.3, z], [0.4, 0.3, 0.4], 0.03);
        m.flat(s.trim).box([x, y + 3.05, z], [0.42, 0.09, 0.42], 0.03);
        return;
      case "pier":
        return this.pier(m, b, r, y, w, d);
      case "stall":
        return this.stall(m, put, w, d, yaw);
      case "crates": {
        for (let i = 0; i < 5; i++) {
          const q = 0.32 + next() * 0.16;
          const at = put((next() - 0.5) * 2 * (w - q), (i < 3 ? 0 : high * 0.5) + q, (next() - 0.5) * 2 * (d - q)); // prettier-ignore
          const turn = yaw + next() * 0.7;
          m.flat(i % 2 ? s.timberDark : s.timber).box(at, [q, q, q], 0.03, turn);
          m.flat(s.iron).box(at, [q + 0.012, 0.045, q + 0.012], 0, turn);
        }
        for (const k of [-0.5, 0.5]) this.barrel(m, put((next() - 0.5) * w, 0, k * d * 1.1));
        return;
      }
      case "cart":
        boxIn(m.flat(s.timber), put, [0, 0.75, 0], [w, 0.06, d * 0.75], yaw);
        for (const k of [-1, 1]) {
          boxIn(m.flat(s.timberDark), put, [0, 0.98, k * d * 0.75], [w, 0.2, 0.04], yaw);
          this.wheel(m, put(0.25, 0.55, k * d * 0.9), 0.55, yaw, s.timberDark);
          m.round(s.timberDark).pipe([put(w, 0.75, k * 0.3), put(w + 1, 0.12, k * 0.3)], 0.045, 6);
        }
        bell(m.round(s.bronze), put(-0.4, 0.8, 0), 0.75, 20, 0.12, 1);
        return;
      case "well": {
        m.round(s.stone).lathe([[0, 0], [0, 1.2], [0.95, 1.15], [0.95, 1.25], [1.1, 1.25], [1.1, 0.9], [0.4, 0.9]], 20, [x, y, z], "y"); // prettier-ignore
        const ring = Array.from({ length: 16 }, (_, i): V3 => [x + sin((i / 16) * TAU) * 0.92, y + 0.5, z + cos((i / 16) * TAU) * 0.92]); // prettier-ignore
        m.flat(s.black).face(ring, [0, 1, 0]);
        for (const k of [-1, 1])
          m.flat(s.timberDark).box([x + k * 1.05, y + 1.5, z], [0.08, 1.2, 0.08], 0.02);
        m.round(s.timber).pipe(
          [
            [x - 1.2, y + 2.5, z],
            [x + 1.2, y + 2.5, z],
          ],
          0.13,
          8,
        );
        m.round(s.rope).pipe(
          [
            [x + 0.1, y + 2.5, z],
            [x + 0.1, y + 1.2, z],
          ],
          0.03,
          5,
        );
        return;
      }
      case "tomb": {
        const turn = w > d ? PI / 2 : 0;
        const [a, c] = w > d ? [d, w] : [w, d];
        const at = placed(x, y, z, turn);
        boxIn(m.flat(s.stone), at, [0, 0.12, 0], [a, 0.12, c], turn, 0.04);
        boxIn(m.flat(s.pale), at, [0, 0.55, 0], [a * 0.84, 0.34, c * 0.9], turn, 0.03);
        boxIn(m.flat(s.stone), at, [0, 0.95, 0], [a * 0.96, 0.08, c * 0.98], turn, 0.03);
        // The one who lies there.
        const lying: P2[] = [
          [-0.72, 0.08],
          [-0.6, 0.2],
          [-0.1, 0.24],
          [0.35, 0.27],
          [0.52, 0.12],
        ];
        const g = m.round(s.pale);
        g.grid(lying.map(([t, q]) => Array.from({ length: 12 }, (_, i): V3 => at(sin((i / 12) * TAU) * q * 1.1, 1.05 + max(-0.05, cos((i / 12) * TAU) * q * 0.8), t * c * 1.05))), true); // prettier-ignore
        g.lathe(
          [
            [-0.15, 0],
            [-0.1, 0.1],
            [0, 0.15],
            [0.1, 0.11],
            [0.15, 0],
          ],
          10,
          at(0, 1.12, c * 0.68),
          "y",
        );
        return;
      }
      case "shelf":
        return this.shelf(m, put, w, d, high, yaw);
      case "bench": {
        const turn = w > d ? 0 : PI / 2;
        const [a, c] = w > d ? [w, d] : [d, w];
        const at = placed(x, y, z, turn);
        boxIn(m.flat(s.timber), at, [0, 0.48, 0], [a, 0.05, c * 0.8], turn);
        boxIn(m.flat(s.timber), at, [0, 0.82, -c * 0.8], [a, 0.18, 0.04], turn);
        for (const k of [-1, 1]) boxIn(m.flat(s.timberDark), at, [k * (a - 0.06), 0.5, 0], [0.06, 0.5, c * 0.95], turn); // prettier-ignore
        return;
      }
      case "desk":
        boxIn(m.flat(s.timber), put, [0, 0.86, 0], [w, 0.05, d], yaw);
        for (const k of [-1, 1]) boxIn(m.flat(s.timberDark), put, [k * (w - 0.15), 0.42, 0], [0.09, 0.42, d * 0.85], yaw); // prettier-ignore
        for (let i = 0; i < 4; i++) boxIn(m.flat(s.cloth[i % 4]!), put, [(next() - 0.5) * w * 1.4, 0.94, (next() - 0.5) * d], [0.16, 0.03, 0.12], next() * 3, 0.01); // prettier-ignore
        return;
      case "statue":
        return statue(
          m,
          s.pale,
          s.stone,
          x,
          y,
          z,
          r.id === "terrace" ? 0 : x > 0 ? -1 : 0.5,
          high,
          w * 0.72,
        );
      case "wheel":
        if (r.style === "rope") {
          // A spinner's wheel.
          boxIn(m.flat(s.timberDark), put, [0, 0.35, 0], [w, 0.07, d * 0.5], yaw);
          this.wheel(m, put(0, 0.95, 0), 0.85, yaw, s.timber);
          for (const k of [-0.7, 0.7])
            boxIn(m.flat(s.timberDark), put, [k, 0.2, 0], [0.06, 0.2, 0.3], yaw);
          return;
        }
        this.gear(m, put(0, 1.45, 0), 1.42, 0.22, 18, s.bronze);
        this.gear(m, put(1.1, 2.55, 0.3), 0.62, 0.2, 9, s.bronzeDark);
        for (const k of [-0.5, 0.5])
          boxIn(m.flat(s.timberDark), put, [0, 0.75, k], [0.18, 0.75, 0.1], yaw);
        return;
      case "tree":
        // Weed as high as a tree, in many ribbons.
        m.round(s.weed).lathe(
          [
            [0, 0],
            [0, 0.5],
            [0.25, 0.36],
            [0.6, 0.2],
            [0.7, 0],
          ],
          9,
          [x, y, z],
          "y",
        );
        return this.kelp(m, x, y, z, 11, high + 1.2, 0.5);
      case "bell":
        bell(m.round(s.bronze), [x, y - 0.12, z], high * 0.98, 36, 0.3, yaw);
        for (let i = 0; i < 7; i++) rubble(m.flat(s.stone), [x + sin(i) * 1.5, y + 0.1, z + cos(i) * 1.5], 0.25, next); // prettier-ignore
        return;
      case "font":
        m.round(s.pale).lathe([[0, 0], [0, 0.72], [0.15, 0.7], [0.25, 0.35], [0.65, 0.3], [0.85, 0.72], [1.15, 0.85], [1.18, 0.76], [1, 0.6], [1, 0]], 8, [x, y, z], "y"); // prettier-ignore
    }
  }
  private pier(m: Model, b: Block, r: Region, y: number, w: number, d: number): void {
    const { s, chance } = this.city;
    const { x, z, high } = b;
    const next = (): number => chance.next();
    if (r.style === "nave") {
      // A bundle of shafts that runs up into the vault.
      m.flat(s.trim).box([x, y + 0.3, z], [0.9, 0.3, 0.9], 0.05, PI / 4);
      m.round(s.stone).lathe(
        [
          [0, 0],
          [0, 0.86],
          [20, 0.86],
          [20, 0],
        ],
        12,
        [x, y, z],
        "y",
      );
      for (let i = 0; i < 8; i++) {
        const a = ((i + 0.5) / 8) * TAU;
        const inner = x < -3.5 === sin(a) > 0;
        const top = i % 2 === 0 && inner ? 15 : 6;
        const q = i % 2 ? 0.2 : 0.26;
        const shaft: [number, number][] = [[0, 0], [0, q * 1.7], [0.7, q * 1.6], [0.85, q], [top - 0.7, q], [top - 0.6, q * 1.2], [top - 0.5, q], [top - 0.1, q * 1.7], [top, q * 1.7], [top, 0]]; // prettier-ignore
        m.round(s.trim).lathe(shaft, 9, [x + sin(a) * 0.86, y, z + cos(a) * 0.86], "y");
      }
      return;
    }
    if (r.style === "belfry") {
      // A stump of the great frame.
      const turn = Math.atan2(x - 36, z + 256);
      m.flat(s.timberDark).box([x, y + high / 2, z], [0.38, high / 2, 0.38], 0.05, turn);
      m.flat(s.bronzeDark).box([x, y + 0.4, z], [0.5, 0.4, 0.5], 0.04, turn);
      return;
    }
    m.flat(s.stone).box([x, y + 0.3, z], [w * 1.05, 0.3, d * 1.05], 0.05);
    m.flat(s.stone).box([x, y + high / 2, z], [w * 0.82, high / 2, d * 0.82], 0.06);
    if (r.style === "yard" && high < 3) {
      for (let i = 0; i < 5; i++) rubble(m.flat(s.stone), [x + (next() - 0.5) * 1.2, y + high + 0.1, z + (next() - 0.5) * 1.2], 0.35, next); // prettier-ignore
      return;
    }
    m.flat(s.trim).box([x, y + high, z], [w, 0.14, d], 0.04);
    const [mx, mz] = r.id === "yard" ? [-3.5, -78] : [92, -118];
    statue(m, s.pale, s.trim, x, y + high + 0.1, z, Math.atan2(mx - x, mz - z), 3.1, 0.5);
  }
  private stall(m: Model, put: Put, hx: number, hz: number, yaw: number): void {
    const { s, chance } = this.city;
    const long = hx > hz;
    for (const a of [-1, 1]) for (const c of [-1, 1]) m.round(s.timberDark).pipe([put(a * (hx - 0.12), 0, c * (hz - 0.12)), put(a * (hx - 0.12), 2.35, c * (hz - 0.12))], 0.06, 6); // prettier-ignore
    boxIn(m.flat(s.timber), put, [0, 0.88, 0], [hx - 0.05, 0.05, hz - 0.05], yaw);
    boxIn(m.flat(s.timberDark), put, [0, 0.45, 0], [hx - 0.25, 0.4, hz - 0.25], yaw);
    const rows = Array.from({ length: 7 }, (_, i) =>
      Array.from({ length: 9 }, (_v, k): V3 => {
        const [u, v] = [(i / 6) * 2 - 1, (k / 8) * 2 - 1];
        const [px, pz] = long
          ? [v * (hx + 0.25), u * (hz + 0.3)]
          : [u * (hx + 0.3), v * (hz + 0.25)];
        const sag = 0.14 * cos(v * PI * 1.5) * (1 - Math.abs(u));
        const hem = Math.abs(u) > 0.99 ? 0.12 + 0.05 * sin(k * 2.4) : 0;
        return put(px, 2.75 - Math.abs(u) * 0.5 - sag - hem, pz);
      }),
    );
    const roof = m.round(s.cloth[chance.below(s.cloth.length)]!);
    roof.grid(rows);
    // Its lower side, a finger below, or each would throw its shadow on the other.
    roof.grid(rows.map((row) => row.map(([x, y, z]): V3 => [x, y - 0.03, z])).toReversed());
    // What nobody bought: small bells in a row.
    for (let i = 0; i < 4; i++) {
      const u = ((i + 0.5) / 4) * 2 - 1;
      const at = put(long ? u * (hx - 0.4) : 0, 0.93, long ? 0.1 : u * (hz - 0.4));
      bell(m.round(s.bronze), at, 0.2 + chance.next() * 0.2, 14);
    }
  }
  private shelf(m: Model, put: Put, w: number, d: number, high: number, yaw: number): void {
    const { s, chance } = this.city;
    const spines = [...s.cloth, s.timber];
    boxIn(m.flat(s.timberDark), put, [0, high / 2, 0], [0.12, high / 2, d], yaw);
    for (const k of [-1, 1])
      boxIn(m.flat(s.timberDark), put, [0, high / 2, k * d], [w, high / 2, 0.08], yaw);
    for (let i = 0; i <= 6; i++) {
      const h = 0.15 + ((high - 0.25) * i) / 6;
      boxIn(m.flat(s.timberDark), put, [0, h, 0], [w, 0.04, d], yaw, 0);
      if (i === 6) return;
      for (const side of [-1, 1])
        for (let u = -d + 0.15; u < d - 0.2;) {
          const t = 0.05 + chance.next() * 0.07;
          const tall = 0.36 + chance.next() * 0.25;
          const spine = spines[chance.below(spines.length)]!;
          if (chance.next() < 0.86) boxIn(m.flat(spine), put, [side * w * 0.55, h + 0.04 + tall / 2, u + t / 2], [w * 0.36, tall / 2, t / 2 - 0.004], yaw, 0); // prettier-ignore
          u += t * (chance.next() < 0.1 ? 4 : 1.02);
        }
    }
  }
  private barrel(m: Model, at: V3): void {
    const { s } = this.city;
    m.round(s.timber).lathe([[0, 0], [0, 0.25], [0.2, 0.3], [0.42, 0.32], [0.64, 0.3], [0.84, 0.25], [0.84, 0.21], [0.8, 0]], 12, at, "y"); // prettier-ignore
    for (const h of [0.17, 0.62]) m.round(s.iron).lathe([[h, 0.29], [h, 0.315], [h + 0.05, 0.32], [h + 0.05, 0.29]], 12, at, "y"); // prettier-ignore
  }
  private wheel(m: Model, at: V3, r: number, yaw: number, stuff: MaterialId): void {
    const put = placed(...at, yaw);
    const g = m.round(stuff);
    g.pipe(Array.from({ length: 21 }, (_, i): V3 => put(sin((i / 20) * TAU) * r, cos((i / 20) * TAU) * r, 0)), 0.05, 6); // prettier-ignore
    for (let i = 0; i < 4; i++) {
      const [a, b] = [sin((i / 4) * PI) * r, cos((i / 4) * PI) * r];
      g.pipe([put(-a, -b, 0), put(a, b, 0)], 0.028, 5);
    }
  }
  /** A cogwheel whose axle lies along z: a ring with spokes, so that one sees through. */
  gear(m: Model, [x, y, z]: V3, r: number, half: number, teeth: number, stuff: MaterialId): void {
    const outline: P2[] = [];
    for (let i = 0; i < teeth; i++)
      for (const [k, q] of [
        [0, 0.86],
        [0.22, 0.88],
        [0.32, 1],
        [0.6, 1],
        [0.7, 0.88],
      ] as const) {
        const a = ((i + k) / teeth) * TAU;
        outline.push([sin(a) * r * q, cos(a) * r * q]);
      }
    const inner = ([a, b]: P2): P2 => {
      const k = (r * 0.66) / Math.hypot(a, b);
      return [a * k, b * k];
    };
    const g = m.flat(stuff);
    const t = half / 2;
    const v = ([a, b]: P2, c: number): V3 => [x + a, y + b, z + c];
    outline.forEach((p, i) => {
      const q = outline[(i + 1) % outline.length]!;
      const [pi, qi] = [inner(p), inner(q)];
      for (const side of [-1, 1]) g.face([v(p, side * t), v(q, side * t), v(qi, side * t), v(pi, side * t)], [0, 0, side]); // prettier-ignore
      g.face([v(p, -t), v(q, -t), v(q, t), v(p, t)], [p[0], p[1], 0]);
      g.face([v(pi, -t), v(qi, -t), v(qi, t), v(pi, t)], [-p[0], -p[1], 0]);
    });
    for (let i = 0; i < 3; i++) {
      const [a, b] = [sin((i / 3) * PI) * r * 0.7, cos((i / 3) * PI) * r * 0.7];
      m.round(stuff).pipe(
        [
          [x - a, y - b, z],
          [x + a, y + b, z],
        ],
        r * 0.055,
        6,
      );
    }
    m.round(this.city.s.iron).pipe(
      [
        [x, y, z - half * 2],
        [x, y, z + half * 2],
      ],
      r * 0.12,
      9,
    );
  }
  /** Weed that stands up as if the water were still there. */
  kelp(m: Model, x: number, y: number, z: number, count: number, high: number, wide: number): void {
    const { s, chance } = this.city;
    const g = m.round(s.kelp);
    const n = 9;
    for (let i = 0; i < count; i++) {
      const a = chance.next() * TAU;
      const lean = 0.35 + chance.next() * 0.9;
      const h = high * (0.45 + chance.next() * 0.55);
      const w = 0.07 + chance.next() * 0.09;
      const [ox, oz] = [x + sin(a) * wide * chance.next(), z + cos(a) * wide * chance.next()];
      const twist = chance.next() * 6;
      const path = Array.from({ length: n + 1 }, (_, k): V3 => {
        const t = k / n;
        const out = lean * t * t;
        return [ox + sin(a) * out + sin(t * 7 + twist) * 0.13 * t, y + h * t, oz + cos(a) * out + cos(t * 6 + twist) * 0.13 * t]; // prettier-ignore
      });
      ribbon(g, path, (k) => {
        const t = k / n;
        const q = w * (t < 0.12 ? 0.5 + t * 4 : 1 - t * 0.85) * (1 + 0.35 * sin(k * 2.7));
        return [cos(a + t * 1.5) * q, 0, -sin(a + t * 1.5) * q];
      });
      // Leaves at its sides.
      for (let k = 2; k < n; k++) {
        const p = path[k]!;
        const b = a + k * 2.4;
        const l = 0.35 * (1 - k / n) + 0.16;
        const leaf: V3[] = [p, [p[0] + sin(b) * l * 0.6, p[1] + l * 0.55, p[2] + cos(b) * l * 0.6], [p[0] + sin(b) * l, p[1] + l * 0.75, p[2] + cos(b) * l]]; // prettier-ignore
        ribbon(g, leaf, (q) => {
          const half = q === 1 ? 0.055 : 0.012;
          return [cos(b) * half, 0, -sin(b) * half];
        });
      }
    }
  }

  /** Kerbs at the water, the bridge, the island, the pond. */
  private edges(of: ModelOf): void {
    const { s } = this.city;
    const q = of(regionOf("canal"));
    for (const z of [-46.2, -39.8])
      for (const [a, b] of [[-24, -13], [-9, 6]] as const) q.flat(s.trim).box([(a + b) / 2, 0.02, z], [(b - a) / 2, 0.1, 0.3], 0.03); // prettier-ignore
    q.flat(s.trim).box([6.15, 0.02, -43], [0.3, 0.1, 3.3], 0.03);
    // The bridge: an arch over the canal, with low walls.
    for (let i = 0; i < 12; i++) {
      const [a, b] = [-46 + i / 2, -45.5 + i / 2];
      for (const x of [-13, -9]) q.flat(s.stone).face([[x, overCanal(a), a], [x, overCanal(b), b], [x, 0.05, b], [x, 0.05, a]], [x < -11 ? -1 : 1, 0, 0]); // prettier-ignore
    }
    for (const x of [-12.85, -9.15]) {
      q.flat(s.stone).box([x, 0.35, -43], [0.16, 0.4, 3.3], 0.03);
      q.flat(s.trim).box([x, 0.8, -43], [0.22, 0.07, 3.4], 0.03);
      for (const z of [-46.2, -39.8]) {
        q.flat(s.stone).box([x, 0.55, z], [0.28, 0.6, 0.28], 0.04);
        bell(q.round(s.bronze), [x, 1.15, z], 0.36, 14);
      }
    }
    const isle = of(regionOf("island"));
    isle.round(s.stone).lathe([[-3, 11.9], [-0.25, 11.75], [-0.1, 11.85], [0.12, 11.8], [0.12, 11.35], [-0.05, 11.3]], 72, [-108, -6, -74], "y"); // prettier-ignore
    for (const z of [-76, -72]) isle.flat(s.stone).box([-93.6, -7, z], [3.8, 1.14, 0.3], 0.04);
    // Mooring posts around the island.
    for (let i = 0; i < 14; i++) {
      const a = ((i + 0.5) / 14) * TAU;
      isle.round(s.iron).lathe([[0, 0.16], [0.5, 0.12], [0.55, 0.2], [0.7, 0.2], [0.75, 0]], 10, [-108 + sin(a) * 11.5, -6, -74 + cos(a) * 11.5], "y"); // prettier-ignore
    }
    const garth = of(regionOf("pond"));
    garth.round(s.pale).lathe([[-0.9, 5.2], [0.1, 5.25], [0.42, 5.3], [0.45, 5.95], [0.3, 6], [-0.1, 6]], 48, [56, 4, -82], "y"); // prettier-ignore
    // In the pond a small spire with a bell in it, gone down to its waist.
    for (let i = 0; i < 6; i++) {
      const [a, b] = [56 + sin((i / 6) * TAU) * 1.3, -82 + cos((i / 6) * TAU) * 1.3];
      garth.round(s.pale).pipe(
        [
          [a, 2.5, b],
          [a, 5.6, b],
          [56, 9, -82],
        ],
        0.13,
        7,
      );
    }
    bell(garth.round(s.bronze), [56, 5, -82], 1.3, 26, 0.16);
  }

  /** Along the walls: weed, stones, barrels, moss; over the lanes: lines of small bells. */
  private *small(of: ModelOf): Generator<void> {
    const { s, chance, corners } = this.city;
    const next = (): number => chance.next();
    let n = 0;
    for (const { x, y, z, nx, nz, region: r } of corners) {
      if (r.style === "belfry" || r.style === "passage" || r.id === "crown-lift") continue;
      const m = of(r);
      const covered = r.ceil !== null;
      const dry = r.style === "books" || r.style === "gears" || r.style === "rope";
      const stores = dry ? r.style !== "books" : r.style === "square" || r.style === "lane";
      const p = next();
      if (!dry && p < (covered ? 0.1 : 0.28))
        this.kelp(m, x, y, z, 2 + chance.below(3), covered ? 1.3 : 2.6, 0.3); // prettier-ignore
      else if (p < 0.46)
        for (let i = 0; i < 3; i++) {
          const [a, b] = [next() * 0.5, next() - 0.5];
          rubble(m.flat(r.style === "vault" ? s.brick : s.stone), [x + nx * a - nz * b, y + 0.05, z + nz * a + nx * b], 0.1 + next() * 0.17, next); // prettier-ignore
        }
      else if (!dry && p < 0.6) {
        const h = 0.12 + next() * 0.2;
        m.round(s.moss).lathe(
          [
            [-0.05, h * 3],
            [h * 0.35, h * 2.6],
            [h * 0.8, h * 1.4],
            [h, 0],
          ],
          9,
          [x, y, z],
          "y",
        );
      } else if (p < 0.66 && stores) this.barrel(m, [x + nx * 0.15, y, z + nz * 0.15]);
      if (++n % 60 === 0) yield;
    }
    // Bells and pennants from house to house.
    const line = (r: string, a: V3, b: V3): void => {
      const m = of(regionOf(r));
      const at = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 3.6 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; // prettier-ignore
      m.round(s.rope).pipe(
        Array.from({ length: 13 }, (_, i) => at(i / 12)),
        0.022,
        4,
      );
      const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const [ux, uz] = [((b[0] - a[0]) / l) * 0.17, ((b[2] - a[2]) / l) * 0.17];
      const count = round(l / 0.95);
      for (let i = 1; i < count; i++) {
        const [px, py, pz] = at(i / count);
        if (i % 3 === 0) bell(m.round(s.bronze), [px, py - 0.4, pz], 0.34, 12, (next() - 0.5) * 0.5, next() * 3);
        else ribbon(m.round(s.cloth[(i * 7) % 4]!), [[px, py, pz], [px + 0.03, py - 0.3, pz + 0.04], [px, py - 0.62, pz]], (k) => [ux * (1 - k * 0.42), 0, uz * (1 - k * 0.42)]); // prettier-ignore
      }
    };
    for (const z of [-13.5, -17.2, -21]) line("lane", [-3.4, 6.2, z], [3.4, 5.8, z - 1.2]);
    line("market", [-9, 6.6, -27.6], [-14, 6.4, -57.8]);
    line("market", [12, 6.8, -27.7], [6, 6.2, -57.8]);
    line("market", [-23.8, 6.4, -37], [17.8, 6.6, -40]);
    line("terrace", [27.2, 9.4, -30], [43.8, 9.6, -37]);
    yield;
    // Low tufts of weed all over the garden.
    const garden = regionOf("garden");
    const [x0, z0, x1, z1] = garden.box!;
    for (let i = 0; i < 110; i++) {
      const [x, z] = [x0 + 0.6 + next() * (x1 - x0 - 1.2), z0 + 0.6 + next() * (z1 - z0 - 1.2)];
      if (Math.hypot(x - 56, z + 82) > 6.6)
        this.kelp(of(garden), x, 3.95, z, 2, 0.35 + next() * 0.7, 0.25);
    }
    yield;
  }
}
