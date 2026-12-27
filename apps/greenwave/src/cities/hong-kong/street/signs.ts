/** Neon over the street: bent tubes on dark boards, hung from steel arms that reach out over the lanes. Where: `make-signs.ts`. */
import { Mesher, type V3 } from "@vektor/shell";
import type { Material } from "@vektor/engine";
import { type Part, shine, type Stage } from "../../../part";
import places from "./signs.json";
import { strokes } from "./script";
import { HANG, SHAPES, type SignShape, sizeOf } from "./shapes";

type Rgb = readonly [number, number, number];
/** The board, the tubes of the writing, those around it, and the light they throw together. */
interface Style {
  field: Rgb;
  ink: Rgb;
  edge: Rgb;
  light: Rgb;
}
const RED: Rgb = [7, 0.32, 0.12];
const GREEN: Rgb = [0.4, 5.6, 1.2];
const GOLD: Rgb = [6.6, 3.1, 0.4];
const PINK: Rgb = [7, 0.55, 2.5];
const CYAN: Rgb = [0.5, 4.6, 5.8];
const WHITE: Rgb = [5.2, 5, 4.6];
const BLUE: Rgb = [0.5, 1.2, 8];
const STYLES: readonly Style[] = [
  { field: [0.16, 0.006, 0.004], ink: GOLD, edge: RED, light: [18, 4, 1] },
  { field: [0.004, 0.03, 0.016], ink: WHITE, edge: GREEN, light: [4, 15, 6] },
  { field: [0.012, 0.03, 0.012], ink: RED, edge: GREEN, light: [13, 8, 2] },
  { field: [0.1, 0.004, 0.004], ink: RED, edge: GOLD, light: [18, 5, 1] },
  { field: [0.006, 0.012, 0.06], ink: CYAN, edge: PINK, light: [9, 8, 14] },
  { field: [0.03, 0.005, 0.02], ink: PINK, edge: CYAN, light: [15, 5, 11] },
  { field: [0.01, 0.012, 0.03], ink: RED, edge: BLUE, light: [12, 3, 13] },
  { field: [0.008, 0.02, 0.014], ink: GREEN, edge: GOLD, light: [8, 14, 3] },
];
/** Half the thickness of a board, half the width of a tube, in letters. */
const [THICK, PEN] = [0.1, 0.036];
type P2 = readonly [number, number];
type Path = readonly P2[];

const box = (x0: number, y0: number, x1: number, y1: number, cut: number): Path => [
  [x0 + cut, y0],
  [x1 - cut, y0],
  [x1, y0 + cut],
  [x1, y1 - cut],
  [x1 - cut, y1],
  [x0 + cut, y1],
  [x0, y1 - cut],
  [x0, y0 + cut],
  [x0 + cut, y0],
];
const ring = (x: number, y: number, r: number, n = 20): Path =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [x + Math.sin(a) * r, y - Math.cos(a) * r] as const;
  });

/** Outlines of the boards, the tubes around them, and where the letters stand: x along the arm from its near edge, y up from the lower one. */
function layout({ word, kind }: SignShape, wide: number, high: number) {
  const mid = wide / 2;
  const outlines: Path[] = [];
  const tubes: Path[] = [];
  let letters: { at: P2; flat: boolean; size: number; word: string } = {
    at: [mid - 0.47, high - 0.45],
    flat: false,
    size: 0.94,
    word,
  };
  if (kind === "blade" || kind === "board") {
    outlines.push(box(0, 0, wide, high, 0.12));
    tubes.push(
      box(0.1, 0.1, wide - 0.1, high - 0.1, 0.12),
      box(0.2, 0.2, wide - 0.2, high - 0.2, 0.1),
    );
    if (kind === "board") {
      letters = { at: [mid - (word.length * 1.06) / 2, high - 0.32], flat: true, size: 1.06, word };
      // A wave below the words.
      tubes.push(
        Array.from(
          { length: 17 },
          (_, i) => [0.45 + ((wide - 0.9) * i) / 16, 0.44 + 0.09 * Math.sin(i * 1.6)] as const,
        ),
      );
    }
  } else if (kind === "coin") {
    // The pawnbrokers' sign of old: a bat with spread wings that holds a coin.
    const bat: Path = [
      [mid, high],
      [mid + 0.35, high - 0.25],
      [mid + 0.8, high - 0.1],
      [wide, high - 0.55],
      [wide - 0.12, high - 1.1],
      [mid + 0.75, high - 1.05],
      [mid + 0.45, high - 1.5],
      [mid, high - 1.62],
      [mid - 0.45, high - 1.5],
      [mid - 0.75, high - 1.05],
      [0.12, high - 1.1],
      [0, high - 0.55],
      [mid - 0.8, high - 0.1],
      [mid - 0.35, high - 0.25],
      [mid, high],
    ];
    const inner = bat.map(
      ([x, y]) => [mid + (x - mid) * 0.86, high - 0.78 + (y - high + 0.78) * 0.8] as const,
    );
    outlines.push(bat, ring(mid, 1.15, 1.15));
    tubes.push(inner, ring(mid, 1.15, 1.05, 28), ring(mid, 1.15, 0.94, 28));
    letters = { at: [mid - 0.6, 1.75], flat: false, size: 1.2, word: "押" };
  } else {
    outlines.push(ring(mid, high / 2, mid, 28));
    tubes.push(ring(mid, high / 2, mid - 0.09, 32), ring(mid, high / 2, mid - 0.2, 32));
    letters = { at: [mid - word.length * 0.49, high / 2 + 0.49], flat: true, size: 0.98, word };
    for (const s of [-1, 1])
      tubes.push(
        Array.from({ length: 9 }, (_, i) => {
          const a = ((i - 4) / 4) * 0.75;
          return [
            mid + Math.sin(a) * (mid - 0.42),
            high / 2 + s * Math.cos(a) * (mid - 0.42),
          ] as const;
        }),
      );
  }
  return { outlines, tubes, letters };
}

/** One letter is a metre; the lower edge at y 0, the near edge at z 0, the sign reaches out to +z. */
function shapes(sign: SignShape, wide: number, high: number) {
  const [board, ink, edge] = [new Mesher(), new Mesher(), new Mesher()];
  const { outlines, tubes, letters } = layout(sign, wide, high);
  const pieces = strokes(letters.word, letters.size, letters.flat);
  for (const side of [-1, 1]) {
    /** Seen from its side it reads from left to right. */
    const put = (x: number, y: number, proud: number): V3 => [
      side * (THICK + proud),
      y,
      side > 0 ? wide - x : x,
    ];
    const flat = (m: Mesher, corners: readonly P2[], proud: number): void =>
      m.face(
        corners.map(([x, y]) => put(x, y, proud)),
        [side, 0, 0],
      );
    const tube = (
      m: Mesher,
      x: number,
      y: number,
      dx: number,
      dy: number,
      half: number,
      pen: number,
    ): void =>
      flat(
        m,
        (
          [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ] as const
        ).map(
          ([u, v]) =>
            [
              x + dx * u * (half + pen) - dy * v * pen,
              y + dy * u * (half + pen) + dx * v * pen,
            ] as const,
        ),
        0.05,
      );
    // As fans around their middle: a bat's wings are hollow.
    for (const o of outlines) {
      const [cx, cy] = [
        o.reduce((n, p) => n + p[0], 0) / o.length,
        o.reduce((n, p) => n + p[1], 0) / o.length,
      ];
      for (let i = 0; i + 1 < o.length; i++) flat(board, [[cx, cy], o[i]!, o[i + 1]!], 0);
    }
    for (const t of tubes)
      for (let i = 0; i + 1 < t.length; i++) {
        const [[ax, ay], [bx, by]] = [t[i]!, t[i + 1]!];
        const long = Math.hypot(bx - ax, by - ay);
        tube(
          edge,
          (ax + bx) / 2,
          (ay + by) / 2,
          (bx - ax) / long,
          (by - ay) / long,
          long / 2,
          0.022,
        );
      }
    for (const [px, py, half, dx, dy] of pieces)
      tube(ink, letters.at[0] + px, letters.at[1] + py, dx, dy, half, PEN);
  }
  for (const o of outlines)
    for (let i = 0; i + 1 < o.length; i++) {
      const [[ax, ay], [bx, by]] = [o[i]!, o[i + 1]!];
      board.face(
        [
          [-THICK, ay, ax],
          [THICK, ay, ax],
          [THICK, by, bx],
          [-THICK, by, bx],
        ],
        [0, ax - bx, by - ay],
      );
    }
  return { board, ink, edge };
}

const paint = (field: Rgb, emissive?: Rgb): Material => ({
  baseColor: [...field],
  roughness: 0.4,
  ...(emissive && { emissive: [...emissive], atNight: true }),
});

export function createSigns({ engine }: Stage): Part {
  const signs = places as unknown as (readonly [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ])[];
  const transforms = engine.createTransforms(signs.length * 2);
  const matrices = new Float32Array(signs.length * 32);
  signs.forEach(([x, y, z, out, shape, size, from], i) => {
    const [s, c] = [Math.sin(out), Math.cos(out)];
    matrices.set(
      [
        c * size,
        0,
        -s * size,
        0,
        0,
        size,
        0,
        0,
        s * size,
        0,
        c * size,
        0,
        x + s * from,
        y,
        z + c * from,
        1,
      ],
      i * 32,
    );
    // The arm: a metre long, a metre high, from the wall outwards.
    const [wide, high] = sizeOf(shape);
    const reach = from + wide * size + 0.2;
    matrices.set(
      [c, 0, -s, 0, 0, 1, 0, 0, s * reach, 0, c * reach, 0, x, y + high * size, z, 1],
      i * 32 + 16,
    );
  });
  transforms.write(matrices);
  const add = (mesh: Mesher, material: Material, instances: number[], far: number): void => {
    engine.addBatch({
      mesh: engine.addMesh(mesh.build(20)),
      material: engine.addMaterial(material),
      transforms,
      instances: Uint32Array.from(instances),
      far,
      castsShadow: false,
    });
  };
  const arm = new Mesher();
  for (const side of [-0.16, 0.16]) {
    arm.box([side, HANG, 0.5], [0.045, 0.06, 0.5]);
    arm.box([side, HANG - 0.42, 0.5], [0.03, 0.035, 0.5]);
    for (let k = 0; k < 6; k++) {
      const [a, b] = [k / 6, (k + 1) / 6];
      const [low, high] = [HANG - 0.42, HANG];
      arm.face(
        [
          [side, k % 2 ? high : low, a],
          [side, k % 2 ? high : low, a + 0.015],
          [side, k % 2 ? low : high, b],
          [side, k % 2 ? low : high, b - 0.015],
        ],
        [side, 0, 0],
      );
    }
    arm.box([side, HANG / 2 - 0.1, 0.94], [0.025, HANG / 2 + 0.1, 0.006]);
  }
  add(
    arm,
    { baseColor: [0.09, 0.085, 0.08], roughness: 0.6, metallic: 0.3 },
    signs.map((_, i) => i * 2 + 1),
    260,
  );
  SHAPES.forEach((sign, n) => {
    const instances = signs.flatMap((s, i) => (s[4] === n ? [i * 2] : []));
    if (instances.length === 0) return;
    const { board, ink, edge } = shapes(sign, ...sizeOf(n));
    const style = STYLES[sign.style]!;
    add(
      board,
      paint(style.field, [style.light[0] * 0.012, style.light[1] * 0.012, style.light[2] * 0.012]),
      instances,
      900,
    );
    add(ink, paint([0.2, 0.2, 0.2], style.ink), instances, 700);
    add(edge, paint([0.2, 0.2, 0.2], style.edge), instances, 480);
  });

  // The nearest few throw their colour on the street.
  const NEAREST = 8;
  const best = new Int32Array(NEAREST);
  const away = new Float64Array(NEAREST);
  const { camera, environment, lights } = engine;
  return {
    update() {
      if (environment.lamps < 0.05) return;
      away.fill(80 ** 2);
      best.fill(-1);
      const [ex, ez] = [camera.position[0]!, camera.position[2]!];
      const [dx, dz] = [camera.target[0]! - ex, camera.target[2]! - ez];
      for (let i = 0; i < signs.length; i++) {
        const sign = signs[i]!;
        const [x, z] = [sign[0] - ex, sign[2] - ez];
        const d = x * x + z * z;
        if (d >= away[NEAREST - 1]! || x * dx + z * dz < -20) continue;
        let k = NEAREST - 1;
        for (; k > 0 && away[k - 1]! > d; k--) {
          away[k] = away[k - 1]!;
          best[k] = best[k - 1]!;
        }
        away[k] = d;
        best[k] = i;
      }
      for (let k = 0; k < NEAREST; k++) {
        if (best[k]! < 0) break;
        const [x, y, z, out, shape, size, from] = signs[best[k]!]!;
        const { light } = STYLES[SHAPES[shape]!.style]!;
        const on = environment.lamps * Math.min(1, (80 - Math.sqrt(away[k]!)) / 25) * 3;
        const reach = from + size;
        shine(
          lights,
          x + Math.sin(out) * reach,
          y - 0.4,
          z + Math.cos(out) * reach,
          22,
          light[0] * on,
          light[1] * on,
          light[2] * on,
        );
      }
    },
  };
}
