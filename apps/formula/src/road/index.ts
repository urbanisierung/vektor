/** The road, what lies beside it up to the walls, and plain walls. Built from the same formulas that the cars drive on. */
import type { MaterialId, MeshData } from "@vektor/engine";
import { type Edge, KERB, Surface } from "@vektor/formula-wasm";
import { extrude, strip } from "@vektor/racing";
import type { Part, Stage } from "../part";
import { SURFACES } from "../surfaces";
import { GROUND } from "./surfaces";

/** Metres of road in one mesh: small enough to be left out when out of sight. */
const PIECE = 96;
const STEP = 2;
const LINE = 0.15;
/** How far the ground goes on beyond the walls, sinking into the land. */
const SKIRT = 5;

export function createRoad({ engine, road }: Stage): Part {
  const tiled = (layer: string, tint = 1): MaterialId =>
    engine.addMaterial({
      baseColor: [tint, tint, tint],
      roughness: 1,
      layer: SURFACES[layer]!,
      tiling: 1 / GROUND.layers[layer]!,
      ...(layer === "asphalt" && { porosity: 0.7 }),
    });
  const plain = (r: number, g: number, b: number, roughness = 0.6): MaterialId =>
    engine.addMaterial({ baseColor: [r, g, b], roughness, porosity: 0.5 });
  const materials: Record<number, MaterialId> = {
    [Surface.asphalt]: tiled("asphalt"),
    [Surface.grass]: tiled("turf"),
    [Surface.gravel]: tiled("gravel"),
    [Surface.concrete]: tiled("concrete"),
  };
  const [red, white] = [plain(0.42, 0.018, 0.02), plain(0.74, 0.74, 0.72)];
  const wall = engine.addMaterial({ baseColor: [0.5, 0.52, 0.54], roughness: 0.45, metallic: 0.8 });

  const still = engine.createTransforms(1);
  still.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  const add = (data: MeshData, material: MaterialId, castsShadow = false): void => {
    if (!data.indices.length) return;
    engine.addBatch({
      mesh: engine.addMesh(data),
      material,
      transforms: still,
      instances: new Uint32Array([0]),
      castsShadow,
    });
  };

  const { nodes, length } = road;
  const index = (s: number): number =>
    Math.floor((((s % length) + length) % length) / (length / nodes.length)) % nodes.length;
  /** Between two nodes. */
  const edge = (s: number, right: boolean, key: keyof Edge): number => {
    const i = index(s);
    const t = (((s % length) + length) % length) / (length / nodes.length) - i;
    const [a, b] = [nodes[i]!, nodes[(i + 1) % nodes.length]!];
    const [p, q] = right ? [a.right, b.right] : [a.left, b.left];
    return p[key] + (q[key] - p[key]) * t;
  };
  const side = (s: number, right: boolean): Edge =>
    right ? nodes[index(s)]!.right : nodes[index(s)]!.left;

  for (let from = 0; from < length; from += PIECE) {
    const to = Math.min(length, from + PIECE);
    add(
      strip(road, from, to, STEP, 7, (s, out) => {
        const [l, r] = [edge(s, false, "width") - LINE, edge(s, true, "width") - LINE];
        out.set([-l, -l * 0.66, -l * 0.33, 0, r * 0.33, r * 0.66, r]);
      }),
      materials[Surface.asphalt]!,
    );
    for (const right of [false, true]) {
      const sign = right ? 1 : -1;
      /** Columns by their distance from the centre; left ones are written the other way round. */
      const band = (
        columns: number,
        out: (s: number, row: number[]) => void,
        material: MaterialId,
        keep?: (s: number, column: number) => boolean,
        lift?: (s: number, column: number) => number,
      ): void => {
        const row: number[] = [];
        const turn = (c: number): number => (right ? c : columns - 1 - c);
        add(
          strip(
            road,
            from,
            to,
            STEP,
            columns,
            (s, target) => {
              row.length = 0;
              out(s, row);
              for (let c = 0; c < columns; c++) target[c] = sign * row[turn(c)]!;
            },
            lift && ((s, c) => lift(s, turn(c))),
            keep && ((s, c) => keep(s, right ? c : columns - 2 - c)),
          ),
          material,
        );
      };
      const width = (s: number): number => edge(s, right, "width");
      band(2, (s, row) => row.push(width(s) - LINE, width(s)), white);
      const kerbed = (s: number): boolean => side(s, right).kerb > 0.004;
      for (const [colour, odd] of [
        [red, 0],
        [white, 1],
      ] as const)
        band(
          5,
          (s, row) => {
            const w = width(s);
            row.push(w, w + 0.3, w + 0.6 * KERB, w + 0.96, w + KERB);
          },
          colour,
          (s) => kerbed(s) && Math.floor(s / 2) % 2 === odd,
        );
      const used = new Set<number>();
      for (let s = from; s < to; s += STEP) used.add(side(s, right).near).add(side(s, right).far);
      for (const surface of used)
        band(
          11,
          (s, row) => {
            const w = width(s);
            const apron = Math.max(w + KERB, w + edge(s, right, "apron"));
            const end = Math.max(apron, edge(s, right, "wall"));
            row.push(w, w + KERB);
            for (const t of [0.33, 0.66, 1]) row.push(w + KERB + (apron - w - KERB) * t);
            for (const t of [0.25, 0.5, 0.75, 1]) row.push(apron + (end - apron) * t);
            row.push(end + SKIRT * 0.4, end + SKIRT);
          },
          materials[surface] ?? materials[Surface.grass]!,
          (s, column) => {
            if (column === 0 && kerbed(s)) return false;
            if (column >= 8)
              return surface === (used.has(Surface.grass) ? Surface.grass : [...used][0]);
            return (column < 4 ? side(s, right).near : side(s, right).far) === surface;
          },
          (_, column) => (column === 10 ? -1.2 : column === 9 ? -0.1 : 0),
        );
      add(
        extrude(
          road,
          from,
          to,
          STEP * 2,
          (s) => sign * edge(s, right, "wall"),
          (right
            ? [
                [0, -0.2],
                [0, 1],
                [0.25, 1],
                [0.25, -0.4],
              ]
            : [
                [-0.25, -0.4],
                [-0.25, 1],
                [0, 1],
                [0, -0.2],
              ]) as [number, number][],
        ),
        wall,
        true,
      );
    }
  }

  // The start line and the places of the grid: `pole` and the distance of 8 m in crates/formula.
  const paint = (s: number, long: number, d: number, wide: number): void =>
    add(
      strip(
        road,
        s,
        s + long,
        long,
        2,
        (_, out) => out.set([d - wide / 2, d + wide / 2]),
        () => 0.008,
      ),
      white,
    );
  paint(0, 0.5, 0, 2 * Math.min(edge(0, true, "width"), edge(0, false, "width")));
  for (let slot = 0; slot < 20; slot++) {
    const s = length - 9 - 8 * slot + 2.9;
    const d = slot % 2 ? 2.9 : -2.9;
    paint(s, 0.15, d, 2.6);
    paint(s - 1, 1, d - 1.3, 0.15);
    paint(s - 1, 1, d + 1.3, 0.15);
  }
  return { update() {} };
}
