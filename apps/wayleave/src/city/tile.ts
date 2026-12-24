/**
 * What the sim says about a square of the city, as a `Tile` of packages/newyork: outlines, roads and areas. The makers of
 * New York's blocks and streets then do the rest. A first version: every building is a box with a roof.
 */
import { Area, Building as Look, Extra, type Tile, TILE, UNIT } from "@vektor/newyork";
import {
  Building,
  Form,
  ITEMS,
  Junction,
  LaidNode,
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
  /** `LaidNode`s. */
  nodes: Uint32Array<ArrayBuffer>;
  buildings: Uint32Array<ArrayBuffer>;
}

/** Tiles of packages/newyork are counted from the corner of its own, larger world. */
export const FIRST = 20 - WORLD / TILE;

/** Of roads, as packages/newyork counts them. */
const KINDS = [6, 4, 1, 6, 6, 3, 6, 9, 10, 6, 2] as const;

const step = (v: number) => Math.round(v * UNIT);

interface Arm {
  id: number;
  kind: number;
  /** The road begins at the node. */
  start: boolean;
  ring: boolean;
  /** Out of the node. */
  x: number;
  z: number;
}

const fast = (kind: number) => kind === RoadKind.highway || kind === RoadKind.ramp;

/**
 * What `Extra` says about the ends of each road: who waits there, which sides a road leaves on, and how far the marks
 * stay away. By road id; the start's bits and the end's.
 */
function atNodes(roads: Uint32Array, nodes: Uint32Array): Map<number, [number, number]> {
  const f = new Float32Array(roads.buffer, roads.byteOffset, roads.length);
  const arms = new Map<number, Arm[]>();
  for (let at = 0; at < roads.length; at += LaidRoad.words) {
    const look = roads[at + LaidRoad.look]!;
    const kind = look & 0xff;
    if (((look >> 8) & 0xff) === Form.tunnel) continue;
    if (kind === RoadKind.path || kind === RoadKind.railway) continue;
    const c = at + LaidRoad.curveF;
    for (const [end, p] of [
      [LaidRoad.from, 0],
      [LaidRoad.to, 4],
    ] as const) {
      const [dx, dz] = [f[c + 2]! - f[c + p]!, f[c + 3]! - f[c + p + 1]!];
      const n = Math.hypot(dx, dz) || 1;
      const node = roads[at + end]!;
      let list = arms.get(node);
      if (!list) arms.set(node, (list = []));
      list.push({
        id: roads[at + LaidRoad.id]!,
        kind,
        start: p === 0,
        ring: look >>> 24 !== 0,
        x: dx / n,
        z: dz / n,
      });
    }
  }
  const out = new Map<number, [number, number]>();
  for (let at = 0; at < nodes.length; at += LaidNode.words) {
    const junction = nodes[at + LaidNode.look]! & 0xff;
    const list = arms.get(nodes[at + LaidNode.id]!);
    if (!list || list.length < 3) continue;
    if (junction === Junction.end || junction === Junction.bend || junction === Junction.merge)
      continue;
    const first = [nodes[at + LaidNode.first]!, nodes[at + LaidNode.first + 1]!];
    for (const arm of list) {
      if (fast(arm.kind)) continue;
      const atStart = arm.start;
      const ring = arm.ring;
      // Right of the way along the road's points.
      const sign = atStart ? 1 : -1;
      let [across, any, left, right] = [0, 0, false, false];
      for (const other of list) {
        if (other === arm || fast(other.kind)) continue;
        const half = ROAD_WIDTHS[other.kind]! / 2;
        any = Math.max(any, half);
        if (Math.abs(arm.x * other.z - arm.z * other.x) > 0.42) across = Math.max(across, half);
        const side = sign * (arm.x * other.z - arm.z * other.x);
        right ||= side > 0.35;
        left ||= side < -0.35;
      }
      let code = 0;
      if (junction === Junction.lights || junction === Junction.stop) code = 2;
      else if (junction === Junction.round) code = ring ? 0 : 3;
      else if (junction === Junction.major) code = first.includes(arm.id) ? 0 : 1;
      // Who leaves a one-way road's start waits for nothing.
      if (atStart && arm.kind === RoadKind.oneWay) code = 0;
      const back = Math.min(127, Math.round((across || any) * 2));
      let bits = out.get(arm.id);
      if (!bits) out.set(arm.id, (bits = [0, 0]));
      bits[atStart ? 0 : 1] = atStart
        ? (code << Extra.start) |
          (left ? Extra.startLeft : 0) |
          (right ? Extra.startRight : 0) |
          (back << Extra.startBack)
        : (code << Extra.end) |
          (left ? Extra.endLeft : 0) |
          (right ? Extra.endRight : 0) |
          (back << Extra.endBack);
    }
  }
  return out;
}

interface House {
  ring: number[];
  top: number;
  ground: number;
  kind: number;
  roof: number;
  floors: number;
}

export function makeTile({ column, row, roads, nodes, buildings }: Order): Tile {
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
    extra: number;
  }[] = [];
  const waits = atNodes(roads, nodes);
  for (let at = 0; at < roads.length; at += LaidRoad.words) {
    const c = f.subarray(at + LaidRoad.curveF, at + LaidRoad.curveF + 6);
    const y = f.subarray(at + LaidRoad.heightsF, at + LaidRoad.heightsF + 3);
    const look = roads[at + LaidRoad.look]!;
    // A roundabout is small: finer, so that it looks round.
    const long = look >>> 24 ? 3 : 12;
    const parts = Math.max(1, Math.ceil(f[at + LaidRoad.lengthF]! / long));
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
            extra: (kind + 1) | (look >>> 24 ? Extra.ring : 0),
          };
          if (i === 1) open.extra |= waits.get(roads[at + LaidRoad.id]!)?.[0] ?? 0;
          lines.push(open);
        }
        open.points.push(step(x - x0), step(z - z0));
        open.heights.push(high(t));
        if (i === parts) open.extra |= waits.get(roads[at + LaidRoad.id]!)?.[1] ?? 0;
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
      extra: Uint32Array.from(lines, (l) => l.extra >>> 0),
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
