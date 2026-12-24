import type { MeshData } from "@vektor/engine";
import { expect, test } from "vite-plus/test";
import { foldParasol, mouldParasol, type Prop, type PropName, PROPS } from "./props";
import { CLOTHES } from "./surfaces";

/** Null for a sound mesh, otherwise what is wrong with it. */
function problem({ vertices: v, indices }: MeshData): string | null {
  if (indices.length === 0) return "empty";
  if (!v.every(Number.isFinite)) return "not finite";
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t]! * 8, indices[t + 1]! * 8, indices[t + 2]! * 8];
    const e = (i: number, o: number): number => v[i + o]! - v[a + o]!;
    const n = [0, 1, 2].map(
      (o) => e(b, (o + 1) % 3) * e(c, (o + 2) % 3) - e(b, (o + 2) % 3) * e(c, (o + 1) % 3),
    );
    for (const i of [a, b, c])
      if (n[0]! * v[i + 3]! + n[1]! * v[i + 4]! + n[2]! * v[i + 5]! <= 0)
        return `triangle ${t / 3} faces inward`;
  }
  return null;
}

function extent({ parts }: Prop, axis: number): number {
  let [lo, hi] = [Infinity, -Infinity];
  for (const { mesh } of parts)
    for (let i = axis; i < mesh.vertices.length; i += 8) {
      lo = Math.min(lo, mesh.vertices[i]!);
      hi = Math.max(hi, mesh.vertices[i]!);
    }
  return hi - lo;
}
const triangles = (p: Prop): number => p.parts.reduce((s, q) => s + q.mesh.indices.length / 3, 0);

/** Stated sizes: axis (0 x, 1 y, 2 z), metres. */
const SIZES: Record<PropName, [number, number][]> = {
  lamp: [[1, 0.24]],
  striker: [[1, 0.78]],
  stake: [[1, 0.64]],
  parasolClosed: [[1, 1.05]],
  satchel: [
    [0, 0.26],
    [2, 0.08],
  ],
  coil: [[0, 0.2]],
  spade: [[1, 1.05]],
  pick: [[1, 0.9]],
  crook: [[1, 1.75]],
  broom: [[1, 1.4]],
  shears: [[1, 0.24]],
  book: [
    [0, 0.22],
    [1, 0.19],
  ],
  pencil: [[1, 0.17]],
  mug: [[1, 0.095]],
  sack: [[1, 0.6]],
  basket: [[0, 0.36]],
  spyglass: [[1, 0.45]],
  oar: [[1, 2.1]],
  rake: [
    [1, 1.7],
    [0, 0.6],
  ],
  fork: [
    [1, 1.6],
    [0, 0.5],
  ],
  // 2.6 m along the bend; less from end to end.
  rod: [[1, 2.4]],
  tray: [
    [0, 0.55],
    [2, 0.36],
  ],
  rolls: [[1, 0.43]],
  sheet: [
    [0, 0.62],
    [1, 0.55],
  ],
  cat: [[2, 0.45]],
  frog: [[2, 0.09]],
  candle: [[1, 0.17]],
  crate: [
    [0, 0.5],
    [1, 0.42],
    [2, 0.38],
  ],
  yard: [
    [0, 0.8],
    [1, 0.75],
  ],
};

/** Triangles a prop may have; 2000 unless said here. */
const MOST: Partial<Record<PropName, number>> = {
  lamp: 3200,
  rake: 1500,
  fork: 2500,
  rod: 1500,
  tray: 1500,
  rolls: 1500,
  sheet: 1500,
  cat: 1500,
  frog: 1500,
  candle: 1500,
  crate: 1500,
  yard: 1500,
};

/** Lowest and highest of one axis. */
function span({ parts }: Prop, axis: number): [number, number] {
  const all = parts.flatMap((p) => Array.from(p.mesh.vertices).filter((_, i) => i % 8 === axis));
  return [Math.min(...all), Math.max(...all)];
}

test.each(Object.keys(SIZES) as PropName[])("%s is sound and of its size", (name) => {
  const prop = PROPS[name]();
  for (const { mesh, layer } of prop.parts) {
    expect(problem(mesh)).toBeNull();
    expect(layer === "" || layer in CLOTHES.layers).toBe(true);
  }
  for (const [axis, size] of SIZES[name]) {
    expect(extent(prop, axis)).toBeGreaterThan(size * 0.85);
    expect(extent(prop, axis)).toBeLessThan(size * 1.15);
  }
  expect(triangles(prop)).toBeGreaterThan(50);
  expect(triangles(prop)).toBeLessThan(MOST[name] ?? 2000);
});

test("the lamp has glass to see through and a flame that shines", () => {
  const { parts } = PROPS.lamp();
  expect(parts.some((p) => p.opacity === 0.25)).toBe(true);
  expect(parts.some((p) => p.emissive?.[0] === 14 && p.layer === "")).toBe(true);
});

test("what is held or sat on lies where it should about its origin", () => {
  expect(span(PROPS.tray(), 2)[1]).toBeCloseTo(0, 2);
  expect(span(PROPS.crate(), 1)[1]).toBeCloseTo(0, 2);
  expect(span(PROPS.yard(), 1)[0]).toBeLessThan(-0.7);
  expect(span(PROPS.frog(), 1)[0]).toBeGreaterThan(-0.005);
  const [low, high] = span(PROPS.rolls(), 1);
  expect(low).toBeGreaterThan(0.14);
  expect(high).toBeLessThan(0.61);
  // The rod is pulled forwards, and its line hangs 1.6 m from the tip.
  const rod = PROPS.rod();
  expect(span(rod, 2)[0]).toBeLessThan(-0.6);
  const line = rod.parts.find((p) => p.layer === "")!;
  const [from, to] = span({ parts: [line] }, 1);
  expect(to - from).toBeCloseTo(1.6, 1);
});

test("the sheet drips and the candle burns", () => {
  expect(PROPS.sheet().parts.some((p) => p.opacity === 0.35 && p.layer === "")).toBe(true);
  expect(PROPS.candle().parts.some((p) => p.emissive?.[0] === 6 && p.layer === "")).toBe(true);
});

const FROM = new Float32Array([0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 3, 1, -2, 1]);

test("an open parasol has all bones at the handle", () => {
  const { bones, rest, parts } = mouldParasol();
  expect(bones).toBe(9);
  expect(rest.length).toBe(27);
  for (const { mesh, joints, weights, layer } of parts) {
    expect(problem(mesh)).toBeNull();
    expect(layer in CLOTHES.layers).toBe(true);
    expect(joints.length).toBe(mesh.vertices.length / 2);
    expect(weights.length).toBe(joints.length);
    expect(Math.max(...joints)).toBeLessThan(bones);
  }
  const m = new Float32Array(bones * 16);
  foldParasol(1, m, FROM);
  for (let i = 0; i < m.length; i++) expect(m[i]).toBeCloseTo(FROM[i % 16]!, 5);
});

test("the canopy is a metre wide open and lies along the shaft when closed", () => {
  const { bones, parts } = mouldParasol();
  const m = new Float32Array(bones * 16);
  const one = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const reach = (open: number): number => {
    foldParasol(open, m, one);
    let far = 0;
    for (const { mesh, joints, weights, layer } of parts) {
      if (layer !== "linen") continue;
      for (let i = 0; i < mesh.vertices.length / 8; i++) {
        const [x, y, z] = mesh.vertices.subarray(i * 8, i * 8 + 3);
        let [px, pz] = [0, 0];
        for (let k = 0; k < 4; k++) {
          const o = joints[i * 4 + k]! * 16;
          const w = weights[i * 4 + k]! / 255;
          px += w * (m[o]! * x! + m[o + 4]! * y! + m[o + 8]! * z! + m[o + 12]!);
          pz += w * (m[o + 2]! * x! + m[o + 6]! * y! + m[o + 10]! * z! + m[o + 14]!);
        }
        far = Math.max(far, Math.hypot(px, pz));
      }
    }
    return far;
  };
  expect(reach(1)).toBeGreaterThan(0.95);
  expect(reach(1)).toBeLessThan(1.05);
  expect(reach(0)).toBeLessThan(0.12);
});
