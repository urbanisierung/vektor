/** Makes a course out of the map: the way through its roads, rounded, with heights, room to both sides and signals. Used by `tool/course.ts` only. */
import { cornerOf, type Land, MARKED, type Tile, UNIT } from "@vektor/newyork/tile";
import type { Way, Waypoint } from "../cities/city.ts";
import { type Course, type CoursePoint, SPACING } from "./course.ts";
import { heightOf } from "./land.ts";

export interface PlacedTile {
  column: number;
  row: number;
  tile: Tile;
}
interface Edge {
  to: number;
  length: number;
  width: number;
  /** Metres above the sea at the far end; 0 on the ground. */
  deck: number;
  bridge: number;
}
interface Node {
  x: number;
  z: number;
  edges: Edge[];
}

/** Corners are rounded with a bell this wide, metres: 90 degrees become a bend of about 12 m. */
const ROUND = 14;
/** Heights are smoothed over this much of the way: little, or the street would leave the land that is drawn. */
const LEVEL = 5;
/** On ramps and bridges more: the picture has a road of its own there, this far above the map's at least. */
const RAMP_LEVEL = 16;
const LIFT = 0.12;
/** What of the pavement may be driven on. */
const KERB = 3.5;
/** From the edge of what may be driven on to a front. */
const FRONT = 0.6;
/** Room between the trusses of the Manhattan Bridge, and on its ramps between the posts of the roads above. */
const DECK = 5.2;
/** Elsewhere a bridge is as wide as its road in the map, within these; the other half of a dual carriageway is no wall. */
const NARROWEST = 3.6;
const WIDEST = 7;
/** A road beside a ramp that lies less than this above or below it has its parapet in the way, metres. */
const LEVELLED = 1.8;
/** Two junctions closer than this share a signal. */
const APART = 60;
/** Service roads and paths make no junction. */
const STREET = 6;

function graphOf(tiles: readonly PlacedTile[]): Node[] {
  const nodes: Node[] = [];
  const index = new Map<string, number>();
  const nodeAt = (x: number, z: number): number => {
    const key = `${Math.round(x * 2)},${Math.round(z * 2)}`;
    let i = index.get(key);
    if (i === undefined) {
      index.set(key, (i = nodes.length));
      nodes.push({ x, z, edges: [] });
    }
    return i;
  };
  for (const { column, row, tile } of tiles) {
    const [x0, z0] = cornerOf(column, row);
    const { sizes, points, kind, width, height, bridge } = tile.roads;
    let p = 0;
    sizes.forEach((size, road) => {
      let last = -1;
      for (let k = 0; k < size; k++, p++) {
        if (kind[road]! > STREET) continue;
        const here = nodeAt(x0 + points[p * 2]! / UNIT, z0 + points[p * 2 + 1]! / UNIT);
        if (last >= 0 && here !== last) {
          const [a, b] = [nodes[last]!, nodes[here]!];
          const all = {
            length: Math.hypot(a.x - b.x, a.z - b.z),
            width: width[road]! / 4,
            bridge: bridge[road]!,
          };
          a.edges.push({ ...all, to: here, deck: height[p]! / 10 });
          b.edges.push({ ...all, to: last, deck: height[p - 1]! / 10 });
        }
        last = here;
      }
    });
  }
  return nodes;
}

/** Of each node whether it hangs together with the most others. */
function mainland(nodes: readonly Node[]): boolean[] {
  const part = new Int32Array(nodes.length).fill(-1);
  const sizes: number[] = [];
  nodes.forEach((_, first) => {
    if (part[first]! >= 0) return;
    const open = [first];
    part[first] = sizes.length;
    let size = 0;
    for (let at = open.pop(); at !== undefined; at = open.pop()) {
      size++;
      for (const { to } of nodes[at]!.edges)
        if (part[to]! < 0) {
          part[to] = sizes.length;
          open.push(to);
        }
    }
    sizes.push(size);
  });
  const best = sizes.indexOf(Math.max(...sizes));
  return Array.from(part, (p) => p === best);
}

/** Narrow streets cost more, so that the way keeps to the avenues between two waypoints. */
const cost = ({ length, width }: Edge): number => length * (width >= 12 ? 1 : width >= 8 ? 2 : 6);

function wayBetween(nodes: readonly Node[], from: number, to: number): number[] {
  const far = new Map([[from, 0]]);
  const back = new Map<number, number>();
  const done = new Set<number>();
  const open = [{ node: from, d: 0 }];
  while (open.length > 0) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (open[i]!.d < open[best]!.d) best = i;
    const { node, d } = open.splice(best, 1)[0]!;
    if (done.has(node)) continue;
    done.add(node);
    if (node === to) break;
    for (const edge of nodes[node]!.edges) {
      const there = d + cost(edge);
      if (there >= (far.get(edge.to) ?? Infinity)) continue;
      far.set(edge.to, there);
      back.set(edge.to, node);
      open.push({ node: edge.to, d: there });
    }
  }
  const way = [to];
  while (way[0] !== from) {
    const before = back.get(way[0]!);
    if (before === undefined) throw new Error(`no way from ${from} to ${to}`);
    way.unshift(before);
  }
  return way;
}

/** Bell-weighted mean of `values` at every point; both ends stay where they are. */
function smooth(values: readonly number[], step: number, wide: number): number[] {
  const reach = Math.ceil((3 * wide) / step);
  return values.map((_, i) => {
    const r = Math.min(reach, i, values.length - 1 - i);
    let [sum, weight] = [0, 0];
    for (let k = -r; k <= r; k++) {
      const w = Math.exp(-0.5 * ((k * step) / wide) ** 2);
      sum += w * values[i + k]!;
      weight += w;
    }
    return sum / weight;
  });
}

const cell = (a: number): number => Math.floor(a / 32);

/** Walls of houses by squares of 32 m, for `clearance`. */
function wallsOf(
  tiles: readonly PlacedTile[],
  modelled: ReadonlySet<number>,
  passages: Way["passages"],
): Map<string, number[]> {
  const isPassage = (x: number, z: number): boolean =>
    passages.some(([px, pz]) => Math.hypot(x - px, z - pz) < 2);
  const cells = new Map<string, number[]>();
  for (const { column, row, tile } of tiles) {
    const [x0, z0] = cornerOf(column, row);
    const { rings, sizes, points, base, mark } = tile.buildings;
    let ring = 0;
    let p = 0;
    rings.forEach((count, building) => {
      // By the first point of the outline, for its courtyards too.
      const passage = isPassage(x0 + points[p * 2]! / UNIT, z0 + points[p * 2 + 1]! / UNIT);
      for (let r = 0; r < count; r++) {
        const size = sizes[ring++]!;
        for (let k = 0; k < size; k++) {
          // What begins above a lorry's height can be driven under.
          if (base[building]! > 45 || modelled.has(mark[building]!)) continue;
          if (passage) continue;
          const [i, j] = [p + k, p + ((k + 1) % size)];
          const wall = [i, i, j, j].map(
            (q, n) => points[q * 2 + (n % 2)]! / UNIT + (n % 2 ? z0 : x0),
          );
          for (
            let x = cell(Math.min(wall[0]!, wall[2]!));
            x <= cell(Math.max(wall[0]!, wall[2]!));
            x++
          )
            for (
              let z = cell(Math.min(wall[1]!, wall[3]!));
              z <= cell(Math.max(wall[1]!, wall[3]!));
              z++
            ) {
              const key = `${x},${z}`;
              const list = cells.get(key) ?? [];
              if (list.length === 0) cells.set(key, list);
              list.push(...wall);
            }
        }
        p += size;
      }
    });
  }
  return cells;
}

/** Metres to the nearest wall, at most 32. */
function clearance(cells: ReadonlyMap<string, number[]>, x: number, z: number): number {
  let best = 32;
  const [cx, cz] = [Math.floor(x / 32), Math.floor(z / 32)];
  for (let i = cx - 1; i <= cx + 1; i++)
    for (let j = cz - 1; j <= cz + 1; j++) {
      const walls = cells.get(`${i},${j}`);
      if (!walls) continue;
      for (let w = 0; w < walls.length; w += 4) {
        const [ax, az, bx, bz] = walls.slice(w, w + 4) as [number, number, number, number];
        const [dx, dz] = [bx - ax, bz - az];
        const t = Math.max(
          0,
          Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)),
        );
        best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
      }
    }
  return best;
}

/** Nearer to a front than this the line gives way, and by so much at most. */
const TIGHT = 9;
const GIVE = 7;
/** Metres to the first wall on the way of a unit vector, at most 24. */
function sight(
  cells: ReadonlyMap<string, number[]>,
  x: number,
  z: number,
  dx: number,
  dz: number,
): number {
  let best = 24;
  for (let i = cell(x) - 1; i <= cell(x) + 1; i++)
    for (let j = cell(z) - 1; j <= cell(z) + 1; j++) {
      const walls = cells.get(`${i},${j}`);
      if (!walls) continue;
      for (let w = 0; w < walls.length; w += 4) {
        const [ax, az, bx, bz] = walls.slice(w, w + 4) as [number, number, number, number];
        const [ex, ez] = [bx - ax, bz - az];
        const cross = dx * ez - dz * ex;
        if (Math.abs(cross) < 1e-9) continue;
        const t = ((ax - x) * ez - (az - z) * ex) / cross;
        const u = ((ax - x) * dz - (az - z) * dx) / cross;
        if (t >= 0 && u >= 0 && u <= 1) best = Math.min(best, t);
      }
    }
  return best;
}
/** Moves a line, a point a metre, away from fronts that are close to it. */
function centre(
  cells: ReadonlyMap<string, number[]>,
  xs: number[],
  zs: number[],
  deck: readonly boolean[],
): void {
  const side = (i: number): [number, number] => {
    const [a, b] = [Math.max(0, i - 4), Math.min(xs.length - 1, i + 4)];
    const [x, z] = [xs[b]! - xs[a]!, zs[b]! - zs[a]!];
    const long = Math.hypot(x, z) || 1;
    return [-z / long, x / long];
  };
  const sides = xs.map((_, i) => side(i));
  const shift = xs.map((x, i) => {
    if (deck[i]) return 0;
    const [rx, rz] = sides[i]!;
    const right = sight(cells, x, zs[i]!, rx, rz);
    const left = sight(cells, x, zs[i]!, -rx, -rz);
    if (Math.min(left, right) > TIGHT) return 0;
    const middle = (right - left) / 2;
    // No farther than out of the tight.
    const need = TIGHT - Math.min(left, right);
    return Math.sign(middle) * Math.min(Math.abs(middle), need, GIVE);
  });
  smooth(shift, 1, 12).forEach((d, i) => {
    xs[i] = xs[i]! + sides[i]![0] * d;
    zs[i] = zs[i]! + sides[i]![1] * d;
  });
}

/** From here on a line is no longer moved onto an axis. */
const OFF_AXIS = 12;
/** Moves a line, a point a metre, onto the axes that it runs beside. */
function straighten(xs: number[], zs: number[], axes: NonNullable<Way["axes"]>): void {
  for (const axis of axes) {
    const shifts = xs.map((x, i): [number, number] => {
      let [best, dx, dz] = [OFF_AXIS, 0, 0];
      axis.slice(1).forEach(([bx, bz], k) => {
        const [ax, az] = axis[k]!;
        const [ux, uz] = [bx - ax, bz - az];
        const t = ((x - ax) * ux + (zs[i]! - az) * uz) / (ux * ux + uz * uz);
        if (t < 0 || t > 1) return;
        const [ox, oz] = [ax + ux * t - x, az + uz * t - zs[i]!];
        if (Math.hypot(ox, oz) < best) [best, dx, dz] = [Math.hypot(ox, oz), ox, oz];
      });
      return [dx, dz];
    });
    for (const [line, k] of [
      [xs, 0],
      [zs, 1],
    ] as const)
      smooth(
        shifts.map((s) => s[k]!),
        1,
        ROUND,
      ).forEach((d, i) => (line[i] = line[i]! + d));
  }
}

/** Heights along the way: on the land as it lies, on ramps smooth and nowhere below the map's. */
function heights(
  raw: readonly { y: number; deck: number }[],
  above = false,
  /** Of ramps, which lie level across: the highest land under them. */
  floor?: readonly number[],
): number[] {
  const y = raw.map((p) => p.y);
  const [near, soft] = [smooth(y, 1, LEVEL), smooth(y, 1, RAMP_LEVEL)];
  // 1 on ramps, going over within some 20 m.
  const share = smooth(
    raw.map(({ deck }) => (deck ? 1 : 0)),
    1,
    8,
  );
  const mixed = near.map((v, i) => v + (soft[i]! - v) * share[i]!);
  const under = raw.map(({ deck }, i) =>
    deck || above
      ? Math.max(0, Math.max(y[i]!, floor?.[i] ?? -Infinity) + (deck ? LIFT : 0) - mixed[i]!)
      : 0,
  );
  const wide = under.map((_, i) => Math.max(...under.slice(Math.max(0, i - 20), i + 21)));
  return smooth(wide, 1, 12).map((lift, i) => mixed[i]! + lift);
}

interface Raised {
  a: Node;
  b: Node;
  /** Metres above the sea at both ends. */
  from: number;
  to: number;
  half: number;
}
/** Roads on viaducts, those of the picture's own bridges left out. */
const raisedOf = (nodes: readonly Node[]): Raised[] =>
  nodes.flatMap((a, i) =>
    a.edges.flatMap(({ to, deck, bridge, width }): Raised[] => {
      const b = nodes[to]!;
      const from = b.edges.find((e) => e.to === i)?.deck;
      return to < i || bridge || !deck || !from ? [] : [{ a, b, from, to: deck, half: width / 2 }];
    }),
  );
/** What `Way.narrow` leaves at a place. */
const tightAt = (narrow: NonNullable<Way["narrow"]>, x: number, z: number): number[] =>
  narrow
    .filter(({ from: [ax, az], to: [bx, bz] }) => {
      const [dx, dz] = [bx - ax, bz - az];
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(ax + dx * t - x, az + dz * t - z) < 15;
    })
    .map(({ half }) => half);
/** Room to the roads that run beside a ramp at its height. */
function beside(roads: readonly Raised[], x: number, y: number, z: number): number {
  let room = Infinity;
  for (const { a, b, from, to, half } of roads) {
    const [ux, uz] = [b.x - a.x, b.z - a.z];
    const t = ((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz || 1);
    if (t < 0 || t > 1 || Math.abs(from + (to - from) * t - y) > LEVELLED) continue;
    const away = Math.hypot(a.x + ux * t - x, a.z + uz * t - z);
    // Nearer than its own half: the course runs on it.
    if (away > half) room = Math.min(room, away - half);
  }
  return room;
}

export function courseFrom(
  tiles: readonly PlacedTile[],
  land: Land,
  { waypoints, links, streets = [], passages, centred, axes, above, narrow = [] }: Way,
  /** Marks of buildings that a model draws. */
  modelled: ReadonlySet<number> = MARKED,
): Course {
  const nodes = graphOf(tiles);
  const nearest = ([x, z]: Waypoint, main?: readonly boolean[]): number => {
    let best = -1;
    let d = Infinity;
    nodes.forEach((n, i) => {
      const away = Math.hypot(n.x - x, n.z - z);
      if (away < d && (!main || main[i]) && n.edges.some(({ width }) => width >= 8))
        [best, d] = [i, away];
    });
    return best;
  };
  for (const [a, b] of links) {
    const ends = [nearest(a), nearest(b)] as const;
    const [p, q] = [nodes[ends[0]]!, nodes[ends[1]]!];
    // Between two ends of a bridge it stays up there.
    const height = (n: Node, i: number): number =>
      centred
        ? Math.max(
            0,
            ...n.edges.map((e) => nodes[e.to]!.edges.find((back) => back.to === i)?.deck ?? 0),
          )
        : 0;
    const link = { length: Math.hypot(p.x - q.x, p.z - q.z), width: 14, bridge: 0 };
    const decks = [height(p, ends[0]), height(q, ends[1])] as const;
    p.edges.push({ ...link, to: ends[1], deck: decks[1] });
    q.edges.push({ ...link, to: ends[0], deck: decks[0] });
  }
  for (const street of streets) {
    const stops = street.map((p, i) =>
      i === 0 || i === street.length - 1
        ? nearest(p)
        : nodes.push({ x: p[0], z: p[1], edges: [] }) - 1,
    );
    stops.slice(1).forEach((to, i) => {
      const from = stops[i]!;
      const [p, q] = [nodes[from]!, nodes[to]!];
      const edge = { length: Math.hypot(p.x - q.x, p.z - q.z), width: 14, bridge: 0, deck: 0 };
      p.edges.push({ ...edge, to });
      q.edges.push({ ...edge, to: from });
    });
  }
  const main = mainland(nodes);
  const stops = waypoints.map((p) => nearest(p, main));
  const way = stops.slice(1).flatMap((stop, i) => {
    const part = wayBetween(nodes, stops[i]!, stop);
    return i === 0 ? part : part.slice(1);
  });

  // A waypoint beside the way: into a side street and back.
  for (let i = 1; i < way.length - 1;)
    if (way[i - 1] === way[i + 1]) {
      way.splice(i, 2);
      i = Math.max(1, i - 1);
    } else i++;

  // Every metre of the way.
  const raw: { x: number; z: number; y: number; half: number; deck: number }[] = [];
  const junctions: { at: number; turn: number; through: boolean }[] = [];
  let left = 0;
  for (let i = 1; i < way.length; i++) {
    const [a, b] = [nodes[way[i - 1]!]!, nodes[way[i]!]!];
    const edge = a.edges.find(({ to }) => to === way[i])!;
    const start = b.edges.find(
      ({ to, length }) => to === way[i - 1] && length === edge.length,
    )!.deck;
    // A street that crosses: two ways off that are neither where we come from nor where we go.
    if (i > 1) {
      const aside = a.edges.filter(({ to }) => to !== way[i] && to !== way[i - 2]);
      if (aside.length > 0 && !edge.bridge && !start) {
        const { to } = aside.reduce((m, e) => (e.width > m.width ? e : m));
        const bearing = (n: number): number => Math.atan2(nodes[n]!.x - a.x, nodes[n]!.z - a.z);
        const turn = bearing(to);
        const through = aside.some((e) => Math.cos(bearing(e.to) - turn) < -0.94);
        junctions.push({ at: raw.length, turn, through });
      }
    }
    for (; left < edge.length; left++) {
      const t = left / edge.length;
      const [x, z] = [a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t];
      const ground = heightOf(land, x, z);
      const from = start || heightOf(land, a.x, a.z);
      const to = edge.deck || heightOf(land, b.x, b.z);
      const y = start || edge.deck ? from + (to - from) * t : ground;
      raw.push({
        x,
        z,
        y,
        half: edge.width / 2,
        deck: edge.bridge || start || edge.deck ? DECK : 0,
      });
    }
    left -= edge.length;
  }

  const xs = smooth(
    raw.map(({ x }) => x),
    1,
    ROUND,
  );
  const zs = smooth(
    raw.map(({ z }) => z),
    1,
    ROUND,
  );
  const walls = wallsOf(tiles, modelled, passages);
  if (centred)
    centre(
      walls,
      xs,
      zs,
      raw.map(({ deck }) => deck > 0),
    );
  if (axes) straighten(xs, zs, axes);
  const floor = xs.map((x, i) => {
    if (!above || !raw[i]!.deck) return -Infinity;
    const [j, k] = [Math.max(0, i - 1), Math.min(xs.length - 1, i + 1)];
    const long = Math.hypot(xs[k]! - xs[j]!, zs[k]! - zs[j]!) || 1;
    const [rx, rz] = [-(zs[k]! - zs[j]!) / long, (xs[k]! - xs[j]!) / long];
    return Math.max(
      ...[-9, -6, -3, 0, 3, 6, 9].map((d) => heightOf(land, x + rx * d, zs[i]! + rz * d)),
    );
  });
  const ys = heights(raw, above, floor);
  // Rounding made it shorter: measured anew, a point every `SPACING`.
  const along = [0];
  for (let i = 1; i < xs.length; i++)
    along.push(along[i - 1]! + Math.hypot(xs[i]! - xs[i - 1]!, zs[i]! - zs[i - 1]!));
  const raised = raisedOf(nodes);
  const points: CoursePoint[] = [];
  for (let i = 1; i < xs.length; i++)
    while (points.length * SPACING <= along[i]!) {
      const t = (points.length * SPACING - along[i - 1]!) / (along[i]! - along[i - 1]! || 1);
      const mix = (v: readonly number[]): number => v[i - 1]! + (v[i]! - v[i - 1]!) * t;
      const [x, z] = [mix(xs), mix(zs)];
      const { half, deck } = raw[i]!;
      const room = deck
        ? centred
          ? Math.min(Math.max(half, NARROWEST), WIDEST)
          : Math.min(deck, beside(raised, x, mix(ys), z) - FRONT / 2)
        : Math.min(half + KERB, clearance(walls, x, z) - FRONT, ...tightAt(narrow, x, z));
      points.push({ x, y: mix(ys), z, half: room, road: half, left: 0, right: 0, deck: deck > 0 });
    }
  // It narrows gently: a wall never sticks out into the road.
  const tight = points.map((_, i) =>
    Math.min(...points.slice(Math.max(0, i - 3), i + 4).map(({ half }) => half)),
  );
  smooth(tight, 1, 1).forEach((half, i) => (points[i]!.half = half));
  points.forEach((p, i) => {
    p.road = Math.min(p.road, p.half - (p.deck ? 0 : 0.3));
    if (p.deck) return;
    const [a, b] = [points[Math.max(0, i - 1)]!, points[Math.min(points.length - 1, i + 1)]!];
    const long = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    // To the right of the way: x east, z south.
    const [rx, rz] = [-(b.z - a.z) / long, (b.x - a.x) / long];
    const side = (d: number): number =>
      (heightOf(land, p.x + rx * d, p.z + rz * d) - heightOf(land, p.x, p.z)) / Math.abs(d);
    [p.left, p.right] = [side(-p.half), side(p.half)];
  });
  const signals: Course["signals"] = [];
  for (const { at, turn, through } of junctions) {
    const s = along[at]!;
    if (s - (signals.at(-1)?.s ?? 0) < APART || along.at(-1)! - s < APART) continue;
    signals.push({ s, x: xs[at]!, z: zs[at]!, turn, through });
  }
  return { length: (points.length - 1) * SPACING, points, signals };
}
