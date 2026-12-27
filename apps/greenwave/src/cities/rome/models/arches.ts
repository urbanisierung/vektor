/** Roman arches in walls, and what stands of them on its own: Constantine's arch, Maxentius' vaults, the Severan arches on the Palatine. */
import type { Kit, Level, Model } from "@vektor/hudson/landmarks/model";
import { type P2, rect, type V3 } from "@vektor/shell/shape";
import { columns, group } from "../../paris/models/parts";

type StuffName = Parameters<Kit["near"]>[0];

/** A straight piece of wall: `x` along it, `y` up, `d` outwards. */
export interface Frame {
  at(x: number, y: number, d?: number): V3;
  /** Along the wall and out of it. */
  u: V3;
  n: V3;
  long: number;
}
/** From `a` to `b` (x, z), seen from outside: `n` is to the right of the way from a to b, seen from above with z down the page. */
export function frame(a: P2, b: P2): Frame {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const u: V3 = [(b[0] - a[0]) / long, 0, (b[1] - a[1]) / long];
  const n: V3 = [u[2], 0, -u[0]];
  return {
    long,
    u,
    n,
    at: (x, y, d = 0) => [a[0] + u[0] * x + n[0] * d, y, a[1] + u[2] * x + n[2] * d],
  };
}
const neg = ([x, y, z]: V3): V3 => [-x, -y, -z];

/** A flat four-cornered piece in a wall's plane, `d` out of it, facing out (or in with `back`). */
export function panel(
  kit: Kit,
  stuff: StuffName,
  f: Frame,
  [x0, x1]: P2,
  [y0, y1]: P2,
  d = 0,
  level: Level = "near",
  back = false,
): void {
  kit[level](stuff).facing(
    [f.at(x0, y0, d), f.at(x1, y0, d), f.at(x1, y1, d), f.at(x0, y1, d)],
    back ? neg(f.n) : f.n,
  );
}

export interface Arcade {
  /** The wall's piece along the frame. */
  x: P2;
  y: P2;
  /** Middle, width, foot and top of the round arch. */
  arch: [middle: number, wide: number, foot: number, top: number];
  depth: number;
  wall: StuffName;
  /** Inner faces of the opening's sides, the underside of the arch, the wall seen from behind. */
  jamb?: StuffName;
  soffit?: StuffName;
  back?: StuffName;
  steps?: number;
  level?: Level;
}

/** One bay of a wall with a round arch through it. */
export function archWall(kit: Kit, f: Frame, a: Arcade): void {
  const { x, y, depth, wall, steps = 8, level = "near" } = a;
  const [mid, wide, foot, top] = a.arch;
  const r = wide / 2;
  const spring = top - r;
  const [l, h] = [mid - r, mid + r];
  const curve = Array.from({ length: steps + 1 }, (_, i): P2 => {
    const t = Math.PI * (1 - i / steps);
    return [mid + Math.cos(t) * r, spring + Math.sin(t) * r];
  });
  const face = (stuff: StuffName, d: number, back: boolean): void => {
    panel(kit, stuff, f, [x[0], l], y, d, level, back);
    panel(kit, stuff, f, [h, x[1]], y, d, level, back);
    if (foot > y[0]) panel(kit, stuff, f, [l, h], [y[0], foot], d, level, back);
    const out = back ? neg(f.n) : f.n;
    for (let i = 0; i < steps; i++) {
      const [p, q] = [curve[i]!, curve[i + 1]!];
      kit[level](stuff).facing(
        [f.at(p[0], p[1], d), f.at(q[0], q[1], d), f.at(q[0], y[1], d), f.at(p[0], y[1], d)],
        out,
      );
    }
  };
  face(wall, 0, false);
  if (a.back) face(a.back, -depth, true);
  if (depth <= 0) return;
  const jamb = kit[level](a.jamb ?? wall);
  for (const [at, out] of [
    [l, f.u],
    [h, neg(f.u)],
  ] as const)
    jamb.facing(
      [f.at(at, foot, 0), f.at(at, foot, -depth), f.at(at, spring, -depth), f.at(at, spring, 0)],
      out,
    );
  if (foot > y[0])
    jamb.facing(
      [f.at(l, foot, 0), f.at(h, foot, 0), f.at(h, foot, -depth), f.at(l, foot, -depth)],
      [0, 1, 0],
    );
  const soffit = kit[level](a.soffit ?? a.jamb ?? wall);
  for (let i = 0; i < steps; i++) {
    const [p, q] = [curve[i]!, curve[i + 1]!];
    const to = f.at(mid, spring);
    const from = f.at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    soffit.facing(
      [
        f.at(p[0], p[1], 0),
        f.at(q[0], q[1], 0),
        f.at(q[0], q[1], -depth),
        f.at(p[0], p[1], -depth),
      ],
      [to[0] - from[0], to[1] - from[1], to[2] - from[2]],
    );
  }
}

/** A half-round filled with one stuff, its flat foot from x - w/2 to x + w/2 at `spring`, down to `foot`. */
export function archFill(
  kit: Kit,
  stuff: StuffName,
  f: Frame,
  [mid, wide, foot, top]: [number, number, number, number],
  d: number,
  steps = 8,
  level: Level = "near",
): void {
  const r = wide / 2;
  const points = [f.at(mid - r, foot, d), f.at(mid + r, foot, d)];
  for (let i = 0; i <= steps; i++) {
    const t = (Math.PI * i) / steps;
    points.push(f.at(mid + Math.cos(t) * r, top - r + Math.sin(t) * r, d));
  }
  kit[level](stuff).facing(points, f.n);
}

/** A projecting band along a wall: front, top and underside. */
export function cornice(
  kit: Kit,
  stuff: StuffName,
  f: Frame,
  [x0, x1]: P2,
  [y0, y1]: P2,
  out: number,
  level: Level = "near",
): void {
  panel(kit, stuff, f, [x0, x1], [y0, y1], out, level);
  const s = kit[level](stuff);
  s.facing([f.at(x0, y1, 0), f.at(x1, y1, 0), f.at(x1, y1, out), f.at(x0, y1, out)], [0, 1, 0]);
  s.facing([f.at(x0, y0, 0), f.at(x1, y0, 0), f.at(x1, y0, out), f.at(x0, y0, out)], [0, -1, 0]);
}

// ---------------------------------------------------------------- Constantine

const constantine: Model = {
  id: "arch-constantine",
  marks: [2],
  at: [884.1, 20.6, 692.7],
  bearing: 12.6,
  far: 1100,
  build(kit) {
    const [WIDE, DEEP] = [25.7, 7.4];
    // Three passages: the middle 6.5 wide and 11.5 high, the sides 3.4 and 7.4.
    const openings = [
      { x: [-12.85, -5.2], a: [-7.9, 3.4, 0, 7.4] },
      { x: [-5.2, 5.2], a: [0, 6.6, 0, 11.6] },
      { x: [5.2, 12.85], a: [7.9, 3.4, 0, 7.4] },
    ] as const;
    for (const side of [-1, 1]) {
      // Both long fronts; the frame's normal looks to side * -z.
      const f =
        side < 0
          ? frame([-WIDE / 2, -DEEP / 2], [WIDE / 2, -DEEP / 2])
          : frame([WIDE / 2, DEEP / 2], [-WIDE / 2, DEEP / 2]);
      for (const o of openings)
        archWall(kit, f, {
          x: [o.x[0] + WIDE / 2, o.x[1] + WIDE / 2],
          y: [0, 14.6],
          arch: [o.a[0] + WIDE / 2, o.a[1], 0, o.a[3]],
          depth: DEEP / 2,
          wall: "floodStoneMid",
          jamb: "floodStoneDim",
          soffit: "archGlow",
          steps: 10,
        });
      // Four free columns on pedestals before the piers, a statue over each, the entablature.
      for (const x of [-11.6, -4.95, 4.95, 11.6]) {
        const at = x + WIDE / 2;
        cornice(kit, "floodStone", f, [at - 0.9, at + 0.9], [0, 2.9], 1.5);
        columns(kit, [f.at(at, 2.9, 0.95)], 8.6, 0.48, "floodCream", 10);
        cornice(kit, "floodStone", f, [at - 0.85, at + 0.85], [11.5, 13.1], 1.5);
        group(kit, f.at(at, 14.6, 0.8), [1.2, 3.2, 0.8], 1, "floodCream");
        panel(kit, "floodStoneDim", f, [at - 0.55, at + 0.55], [14.8, 18], 0.02);
      }
      cornice(kit, "floodCream", f, [0, WIDE], [12.3, 13], 0.45);
      cornice(kit, "floodCream", f, [-0.3, WIDE + 0.3], [14, 14.7], 0.7);
      panel(kit, "floodStone", f, [0, WIDE], [13, 14], 0.05);
      // Two roundels over each side passage, in dim frames; long reliefs below them.
      for (const x of [-7.9, 7.9]) {
        for (const dx of [-1.25, 1.25]) {
          const c = x + WIDE / 2 + dx;
          const disc = (r: number): V3[] =>
            Array.from({ length: 12 }, (_, k): V3 =>
              f.at(
                c + Math.cos((k / 12) * 6.283) * r,
                10.6 + Math.sin((k / 12) * 6.283) * r,
                r > 1.05 ? 0.04 : 0.1,
              ),
            );
          kit.near("floodStoneDim").facing(disc(1.15), f.n);
          kit.near("floodCream").facing(disc(0.9), f.n);
        }
        cornice(kit, "floodStone", f, [x + WIDE / 2 - 2.4, x + WIDE / 2 + 2.4], [8.4, 9.2], 0.12);
      }
      // The attic: wall, the inscription in the middle, panels at the sides.
      panel(kit, "floodStoneMid", f, [0, WIDE], [14.6, 20.4]);
      panel(kit, "floodStoneDim", f, [WIDE / 2 - 4.6, WIDE / 2 + 4.6], [15.3, 19.3], 0.05);
      panel(kit, "floodCream", f, [WIDE / 2 - 4.2, WIDE / 2 + 4.2], [15.7, 18.9], 0.1);
      for (let k = 0; k < 4; k++)
        panel(
          kit,
          "floodStoneDim",
          f,
          [WIDE / 2 - 3.6, WIDE / 2 + 3.6 - (k % 2) * 0.9],
          [16.2 + k * 0.66, 16.45 + k * 0.66],
          0.13,
        );
      for (const x of [-8.3, 8.3]) {
        panel(kit, "floodCream", f, [x + WIDE / 2 - 2, x + WIDE / 2 + 2], [15.8, 18.6], 0.08);
        group(kit, f.at(x + WIDE / 2, 15.9, 0.15), [3, 2.3, 0.2], 4, "floodStone");
      }
      cornice(kit, "floodCream", f, [-0.3, WIDE + 0.3], [20.4, 21], 0.55);
    }
    // The ends.
    for (const [a, b] of [
      [
        [WIDE / 2, -DEEP / 2],
        [WIDE / 2, DEEP / 2],
      ],
      [
        [-WIDE / 2, DEEP / 2],
        [-WIDE / 2, -DEEP / 2],
      ],
    ] as const) {
      const f = frame(a, b);
      panel(kit, "floodStoneMid", f, [0, DEEP], [0, 20.4]);
      cornice(kit, "floodCream", f, [0, DEEP], [14, 14.7], 0.7);
      cornice(kit, "floodCream", f, [0, DEEP], [20.4, 21], 0.55);
      panel(kit, "floodCream", f, [1.4, DEEP - 1.4], [9.5, 12], 0.06);
      panel(kit, "floodStoneDim", f, [1.4, DEEP - 1.4], [16, 19], 0.06);
    }
    kit.near("floodStoneDim").flat(rect(0, 0, WIDE, DEEP), 21);
    kit.far("floodStoneMid").box([0, 10.5, 0], [WIDE, 21, DEEP]);
    for (const [x, w, h] of [
      [0, 6.6, 11],
      [-7.9, 3.4, 7],
      [7.9, 3.4, 7],
    ] as const)
      for (const z of [-1, 1]) kit.far("archGlow").box([x, h / 2, (z * DEEP) / 2], [w, h, 0.2]);
  },
};

// ---------------------------------------------------------------- Maxentius

/** The north aisle: three barrel vaults of brick, open to the south-south-west (+z here). */
const maxentius: Model = {
  id: "maxentius",
  marks: [3],
  at: [699.5, 20.6, 447],
  bearing: 22,
  far: 1200,
  build(kit) {
    const [BAY, SPAN, DEPTH, HIGH] = [27, 21, 17, 24.5];
    const [SPRING, R] = [12, SPAN / 2];
    const near = -DEPTH / 2;
    const out = DEPTH / 2;
    for (let k = -1; k <= 1; k++) {
      const cx = k * BAY;
      // The open front.
      const front = frame([cx + BAY / 2, out], [cx - BAY / 2, out]);
      archWall(kit, front, {
        x: [0, BAY],
        y: [0, HIGH],
        arch: [BAY / 2, SPAN, 0, SPRING + R],
        depth: 1.4,
        wall: "floodBrick",
        jamb: "floodBrickDim",
        soffit: "floodOchre",
        steps: 14,
      });
      // The vault behind it: barrel with rows of coffers.
      const vault = (z: number, r: number, i: number): V3 => {
        const a = (Math.PI * i) / 14;
        return [cx - Math.cos(a) * r, SPRING + Math.sin(a) * r, z];
      };
      for (let i = 0; i < 14; i++)
        for (let j = 0; j < 4; j++) {
          const [z0, z1] = [near + 1 + j * 3.9, near + 1 + (j + 1) * 3.9];
          const down = (q: V3): V3 => [cx - q[0], SPRING - q[1], 0];
          const whole = [
            vault(z0, R, i),
            vault(z0, R, i + 1),
            vault(z1, R, i + 1),
            vault(z1, R, i),
          ];
          kit.near(i < 2 || i > 11 ? "floodOchre" : "floodOchreDim").facing(whole, down(whole[0]!));
          if (i > 0 && i < 13) {
            const sunk = [
              vault(z0 + 0.8, R - 0.06, i + 0.2),
              vault(z0 + 0.8, R - 0.06, i + 0.8),
              vault(z1 - 0.8, R - 0.06, i + 0.8),
              vault(z1 - 0.8, R - 0.06, i + 0.2),
            ];
            kit.near("floodBrickDim").facing(sunk, down(sunk[0]!));
          }
        }
      // The back wall inside: two rows of three windows.
      const inside = frame([cx + R, near + 1], [cx - R, near + 1]);
      const half: V3[] = [inside.at(0, 0), inside.at(SPAN, 0)];
      for (let i = 0; i <= 14; i++) {
        const a = (Math.PI * i) / 14;
        half.push(inside.at(R + Math.cos(a) * R, SPRING + Math.sin(a) * R));
      }
      kit.near("floodOchreDim").facing(half, inside.n);
      for (const y of [1.5, 8.5])
        for (const x of [-6, 0, 6])
          archFill(kit, "archGlow", inside, [R + x, 3, y, y + 4.6], 0.1, 6);
      // The back, towards the road: brick with arched windows.
      const back = frame([cx - BAY / 2, near], [cx + BAY / 2, near]);
      panel(kit, "floodBrickDim", back, [0, BAY], [0, HIGH - 1.5], 0, "near");
      for (const [y, h] of [
        [3, 5.4],
        [11, 5.4],
      ] as const)
        for (const x of [-6.2, 0, 6.2]) {
          archFill(kit, "floodBrick", back, [BAY / 2 + x, 4.2, y - 0.6, y + h + 0.7], 0.08, 6);
          archFill(kit, "warmWindow", back, [BAY / 2 + x, 2.8, y, y + h], 0.14, 6);
        }
      cornice(kit, "floodBrick", back, [0, BAY], [HIGH - 1.5, HIGH - 0.6], 0.6);
      cornice(kit, "floodBrick", front, [0, BAY], [HIGH - 0.8, HIGH], 0.6);
      // Great piers with their broken tops between the bays.
      for (const x of [cx - BAY / 2, cx + BAY / 2]) {
        kit.near("floodBrick").box([x, 9, out + 0.8], [4.4, 18, 1.8]);
        kit.near("floodCream").box([x, SPRING + 0.4, out + 1], [5.2, 0.9, 2.4]);
        kit
          .near("floodBrickDim")
          .box(
            [x, (HIGH + 1.6) / 2, near + 0.6],
            [2.2, HIGH + (x === cx - BAY / 2 ? 1.8 : 0.4), 1.6],
          );
      }
      // What is left of the top: ragged.
      for (let i = 0; i < 6; i++)
        kit
          .near("floodBrickDim")
          .box(
            [
              cx - BAY / 2 + (i + 0.5) * (BAY / 6),
              HIGH + 0.3 + ((i * 7 + k * 5 + 9) % 4) * 0.35,
              0,
            ],
            [BAY / 6, 0.8 + ((i * 7 + k * 5 + 9) % 4) * 0.7, DEPTH],
            false,
          );
      kit.far("floodBrickDim").box([cx, HIGH / 2, -2], [BAY, HIGH, DEPTH - 4]);
      kit.far("floodOchre").box([cx, 9, out - 2], [SPAN, 18, 0.4]);
      kit.far("floodBrick").box([cx - BAY / 2, HIGH / 2, out], [5, HIGH, 2]);
    }
    // The two ends, each with the profile of an arch.
    for (const [x, dir] of [
      [-1.5 * BAY, -1],
      [1.5 * BAY, 1],
    ] as const) {
      const f = dir > 0 ? frame([x, near], [x, out]) : frame([x, out], [x, near]);
      archWall(kit, f, {
        x: [0, DEPTH],
        y: [0, HIGH],
        arch: [DEPTH / 2, 9, 0, 14],
        depth: 0.8,
        wall: "floodBrick",
        jamb: "floodBrickDim",
        soffit: "archGlow",
      });
      panel(kit, "floodOchreDim", f, [DEPTH / 2 - 4.5, DEPTH / 2 + 4.5], [0, 14], -0.8);
      cornice(kit, "floodCream", f, [0, DEPTH], [HIGH - 0.8, HIGH], 0.4);
    }
  },
};

// ---------------------------------------------------------------- Palatine

/** The arches of the Severan palace at the hill's corner, over the Circus Maximus; the front looks south-west. */
const palatine: Model = {
  id: "palatine-severan",
  at: [562, 18, 1024],
  bearing: 213,
  far: 900,
  build(kit) {
    const BAY = 10;
    const tiers = [
      { y: [-2, 10], arch: [6.8, 0, 8.6], wall: "floodBrick" },
      { y: [10, 18.5], arch: [6, 10.6, 17], wall: "floodBrick" },
      { y: [18.5, 26], arch: [4.6, 19.4, 24.4], wall: "floodBrickDim" },
    ] as const;
    for (let i = 0; i < 14; i++) {
      // Ruined: the top tier only in the middle and here and there, the ends lower.
      const high = i < 2 || i > 11 ? 1 + (i % 2) : i === 4 || i === 10 ? 2 : 3;
      const x = (i - 7) * BAY;
      const depth = (i % 3 === 0 ? 1.8 : 0) - 0.5;
      const f = frame([x, -depth], [x + BAY, -depth]);
      for (const t of tiers.slice(0, high)) {
        archWall(kit, f, {
          x: [0, BAY],
          y: [t.y[0], t.y[1]],
          arch: [BAY / 2, t.arch[0], t.arch[1], t.arch[2]],
          depth: 3.4,
          wall: t.wall,
          jamb: "floodBrickDim",
          soffit: "archGlow",
        });
        // The niche behind, lit from its floor.
        panel(kit, "floodBrickDim", f, [1, BAY - 1], [t.y[0] + 0.4, t.y[1] - 0.4], -3.4);
        panel(kit, "floodOchre", f, [2.6, BAY - 2.6], [t.y[0] + 0.6, t.y[0] + 2.6], -3.3);
        cornice(kit, "floodStoneMid", f, [0, BAY], [t.y[1] - 0.5, t.y[1]], 0.5);
      }
      const top = tiers[high - 1]!.y[1];
      cornice(kit, "floodBrick", f, [0.2, 1.8], [-2, top + 1 + (i % 3)], 1.1);
      kit
        .near("floodBrickDim")
        .box([x + BAY / 2, top / 2 - 1, -depth * -1 + 6], [BAY, top + 2, 0.5], false);
      kit.far("floodBrick").box([x + BAY / 2, top / 2 - 1, -depth], [BAY - 1.5, top + 2, 2]);
      kit.far("floodOchreDim").box([x + BAY / 2, top / 2 - 1, -depth - 1.1], [4, top - 3, 0.2]);
    }
  },
};

export const ARCHES: readonly Model[] = [constantine, maxentius, palatine];
