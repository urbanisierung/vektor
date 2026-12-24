/** The cabin's skin from within: canvas lining, wooden sides and floor, window mouldings, firewall, glare shield. */
import type { Mesher, V3 } from "@vektor/shell";
import type { Build } from "../cockpit/panel";
import { beyond, type Cut, steps, type Surface } from "../shape";
import type { Materials } from "./cabin-materials";
import { FLOOR, fuselage, PANEL, sideAt, WINDOWS } from "./shape";

const LINING = 0.028;
/** Where canvas ends and wood begins. */
export const SILL = 0.165;
export const FRONT = -1.09;
export const AFT = 2.02;
/** The wing and its fairing run through the top of the cabin: the headliner stays below them. */
export const ceiling = (z: number): number => (z < -0.54 ? 2 : z < 0.92 ? 0.75 : 0.675);

/** Where the fuselage's skin is, `inset` inwards; `side` -1 left, 1 right. */
export const wall = (side: number, y: number, z: number, inset = LINING): V3 => [
  side * (sideAt(z, y) - inset),
  y,
  z,
];
const top = (z: number): number => fuselage(z, 0.5)[1];

/** The windscreen as one opening: the post between its panes is a part of its own. */
const screen: Cut = ([, y, z]) => WINDOWS.screen([1, y, z]);
const OPENINGS: readonly Cut[] = [screen, WINDOWS.door, WINDOWS.midSide, WINDOWS.rearSide];

/**
 * A wooden surface: `at(s, t)` with `s` metres along the grain and `t` across it, built as wavy streaks of four tints.
 * Front: cross(d/ds, d/dt), unless `inward`.
 */
export function planks(
  build: Build,
  m: Materials,
  at: Surface,
  ss: readonly number[],
  [from, to]: readonly [number, number],
  { keep = [] as readonly Cut[], inward = false, seed = 0, width = 0.033 } = {},
): void {
  const count = Math.max(1, Math.round(Math.abs(to - from) / width));
  const edge = (i: number, s: number): number =>
    from +
    ((to - from) / count) *
      (i + (i > 0 && i < count ? 0.42 * Math.sin(s * (5 + (i % 3) * 2) + i * 2.4 + seed) : 0));
  for (let i = 0; i < count; i++) {
    const tint = [0, 1, 0, 2, 1, 0, 3][(i * 3 + seed) % 7]!;
    build.skin(m.wood[tint]!).patch(
      (s, k) => at(s, edge(i, s) + k * (edge(i + 1, s) - edge(i, s))),
      ss,
      [0, 1],
      {
        keep,
        inward,
        uv: (s, k) => [s / 1.6 + i * 0.37, (edge(i, s) + k * width) / 0.2],
      },
    );
  }
}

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
    const r = edge(0, 1.2, (v) => cut([1, y + Math.sin(a) * v, z + Math.cos(a) * v]) < 0.02);
    return [z + Math.cos(a) * r, Math.min(ceiling(z) - 0.012, y + Math.sin(a) * r)];
  });
}

function surrounds(build: Build, m: Materials): void {
  const wood = build.mesh(m.moulding);
  const seal = build.mesh(m.black);
  const brass = build.mesh(m.brass);
  for (const side of [-1, 1])
    for (const [cut, z, y] of [
      [WINDOWS.door, -0.15, 0.45],
      [WINDOWS.midSide, 0.72, 0.45],
      [WINDOWS.rearSide, 1.52, 0.45],
    ] as const) {
      const line = outline(cut, z, y, 30);
      wood.pipe(
        line.map(([a, b]) => wall(side, b, a, 0.022)),
        0.019,
        7,
      );
      seal.pipe(
        line.map(([a, b]) => wall(side, b + (y - b) * 0.07, a + (z - a) * 0.05, 0.008)),
        0.007,
        5,
      );
      for (let i = 0; i < 30; i += 3) {
        const [a, b] = line[i]!;
        const [x] = wall(side, b, a, 0.041);
        brass.box([x, b, a], [0.0015, 0.004, 0.004]);
      }
    }
}

/** The windscreen's frame: both pillars, the header under the wing, and the post between the panes. */
function screenFrame(build: Build, m: Materials): void {
  const pillar: V3[] = [];
  for (let z = -1.05; z < -0.4; z += 0.025) {
    const y = edge(0.2, 1.1, (v) => screen([1, v, z]) >= 0.014);
    if (y > 0.735) break;
    pillar.push(wall(1, y, z, 0.02));
  }
  const last = pillar.at(-1)!;
  const header: V3[] = [1, 0.66, 0.33, 0, -0.33, -0.66, -1].map((k) => [
    last[0] * k,
    last[1] + 0.008 * (1 - k * k),
    last[2] + 0.004,
  ]);
  const [, y0, z0] = pillar[0]!;
  pillar.unshift(wall(1, y0 - 0.09, z0 - 0.01, 0.05));
  const path = [
    ...pillar,
    ...header.slice(1, -1),
    ...pillar.map(([x, y, z]): V3 => [-x, y, z]).toReversed(),
  ];
  build.mesh(m.moulding).pipe(path, 0.025, 10);
  const post = steps(-1.05, last[2], 12).map((z): V3 => [0, Math.min(last[1], top(z) - 0.02), z]);
  build.mesh(m.moulding).pipe(post, 0.011, 8);
  for (const s of [3, 6, 9]) {
    const [, y, z] = post[s]!;
    build.mesh(m.brass).box([0, y - 0.009, z + 0.007], [0.0035, 0.0035, 0.0015], 0.0012);
  }
}

function floorBoards(build: Build, m: Materials): void {
  planks(
    build,
    m,
    (z, x) => [x * Math.min(1, (sideAt(z, FLOOR + 0.02) - 0.015) / 0.6), FLOOR, z],
    steps(FRONT, AFT, 24),
    [-0.6, 0.6],
    { width: 0.05, seed: 3 },
  );
  for (let x = -0.5; x <= 0.51; x += 0.2)
    build.mesh(m.black).box([x, FLOOR, 0.4], [0.002, 0.0008, 1.45]);
  // Screwed down every few hand widths.
  for (let x = -0.4; x <= 0.41; x += 0.2)
    for (let z = -0.55; z < 1.8; z += 0.34)
      build.mesh(m.brass).box([x + 0.022, FLOOR + 0.0012, z], [0.005, 0.0008, 0.005]);
  // Ribbed mats under the heels.
  for (const x of [-0.3, 0.3]) {
    build.mesh(m.rubber).box([x, FLOOR + 0.004, -0.68], [0.19, 0.004, 0.27], 0.003);
    for (let i = -6; i <= 6; i++)
      build.mesh(m.black).box([x + i * 0.028, FLOOR + 0.009, -0.68], [0.005, 0.002, 0.25]);
  }
}

export function buildShell(build: Build, m: Materials): void {
  const keep = OPENINGS.map((w) => beyond(w, 0.02));
  const headliner: Surface = (z, t) => {
    const [x, y] = fuselage(z, t);
    return [x, Math.min(y, ceiling(z) + LINING), z];
  };
  build.skin(m.canvas).patch(headliner, steps(FRONT, AFT, 52), steps(0.12, 0.88, 34), {
    offset: -LINING,
    inward: true,
    keep: [...keep, (p) => p[1] - SILL, (p) => Math.max(p[2] + 0.9, PANEL.shield.y - 0.02 - p[1])],
  });
  // Ribs of the roof and their welts.
  for (const z of [-0.3, 0.2, 0.7]) {
    const half = sideAt(z, 0.68) - 0.05;
    build.mesh(m.moulding).pipe(
      steps(-1, 1, 10).map((s): V3 => [s * half, ceiling(z) - 0.004, z]),
      0.011,
      6,
    );
  }
  for (const side of [-1, 1]) {
    planks(
      build,
      m,
      (z, y) => wall(side, y, z),
      steps(FRONT, AFT, 28),
      [FLOOR, SILL],
      { inward: side < 0, seed: side + 2, keep: [(p) => Math.max(p[2] + 0.9, -p[1])] },
    );
    // Capping along the sill, and two joints between the boards.
    build.mesh(m.moulding).pipe(
      steps(-0.9, AFT, 34).map((z) => wall(side, SILL, z, 0.032)),
      0.017,
      8,
    );
    for (const y of [-0.38, -0.12])
      build.mesh(m.black).pipe(
        steps(-0.9, AFT, 24).map((z) => wall(side, y, z, 0.029)),
        0.0035,
        4,
      );
  }
  surrounds(build, m);
  screenFrame(build, m);
  floorBoards(build, m);

  const section =
    (z: number, low: number, high: number): Surface =>
    (s, t) => {
      const y = low + t * (high - low);
      return [s * Math.max(0.02, sideAt(z, y) - 0.02), y, z];
    };
  build
    .skin(m.crackle)
    .patch(section(FRONT, FLOOR, PANEL.shield.y - 0.005), steps(-1, 1, 8), steps(0, 1, 10), {
      inward: true,
    });
  planks(
    build,
    m,
    (x, y) => [x * Math.min(1, (sideAt(AFT, y) - 0.02) / 0.55), y, AFT],
    steps(-0.55, 0.55, 14),
    [FLOOR, ceiling(AFT)],
    { inward: true, seed: 5, width: 0.04 },
  );
  glareShield(build, m);
  cheeks(build, m);
}

/** The shield's rear lip. */
const lip = (s: number): number => PANEL.shield.back - 0.05 * s ** 4;

/** Between the panel's ends and the walls. */
function cheeks(build: Build, m: Materials): void {
  for (const side of [-1, 1])
    build.skin(m.cream).patch(
      (s, t) => {
        const y = PANEL.bottom[0] + t * (PANEL.top[0] - PANEL.bottom[0]);
        const z = PANEL.bottom[1] - 0.006 + t * (PANEL.top[1] - PANEL.bottom[1]);
        return [side * (PANEL.half - 0.012 + s * (sideAt(z, y) - PANEL.half)), y, z];
      },
      [0, 1],
      steps(0, 1, 5),
      { inward: side < 0 },
    );
}

function glareShield(build: Build, m: Materials): void {
  const { y, front } = PANEL.shield;
  const height = (s: number, t: number): number => y + 0.008 * (1 - s * s) * Math.sin(t * Math.PI);
  const at = (s: number, t: number): V3 => {
    const z = lip(s) + t * (front - 0.015 - lip(s));
    return [s * (sideAt(z, y) - 0.016), height(s, t), z];
  };
  build.skin(m.crackle).patch(at, steps(-1, 1, 36), steps(0, 1, 14));
  const edgeAt = (s: number): V3 => [s * (sideAt(lip(s), y) - 0.022), y - 0.013, lip(s)];
  const roll: Mesher = build.mesh(m.greenDark);
  roll.pipe(steps(-1, 1, 36).map(edgeAt), 0.016, 10);
  const thread = build.mesh(m.thread);
  for (let i = 0; i < 70; i++) {
    const [x, h, z] = edgeAt(-0.98 + (i / 69) * 1.96);
    thread.box([x, h + 0.016, z - 0.004], [0.0042, 0.0008, 0.0009]);
  }
  // A riveted seam and two demister slots.
  for (let i = 0; i < 25; i++) {
    const [x, h, z] = at(-0.9 + (i / 24) * 1.8, 0.2);
    build.mesh(m.metal).box([x, h, z], [0.003, 0.0016, 0.003]);
  }
  for (const side of [-1, 1]) {
    build.mesh(m.black).box([side * 0.22, y + 0.006, -0.9], [0.11, 0.003, 0.018], 0.002);
    for (let i = 0; i < 7; i++)
      build
        .mesh(m.metal)
        .box([side * 0.22 + (i - 3) * 0.029, y + 0.0095, -0.9], [0.002, 0.0012, 0.017]);
  }
  // From the lip down to the panel.
  build.skin(m.crackle).patch(
    (s, t) => {
      const [x, h, z] = edgeAt(s);
      return [
        x * (1 - t * 0.03),
        h - 0.006 + t * (PANEL.top[0] - h),
        z - 0.012 + t * (PANEL.top[1] - z + 0.008),
      ];
    },
    steps(1, -1, 36),
    steps(0, 1, 2),
  );
}
