/** A feather palm: a slim ringed trunk and a crown of fronds that arch and hang. Of plain colours, so it needs no texture and no picture for afar. */
import type { MeshData } from "@vektor/engine";
import type { Level } from "@vektor/plants";
import { dice } from "../venue/plan";

type V3 = readonly [number, number, number];

interface Form {
  /** Metres of a full grown one, from the ground to where the fronds begin. */
  high: number;
  /** Of the trunk: radius of its foot and of its shaft. */
  foot: number;
  shaft: number;
  /** Metres that stubs of old leaves stand out of it. */
  stubs: number;
  /** Times the length of the fronds. */
  long: number;
  /** Times how far they rise and how far they hang. */
  rise: number;
  drop: number;
}
const FEATHER: Form = {
  high: 9.5,
  foot: 0.33,
  shaft: 0.17,
  stubs: 0.012,
  long: 1,
  rise: 1,
  drop: 1,
};
/** Shorter and fuller, in rows: its trunk is a brown brush of stubs, its crown a dark star. */
const OIL: Form = {
  high: 5.6,
  foot: 0.5,
  shaft: 0.36,
  stubs: 0.1,
  long: 1.62,
  rise: 1.45,
  drop: 1.05,
};

class Sheet {
  private readonly vertices: number[] = [];
  private readonly indices: number[] = [];
  point(p: V3, n: V3): number {
    this.vertices.push(...p, ...n, 0, 0);
    return this.vertices.length / 8 - 1;
  }
  triangle(a: number, b: number, c: number): void {
    this.indices.push(a, b, c);
  }
  build(): MeshData {
    return { vertices: new Float32Array(this.vertices), indices: new Uint32Array(this.indices) };
  }
}

function trunk(sides: number, rings: number, lean: number, form = FEATHER): MeshData {
  const out = new Sheet();
  const { high, foot, shaft, stubs } = form;
  for (let k = 0; k <= rings; k++) {
    const t = k / rings;
    // A thick foot, slim above, a little green neck under the crown.
    const r = shaft + (foot - shaft) * (1 - t) ** 5 + (k % 2 ? stubs : 0) + (t > 0.93 ? 0.03 : 0);
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      out.point([lean * t * t + c * r, t * high, s * r], [c, 0, s]);
      if (k < rings && i < sides) {
        const p = k * (sides + 1) + i;
        out.triangle(p, p + sides + 1, p + 1);
        out.triangle(p + 1, p + sides + 1, p + sides + 2);
      }
    }
  }
  return out.build();
}

/** Metres of the leaves to one side, along a frond. */
const wide = (t: number): number => 0.78 * Math.sin(Math.PI * (0.12 + 0.86 * t)) ** 0.7;

/** `leaflets` to each side of a frond; without them it is a ribbon. */
function crown(
  shape: number,
  fronds: number,
  leaflets: number,
  lean: number,
  form = FEATHER,
): MeshData {
  const roll = dice(shape * 41 + 3);
  const out = new Sheet();
  for (let f = 0; f < fronds; f++) {
    const a = f * 2.39996 + roll() * 0.4;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    // The young ones stand, the old ones hang.
    const age = (f + 0.5) / fronds;
    const rise = (1.75 - 2.1 * age + roll() * 0.3) * form.rise;
    const reach = (2.5 + 0.7 * Math.sin(age * Math.PI) + roll() * 0.4) * form.long;
    const drop = (1.5 + 1.5 * age) * form.drop;
    const at = (t: number, across = 0, down = 0): V3 => [
      lean + c * reach * t - s * across,
      form.high + 0.1 + rise * t * (1.6 - 0.6 * t) - drop * t * t * t - down,
      s * reach * t + c * across,
    ];
    // Light as if the crown were a ball, with the frond's own side in it.
    const normal = (side: number): V3 => {
      const n: V3 = [c * 0.45 - s * side * 0.45, 0.8 - 0.5 * age, s * 0.45 + c * side * 0.45];
      const long = Math.hypot(...n);
      return [n[0] / long, n[1] / long, n[2] / long];
    };
    for (const side of [-1, 1]) {
      const n = normal(side);
      if (!leaflets) {
        const parts = 3;
        const row = Array.from({ length: parts + 1 }, (_, k) => {
          const t = k / parts;
          const w = wide(t) * 0.62 * form.long;
          return [out.point(at(t), n), out.point(at(t, side * w, w * 0.45), n)] as const;
        });
        for (let k = 0; k < parts; k++) {
          out.triangle(row[k]![0], row[k]![1], row[k + 1]![0]);
          out.triangle(row[k]![1], row[k + 1]![1], row[k + 1]![0]);
        }
        continue;
      }
      for (let k = 0; k < leaflets; k++) {
        const t = 0.08 + (0.9 * k) / leaflets;
        const w = wide(t) * (0.85 + 0.3 * roll()) * form.long;
        // A blade from the rib outwards and forwards, its tip hangs.
        const p = out.point(at(t), n);
        const q = out.point(at(Math.min(1, t + 0.78 / leaflets)), n);
        out.triangle(p, out.point(at(Math.min(1.06, t + 0.17), side * w, w * 0.5), n), q);
      }
    }
  }
  return out.build();
}

/** From close by to far away. */
export function growPalm(shape: number): readonly Level[] {
  const lean = (shape - 0.5) * 0.9;
  return [
    { wood: trunk(9, 16, lean), leaves: crown(shape, 22, 20, lean) },
    { wood: trunk(5, 4, lean), leaves: crown(shape, 16, 7, lean) },
    { wood: trunk(3, 1, lean), leaves: crown(shape, 11, 0, lean) },
  ];
}

export function growOilPalm(shape: number): readonly Level[] {
  const lean = (shape - 0.5) * 0.3;
  const grown = (sides: number, rings: number, fronds: number, leaflets: number): Level => ({
    wood: trunk(sides, rings, lean, OIL),
    leaves: crown(shape + 7, fronds, leaflets, lean, OIL),
  });
  return [grown(9, 22, 34, 19), grown(5, 8, 24, 7), grown(3, 1, 14, 0)];
}

/** Metres between two rows of a plantation and between two palms in a row; `GROVE` in crates/formula/tool/country.py plants by the same. */
export const ROW = 7.8;
export const APART = 9;
/** Four rows of four: a piece that goes on without a seam at its neighbours. Only its picture is ever drawn. */
export function growGrove(): Level {
  const gathered = { wood: new Sheet(), leaves: new Sheet() };
  const roll = dice(77);
  for (let i = 0; i < 16; i++) {
    const row = i >> 2;
    const x = ((i % 4) - 1.75 + (row % 2) * 0.5) * APART + (roll() - 0.5) * 1.1;
    const z = (row - 1.5) * ROW + (roll() - 0.5) * 1.1;
    const size = 0.88 + roll() * 0.24;
    const palm = {
      wood: trunk(4, 1, 0, OIL),
      leaves: crown(i + 20, 18, 0, 0, OIL),
    };
    for (const part of ["wood", "leaves"] as const) {
      const { vertices: v, indices } = palm[part];
      const out = gathered[part];
      const ids: number[] = [];
      for (let k = 0; k < v.length; k += 8)
        ids.push(
          out.point(
            [v[k]! * size + x, v[k + 1]! * size, v[k + 2]! * size + z],
            [v[k + 3]!, v[k + 4]!, v[k + 5]!],
          ),
        );
      for (let k = 0; k < indices.length; k += 3)
        out.triangle(ids[indices[k]!]!, ids[indices[k + 1]!]!, ids[indices[k + 2]!]!);
    }
  }
  return { wood: gathered.wood.build(), leaves: gathered.leaves.build() };
}
