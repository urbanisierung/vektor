/** Country roads, water and bales. */
import {
  type Engine,
  isLean,
  type Material,
  type MaterialId,
  type MeshData,
  type Rgb,
} from "@vektor/engine";
import { Shape } from "@vektor/shell/shape";
import { GROUND } from "../road/surfaces";
import { SURFACES } from "../surfaces";
import { type Country, FIELDS, FIRST_FIELD, type Land } from "./read";

export const ROAD_KINDS = [
  "motorway",
  "secondary",
  "tertiary",
  "unclassified",
  "residential",
  "service",
  "track",
  "cycleway",
  // Old runways.
  "concrete",
];
const STEP = 4;
/** Over the ground, or its triangles come through. */
const LIFT = 0.09;
const TILE = 512;

/** A line in metres with a point every `step`. */
export function dense(line: readonly number[], step: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i + 3 < line.length; i += 2) {
    const [ax, az, bx, bz] = [line[i]!, line[i + 1]!, line[i + 2]!, line[i + 3]!];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / step));
    for (let k = 0; k < n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  out.push([line.at(-2)!, line.at(-1)!]);
  return out;
}

type HeightAt = (x: number, z: number) => number;

/** Collects bands along lines into one mesh for every square of the land. */
export class Bands {
  private readonly tiles = new Map<
    string,
    { at: [number, number]; vertices: number[]; indices: number[] }
  >();

  /** `from` and `to`: metres right of the line. */
  add(
    points: readonly [number, number][],
    from: number,
    to: number,
    columns: number,
    heightAt: HeightAt,
    lift: number,
  ): void {
    const middle = points[points.length >> 1]!;
    const [i, k] = middle.map((v) => Math.floor(v / TILE)) as [number, number];
    const key = `${i},${k}`;
    let tile = this.tiles.get(key);
    if (!tile) {
      tile = { at: [(i + 0.5) * TILE, (k + 0.5) * TILE], vertices: [], indices: [] };
      this.tiles.set(key, tile);
    }
    const { at, vertices, indices } = tile;
    const first = vertices.length / 8;
    points.forEach(([x, z], n) => {
      const [a, b] = [points[Math.max(0, n - 1)]!, points[Math.min(points.length - 1, n + 1)]!];
      const run = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [dx, dz] = [(b[0] - a[0]) / run, (b[1] - a[1]) / run];
      for (let c = 0; c < columns; c++) {
        const d = from + ((to - from) * c) / (columns - 1);
        const [px, pz] = [x - dz * d, z + dx * d];
        const slope = [
          heightAt(px + 2, pz) - heightAt(px - 2, pz),
          heightAt(px, pz + 2) - heightAt(px, pz - 2),
        ];
        const long = Math.hypot(slope[0]!, 4, slope[1]!);
        // A road is level across where the land is not.
        const y =
          0.5 * (heightAt(px, pz) + heightAt(x, z)) +
          0.5 * Math.abs(heightAt(px, pz) - heightAt(x, z));
        vertices.push(
          px - at[0],
          y + lift,
          pz - at[1],
          -slope[0]! / long,
          4 / long,
          -slope[1]! / long,
          d,
          n * STEP,
        );
      }
    });
    for (let n = 0; n + 1 < points.length; n++)
      for (let c = 0; c + 1 < columns; c++) {
        const p = first + n * columns + c;
        indices.push(p, p + 1, p + columns, p + 1, p + columns + 1, p + columns);
      }
  }

  build(engine: Engine, material: MaterialId, far?: number): void {
    const all = [...this.tiles.values()];
    if (!all.length) return;
    const transforms = engine.createTransforms(all.length);
    const matrices = new Float32Array(all.length * 16);
    all.forEach(({ at, vertices, indices }, i) => {
      matrices.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, at[0], 0, at[1], 1], i * 16);
      engine.addBatch({
        mesh: engine.addMesh({
          vertices: new Float32Array(vertices),
          indices: new Uint32Array(indices),
        }),
        material,
        transforms,
        instances: new Uint32Array([i]),
        castsShadow: false,
        ...(far && { far }),
      });
    });
    transforms.write(matrices);
  }
}

export function createRoads(
  engine: Engine,
  roads: Country["roads"],
  heightAt: HeightAt,
  free: (x: number, z: number, reach: number) => boolean,
  /** At night street lamps stand along them and light them. */
  lamps?: Rgb,
): void {
  const [paved, loose, lines, slabs] = [new Bands(), new Bands(), new Bands(), new Bands()];
  for (const [kind, width, ...line] of roads) {
    const half = width! / 20;
    const name = ROAD_KINDS[kind!]!;
    const points = dense(
      line.map((v) => v / 10),
      STEP,
    );
    // The venue's own ground ends them.
    const pieces: [number, number][][] = [[]];
    for (const p of points) {
      if (free(p[0], p[1], half + 1)) pieces.at(-1)!.push(p);
      else if (pieces.at(-1)!.length) pieces.push([]);
    }
    for (const piece of pieces) {
      if (piece.length < 3) continue;
      const bands = name === "track" ? loose : name === "concrete" ? slabs : paved;
      bands.add(piece, -half, half, half > 4 ? 5 : 3, heightAt, LIFT);
      if (half > 3 && half < 6) {
        const inset = half - 0.35;
        for (const d of [-inset, inset])
          lines.add(piece, d - 0.08, d + 0.08, 2, heightAt, LIFT + 0.02);
        if (name === "secondary") lines.add(piece, -0.07, 0.07, 2, heightAt, LIFT + 0.02);
      }
    }
  }
  const tiled = (layer: string, tint: number, more: Partial<Material> = {}): MaterialId =>
    engine.addMaterial({
      baseColor: [tint, tint, tint * 0.97],
      roughness: 1,
      layer: SURFACES[layer]!,
      tiling: 1 / GROUND.layers[layer]!,
      porosity: 0.6,
      ...more,
    });
  const lit = lamps && {
    lit: true,
    atNight: true,
    emissive: [lamps[0] / 30, lamps[1] / 30, lamps[2] / 30] as const,
  };
  if (lamps) createStreetLamps(engine, roads, heightAt, free, lamps);
  paved.build(engine, tiled("asphalt", 1.7, lit));
  slabs.build(engine, tiled("concrete", 0.85));
  loose.build(engine, tiled("gravel", 0.62), 700);
  lines.build(engine, engine.addMaterial({ baseColor: [0.6, 0.6, 0.58], roughness: 0.6 }), 500);
}

/** Metres from lamp to lamp, and up to them. */
const LAMPS = { every: 38, high: 8 } as const;
/** Places of street lamps beside all roads that have some, by turns left and right: x and z. */
export function lampsAlong(roads: Country["roads"]): [number, number][] {
  return roads.flatMap(([kind, width, ...line]) => {
    if (!LIT.has(ROAD_KINDS[kind!]!)) return [];
    const points = dense(
      line.map((v) => v / 10),
      LAMPS.every,
    );
    return points.slice(1).map(([x, z], i): [number, number] => {
      const [ax, az] = points[i]!;
      const run = Math.hypot(x - ax, z - az) || 1;
      const out = (width! / 20 + 1) * (i % 2 ? 1 : -1);
      return [(x + ax) / 2 - ((z - az) / run) * out, (z + az) / 2 + ((x - ax) / run) * out];
    });
  });
}
const LIT = new Set(["motorway", "secondary", "tertiary", "unclassified", "residential"]);

/** Only their light: a dot that stays a pixel over kilometres. */
function createStreetLamps(
  engine: Engine,
  roads: Country["roads"],
  heightAt: HeightAt,
  free: (x: number, z: number, reach: number) => boolean,
  emissive: Rgb,
): void {
  const lean = isLean(engine.context.quality.tier);
  const all = lampsAlong(roads).filter(([x, z], i) => (!lean || i % 2 === 0) && free(x, z, 1));
  if (!all.length) return;
  const lamp = new Shape(undefined, null, true);
  lamp.lamp([0, LAMPS.high, 0], 0.22);
  const transforms = engine.createTransforms(all.length);
  const matrices = new Float32Array(all.length * 16);
  all.forEach(([x, z], i) =>
    matrices.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, heightAt(x, z), z, 1], i * 16),
  );
  transforms.write(matrices);
  engine.addBatch({
    mesh: engine.addMesh(lamp.build()),
    material: engine.addMaterial({
      lines: true,
      baseColor: [0.3, 0.3, 0.3],
      atNight: true,
      emissive,
    }),
    transforms,
    instances: Uint32Array.from({ length: all.length }, (_, i) => i),
    castsShadow: false,
  });
}

export function createWater(
  engine: Engine,
  { points, triangles }: Country["water"],
  /** Phones, too, draw waves and what it mirrors. */
  always = false,
  /** What a metre of it lets through. */
  clarity: Rgb = [0.5, 0.66, 0.55],
): void {
  if (!triangles.length) return;
  const vertices = new Float32Array((points.length / 3) * 8);
  for (let i = 0; i < points.length / 3; i++) {
    vertices.set(
      [points[i * 3]! / 10, points[i * 3 + 1]! / 10, points[i * 3 + 2]! / 10, 0, 1, 0, 0, 0],
      i * 8,
    );
  }
  const mesh: MeshData = { vertices, indices: new Uint32Array(triangles) };
  if (isLean(engine.context.quality.tier) && !always) {
    // Real water keeps a copy of the picture and its waves, 8 MB of a phone, for a stream seen from afar.
    const transforms = engine.createTransforms(1);
    transforms.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
    engine.addBatch({
      mesh: engine.addMesh(mesh),
      material: engine.addMaterial({ baseColor: [0.012, 0.022, 0.018], roughness: 0.08 }),
      transforms,
      instances: new Uint32Array([0]),
      castsShadow: false,
    });
    return;
  }
  engine.addWater({
    mesh,
    kind: "still",
    clarity,
  });
}

/** A bale lies along x, its middle at half its height. */
function bale(radius: number, long: number): MeshData {
  const [vertices, indices]: [number[], number[]] = [[], []];
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    for (const x of [-long / 2, long / 2])
      vertices.push(x, radius + s * radius, c * radius, 0, s, c, x, a * radius);
    if (i < n) {
      const p = i * 2;
      indices.push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
    }
  }
  for (const x of [-1, 1]) {
    const first = vertices.length / 8;
    vertices.push((x * long) / 2, radius, 0, x, 0, 0, 0, 0);
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      vertices.push(
        (x * long) / 2,
        radius + Math.sin(a) * radius,
        Math.cos(a) * radius,
        x,
        0,
        0,
        Math.cos(a),
        Math.sin(a),
      );
      if (i < n)
        indices.push(first, first + 1 + (x < 0 ? i + 1 : i), first + 1 + (x < 0 ? i : i + 1));
    }
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

/** Bales wait on some of the mown fields, a few wrapped in white. */
export function createBales(
  engine: Engine,
  { side, spacing, cover }: Land & { cover: Uint8Array },
  fields: Country["fields"],
  heightAt: HeightAt,
): void {
  if (isLean(engine.context.quality.tier)) return;
  const half = ((side - 1) * spacing) / 2;
  const found: [number[], number[]] = [[], []];
  const every = 9;
  for (let k = every; k < side - every; k += every)
    for (let i = every; i < side - every; i += every) {
      const field = cover[k * side + i]! - FIRST_FIELD;
      if (field < 0) continue;
      const kind = FIELDS[fields[field]![0]];
      if ((kind !== "mown" && kind !== "barley") || field % 3 !== 0) continue;
      const salt = Math.sin(i * 12.99 + k * 78.23) * 43758.5;
      const at = salt - Math.floor(salt);
      if (at < 0.35) continue;
      const [x, z] = [i * spacing - half + at * 14, k * spacing - half + ((at * 7) % 1) * 14];
      const yaw = (fields[field]![1] * Math.PI) / 180 + (at - 0.5);
      const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
      found[kind === "mown" ? 0 : 1].push(
        c,
        0,
        s,
        0,
        0,
        1,
        0,
        0,
        -s,
        0,
        c,
        0,
        x,
        heightAt(x, z) - 0.04,
        z,
        1,
      );
    }
  const mesh = engine.addMesh(bale(0.68, 1.25));
  const wrap = { baseColor: [0.62, 0.66, 0.6], roughness: 0.35 } as const;
  const straw = {
    baseColor: [0.85, 0.66, 0.34],
    roughness: 1,
    layer: SURFACES["crop"]!,
    tiling: 1,
  } as const;
  found.forEach((matrices, i) => {
    if (!matrices.length) return;
    const transforms = engine.createTransforms(matrices.length / 16);
    transforms.write(new Float32Array(matrices));
    engine.addBatch({
      mesh,
      material: engine.addMaterial(i ? straw : wrap),
      transforms,
      instances: Uint32Array.from({ length: matrices.length / 16 }, (_, n) => n),
      far: 1500,
    });
  });
}
