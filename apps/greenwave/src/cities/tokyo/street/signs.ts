/** Upright signs on the fronts, lit from within or of bent tubes: the light of a street there. Where they hang: `make-signs.ts`. */
import { Mesher, type V3 } from "@vektor/shell";
import type { Material } from "@vektor/engine";
import { type Part, shine, type Stage } from "../../../part";
import places from "./signs.json";
import { strokes, WORDS } from "./script";

type Rgb = readonly [number, number, number];
/** What a sign is painted with: its field, its writing, and the light it throws. */
interface Style {
  field: Rgb;
  ink: Rgb;
  light: Rgb;
}
const WHITE: Rgb = [4.2, 4, 3.6];
const DARK: Rgb = [0.02, 0.02, 0.025];
const STYLES: readonly Style[] = [
  { field: [3.6, 0.1, 0.06], ink: WHITE, light: [18, 1.5, 1] },
  { field: [2.8, 2.6, 2.3], ink: [0.25, 0.01, 0.01], light: [12, 11, 9] },
  { field: DARK, ink: [6, 0.35, 1.6], light: [16, 1.5, 6] },
  { field: [3.4, 1.9, 0.08], ink: [0.05, 0.01, 0.01], light: [14, 8, 1] },
  { field: [0.08, 0.35, 3.2], ink: WHITE, light: [1.5, 4, 18] },
  { field: DARK, ink: [0.3, 4.6, 5.6], light: [1.5, 12, 14] },
  { field: [0.05, 1.5, 0.4], ink: WHITE, light: [1, 12, 4] },
  { field: DARK, ink: [6.2, 2, 0.2], light: [16, 6, 1] },
];
/** Half the thickness of a case, half the width of a stroke, in letters. */
const THICK = 0.13;
const PEN = 0.052;
/** From the wall to the middle of a letter. */
const OUT = 0.78;

/** One letter is a metre; the lower edge at 0, the wall in the plane z = 0, the sign stands out to +z. */
function shapes(word: string): { box: Mesher; field: Mesher; ink: Mesher } {
  const [box, field, ink] = [new Mesher(), new Mesher(), new Mesher()];
  const high = [...word].length + 0.4;
  box.box([0, high / 2, OUT], [THICK, high / 2, 0.58], 0.03);
  for (const y of [0.35, high - 0.35]) box.box([0, y, 0.1], [0.04, 0.04, 0.12]);
  const pieces = strokes(word, 0.94);
  for (const side of [-1, 1]) {
    /** Seen from its side the word reads from left to right. */
    const put = (x: number, y: number, proud: number): V3 => [
      side * (THICK + proud),
      y,
      OUT - side * x,
    ];
    const plate = (half: number, low: number, top: number, proud: number, m: Mesher): void =>
      m.face(
        [
          put(-half, low, proud),
          put(half, low, proud),
          put(half, top, proud),
          put(-half, top, proud),
        ],
        [side, 0, 0],
      );
    plate(0.53, 0.05, high - 0.05, 0.008, field);
    for (const [px, py, half, dx, dy] of pieces) {
      const [x, y] = [px - 0.47, py + high - 0.23];
      const [a, b] = [half + PEN, PEN];
      ink.face(
        [
          [-a, -b],
          [a, -b],
          [a, b],
          [-a, b],
        ].map(([u, v]) => put(x + dx * u! - dy * v!, y + dy * u! + dx * v!, 0.02)),
        [side, 0, 0],
      );
    }
  }
  return { box, field, ink };
}

const paint = (emissive: Rgb): Material => ({
  baseColor: [0.35, 0.34, 0.32],
  roughness: 0.4,
  emissive: [...emissive],
  atNight: true,
});

export function createSigns({ engine }: Stage): Part {
  const signs = places as unknown as (readonly [number, number, number, number, number, number])[];
  const transforms = engine.createTransforms(signs.length);
  const matrices = new Float32Array(signs.length * 16);
  signs.forEach(([x, y, z, out, , size], i) => {
    const [s, c] = [Math.sin(out) * size, Math.cos(out) * size];
    matrices.set([c, 0, -s, 0, 0, size, 0, 0, s, 0, c, 0, x, y, z, 1], i * 16);
  });
  transforms.write(matrices);
  const metal = engine.addMaterial({
    baseColor: [0.06, 0.06, 0.065],
    roughness: 0.5,
    metallic: 0.4,
  });
  const fields = STYLES.map((s) => engine.addMaterial(paint(s.field)));
  const inks = STYLES.map((s) => engine.addMaterial(paint(s.ink)));
  /** The word says how it looks: a trade keeps its colours. */
  const styleOf = (word: number): number => (word * 5 + 2) % STYLES.length;
  WORDS.forEach((word, w) => {
    const instances = Uint32Array.from(signs.flatMap((s, i) => (s[4] === w ? [i] : [])));
    if (instances.length === 0) return;
    const { box, field, ink } = shapes(word);
    for (const [mesh, material, far] of [
      [box, metal, 500],
      [field, fields[styleOf(w)]!, 1400],
      [ink, inks[styleOf(w)]!, 420],
    ] as const)
      engine.addBatch({
        mesh: engine.addMesh(mesh.build(20)),
        material,
        transforms,
        instances,
        far,
        castsShadow: false,
      });
  });

  // The nearest few throw their colour on the street.
  const NEAREST = 6;
  const best = new Int32Array(NEAREST);
  const away = new Float64Array(NEAREST);
  const { camera, environment, lights } = engine;
  return {
    update() {
      if (environment.lamps < 0.05) return;
      away.fill(70 ** 2);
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
        const [x, y, z, out, word, size] = signs[best[k]!]!;
        const { light } = STYLES[styleOf(word)]!;
        const on = environment.lamps * Math.min(1, (70 - Math.sqrt(away[k]!)) / 20) * 2;
        shine(
          lights,
          x + Math.sin(out) * 1.8,
          y + size * 1.5,
          z + Math.cos(out) * 1.8,
          19,
          light[0] * on,
          light[1] * on,
          light[2] * on,
        );
      }
    },
  };
}
