/**
 * What the sim says about a square of the city, as a `Tile` of packages/newyork: outlines, roads and areas. The makers of
 * New York's blocks and streets then do the rest. A first version: every building is a box with a roof.
 */
import { Area, Building as Look, type Tile, TILE, UNIT } from "@vektor/newyork";
import {
  Building,
  Form,
  ITEMS,
  LaidRoad,
  PLOT,
  ROAD_WIDTHS,
  RoadKind,
  WORLD,
  Zone,
} from "@vektor/wayleave-wasm";

/** Copies of the sim's tables, for a worker. */
export interface Order {
  id: number;
  /** Of the tile: 0 up to 2 * WORLD / TILE. */
  column: number;
  row: number;
  /** `LaidRoad`s. */
  roads: Uint32Array<ArrayBuffer>;
  buildings: Uint32Array<ArrayBuffer>;
}

/** Tiles of packages/newyork are counted from the corner of its own, larger world. */
export const FIRST = 20 - WORLD / TILE;

/** Of roads, as packages/newyork counts them. */
const KINDS = [6, 4, 1, 6, 6, 3, 6, 9, 10, 6, 2] as const;

const step = (v: number) => Math.round(v * UNIT);

interface House {
  ring: number[];
  top: number;
  ground: number;
  kind: number;
  roof: number;
  floors: number;
}

export function makeTile({ column, row, roads, buildings }: Order): Tile {
  const x0 = column * TILE - WORLD;
  const z0 = row * TILE - WORLD;
  const f = new Float32Array(roads.buffer);
  const g = new Float32Array(buildings.buffer);
  const houses: House[] = [];
  const areas: { ring: number[]; kind: number }[] = [];
  const trees: number[] = [];

  for (let at = 0; at < buildings.length; at += Building.words) {
    const [x, y, z] = [g[at + Building.xF]!, g[at + Building.yF]!, g[at + Building.zF]!];
    const [bx, bz] = [g[at + Building.backF]!, g[at + Building.backF + 1]!];
    const size = buildings[at + Building.size]!;
    const look = buildings[at + Building.look]!;
    const [wide, deep] = [(size & 0xff) * PLOT, ((size >> 8) & 0xff) * PLOT];
    const [item, zone, floors, seed] = [
      (size >> 16) & 0xff,
      size >>> 24,
      (look >> 8) & 0xff,
      look >>> 16,
    ];
    /** A rectangle: middle and halves, across the front to the right and away from the road; clockwise from above. */
    const box = (a: number, b: number, w: number, d: number): number[] =>
      [
        [a - w, b - d],
        [a - w, b + d],
        [a + w, b + d],
        [a + w, b - d],
      ].flatMap(([u, v]) => [step(x - bz * u! + bx * v! - x0), step(z + bx * u! + bz * v! - z0)]);
    const lot = (kind: number) => areas.push({ ring: box(0, 0, wide / 2, deep / 2), kind });
    const house = (ring: number[], kind: number, height: number, more: Partial<House> = {}) =>
      houses.push({
        ring,
        kind,
        top: Math.round(height * 10),
        ground: Math.round(y * 10),
        roof: 0,
        floors,
        ...more,
      });
    const chance = (salt: number) => ((seed * (salt * 2 + 1) * 40503) >>> 7) % 100;
    if (g[at + Building.builtF]! < 1) {
      lot(Area.sand);
      continue;
    }
    if (item > 0) {
      const name = ITEMS[item - 1];
      if (name === "small-park") {
        lot(Area.grass);
        for (let i = 0; i < 9; i++)
          trees.push(
            ...box((chance(i) / 100 - 0.5) * wide, (chance(i + 20) / 100 - 0.5) * deep, 0, 0).slice(
              0,
              2,
            ),
          );
      } else {
        lot(Area.paved);
        house(box(0, 0, wide * 0.36, deep * 0.3), Look.civic, name === "primary-school" ? 8 : 24);
      }
      continue;
    }
    const front = -deep / 2;
    switch (zone) {
      case Zone.houses: {
        lot(Area.grass);
        const d = 4.2 + chance(1) / 60;
        house(
          box(0, front + 5 + d, Math.min(wide / 2 - 2.5, 5 + chance(2) / 40), d),
          Look.house,
          3.2 * floors + 3,
        );
        break;
      }
      case Zone.flats:
        lot(Area.grass);
        house(box(0, front + 3 + 7, wide / 2 - 1, 7), Look.masonry, 3.1 * floors + 1);
        break;
      case Zone.shops:
        lot(Area.paved);
        house(box(0, front + 7, wide / 2, 7), Look.row, 3.6 * floors + 1);
        break;
      case Zone.offices:
        lot(Area.paved);
        house(box(0, front + 4 + 10, wide / 2 - 3, 10), Look.glass, 3.9 * floors + 2);
        break;
      default:
        lot(Area.parking);
        house(box(0, front + deep * 0.55, wide / 2 - 4, deep * 0.32), Look.shed, 5 * floors + 3);
    }
  }
  houses.sort((a, b) => b.top - a.top);

  /** `heights` in decimetres over the water, 0 on the ground. */
  const lines: {
    points: number[];
    heights: number[];
    kind: number;
    width: number;
    way: number;
  }[] = [];
  for (let at = 0; at < roads.length; at += LaidRoad.words) {
    const c = f.subarray(at + LaidRoad.curveF, at + LaidRoad.curveF + 6);
    const y = f.subarray(at + LaidRoad.heightsF, at + LaidRoad.heightsF + 3);
    const parts = Math.max(1, Math.ceil(f[at + LaidRoad.lengthF]! / 12));
    const look = roads[at + LaidRoad.look]!;
    const [kind, form] = [look & 0xff, (look >> 8) & 0xff];
    if (form === Form.tunnel) continue;
    const high = (t: number): number => {
      const s = 1 - t;
      const h = s * s * y[0]! + 2 * s * t * y[1]! + t * t * y[2]!;
      return form === Form.bridge ? Math.max(1, Math.round(h * 10)) : 0;
    };
    let open: (typeof lines)[number] | null = null;
    let [px, pz] = [c[0]!, c[1]!];
    for (let i = 1; i <= parts; i++) {
      const t = i / parts;
      const s = 1 - t;
      const x = s * s * c[0]! + 2 * s * t * c[2]! + t * t * c[4]!;
      const z = s * s * c[1]! + 2 * s * t * c[3]! + t * t * c[5]!;
      const [mx, mz] = [(x + px) / 2 - x0, (z + pz) / 2 - z0];
      // Every piece belongs to the tile of its middle.
      if (mx >= 0 && mx < TILE && mz >= 0 && mz < TILE) {
        if (!open) {
          open = {
            points: [step(px - x0), step(pz - z0)],
            heights: [high((i - 1) / parts)],
            kind: KINDS[kind]!,
            width: ROAD_WIDTHS[kind]! * 4,
            way: Number(kind === RoadKind.oneWay || kind === RoadKind.ramp),
          };
          lines.push(open);
        }
        open.points.push(step(x - x0), step(z - z0));
        open.heights.push(high(t));
      } else open = null;
      [px, pz] = [x, z];
    }
  }
  lines.sort((a, b) => b.kind - a.kind);
  const n = houses.length;
  const none = new Uint8Array(n);
  return {
    buildings: {
      rings: new Uint16Array(n).fill(1),
      sizes: new Uint16Array(n).fill(4),
      points: Int16Array.from(houses.flatMap((h) => h.ring)),
      top: Uint16Array.from(houses, (h) => h.top),
      base: new Uint16Array(n),
      ground: Int16Array.from(houses, (h) => h.ground),
      kind: Uint8Array.from(houses, (h) => h.kind),
      roof: Uint8Array.from(houses, (h) => h.roof),
      roofHeight: new Uint16Array(n),
      mark: none,
      colour: new Uint16Array(n),
      roofColour: new Uint16Array(n),
      material: none,
      roofTurn: none,
      floors: Uint8Array.from(houses, (h) => h.floors),
    },
    roads: {
      sizes: Uint16Array.from(lines, (l) => l.points.length / 2),
      points: Int16Array.from(lines.flatMap((l) => l.points)),
      kind: Uint8Array.from(lines, (l) => l.kind),
      level: new Uint8Array(lines.length),
      width: Uint8Array.from(lines, (l) => l.width),
      way: Uint8Array.from(lines, (l) => l.way),
      height: Int16Array.from(lines.flatMap((l) => l.heights)),
      bridge: new Uint8Array(lines.length),
    },
    areas: {
      rings: new Uint16Array(areas.length).fill(1),
      sizes: new Uint16Array(areas.length).fill(4),
      points: Int16Array.from(areas.flatMap((a) => a.ring)),
      kind: Uint8Array.from(areas, (a) => a.kind),
    },
    trees: Int16Array.from(trees),
  };
}
