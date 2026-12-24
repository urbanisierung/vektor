/** Picture frames: a profile swept around the picture, with rows of beads and leaves set on it. */
import { isLean, type MaterialId } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import type { Kit, RoomKit } from "../look/kit";
import { local } from "../plan";
import type { FrameStyle } from "./catalogue";
import { basis, Instances } from "./instances";

/** Metres outwards from the picture's edge, and in front of the wall; from the outer edge inwards. */
type Profile = readonly (readonly [number, number])[];

const arc = (
  [x0, y0]: readonly [number, number],
  [x1, y1]: readonly [number, number],
  bulge: number,
  steps = 5,
): [number, number][] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const b = 4 * bulge * t * (1 - t);
    const l = Math.hypot(x1 - x0, y1 - y0) || 1;
    return [x0 + (x1 - x0) * t - ((y1 - y0) / l) * b, y0 + (y1 - y0) * t + ((x1 - x0) / l) * b];
  });

const ORNATE: Profile = [
  [0.165, 0],
  [0.165, 0.035],
  ...arc([0.165, 0.035], [0.128, 0.105], -0.012),
  [0.12, 0.108],
  ...arc([0.116, 0.1], [0.052, 0.05], 0.016, 7),
  [0.05, 0.056],
  ...arc([0.047, 0.056], [0.033, 0.056], -0.006, 4),
  [0.031, 0.046],
  [0.014, 0.034],
  [0.012, 0.038],
  [0.004, 0.036],
  [0, 0.018],
];
const SALON: Profile = [
  [0.105, 0],
  [0.105, 0.028],
  ...arc([0.105, 0.028], [0.082, 0.066], -0.01),
  [0.076, 0.066],
  ...arc([0.074, 0.06], [0.03, 0.034], 0.011, 6),
  [0.028, 0.04],
  ...arc([0.026, 0.04], [0.014, 0.04], -0.005, 4),
  [0.012, 0.03],
  [0, 0.018],
];
const reeds = (from: number, to: number, high: number, count: number): [number, number][] =>
  Array.from({ length: count }, (_, i) => {
    const w = (from - to) / count;
    return arc([from - i * w, high], [from - (i + 1) * w, high], -w * 0.32, 4);
  }).flat();
const REEDED: Profile = [
  [0.135, 0],
  [0.135, 0.05],
  ...reeds(0.132, 0.1, 0.052, 4),
  [0.098, 0.036],
  [0.05, 0.03],
  ...reeds(0.048, 0.024, 0.038, 4),
  [0.02, 0.026],
  [0, 0.018],
];
const PALE: Profile = [
  [0.085, 0],
  [0.085, 0.04],
  ...arc([0.085, 0.04], [0.07, 0.048], -0.004, 3),
  ...arc([0.066, 0.046], [0.016, 0.03], 0.005, 5),
  [0.013, 0.033],
  [0.005, 0.032],
  [0, 0.018],
];
const PROFILES = { ornate: ORNATE, salon: SALON, reeded: REEDED, pale: PALE } as const;

/** How far a frame reaches beyond its picture. */
export const reach = (style: FrameStyle): number => (style === "none" ? 0 : PROFILES[style][0]![0]);

function bead(): Mesher {
  const m = new Mesher();
  const rows = 2;
  m.grid(
    Array.from({ length: rows + 1 }, (_, r) => {
      const a = (r / rows) * (Math.PI / 2);
      return Array.from({ length: 6 }, (__, k): V3 => {
        const b = (k / 6) * Math.PI * 2;
        return [Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)];
      });
    }),
    true,
  );
  return m;
}

/** An acanthus leaf, 1 long along y, about 0.8 wide, that curls towards +z at its tip. */
function leaf(lean: boolean): Mesher {
  const m = new Mesher();
  const [long, wide] = lean ? [6, 4] : [9, 8];
  m.grid(
    Array.from({ length: long + 1 }, (_, i) => {
      const t = i / long;
      // Lobes along the edge.
      const w =
        (0.42 * Math.sin(Math.PI * (0.12 + 0.86 * t)) + 0.02) *
        (0.78 + 0.22 * Math.abs(Math.sin(t * 11)));
      return Array.from({ length: wide + 1 }, (__, k): V3 => {
        const s = (k / wide) * 2 - 1;
        const rib = 0.05 * Math.cos(s * Math.PI * 3) * (1 - t * 0.6);
        const lift = 0.1 + 0.16 * Math.sin(Math.PI * t) + 0.24 * t * t * t;
        return [s * w, t - 0.12 * Math.max(0, t - 0.75), lift * (1 - 0.75 * s * s) + rib];
      });
    }),
  );
  return m;
}

export class Frames {
  private readonly beads: Instances;
  private readonly leaves: Instances;
  /** On phones a bead is as long as two. */
  private readonly long: number;
  constructor(kit: Kit) {
    const lean = isLean(kit.engine.context.quality.tier);
    this.long = lean ? 2 : 1;
    this.beads = new Instances(kit, bead().build(80));
    this.leaves = new Instances(kit, leaf(lean).build(60));
  }

  /** Around a picture of `w` x `h` whose middle is `at`, on the wall, facing `yaw`. */
  add(r: RoomKit, at: V3, yaw: number, w: number, h: number, style: FrameStyle, scale = 0): void {
    if (style === "none") return;
    const { m } = r;
    const material: MaterialId = {
      ornate: m.gilt,
      salon: m.giltDark,
      reeded: m.gilt,
      pale: m.giltPale,
    }[style];
    const k = scale
      ? scale
      : style === "ornate"
        ? Math.min(1.9, Math.max(1, Math.sqrt(w * h) / 1.15))
        : 1;
    const put = (u: number, y: number, out: number): V3 => local(at, yaw, u, y, out);
    const profile = PROFILES[style].map(([a, o]) => [a * k, o * k] as const);
    const mesh = r.round(material);
    mesh.grid(
      profile.map(([a, o]) => {
        const [x, y] = [w / 2 + a, h / 2 + a];
        return [put(-x, -y, o), put(x, -y, o), put(x, y, o), put(-x, y, o)];
      }),
      true,
    );
    // Axes of the ornaments on each side: along it, outwards from the picture, off the wall.
    const direction = (u: number, y: number, out: number): V3 => {
      const p = local([0, 0, 0], yaw, u, y, out);
      return p;
    };
    const sides = [
      { along: [1, 0], away: [0, -1] },
      { along: [0, 1], away: [1, 0] },
      { along: [-1, 0], away: [0, 1] },
      { along: [0, -1], away: [-1, 0] },
    ] as const;
    const row = (
      which: Instances,
      a: number,
      out: number,
      step: number,
      size: readonly [number, number, number],
      tilt = 0,
    ): void => {
      for (const { along, away } of sides) {
        const length = Math.abs(along[0]) > 0 ? w + 2 * a : h + 2 * a;
        const long = which === this.beads ? this.long : 1;
        const n = Math.max(2, Math.round(length / (step * long)));
        const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
        for (let i = 0; i < n; i++) {
          const t = ((i + 0.5) / n - 0.5) * length;
          const [bu, by] = [away[0] * (w / 2 + a), away[1] * (h / 2 + a)];
          const p = put(bu + along[0] * t, by + along[1] * t, out);
          // Mirrored axes would turn the ornaments inside out.
          const x = direction(-along[0] * size[0] * long, -along[1] * size[0] * long, 0);
          const y = direction(away[0] * c * size[1], away[1] * c * size[1], s * size[1]);
          const z = direction(-away[0] * s * size[2], -away[1] * s * size[2], c * size[2]);
          which.add(material, r.room, basis(x, y, z, p));
        }
      }
    };
    if (style === "ornate") {
      row(this.beads, 0.0395 * k, 0.057 * k, 0.0155 * k, [0.0066 * k, 0.0066 * k, 0.0066 * k]);
      row(this.leaves, 0.054 * k, 0.045 * k, 0.05 * k, [0.054 * k, 0.062 * k, 0.05 * k], 0.62);
      row(this.beads, 0.1255 * k, 0.107 * k, 0.03 * k, [0.013 * k, 0.006 * k, 0.006 * k]);
      // Large leaves over the mitres.
      for (const [u, y] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const) {
        const q = Math.SQRT1_2;
        const size = 0.135 * k;
        const tilt = 0.42;
        const p = put(u * (w / 2 + 0.04 * k), y * (h / 2 + 0.04 * k), 0.05 * k);
        const away: V3 = direction(
          u * q * Math.cos(tilt) * size,
          y * q * Math.cos(tilt) * size,
          Math.sin(tilt) * size,
        );
        const side: V3 = direction(y * q * size * 0.9, -u * q * size * 0.9, 0);
        const up: V3 = direction(
          -u * q * Math.sin(tilt) * size,
          -y * q * Math.sin(tilt) * size,
          Math.cos(tilt) * size,
        );
        this.leaves.add(material, r.room, basis(side, away, up, p));
        for (const s of [-1, 1]) {
          const turn = s * 0.75;
          const [c2, s2] = [Math.cos(turn), Math.sin(turn)];
          const [au, ay] = [q * (u * c2 - y * s2), q * (y * c2 + u * s2)];
          const small = size * 0.78;
          this.leaves.add(
            material,
            r.room,
            basis(
              direction(ay * small * 0.8, -au * small * 0.8, 0),
              direction(au * 0.92 * small, ay * 0.92 * small, 0.39 * small),
              direction(-au * 0.39 * small, -ay * 0.39 * small, 0.92 * small),
              p,
            ),
          );
        }
      }
    } else if (style === "salon") {
      row(this.beads, 0.02 * k, 0.041 * k, 0.014, [0.0055, 0.0055, 0.0055]);
      row(this.leaves, 0.03, 0.03, 0.036, [0.038, 0.044, 0.03], 0.55);
    }
  }

  flush(): void {
    this.beads.flush();
    this.leaves.flush();
  }
}
