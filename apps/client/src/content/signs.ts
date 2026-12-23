import { LightKind, type Rgb } from "@vektor/engine";
import type { Kit } from "./lamps";
import { add, scale, type V3 } from "./mesh";

const STOREY = 3.4;
const UP: V3 = [0, 1, 0];

type P2 = readonly [number, number];
interface Glyph {
  /** Advance width in cap heights. */
  w: number;
  /** Centre-line strokes, x y pairs, cap height 1. */
  s: number[][];
}

/** Centre-line letters for the few words used, drawn like bent glass. */
export const STROKES: Record<string, Glyph> = {
  "1": { w: 0.35, s: [[0, 0.78, 0.26, 1, 0.26, 0]] },
  "2": { w: 0.6, s: [[0.02, 0.8, 0.15, 1, 0.45, 1, 0.6, 0.8, 0.55, 0.6, 0, 0, 0.6, 0]] },
  "3": {
    w: 0.6,
    s: [[0.02, 1, 0.58, 1, 0.26, 0.6, 0.5, 0.54, 0.6, 0.3, 0.45, 0.02, 0.18, 0, 0, 0.14]],
  },
  "4": { w: 0.64, s: [[0.46, 0, 0.46, 1, 0, 0.3, 0.64, 0.3]] },
  "9": {
    w: 0.6,
    s: [
      [
        0.57, 0.6, 0.4, 0.46, 0.14, 0.46, 0, 0.65, 0, 0.82, 0.16, 1, 0.44, 1, 0.6, 0.8, 0.6, 0.45,
        0.48, 0.12, 0.24, 0, 0.08, 0.02,
      ],
    ],
  },
  C: {
    w: 0.62,
    s: [[0.62, 0.84, 0.46, 1, 0.18, 1, 0, 0.78, 0, 0.22, 0.18, 0, 0.46, 0, 0.62, 0.16]],
  },
  D: { w: 0.62, s: [[0, 0, 0, 1, 0.32, 1, 0.62, 0.72, 0.62, 0.28, 0.32, 0, 0, 0]] },
  E: {
    w: 0.52,
    s: [
      [0.52, 1, 0, 1, 0, 0, 0.52, 0],
      [0.08, 0.52, 0.42, 0.52],
    ],
  },
  H: {
    w: 0.58,
    s: [
      [0, 0, 0, 1],
      [0.58, 0, 0.58, 1],
      [0.07, 0.52, 0.51, 0.52],
    ],
  },
  K: {
    w: 0.58,
    s: [
      [0, 0, 0, 1],
      [0.56, 1, 0.1, 0.46],
      [0.22, 0.58, 0.58, 0],
    ],
  },
  L: { w: 0.5, s: [[0, 1, 0, 0, 0.5, 0]] },
  N: { w: 0.6, s: [[0, 0, 0, 1, 0.6, 0, 0.6, 1]] },
  O: {
    w: 0.66,
    s: [
      [
        0.33, 1, 0.08, 0.86, 0, 0.62, 0, 0.38, 0.08, 0.14, 0.33, 0, 0.58, 0.14, 0.66, 0.38, 0.66,
        0.62, 0.58, 0.86, 0.33, 1,
      ],
    ],
  },
  P: { w: 0.56, s: [[0, 0, 0, 1, 0.36, 1, 0.56, 0.84, 0.56, 0.62, 0.36, 0.46, 0.08, 0.46]] },
  S: {
    w: 0.58,
    s: [
      [
        0.56, 0.86, 0.4, 1, 0.16, 1, 0, 0.84, 0.03, 0.64, 0.2, 0.54, 0.4, 0.47, 0.56, 0.36, 0.58,
        0.16, 0.42, 0, 0.16, 0, 0, 0.14,
      ],
    ],
  },
  U: { w: 0.6, s: [[0, 1, 0, 0.26, 0.14, 0.04, 0.3, 0, 0.46, 0.04, 0.6, 0.26, 0.6, 1]] },
  ">": {
    w: 0.9,
    s: [
      [0, 0.5, 0.82, 0.5],
      [0.5, 0.88, 0.9, 0.5, 0.5, 0.12],
    ],
  },
  " ": { w: 0.3, s: [] },
};

const GAP = 0.26;
export const textWidth = (text: string): number =>
  [...text].reduce((w, c) => w + (STROKES[c]?.w ?? 0) + GAP, -GAP);

/** A vertical sign surface: u runs right for the viewer, v up, w towards the viewer. */
interface Face {
  at(u: number, v: number, w: number): V3;
  right: V3;
  out: V3;
  yaw: number;
}

function face(origin: V3, out: V3): Face {
  const right: V3 = [out[2], 0, -out[0]];
  return {
    right,
    out,
    yaw: Math.atan2(-right[2], right[0]),
    at: (u, v, w) => add(origin, add(add(scale(right, u), scale(UP, v)), scale(out, w))),
  };
}

/** Rounds every corner of a stroke, as a glass bender would. */
function bend(flat: readonly number[], size: number, radius: number): P2[] {
  const p: P2[] = [];
  for (let i = 0; i < flat.length; i += 2) {
    p.push([(flat[i] ?? 0) * size, (flat[i + 1] ?? 0) * size]);
  }
  const out: P2[] = [p[0] as P2];
  for (let i = 1; i + 1 < p.length; i++) {
    const [a, b, c] = [p[i - 1] as P2, p[i] as P2, p[i + 1] as P2];
    const toward = (q: P2): P2 => {
      const d = Math.hypot(q[0] - b[0], q[1] - b[1]);
      const t = Math.min(radius, d * 0.46) / d;
      return [b[0] + (q[0] - b[0]) * t, b[1] + (q[1] - b[1]) * t];
    };
    const [s, e] = [toward(a), toward(c)];
    for (const t of [0, 0.5, 1]) {
      const [k, l, m] = [(1 - t) * (1 - t), 2 * t * (1 - t), t * t];
      out.push([k * s[0] + l * b[0] + m * e[0], k * s[1] + l * b[1] + m * e[1]]);
    }
  }
  out.push(p[p.length - 1] as P2);
  return out;
}

/** Flat painted or lit lettering, centred on (u, v). */
function lettering(
  kit: Kit,
  deck: number,
  f: Face,
  text: string,
  size: number,
  u: number,
  v: number,
  w: number,
  color: Rgb,
): void {
  const m = kit.mesh(kit.glow(color), deck);
  const half = size * 0.08;
  let x = u - (textWidth(text) * size) / 2;
  for (const c of text) {
    const glyph = STROKES[c];
    if (!glyph) continue;
    for (const stroke of glyph.s) {
      const line = bend(stroke, size, size * 0.1);
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1] as P2, line[i] as P2];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len < 1e-4) continue;
        const [dx, dy] = [((b[0] - a[0]) / len) * half, ((b[1] - a[1]) / len) * half];
        const quad: P2[] = [
          [a[0] - dx * 0.7 + dy, a[1] - dy * 0.7 - dx],
          [b[0] + dx * 0.7 + dy, b[1] + dy * 0.7 - dx],
          [b[0] + dx * 0.7 - dy, b[1] + dy * 0.7 + dx],
          [a[0] - dx * 0.7 - dy, a[1] - dy * 0.7 + dx],
        ];
        m.face(
          quad.map((q) => f.at(x + q[0], v - size / 2 + q[1], w + i * 2e-5)),
          f.out,
        );
      }
    }
    x += (glyph.w + GAP) * size;
  }
}

interface Neon {
  deck: number;
  f: Face;
  text: string;
  /** Cap height. */
  size: number;
  radius: number;
  glow: Rgb;
  /** Bottom of the letters above the face origin. */
  v: number;
  /** Depth of the tubes in front of the face origin. */
  w: number;
  /** Index of a letter that buzzes; it gets its own light. */
  buzz?: number;
}

interface Buzzer {
  on: ReturnType<Kit["switch"]>;
  weak: ReturnType<Kit["switch"]>;
  u: number;
}

/** Bent glass on standoffs: black electrode sleeves, clips, and the glow. */
function neonTubes(kit: Kit, n: Neon): Buzzer | undefined {
  const { deck, f, size, radius, v, w } = n;
  const steel = kit.mesh(kit.materials.darkSteel, deck);
  const clip = kit.mesh(kit.materials.galvanised, deck);
  const lit = kit.mesh(kit.glow(n.glow), deck);
  let x = (-textWidth(n.text) * size) / 2;
  let buzzer: Buzzer | undefined;
  [...n.text].forEach((c, index) => {
    const glyph = STROKES[c];
    if (!glyph) return;
    let glow = lit;
    if (index === n.buzz) {
      const on = kit.switch(kit.glow(n.glow));
      const weak = kit.switch(kit.glow(scale3(n.glow, 0.15)));
      glow = on.mesher;
      buzzer = { on, weak, u: x + (glyph.w * size) / 2 };
    }
    for (const stroke of glyph.s) {
      const line = bend(stroke, size, size * 0.14);
      const path = line.map((q) => f.at(x + q[0], v + q[1], w));
      // Only a letter that can go out needs its dark glass.
      if (index === n.buzz) steel.pipe(path, radius * 0.8, 6);
      glow.pipe(path, radius, 6);
      if (index === n.buzz) buzzer?.weak.mesher.pipe(path, radius * 1.02, 6);
      // Black sleeves over the electrodes and a standoff at both ends and midway.
      for (const at of [0, line.length >> 1, line.length - 1]) {
        const q = line[at] as P2;
        clip.pipe(
          [f.at(x + q[0], v + q[1], w - radius * 0.5), f.at(x + q[0], v + q[1], w - 0.09)],
          radius * 0.4,
          5,
        );
      }
      for (const [a, b] of [
        [0, 1],
        [line.length - 1, line.length - 2],
      ] as const) {
        const [p, q] = [line[a] as P2, line[b] as P2];
        const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        const t = Math.min(radius * 2.5, len * 0.8) / len;
        steel.pipe(
          [
            f.at(x + p[0], v + p[1], w),
            f.at(x + p[0] + (q[0] - p[0]) * t, v + p[1] + (q[1] - p[1]) * t, w),
          ],
          radius * 1.12,
          6,
        );
      }
    }
    x += (glyph.w + GAP) * size;
  });
  return buzzer;
}

const floorOf = (deck: number): number => deck * STOREY;
const scale3 = (c: Rgb, s: number): Rgb => [c[0] * s, c[1] * s, c[2] * s];

function signLight(
  kit: Kit,
  f: Face,
  u: number,
  v: number,
  w: number,
  color: Rgb,
  half: number,
  range = 9,
): number {
  return kit.light({
    kind: LightKind.tube,
    position: f.at(u, v, w),
    direction: f.right,
    color,
    range,
    halfLength: half,
  });
}

/** Frame in the opening above the parapet: rails, uprights to the ceiling, transformer, cable. */
function hallFrame(kit: Kit, deck: number, f: Face, width: number): void {
  const steel = kit.mesh(kit.materials.darkSteel, deck);
  const half = width / 2;
  const bar = (u: number, v: number, hu: number, hv: number): void =>
    steel.box(f.at(u, v, -0.02), [hu, hv, 0.018], 0.006, f.yaw);
  // The face origin is at floor level on the parapet's inner face; v is height above the floor.
  for (const v of [1.32, 2.54]) bar(0, v, half, 0.025);
  for (const u of [-half, half]) bar(u, 2.11, 0.03, 0.99);
  for (const u of [-half / 3, half / 3]) bar(u, 1.93, 0.015, 0.6);
  const box = kit.mesh(kit.materials.galvanised, deck);
  box.box(f.at(half - 0.35, 1.17, 0.02), [0.2, 0.1, 0.06], 0.012, f.yaw);
  const cable = kit.mesh(kit.materials.rubber, deck);
  cable.pipe(
    [
      f.at(half - 0.55, 1.15, 0.03),
      f.at(half - 0.75, 1.09, 0.04),
      f.at(half - 1.0, 1.14, 0.04),
      f.at(half - 1.15, 1.34, 0.02),
    ],
    0.012,
    5,
  );
  cable.pipe(
    [
      f.at(half - 0.2, 1.2, 0.03),
      f.at(half - 0.03, 1.3, 0.03),
      f.at(half, 1.6, 0.02),
      f.at(half, 3.1, 0.02),
    ],
    0.012,
    5,
  );
}

function neonSigns(kit: Kit): void {
  // Deck 0: "24H" on the east wall, one light per letter, the 4 buzzes.
  const a = face([31.68, floorOf(0), 0], [-1, 0, 0]);
  const cyan: Rgb = [0.06, 1.7, 2.6];
  hallFrame(kit, 0, a, 3.4);
  const buzz = neonTubes(kit, {
    deck: 0,
    f: a,
    text: "24H",
    size: 0.98,
    radius: 0.036,
    glow: cyan,
    v: 1.45,
    w: 0.08,
    buzz: 1,
  });
  const color: Rgb = [0.1, 1.3, 1.9];
  signLight(kit, a, -0.85, 1.85, 0.6, color, 0.2);
  signLight(kit, a, 0.85, 1.85, 0.6, color, 0.2);
  if (buzz) {
    const light = signLight(kit, a, buzz.u, 1.85, 0.6, color, 0.2);
    kit.flickers.push({
      light,
      seed: 41,
      calm: 0.6,
      colors: [scale3(color, 0.05), scale3(color, 0.15), color],
      shown: [[], [buzz.weak], [buzz.on]],
    });
  }

  // Deck 1: arrow and "UP", pointing right towards the ramp.
  const b = face([0, floorOf(1), 21.68], [0, 0, -1]);
  const c = face(b.at(8, 0, 0), b.out);
  hallFrame(kit, 1, c, 3.6);
  neonTubes(kit, {
    deck: 1,
    f: c,
    text: "UP >",
    size: 0.74,
    radius: 0.036,
    glow: [2.8, 0.06, 0.95],
    v: 1.48,
    w: 0.08,
  });
  for (const u of [-0.8, 0.9]) signLight(kit, c, u, 1.85, 0.6, [2.4, 0.12, 0.9], 0.4);

  // Deck 2: "NO SLEEP" on the north wall.
  const d = face([0, floorOf(2), -21.68], [0, 0, 1]);
  hallFrame(kit, 2, d, 4.9);
  neonTubes(kit, {
    deck: 2,
    f: d,
    text: "NO SLEEP",
    size: 0.74,
    radius: 0.033,
    glow: [2.8, 0.7, 0.025],
    v: 1.48,
    w: 0.08,
  });
  for (const u of [-1.5, 0, 1.5]) signLight(kit, d, u, 1.85, 0.6, [1.5, 0.65, 0.07], 0.5);
}

function roofSign(kit: Kit): void {
  const base = 3 * STOREY;
  const f = face([6, base, -22.8], [0, 0, 1]);
  const size = 2.2;
  const width = textWidth("DECK 9") * size + 0.7;
  const half = width / 2;
  neonTubes(kit, {
    deck: 3,
    f,
    text: "DECK 9",
    size,
    radius: 0.1,
    glow: [3.3, 0.09, 0.035],
    v: 1.65,
    w: 0.1,
  });
  const white: Rgb = [3.2, 3.8, 4.4];
  kit
    .mesh(kit.glow(white), 3)
    .pipe([f.at(-half + 0.35, 1.35, 0.1), f.at(half - 0.35, 1.35, 0.1)], 0.045, 8);
  // Truss: chords, uprights, zigzag, legs to the facade.
  const steel = kit.mesh(kit.materials.darkSteel, 3);
  const strut = (a: V3, b: V3, r = 0.035): void => steel.pipe([a, b], r, 5);
  const chords = [1.25, 2.1, 3.3, 4.1];
  for (const v of chords) strut(f.at(-half, v, -0.04), f.at(half, v, -0.04), 0.032);
  const bays = 8;
  for (let i = 0; i <= bays; i++) {
    const u = -half + (width * i) / bays;
    strut(f.at(u, 1.25, -0.08), f.at(u, 4.1, -0.08));
    if (i === bays) continue;
    const next = u + width / bays;
    strut(f.at(u, i % 2 ? 2.1 : 1.25, -0.1), f.at(next, i % 2 ? 1.25 : 2.1, -0.1), 0.022);
    strut(f.at(u, i % 2 ? 4.1 : 3.3, -0.1), f.at(next, i % 2 ? 3.3 : 4.1, -0.1), 0.022);
  }
  for (const u of [-half + 0.4, -half / 3, half / 3, half - 0.4]) {
    strut(f.at(u, -1.2, -0.2), f.at(u, 1.3, -0.1), 0.07);
    strut(f.at(u, -0.2, -0.2), f.at(u, -0.2, 0.8), 0.05);
    strut(f.at(u, -1.2, -0.2), f.at(u, -0.4, 0.8), 0.04);
  }
  const transformer = kit.mesh(kit.materials.galvanised, 3);
  for (const u of [-half / 2, half / 2]) {
    transformer.box(f.at(u, 0.95, 0), [0.35, 0.2, 0.14], 0.025);
    kit
      .mesh(kit.materials.rubber, 3)
      .pipe(
        [
          f.at(u + 0.35, 0.95, 0),
          f.at(u + 0.6, 0.8, 0.03),
          f.at(u + 0.85, 0.95, 0),
          f.at(u + 0.9, 1.65, -0.02),
        ],
        0.025,
        5,
      );
  }
  for (const u of [-3.2, 0, 3.2]) signLight(kit, f, u, 2.6, 1.1, [9, 0.7, 0.35], 1.3, 16);
  signLight(kit, f, 0, 1.3, 0.7, [1.2, 1.5, 1.8], half - 0.6, 7);
  // Obstruction lamp.
  strut(f.at(half, 4.1, -0.06), f.at(half, 4.6, -0.06), 0.03);
  kit.mesh(kit.glow([5, 0.15, 0.08]), 3).lathe(
    [
      [0, 0.1],
      [0.12, 0.09],
      [0.19, 0.04],
      [0.2, 0],
    ],
    10,
    f.at(half, 4.6, -0.06),
    "y",
  );
  kit.light({
    kind: LightKind.point,
    position: f.at(half, 4.95, 0.1),
    direction: [0, -1, 0],
    color: [3, 0.1, 0.05],
    range: 7,
  });
}

/** Blue "P" box over a smaller level box, flat on a pillar face. */
function levelSign(kit: Kit, deck: number, origin: V3, out: V3): void {
  const f = face(add(origin, [0, deck * STOREY, 0]), out);
  const housing = kit.mesh(kit.materials.darkSteel, deck);
  housing.box(f.at(0, 2.02, 0.035), [0.29, 0.29, 0.035], 0.012, f.yaw);
  housing.box(f.at(0, 1.55, 0.035), [0.29, 0.145, 0.035], 0.012, f.yaw);
  const panel = (v: number, hv: number, color: Rgb): void =>
    kit.mesh(kit.glow(color), deck).box(f.at(0, v, 0.072), [0.262, hv, 0.003], 0, f.yaw);
  panel(2.02, 0.262, [0.015, 0.13, 0.85]);
  panel(1.55, 0.118, [0.65, 0.75, 0.75]);
  lettering(kit, deck, f, "P", 0.34, 0, 2.02, 0.078, [1.8, 2.1, 2.3]);
  lettering(kit, deck, f, `L ${deck + 6}`, 0.14, 0, 1.55, 0.078, [0.01, 0.015, 0.03]);
  signLight(kit, f, 0, 1.9, 0.35, [0.12, 0.4, 1.5], 0.15, 5);
}

export function buildSigns(kit: Kit): void {
  neonSigns(kit);
  roofSign(kit);
  for (let d = 0; d < 3; d++) {
    // The ramp mirror of deck 1 hangs on the usual pillar.
    levelSign(kit, d, [d === 1 ? -20.36 : -12.36, 0, -6], [-1, 0, 0]);
    levelSign(kit, d, [19.64, 0, 6], [-1, 0, 0]);
  }
}
