/** What stands and runs where: buildings by chunk and roads, read again only when the sim has changed them. */
import {
  Building,
  CHUNK,
  CHUNKS,
  type City,
  LaidRoad,
  PLOT,
  Plot,
  type Point,
  Road,
  ROAD_WIDTHS,
  Stat,
  WORLD,
} from "@vektor/wayleave-wasm";
import { type Curve, nearestOn, part, within } from "./strokes";

export interface House {
  id: number;
  x: number;
  y: number;
  z: number;
  /** Unit, away from its road. */
  backX: number;
  backZ: number;
  /** Halves, metres, along the road and away from it. */
  wide: number;
  deep: number;
  /** Over the ground, about. */
  tall: number;
  /** 0: grew, else 1 + place in `ITEMS`. */
  item: number;
  zone: number;
}
export interface Way {
  id: number;
  kind: number;
  curve: Curve;
  load: number;
}
/** Of placed things the sim knows no height. */
const ITEM_TALL = 14;
/** Farther a building does not reach out of its chunk. */
const REACH = 60;

interface Street {
  id: number;
  from: number;
  to: number;
  curve: Curve;
  length: number;
  width: number;
}

const column = (v: number): number =>
  Math.min(CHUNKS - 1, Math.max(0, Math.floor((v + WORLD) / CHUNK)));

export function createThings(city: City) {
  const chunks = new Map<number, { version: number; houses: House[] }>();
  let ways: Way[] = [];
  let version = -1;
  const plots = { version: -1, places: [] as Point[], bearings: new Map<string, number>() };

  const inChunk = (chunk: number): House[] => {
    const now = city.versions[chunk]!;
    const known = chunks.get(chunk);
    if (known?.version === now) return known.houses;
    const { words: w, floats: f } = city.buildings(chunk);
    const houses: House[] = [];
    for (let o = 0; o < w.length; o += Building.words) {
      const size = w[o + Building.size]!;
      const item = (size >> 16) & 0xff;
      houses.push({
        id: w[o + Building.id]!,
        x: f[o + Building.xF]!,
        y: f[o + Building.yF]!,
        z: f[o + Building.zF]!,
        backX: f[o + Building.backF]!,
        backZ: f[o + Building.backF + 1]!,
        wide: ((size & 0xff) * PLOT) / 2,
        deep: (((size >> 8) & 0xff) * PLOT) / 2,
        tall: item > 0 ? ITEM_TALL : 3.6 * ((w[o + Building.look]! >> 8) & 0xff) + 4,
        item,
        zone: size >>> 24,
      });
    }
    chunks.set(chunk, { version: now, houses });
    return houses;
  };
  /** The building over a place that is higher there than `over`, metres over its ground. */
  const houseAt = (x: number, z: number, over = 0): House | null => {
    for (let j = column(z - REACH); j <= column(z + REACH); j++)
      for (let i = column(x - REACH); i <= column(x + REACH); i++)
        for (const h of inChunk(j * CHUNKS + i)) {
          const [dx, dz] = [x - h.x, z - h.z];
          if (
            h.tall > over &&
            Math.abs(dx * h.backX + dz * h.backZ) < h.deep &&
            Math.abs(dx * h.backZ - dz * h.backX) < h.wide
          )
            return h;
        }
    return null;
  };
  const roads = (): Way[] => {
    if (version === city.stats[Stat.roads]) return ways;
    version = city.stats[Stat.roads]!;
    const { words: w, floats: f } = city.roads();
    ways = [];
    for (let o = 0; o < w.length; o += Road.words) {
      const c = o + Road.curveF;
      ways.push({
        id: w[o + Road.id]!,
        kind: w[o + Road.kind]! & 0xff,
        curve: [
          [f[c]!, f[c + 1]!],
          [f[c + 2]!, f[c + 3]!],
          [f[c + 4]!, f[c + 5]!],
        ],
        load: f[o + Road.loadF]!,
      });
    }
    return ways;
  };
  /** Streets by the crossings at their ends. */
  const net = { version: -1, streets: [] as Street[], at: new Map<number, Street[]>() };
  const streets = () => {
    if (net.version === city.stats[Stat.roads]) return net;
    net.version = city.stats[Stat.roads]!;
    net.streets = [];
    net.at.clear();
    const { words: w, floats: f } = city.laid().roads;
    for (let o = 0; o < w.length; o += LaidRoad.words) {
      const c = o + LaidRoad.curveF;
      const street: Street = {
        id: w[o + LaidRoad.id]!,
        from: w[o + LaidRoad.from]!,
        to: w[o + LaidRoad.to]!,
        curve: [
          [f[c]!, f[c + 1]!],
          [f[c + 2]!, f[c + 3]!],
          [f[c + 4]!, f[c + 5]!],
        ],
        length: f[o + LaidRoad.lengthF]!,
        width: ROAD_WIDTHS[w[o + LaidRoad.look]! & 0xff]!,
      };
      net.streets.push(street);
      for (const end of [street.from, street.to]) {
        const met = net.at.get(end);
        if (met) met.push(street);
        else net.at.set(end, [street]);
      }
    }
    return net;
  };
  /** Middles of all plots and the way back from their road, as of the last change of the roads. */
  const lots = () => {
    if (plots.version === city.stats[Stat.roads]) return plots;
    plots.version = city.stats[Stat.roads]!;
    const { words, floats } = city.plots();
    plots.places = [];
    plots.bearings.clear();
    for (let o = 0; o < words.length; o += Plot.words) {
      const p: Point = [floats[o + Plot.xF]!, floats[o + Plot.zF]!];
      plots.places.push(p);
      plots.bearings.set(`${p}`, floats[o + Plot.bearingF]!);
    }
    return plots;
  };
  /** The road whose edge lies nearest, at most `most` metres off. */
  const roadAt = (p: Point, most: number): { way: Way; yaw: number } | null => {
    let best: { way: Way; yaw: number } | null = null;
    let near = most;
    for (const way of roads()) {
      if (!within(way.curve, p, near + 20)) continue;
      const { away, yaw } = nearestOn(way.curve, p);
      const off = away - ROAD_WIDTHS[way.kind]! / 2;
      if (off < near) {
        near = off;
        best = { way, yaw };
      }
    }
    return best;
  };
  return {
    houseAt,
    roads,
    /** The buildings with these numbers, looked for around a place first. */
    houses(ids: ReadonlySet<number>, [x, z]: Point): House[] {
      const found: House[] = [];
      const [i, j] = [column(x), column(z)];
      for (let ring = 0; ring < CHUNKS && found.length < ids.size; ring++)
        for (let b = Math.max(0, j - ring); b <= Math.min(CHUNKS - 1, j + ring); b++)
          for (let a = Math.max(0, i - ring); a <= Math.min(CHUNKS - 1, i + ring); a++)
            if (Math.max(Math.abs(a - i), Math.abs(b - j)) === ring)
              found.push(...inChunk(b * CHUNKS + a).filter((h) => ids.has(h.id)));
      return found;
    },
    /** Whatever of the streets lies at most `metres` along them from a door, with their widths. */
    reach(door: Point, metres: number): [Curve, number][] {
      const home = roadAt(door, 12)?.way;
      const { streets: all, at } = streets();
      const own = home && all.find((s) => s.id === home.id);
      if (!own) return [];
      const away = new Map([
        [own.from, Math.hypot(own.curve[0][0] - door[0], own.curve[0][1] - door[1])],
        [own.to, Math.hypot(own.curve[2][0] - door[0], own.curve[2][1] - door[1])],
      ]);
      const next = [...away.keys()];
      while (next.length > 0) {
        const node = next.shift()!;
        for (const s of at.get(node)!) {
          const other = s.from === node ? s.to : s.from;
          const far = away.get(node)! + s.length;
          if (far < metres && far < (away.get(other) ?? Infinity)) {
            away.set(other, far);
            next.push(other);
          }
        }
      }
      const parts: [Curve, number][] = [];
      for (const s of all) {
        const [a, b] = [away.get(s.from) ?? Infinity, away.get(s.to) ?? Infinity];
        const [left, right] = [metres - a, metres - b].map((m) => Math.max(0, m / s.length));
        if (s === own || left! + right! >= 1) parts.push([s.curve, s.width]);
        else {
          if (left! > 0) parts.push([part(s.curve, left!), s.width]);
          const [p, q, r] = s.curve;
          if (right! > 0) parts.push([part([r, q, p], right!), s.width]);
        }
      }
      return parts;
    },
    lots: (): readonly Point[] => lots().places,
    bearing: (p: Point): number => lots().bearings.get(`${p}`) ?? 0,
    roadAt,
    /** What the eye sees first on its way to a place on the ground: a tower stands before the street behind it. */
    seen(eye: ArrayLike<number>, x: number, y: number, z: number): House | null {
      const [ex, ey, ez] = [eye[0]!, eye[1]!, eye[2]!];
      const drop = ey - y;
      // From where nothing is that high any more.
      const from = Math.max(0, 1 - 160 / Math.max(drop, 1));
      const steps = Math.min(120, Math.ceil(((1 - from) * Math.hypot(x - ex, z - ez)) / 4) + 1);
      for (let i = 0; i <= steps; i++) {
        const t = from + ((1 - from) * i) / steps;
        const [px, pz] = [ex + (x - ex) * t, ez + (z - ez) * t];
        const house = houseAt(px, pz, 0);
        if (house && ey - drop * t <= house.y + house.tall) return house;
      }
      return null;
    },
    /** Of the roof over a place, metres over the sea; 0 where none is. */
    roof(x: number, z: number): number {
      const house = houseAt(x, z);
      return house ? house.y + house.tall : 0;
    },
  };
}
export type Things = ReturnType<typeof createThings>;
