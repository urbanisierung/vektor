/** Small buildings of the islands. */
import type { MaterialId } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import { ball, turned } from "../look/forms";
import { Model } from "../look/kit";
import type { Stock } from "./stock";

/** A model whose flat parts can be moved, too. */
class Part extends Model {
  readonly plain = new Map<MaterialId, Mesher>();
  override flat(material: MaterialId): Mesher {
    let m = this.plain.get(material);
    if (!m) this.plain.set(material, (m = new Mesher()));
    return m;
  }
}
/** Puts what `make` builds around the origin to its place. */
export function placed(m: Model, at: V3, yaw: number, make: (part: Model) => void): void {
  const part = new Part();
  make(part);
  for (const [material, { round }] of part.parts)
    if (round.triangles) m.round(material).append(round, { at, yaw });
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  for (const [material, { corners }] of part.plain) {
    const to = m.flat(material);
    const p = (i: number): V3 => {
      const [x, y, z] = [corners[i]!, corners[i + 1]!, corners[i + 2]!];
      return [c * x + s * z + at[0], y + at[1], c * z - s * x + at[2]];
    };
    for (let i = 0; i < corners.length; i += 9) to.tri(p(i), p(i + 3), p(i + 6));
  }
}

/** A window that faces +z: frame, cross and warm glass. */
export function pane(m: Model, s: Stock, [x, y, z]: V3, w: number, h: number): void {
  m.flat(s.window).box([x, y, z], [w, h, 0.012]);
  const wood = m.flat(s.wood);
  for (const k of [-1, 1]) {
    wood.box([x + k * w, y, z + 0.01], [0.025, h + 0.025, 0.03], 0.008);
    wood.box([x, y + k * h, z + 0.01], [w + 0.05, 0.025, 0.035], 0.008);
  }
  wood.box([x, y, z + 0.012], [0.013, h, 0.015]);
  wood.box([x, y, z + 0.012], [w, 0.013, 0.015]);
}

export interface House {
  w: number;
  h: number;
  d: number;
  wall: MaterialId;
  roof: MaterialId;
  /** Height of the gable. */
  peak: number;
  chimney?: boolean;
  door?: boolean;
}
/** A house with its front to +z and its ridge along x. Rows of tiles, beams, a door. */
export function house(m: Model, s: Stock, at: V3, yaw: number, o: House): void {
  placed(m, at, yaw, (p) => {
    const { w, h, d, peak } = o;
    const wall = p.flat(o.wall);
    wall.box([0, h / 2, 0], [w, h / 2, d], 0.02);
    for (const k of [-1, 1])
      wall.prism(
        [
          [-d, 0],
          [d, 0],
          [0, peak],
        ],
        [k * (w - 0.05), h, 0],
        [0, 0, 1],
        [0, 1, 0],
        0.05,
      );
    const roof = p.flat(o.roof);
    const slope = Math.hypot(d + 0.14, peak * (1 + 0.14 / d));
    const rows = Math.max(4, Math.round(slope / 0.17));
    const across = Math.max(4, Math.round((2 * w + 0.24) / 0.17));
    for (const side of [-1, 1])
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < across; c++) {
          const t = (r + 0.5) / rows;
          const y = h + peak - peak * (1 + 0.14 / d) * t + 0.045;
          const z = side * (d + 0.14) * t;
          const x = -w - 0.12 + ((c + 0.5) / across) * (2 * w + 0.24);
          const wob = 0.012 * Math.sin(r * 5.1 + c * 3.7 + side);
          const n = Math.hypot(peak, d);
          roof.prism(
            [
              [-(w + 0.12) / across + 0.006, -0.105],
              [(w + 0.12) / across - 0.006, -0.105],
              [(w + 0.12) / across - 0.006, 0.105],
              [-(w + 0.12) / across + 0.006, 0.105],
            ],
            [x, y + wob, z],
            [side, 0, 0],
            // Up the slope, tipped a little so that the rows overlap.
            unit([0, peak / n - 0.02, (-side * d) / n - side * 0.12]),
            0.017,
          );
        }
    p.round(o.roof).pipe(
      [
        [-w - 0.13, h + peak + 0.07, 0],
        [w + 0.13, h + peak + 0.07, 0],
      ],
      0.055,
      8,
    );
    const beam = p.flat(s.dark);
    for (const x of [-1, 1]) beam.box([x * w, h / 2, d], [0.04, h / 2, 0.035], 0.01);
    beam.box([0, h, d], [w + 0.03, 0.035, 0.04], 0.01);
    if (o.door !== false) {
      p.flat(s.blue).box(
        [-w * 0.42, 0.29 * h * 1.05, d + 0.015],
        [w * 0.24, h * 0.31, 0.025],
        0.01,
      );
      ball(p.round(s.brassPlain), [-w * 0.27, h * 0.3, d + 0.055], [0.022, 0.022, 0.022], 8);
      p.flat(s.rock).box([-w * 0.42, 0.02, d + 0.12], [w * 0.32, 0.04, 0.12], 0.015);
      pane(p, s, [w * 0.42, h * 0.55, d + 0.012], w * 0.24, h * 0.18);
    } else pane(p, s, [0, h * 0.55, d + 0.012], w * 0.4, h * 0.2);
    if (o.chimney) {
      p.flat(s.rock).box([w * 0.5, h + peak * 0.9, -d * 0.35], [0.1, 0.32, 0.1], 0.02);
      turned(
        p.round(s.tile),
        [w * 0.5, h + peak * 0.9 + 0.3, -d * 0.35],
        [
          [0, 0.07],
          [0.16, 0.055],
          [0.18, 0.075],
          [0.2, 0.05],
          [0.1, 0.04],
        ],
        12,
      );
    }
  });
}
const unit = (v: V3): V3 => {
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** A lantern on a hook: `at` is where it hangs. */
export function lantern(m: Model, s: Stock, [x, y, z]: V3, size = 1): void {
  const k = size;
  m.round(s.brassPlain).pipe(
    [
      [x, y, z],
      [x, y - 0.1 * k, z],
    ],
    0.012 * k,
    6,
  );
  turned(
    m.round(s.brassPlain),
    [x, y - 0.42 * k, z],
    [
      [0, 0],
      [0, 0.1 * k],
      [0.03 * k, 0.1 * k],
      [0.03 * k, 0],
    ],
    12,
  );
  turned(
    m.round(s.brassPlain),
    [x, y - 0.18 * k, z],
    [
      [0, 0],
      [0, 0.12 * k],
      [0.03 * k, 0.11 * k],
      [0.1 * k, 0.02 * k],
      [0.1 * k, 0],
    ],
    12,
  );
  ball(m.round(s.flame), [x, y - 0.28 * k, z], [0.055 * k, 0.085 * k, 0.055 * k], 12);
}
