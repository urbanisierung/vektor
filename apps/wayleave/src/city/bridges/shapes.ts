/** The unit shapes of bridges, all from -0.5 to 0.5 along x unless noted. */
import type { Material, MeshData } from "@vektor/engine";
import { Mesher } from "@vektor/shell";
import { PANEL, type PartName } from "./place";

const box = (): MeshData => {
  const m = new Mesher();
  m.box([0, 0, 0], [0.5, 0.5, 0.5]);
  return m.build();
};
/** Upright, a metre across. */
const column = (): MeshData => {
  const m = new Mesher();
  m.pipe(
    [
      [0, -0.5, 0],
      [0, 0.5, 0],
    ],
    0.5,
    20,
  );
  return m.build(0.7);
};
const side = (z: number) =>
  [
    [-0.5, -0.5, z],
    [-0.5, 0.5, z * 0.72],
    [0.5, -0.5, z * 0.72],
  ] as const;
/** Slopes down along x, front upright. */
const bank = (): MeshData => {
  const m = new Mesher();
  const [l, r] = [side(-0.5), side(0.5)];
  m.face(l, [0, 0, -1]);
  m.face(r, [0, 0, 1]);
  m.face([l[1], r[1], r[2], l[2]], [0, 1, 0]);
  m.face([l[0], r[0], r[1], l[1]], [-1, 0, 0]);
  return m.build();
};
/** Along x, true thickness across: only its length is stretched. */
const cable = (): MeshData => {
  const [radius, sides] = [0.07, 6];
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let k = 0; k <= sides; k++) {
    const a = (k / sides) * Math.PI * 2;
    const [y, z] = [Math.cos(a), Math.sin(a)];
    for (const x of [-0.5, 0.5]) vertices.push(x, y * radius, z * radius, 0, y, z, radius, 0);
    if (k === sides) break;
    const i = k * 2;
    indices.push(i, i + 3, i + 1, i, i + 2, i + 3);
  }
  return { vertices: Float32Array.from(vertices), indices: Uint32Array.from(indices) };
};
/** A panel of railing from the pavement up; `fine`: with its bars. */
const rail = (fine: boolean): MeshData => {
  const m = new Mesher();
  const bar = (x: number, y: number, hx: number, hy: number, hz: number) =>
    m.box([x / PANEL, y, 0], [hx / PANEL, hy, hz]);
  bar(0, 1.08, PANEL / 2, 0.035, 0.04);
  bar(0, 0.14, PANEL / 2, 0.02, 0.018);
  if (fine) {
    bar(-PANEL / 2, 0.55, 0.035, 0.55, 0.035);
    for (let x = -PANEL / 2 + 0.16; x < PANEL / 2 - 0.05; x += 0.14)
      bar(x, 0.6, 0.009, 0.46, 0.009);
  } else bar(0, 0.6, PANEL / 2, 0.02, 0.015);
  return m.build();
};

interface Stuff extends Material {
  mesh(): MeshData;
  surface?: string;
  near?: number;
  far?: number;
}
const CONCRETE = {
  surface: "cv-concrete",
  baseColor: [0.5, 0.49, 0.455],
  tiling: 0.2,
  roughness: 1,
  porosity: 0.5,
} as const;
const paint = (r: number, g: number, b: number) =>
  ({
    mesh: box,
    surface: "cv-plain",
    tiling: 0.2,
    baseColor: [r, g, b],
    roughness: 0.8,
    porosity: 0.12,
  }) as const;
const IRON = { baseColor: [0.07, 0.085, 0.09], roughness: 0.5, metallic: 0.3 } as const;

export const STUFFS: Readonly<Record<PartName, Stuff>> = {
  concrete: { ...CONCRETE, mesh: box },
  column: { ...CONCRETE, mesh: column },
  stone: {
    ...CONCRETE,
    mesh: box,
    surface: "cv-stone",
    tiling: 0.25,
    baseColor: [0.46, 0.44, 0.4],
  },
  white: paint(0.72, 0.73, 0.72),
  green: paint(0.1, 0.25, 0.21),
  red: paint(0.29, 0.075, 0.05),
  cable: { mesh: cable, baseColor: [0.62, 0.63, 0.64], roughness: 0.5, lines: true },
  rail: { ...IRON, mesh: () => rail(true), far: 180 },
  farRail: { ...IRON, mesh: () => rail(false), far: 1100 },
  beacon: { mesh: box, baseColor: [0.3, 0.02, 0.02], emissive: [30, 0.6, 0.4], atNight: true },
  mouth: { mesh: box, baseColor: [0.004, 0.004, 0.005], roughness: 1 },
  bank: {
    mesh: bank,
    surface: "cv-gravel",
    tiling: 0.3,
    baseColor: [0.2, 0.235, 0.09],
    roughness: 1,
  },
};
