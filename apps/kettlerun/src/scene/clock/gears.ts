/** Cog wheels: their shape, and trains of them that mesh at the right speeds. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { type Kit, Model } from "../../look/kit";
import { knob, type P2, type Palette, TAU } from "./plan";

/** Pitch radius of `n` teeth: `m` is the module, as with real ones. */
export const pitch = (n: number, m: number): number => (n * m) / 2;

export interface Look {
  rim: MaterialId;
  hub: MaterialId;
  /** Spokes; none is a full disc. */
  spokes: number;
  /** Half the thickness. */
  half: number;
  /** Inner edge of the rim, as a share of the radius. */
  inner?: number;
  /** Curved like an S. */
  bent?: number;
  /** Half width of a spoke at its foot. */
  wide?: number;
  /** Of the spokes, in steps between two of them. */
  turn?: number;
}

const at = ([a, q]: P2, z: number): V3 => [Math.cos(a) * q, Math.sin(a) * q, z];

/** A wheel around the origin that looks along z; a tooth points to angle 0. */
export function gear(model: Model, n: number, m: number, look: Look): void {
  const { rim, hub, spokes, half, bent = 0 } = look;
  const r = pitch(n, m);
  const [tip, root] = [r + m * 0.92, r - m * 1.05];
  const inner = spokes > 0 ? (look.inner ?? 0.8) * r : 0;
  const metal = model.flat(rim);
  // Per tooth: up its flank, across its top, down, along the gap.
  const outline: P2[] = [];
  for (let k = 0; k < n; k++)
    for (const [t, q] of [
      [-0.27, root],
      [-0.2, r],
      [-0.1, tip],
      [0.1, tip],
      [0.2, r],
      [0.27, root],
    ] as const)
      outline.push([((k + t) / n) * TAU, q]);
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length]!;
    const [a, b]: [P2, P2] = [
      [p[0], inner],
      [q[0], inner],
    ];
    const mid = (p[0] + q[0]) / 2;
    const out: V3 = [Math.cos(mid), Math.sin(mid), 0];
    metal.face([at(a, half), at(p, half), at(q, half), at(b, half)], [0, 0, 1]);
    metal.face([at(a, -half), at(p, -half), at(q, -half), at(b, -half)], [0, 0, -1]);
    const cut = sub2(at(p, 0), at(q, 0));
    metal.face([at(p, half), at(q, half), at(q, -half), at(p, -half)], cut);
    if (inner > 0 && i % 3 === 0) {
      const c: P2 = [outline[(i + 3) % outline.length]![0], inner];
      metal.face([at(a, half), at(c, half), at(c, -half), at(a, -half)], [-out[0], -out[1], 0]);
    }
  });
  // A raised line around the rim, where it was turned.
  const line = (q: number, w: number): void =>
    knob(
      model,
      hub,
      [0, 0],
      [
        [half, q + w],
        [half + 0.05, q + w * 0.6],
        [half + 0.05, q - w * 0.6],
        [half, q - w],
      ],
      Math.min(72, n * 2),
    );
  if (r > 1) {
    const low = Math.max(inner, root * 0.5);
    line(root - (root - low) * 0.24, Math.min(0.06, r * 0.02));
    line(root - (root - low) * 0.76, Math.min(0.06, r * 0.02));
  }
  const boss = Math.min(r * 0.42, 0.22 + r * 0.13);
  const wide = look.wide ?? 0.075 * r;
  for (let k = 0; k < spokes; k++) {
    const a = ((k + 0.5 + (look.turn ?? 0)) / spokes) * TAU;
    const steps = bent ? 7 : 1;
    const rail = (t: number, side: number): V3 => {
      const q = boss * 0.7 + (inner + 0.04 - boss * 0.7) * t;
      const turn = a + bent * Math.sin(t * Math.PI) * 0.5 + (bent * t) / 2;
      const w = wide * (1 - 0.42 * Math.sin(Math.min(1, t * 1.1) * Math.PI * 0.8)) * side;
      return [
        Math.cos(turn) * q - Math.sin(turn) * w,
        Math.sin(turn) * q + Math.cos(turn) * w,
        half * 0.7,
      ];
    };
    const back = (p: V3): V3 => [p[0], p[1], -half * 0.7];
    for (let i = 0; i < steps; i++) {
      const [s, t] = [i / steps, (i + 1) / steps];
      const [p, q, u, v] = [rail(s, -1), rail(t, -1), rail(t, 1), rail(s, 1)];
      metal.face([p, q, u, v], [0, 0, 1]);
      metal.face([back(p), back(q), back(u), back(v)], [0, 0, -1]);
      metal.face([p, q, back(q), back(p)], [Math.sin(a), -Math.cos(a), 0]);
      metal.face([v, u, back(u), back(v)], [-Math.sin(a), Math.cos(a), 0]);
    }
  }
  knob(
    model,
    hub,
    [0, 0],
    [
      [-half - 0.08, 0],
      [-half - 0.08, boss],
      [half + 0.07, boss],
      [half + 0.12, boss * 0.86],
      [half + 0.12, boss * 0.55],
      [half + 0.2, boss * 0.5],
      [half + 0.22, 0],
    ],
  );
  // Screws around the hub: what shows that a round thing turns.
  if (r > 0.9)
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      knob(
        model,
        rim,
        [Math.cos(a) * boss * 0.7, Math.sin(a) * boss * 0.7],
        [
          [half + 0.1, boss * 0.12],
          [half + 0.16, boss * 0.1],
          [half + 0.17, 0],
        ],
        7,
      );
    }
}
/** Out of an outline that runs counter-clockwise. */
const sub2 = (p: V3, q: V3): V3 => [q[1] - p[1], p[0] - q[0], 0];

export interface Wheel {
  x: number;
  y: number;
  z: number;
  n: number;
  m: number;
  /** Angle at tick 0, and what a tick adds. */
  from: number;
  rate: number;
  slot: number;
}
/** Collects wheels of the same shape, so that they are one batch. */
export class Train {
  readonly wheels: Wheel[] = [];
  private readonly shapes = new Map<string, { model: () => Model; all: Wheel[] }>();
  constructor(private readonly p: Palette) {}

  add(
    x: number,
    y: number,
    z: number,
    n: number,
    m: number,
    from: number,
    rate: number,
    look: Partial<Look> = {},
  ): Wheel {
    const wheel: Wheel = { x, y, z, n, m, from, rate, slot: -1 };
    const r = pitch(n, m);
    const full: Look = {
      rim: this.p.brass,
      hub: this.p.gold,
      spokes: r < 0.75 ? 0 : r < 2 ? 5 : 6,
      half: 0.16,
      ...look,
    };
    const key = JSON.stringify([n, m, full]);
    const known = this.shapes.get(key);
    if (known) known.all.push(wheel);
    else
      this.shapes.set(key, {
        all: [wheel],
        model: () => {
          const model = new Model();
          gear(model, n, m, full);
          return model;
        },
      });
    this.wheels.push(wheel);
    return wheel;
  }
  /** One that `of` drives, in the direction `phi` from it: its teeth stand in the other's gaps. */
  mesh(of: Wheel, phi: number, n: number, look?: Partial<Look>): Wheel {
    const far = pitch(of.n, of.m) + pitch(n, of.m);
    const k = of.n / n;
    return this.add(
      of.x + Math.cos(phi) * far,
      of.y + Math.sin(phi) * far,
      of.z,
      n,
      of.m,
      phi + Math.PI - Math.PI / n + k * (phi - of.from),
      -k * of.rate,
      look,
    );
  }
  /** Another one on the same arbor. */
  on(of: Wheel, z: number, n: number, m: number, look?: Partial<Look>): Wheel {
    return this.add(of.x, of.y, z, n, m, of.from, of.rate, look);
  }
  build(kit: Kit): void {
    for (const { model, all } of this.shapes.values()) {
      const first = kit.mover(model(), all.length);
      all.forEach((w, i) => (w.slot = first + i));
    }
  }
  /** `seen`: units to both sides of `x` that may be in the picture at z 0. */
  turn(kit: Kit, tick: number, x: number, seen: number): void {
    for (const w of this.wheels) {
      if (Math.abs(w.x - x) > seen - w.z * 0.6 + pitch(w.n, w.m)) kit.hide(w.slot);
      else kit.put(w.slot, w.x, w.y, w.z, 0, 0, (w.from + w.rate * tick) % TAU);
    }
  }
}
