/** The cabin's skin from within: lining, window surrounds, floor, firewall, glare shield, spar. */
import type { Mesher, V3 } from "@vektor/shell";
import type { Build } from "../cockpit/panel";
import { beyond, type Cut, steps, type Surface } from "../shape";
import type { Materials } from "./cabin-materials";
import { fuselage, noWindows, PANEL, sideAt, WINDOWS } from "./shape";

const LINING = 0.028;
export const FLOOR = -0.56;
const FRONT = -1.03;
const AFT = 2.3;

/** Where the fuselage's skin is, `inset` inwards, at a place along it and a height; `side` -1 left, 1 right. */
export const wall = (side: number, y: number, z: number, inset = LINING): V3 => [
  side * (sideAt(z, y) - inset),
  y,
  z,
];
const top = (z: number): number => fuselage(z, 0.5)[1];

/** First `v` from `low` to `high` at which `inside` no longer holds. */
function edge(low: number, high: number, inside: (v: number) => boolean): number {
  for (let i = 0; i < 24; i++) {
    const m = (low + high) / 2;
    if (inside(m)) low = m;
    else high = m;
  }
  return (low + high) / 2;
}

/** The line around a side window, as [z, y]. */
function outline(cut: Cut, z: number, y: number, count: number): [number, number][] {
  return Array.from({ length: count + 1 }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    const r = edge(0, 1.2, (v) => cut([0, y + Math.sin(a) * v, z + Math.cos(a) * v]) < 0.02);
    return [z + Math.cos(a) * r, y + Math.sin(a) * r];
  });
}

function surrounds(trim: Mesher): void {
  for (const side of [-1, 1]) {
    for (const [cut, z, y] of [
      [WINDOWS.door, 0, 0.42],
      [WINDOWS.rearSide, 1.1, 0.42],
    ] as const) {
      const line = outline(cut, z, y, 40);
      // The moulding, and the rubber seal within it.
      trim.pipe(
        line.map(([a, b]) => wall(side, b, a, 0.017)),
        0.017,
        8,
      );
    }
  }
  // The windscreen: up both pillars and over, one piece.
  const pillar: V3[] = [];
  for (let z = -1.0; z < -0.4; z += 0.02) {
    const y = edge(0.2, 1.1, (v) => WINDOWS.screen([0, v, z]) >= 0.02);
    if (y > top(z) - 0.012) break;
    pillar.push(wall(1, y, z, 0.022));
  }
  const last = pillar.at(-1)!;
  const header: V3[] = [1, 0.66, 0.33, 0, -0.33, -0.66, -1].map((k) => {
    const x = last[0] * k;
    // Under the roof at this width.
    const y = edge(
      0.3,
      1,
      (v) => sideAt(last[2], v) - 0.022 > Math.abs(x) && v < top(last[2]) - 0.022,
    );
    return [x, k === 1 || k === -1 ? last[1] : y, last[2] + 0.006];
  });
  // Its feet go down behind the glare shield.
  const [x0, y0, z0] = pillar[0]!;
  pillar.unshift(wall(1, y0 - 0.1, z0 - 0.02, 0.06), [x0, y0 - 0.03, z0 - 0.008]);
  trim.pipe(
    [...pillar, ...header.slice(1, -1), ...pillar.map(([x, y, z]): V3 => [-x, y, z]).toReversed()],
    0.024,
    10,
  );
  // The rear window in the roof.
  const rear: V3[] = Array.from({ length: 29 }, (_, i) => {
    const a = (i / 28) * Math.PI * 2;
    const r = edge(0, 1, (v) => WINDOWS.rear([Math.cos(a) * v, 1, 1.82 + Math.sin(a) * v]) < 0.02);
    const [x, z] = [Math.cos(a) * r, 1.82 + Math.sin(a) * r];
    const y = edge(0.2, 1, (v) => sideAt(z, v) > Math.abs(x) && v < top(z));
    return [x * 0.95, y - 0.02, z];
  });
  trim.pipe(rear, 0.017, 8);
}

/** The wing's underside runs through the top of the cabin: the headliner stays below it. */
export function ceiling(z: number): number {
  if (z < -0.56) return 2;
  // Behind the wing it climbs back to the roof, with no step.
  return 0.788 + Math.max(0, -0.4 - z, z - 0.98) * 0.5;
}
const headliner: Surface = (z, t) => {
  const [x, y] = fuselage(z, t);
  return [x, Math.min(y, ceiling(z) + LINING), z];
};

/** Across the section at `z`, from the floor to the roof. */
const section =
  (z: number, low: number, high: number): Surface =>
  (s, t) => {
    const y = low + t * (high - low);
    return [s * Math.max(0.02, sideAt(z, y) - 0.02), y, z];
  };

/** Ahead of the pillars' feet and above the glare shield the lining would end in points. */
const overShield: Cut = ([, y, z]) => Math.max(z + 0.94, PANEL.shield.y - 0.03 - y);

export function buildShell(build: Build, m: Materials): void {
  const keep = noWindows.map((w) => beyond(w, 0.02));
  const lining = (material: Materials["cloth"], low: number, high: number): void => {
    build.skin(material).patch(headliner, steps(FRONT, AFT, 62), steps(0, 1, 52), {
      offset: -LINING,
      inward: true,
      keep: [...keep, (p) => p[1] - low, (p) => high - p[1], overShield],
    });
  };
  lining(m.cloth, 0.12, 2);
  lining(m.vinyl, FLOOR - 0.04, 0.12);
  surrounds(build.mesh(m.trim));
  for (const side of [-1, 1]) {
    // The welt where the two meet.
    build.mesh(m.hide).pipe(
      steps(-0.95, 1.8, 30).map((z) => wall(side, 0.12, z, LINING)),
      0.006,
      6,
    );
  }

  build
    .skin(m.carpet)
    .patch(
      (s, z) => [s * (sideAt(z, FLOOR) - 0.02), FLOOR, z],
      steps(-1, 1, 6),
      steps(AFT, FRONT, 30),
    );
  build
    .skin(m.shade)
    .patch(section(-0.98, FLOOR, PANEL.shield.y), steps(-1, 1, 8), steps(0, 1, 8), {
      inward: true,
    });
  build
    .skin(m.clothDark)
    .patch(section(AFT, FLOOR, top(AFT) - 0.02), steps(-1, 1, 10), steps(0, 1, 10), {
      inward: true,
    });

  spar(build, m);
  glareShield(build, m);
  cheeks(build, m);
}

/** The wing's root spar across the roof, in a padded cover that runs out into the headliner: welts, stitches, screws. */
function spar(build: Build, m: Materials): void {
  /** `s` 0..1 front to back, `t` as the headliner's. */
  const cover: Surface = (s, t) => {
    const z = 0.06 + s * 0.24;
    const [x, y] = headliner(z, t);
    const side = Math.min(1, (0.13 - Math.abs(t - 0.5)) * 25);
    const drop = LINING + 0.004 + 0.036 * Math.sin(Math.PI * s) ** 0.3 * Math.max(0, side);
    return [x * (1 - drop * 0.3), y - drop, z];
  };
  const under = (s: number, t: number, by: number): V3 => {
    const [x, y, z] = cover(s, t);
    return [x * (1 - by * 0.3), y - by, z];
  };
  const across = steps(0.375, 0.625, 40);
  build
    .skin(m.cloth)
    .patch(cover, steps(0, 1, 12), steps(0.37, 0.63, 30), { inward: true });
  for (const s of [0.07, 0.93]) {
    build.mesh(m.vinyl).pipe(
      across.map((t) => under(s, t, 0.001)),
      0.0055,
      7,
    );
    for (let i = 0; i < 56; i++) {
      const [x, y, z] = under(s < 0.5 ? s + 0.09 : s - 0.09, 0.385 + (i / 55) * 0.23, 0.001);
      build.mesh(m.stitch).box([x, y, z], [0.0035, 0.0008, 0.0009]);
    }
  }
  // Cup washers with their screws.
  for (const s of [0.25, 0.75])
    for (const t of [0.4, 0.45, 0.55, 0.6]) {
      const [x, y, z] = under(s, t, 0);
      build.mesh(m.metal).lathe(
        [
          [-0.0045, 0],
          [-0.0042, 0.0045],
          [-0.002, 0.0085],
          [0.001, 0.009],
        ],
        14,
        [x, y, z],
        "y",
      );
      build.mesh(m.black).box([x, y - 0.0047, z], [0.0035, 0.0006, 0.0007]);
      build.mesh(m.black).box([x, y - 0.0047, z], [0.0007, 0.0006, 0.0035]);
    }
}

/** The shield's rear lip. */
const lip = (s: number): number => PANEL.shield.back - 0.05 * s ** 4;

/** Between the panel's ends and the walls. */
function cheeks(build: Build, m: Materials): void {
  for (const side of [-1, 1]) {
    build.skin(m.shade).patch(
      (s, t) => {
        const y = PANEL.bottom[0] - 0.02 + t * (PANEL.top[0] - PANEL.bottom[0]);
        const z = PANEL.bottom[1] - 0.012 + t * (PANEL.top[1] - PANEL.bottom[1]);
        return [side * (PANEL.half - 0.012 + s * (sideAt(z, y) - PANEL.half)), y, z];
      },
      [0, 1],
      steps(0, 1, 4),
      { inward: side < 0 },
    );
  }
}

function glareShield(build: Build, m: Materials): void {
  const { y, front } = PANEL.shield;
  const height = (s: number, t: number): number =>
    y + 0.008 * (1 - s * s) * Math.sin(t * Math.PI) - 0.03 * s ** 10;
  const at = (s: number, t: number): V3 => {
    const z = lip(s) + t * (front - 0.02 - lip(s));
    return [s * Math.min(0.522, sideAt(z, y) - 0.03), height(s, t), z];
  };
  build.skin(m.hide).patch(at, steps(-1, 1, 36), steps(0, 1, 12));
  const roll = build.mesh(m.hide);
  const edgeAt = (s: number): V3 => [
    s * Math.min(0.522, sideAt(lip(s), y) - 0.03),
    y - 0.012 - 0.03 * s ** 10,
    lip(s),
  ];
  // At the ends the leather rolls down and closes.
  const turnedDown = (side: number): V3[] => {
    const [x, h, z] = edgeAt(side);
    return [
      [x + side * 0.008, h - 0.008, z - 0.006],
      [x + side * 0.011, h - 0.026, z - 0.018],
      [x + side * 0.008, h - 0.07, z - 0.04],
    ];
  };
  roll.pipe(
    [...turnedDown(-1).toReversed(), ...steps(-1, 1, 30).map(edgeAt), ...turnedDown(1)],
    0.0135,
    10,
  );
  for (const side of [-1, 1])
    build.skin(m.hide).patch(
      (t, u) => {
        const [x, h, z] = at(side, t);
        const a = (u * Math.PI) / 2;
        return [x + side * 0.016 * Math.sin(a), h - 0.05 * (1 - Math.cos(a)), z];
      },
      steps(0, 1, 12),
      steps(0, 1, 6),
      { inward: side > 0 },
    );
  // Its stitches, two rows of them.
  const thread = build.mesh(m.stitch);
  for (let i = 0; i < 74; i++) {
    const s = -0.97 + (i / 73) * 1.94;
    const [x, , z] = edgeAt(s);
    const [, h] = edgeAt(s);
    thread.box([x, h + 0.0135, z - 0.005], [0.0042, 0.0008, 0.0009]);
    thread.box([x, h + 0.013, z - 0.028], [0.0042, 0.0008, 0.0009]);
  }
  // A seam across the leather.
  build.mesh(m.black).pipe(
    steps(-0.93, 0.93, 24).map((s) => at(s, 0.34)),
    0.0022,
    5,
  );
  for (let i = 0; i < 60; i++) {
    const [x, h, z] = at(-0.92 + (i / 59) * 1.84, 0.31);
    thread.box([x, h + 0.001, z], [0.0045, 0.0007, 0.0008]);
  }
  // Two defroster slots.
  for (const side of [-1, 1]) {
    build.mesh(m.black).box([side * 0.24, y + 0.008, -0.86], [0.12, 0.003, 0.018], 0.002);
    for (let i = 0; i < 7; i++)
      build
        .mesh(m.bezel)
        .box([side * 0.24 + (i - 3) * 0.032, y + 0.012, -0.86], [0.002, 0.0015, 0.016]);
  }
  // From the lip down to the panel.
  build.skin(m.black).patch(
    (s, t) => {
      const [x, , z] = edgeAt(s);
      return [
        x * (1 - t * 0.04),
        edgeAt(s)[1] - 0.004 + t * (PANEL.top[0] - edgeAt(s)[1]),
        z - 0.012 + t * (PANEL.top[1] - z + 0.012),
      ];
    },
    steps(1, -1, 36),
    steps(0, 1, 2),
  );
}
