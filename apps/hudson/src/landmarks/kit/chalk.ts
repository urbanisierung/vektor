/** Cliffs over the sea along the map's own line: upright where the map's grid can only lean, a meadow up to the edge, and arches in the rock. */
import type { V3 } from "@vektor/shell";
import { noise } from "../dolomites/rock";
import { type Kit, type Level, STAND } from "./model";
import type { P2, Shape } from "./shape";
import type { StuffName } from "./stuffs";

/** x, z, metres of the land behind; inland lies on the right of the way. */
export type Edge = readonly (readonly [number, number, number])[];

export interface Coast {
  stuff: StuffName;
  /** Thin dark beds between the others. */
  band?: StuffName;
  cap: StuffName;
  seed: number;
  /** Longest piece of wall, and metres from bed to bed. */
  cut?: number;
  bed?: number;
  /** Metres by which its face goes in and out, and how far its foot stands out for every metre of height. */
  rough?: number;
  lean?: number;
  /** All edges of the coast: on a narrow headland the meadow ends before the other side. */
  shores?: readonly Edge[];
  /** Share of their height that the ends have left where they go into the hill: 1, or less where the hill falls away. */
  ends?: number;
}

interface Column {
  p: P2;
  /** Towards the sea. */
  out: P2;
  lip: number;
  along: number;
}

/** The line cut into pieces, with a normal that does not jump at every corner, and back into the hill at both ends. */
function columnsOf(edge: Edge, cut: number, ends = 1): Column[] {
  const points: [number, number, number, number][] = [];
  let along = 0;
  edge.forEach(([x, z, lip], i) => {
    const before = edge[i - 1];
    if (before) {
      const long = Math.hypot(x - before[0], z - before[1]);
      const n = Math.max(1, Math.round(long / cut));
      for (let k = 1; k < n; k++) {
        const t = k / n;
        points.push([
          before[0] + (x - before[0]) * t,
          before[1] + (z - before[1]) * t,
          before[2] + (lip - before[2]) * t,
          along + long * t,
        ]);
      }
      along += long;
    }
    points.push([x, z, lip, along]);
  });
  const reach = Math.max(1, Math.round(24 / cut));
  const list = points.map(([x, z, lip, s], i): Column => {
    const a = points[Math.max(0, i - reach)]!;
    const b = points[Math.min(points.length - 1, i + reach)]!;
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(dx, dz) || 1;
    return { p: [x, z], out: [dz / l, -dx / l], lip, along: s };
  });
  const turn = (c: Column, side: number): Column => ({
    p: [c.p[0] - c.out[0] * 95, c.p[1] - c.out[1] * 95],
    out: [c.out[1] * side, -c.out[0] * side],
    lip: c.lip * ends,
    along: c.along + side * 95,
  });
  return [turn(list[0]!, 1), ...list, turn(list.at(-1)!, -1)];
}

/** Rounds what was drawn into these shapes since `from`: corners blunter than 62 degrees share their light, as weathered rock has no facets. */
function soften(shapes: readonly Shape[], from: readonly number[]): void {
  const SHARP = Math.cos((62 * Math.PI) / 180);
  const meeting = new Map<string, V3[]>();
  const all: { v: number[]; i: number; key: string; n: V3 }[] = [];
  shapes.forEach(({ vertices: v }, k) => {
    for (let i = from[k]!; i < v.length; i += 8) {
      const key = `${Math.round(v[i]! * 20)} ${Math.round(v[i + 1]! * 20)} ${Math.round(v[i + 2]! * 20)}`;
      const n: V3 = [v[i + 3]!, v[i + 4]!, v[i + 5]!];
      all.push({ v, i, key, n });
      const list = meeting.get(key);
      if (list) list.push(n);
      else meeting.set(key, [n]);
    }
  });
  for (const { v, i, key, n } of all) {
    const sum: [number, number, number] = [0, 0, 0];
    for (const o of meeting.get(key)!)
      if (o[0] * n[0] + o[1] * n[1] + o[2] * n[2] > SHARP)
        for (const q of [0, 1, 2] as const) sum[q] += o[q];
    const long = Math.hypot(...sum) || 1;
    for (const q of [0, 1, 2] as const) v[i + 3 + q] = sum[q] / long;
  }
}

/** Metres from a point on the edge inland to where the sea is again. */
function widthOf([x, z]: P2, [ox, oz]: P2, shores: readonly Edge[]): number {
  let least = Infinity;
  for (const shore of shores)
    for (let i = 1; i < shore.length; i++) {
      const [ax, az] = shore[i - 1]!;
      const [bx, bz] = shore[i]!;
      const [dx, dz] = [bx - ax, bz - az];
      // p - out * t = a + d * u
      const det = -ox * dz + oz * dx;
      if (Math.abs(det) < 1e-9) continue;
      const t = ((ax - x) * dz - (az - z) * dx) / det;
      const u = ((ax - x) * -oz + (az - z) * ox) / det;
      if (t > 12 && t < least && u >= 0 && u <= 1) least = t;
    }
  return least;
}

const quad = (
  shape: ReturnType<Kit["near"]>,
  p: readonly V3[],
  q: readonly V3[],
  j: number,
  n: V3,
): void => {
  shape.facing([p[j]!, q[j]!, q[j + 1]!], n);
  shape.facing([p[j]!, q[j + 1]!, p[j + 1]!], n);
};

function face(
  kit: Kit,
  at: V3,
  edge: Edge,
  c: Coast,
  level: Level,
  cut: number,
  bed: number,
): void {
  const { rough = 5, lean = 0.1, seed, band } = c;
  const columns = columnsOf(edge, cut, c.ends);
  const most = Math.max(...edge.map((e) => e[2]));
  const beds = Math.max(1, Math.round(most / bed));
  // From the foot up: a bed of rock, then a thin dark one.
  const levels: number[] = [-0.08];
  for (let j = 1; j <= beds; j++) {
    if (band && level === "near" && j < beds) levels.push(j / beds - 0.016, j / beds + 0.002);
    else levels.push(j / beds);
  }
  const points = columns.map(({ p, out, lip, along }) => {
    const wall = levels.map((t): V3 => {
      const y =
        lip * t +
        (t > 0.05
          ? 1.3 * noise(along / 70, t * 2, seed + 6) +
            (t > 0.99 ? 2.2 * noise(along / 26, 2, seed + 7) : 0)
          : 0);
      const s = along / 40;
      const runnel =
        noise(s, t * 0.9, seed) +
        0.6 * noise(s * 2.7, t * 1.6, seed + 1) +
        0.35 * noise(s * 8, t * 6, seed + 2);
      const scree = Math.max(0, 1 - y / 9) * (5 + 4 * noise(s * 2, 0, seed + 3));
      const d =
        2 +
        (1 - t) * lip * lean +
        rough * runnel * Math.min(1, lip / 40) * (0.5 + 0.5 * (1 - t)) +
        scree;
      return [p[0] + out[0] * d - at[0], Math.max(-7, y) - at[1], p[1] + out[1] * d - at[2]];
    });
    const deep = c.shores ? widthOf(p, out, c.shores) - 3 : Infinity;
    const back = ([far, y]: P2): V3 => {
      const d = Math.min(far, deep);
      return [p[0] - out[0] * d - at[0], y - at[1], p[1] - out[1] * d - at[2]];
    };
    return {
      wall,
      top: [wall.at(-1)!, back([22, lip + 0.9]), back([80, lip + 0.7]), back([122, lip - 9])],
    };
  });
  const rock = [kit[level](c.stuff), ...(band ? [kit[level](band)] : [])];
  const from = rock.map((shape) => shape.vertices.length);
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1]!, points[i]!];
    const o = columns[i]!.out;
    for (let j = 0; j + 1 < levels.length; j++) {
      // The dark beds come and go.
      const thin =
        band &&
        level === "near" &&
        j % 2 === 1 &&
        noise(columns[i]!.along / 90, j * 1.7, seed + 9) > -0.12;
      quad(kit[level](thin ? band : c.stuff), a.wall, b.wall, j, [o[0], 0.1, o[1]]);
    }
    // The ends have no meadow: there the wall runs into the hill.
    if (i === 1 || i === points.length - 1) continue;
    for (let j = 0; j < 3; j++) quad(kit[level](c.cap), a.top, b.top, j, [0, 1, 0]);
  }
  soften(rock, from);
}

export function coast(kit: Kit, at: V3, edge: Edge, c: Coast): void {
  const { cut = 14, bed = 11 } = c;
  face(kit, at, edge, c, "near", cut, bed);
  face(kit, at, edge, c, "far", cut * 7, 200);
  const columns = columnsOf(edge, 90).slice(1, -1);
  columns.slice(1).forEach((b, i) => {
    const a = columns[i]!;
    const lip = Math.min(a.lip, b.lip);
    if (lip < 8) return;
    const inside = (q: Column): V3 => [
      q.p[0] - q.out[0] * 12 - at[0],
      lip / 2 - at[1],
      q.p[1] - q.out[1] * 12 - at[2],
    ];
    kit.solid(inside(a), inside(b), 24, lip, STAND);
  });
}

export interface Gate {
  /** Where it leaves the cliff, and its foot in the sea. */
  from: P2;
  to: P2;
  /** Heights of its back at both ends, and its thickness there. */
  tops: P2;
  thick: P2;
  /** The opening: its middle along the way, 0..1, its width, the height of its crown. */
  hole: { t: number; wide: number; high: number };
  stuff: StuffName;
  band?: StuffName;
  seed: number;
}

/** What of a polygon lies above (`up`) or below a height. */
const clip = (points: V3[], y: number, up: boolean): V3[] =>
  points.flatMap((a, i) => {
    const b = points[(i + 1) % points.length]!;
    const [p, q] = [(a[1] - y) * (up ? 1 : -1), (b[1] - y) * (up ? 1 : -1)];
    const t = p / (p - q);
    const cut: V3 = [a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t];
    return p >= 0 ? (q >= 0 ? [a] : [a, cut]) : q >= 0 ? [cut] : [];
  });
/** A triangle of rock with the thin dark beds of flint in it: cut where they run through. */
function bedded(
  kit: Kit,
  level: Level,
  tri: readonly V3[],
  out: V3,
  stuff: StuffName,
  band?: StuffName,
): void {
  if (!band || level === "far") {
    kit[level](stuff).facing(tri, out);
    return;
  }
  const BED = 9;
  const low = Math.min(...tri.map((p) => p[1]));
  const high = Math.max(...tri.map((p) => p[1]));
  const edges = [low];
  for (let k = Math.ceil(low / BED); k * BED < high; k++) edges.push(k * BED, k * BED + 0.55);
  edges.push(high + 1);
  for (let k = 1; k < edges.length; k++) {
    if (edges[k]! <= low) continue;
    const piece = clip(clip([...tri], edges[k - 1]!, true), edges[k]!, false);
    if (piece.length > 2) kit[level](k % 2 === 0 ? band : stuff).facing(piece, out);
  }
}

/** An arch of rock that wades into the sea: two faces around the opening, its vault, and its back. */
export function gate(kit: Kit, at: V3, g: Gate): void {
  const [dx, dz] = [g.to[0] - g.from[0], g.to[1] - g.from[1]];
  const long = Math.hypot(dx, dz);
  const [ux, uz] = [dx / long, dz / long];
  const { wide, high } = g.hole;
  const middle = g.hole.t * long;
  const back = (x: number): number => {
    const t = Math.min(1, Math.max(0, x / long));
    return g.tops[0] + (g.tops[1] - g.tops[0]) * t ** 1.4;
  };
  const half = (x: number, y: number): number => {
    const t = Math.min(1, Math.max(0, x / long));
    return (
      ((g.thick[0] + (g.thick[1] - g.thick[0]) * t) / 2) *
      (1.12 - 0.3 * Math.max(0, y / back(x)) ** 2)
    );
  };
  const draw = (level: Level, n: number, rows: number): void => {
    // Around the opening from the cliff's side over the crown to the foot in the sea: a point of the opening, one of the outline.
    const lines = Array.from({ length: n + 1 }, (_, i): [P2, P2] => {
      const a = Math.PI * (1 - i / n);
      const lift = Math.max(0, Math.sin(a)) ** 0.8;
      const hole: P2 = [
        middle + Math.cos(a) * (wide / 2) * (1 + 0.16 * Math.sin(2 * a) ** 2),
        -9 + (high + 9) * lift,
      ];
      // The same angle on the outline: up the land's side, along the back, down the seaward foot.
      const s = i / n;
      const edge: [number, number] =
        s < 0.3
          ? [-14, -9 + (back(0) + 9) * (s / 0.3)]
          : s < 0.72
            ? [-14 + (long - 3 + 14) * ((s - 0.3) / 0.42), 0]
            : [
                long - 3 + 10 * ((s - 0.72) / 0.28) ** 1.5,
                -9 + (g.tops[1] + 9) * (1 - (s - 0.72) / 0.28),
              ];
      if (s >= 0.3 && s < 0.72) edge[1] = back(edge[0]);
      return [hole, edge];
    });
    const point = (x: number, y: number, side: number): V3 => {
      const wild = level === "near" ? 1 : 0;
      const q =
        noise(x * 0.07 + side * 9, y * 0.06, g.seed) +
        0.6 * noise(x * 0.19, y * 0.16 + side * 5, g.seed + 1);
      const off = side * (half(x, y) + 2.6 * wild * q);
      const along = x + 1.6 * wild * noise(y * 0.15, side * 3, g.seed + 2);
      return [
        g.from[0] + ux * along - uz * off - at[0],
        y + (y > 3 ? 1.1 * wild * noise(x * 0.16, side * 2 + 3, g.seed + 3) : 0) - at[1],
        g.from[1] + uz * along + ux * off - at[2],
      ];
    };
    const sheet = (
      at4: (i: number, j: number) => V3,
      across: number,
      out: (i: number, j: number) => V3,
    ): void => {
      for (let i = 0; i < n; i++)
        for (let j = 0; j < across; j++) {
          const [a, b, c, d] = [at4(i, j), at4(i + 1, j), at4(i + 1, j + 1), at4(i, j + 1)];
          const o = out(i, j);
          bedded(kit, level, [a, b, c], o, g.stuff, g.band);
          bedded(kit, level, [a, c, d], o, g.stuff, g.band);
        }
    };
    for (const side of [-1, 1])
      sheet(
        (i, j) => {
          const [h, e] = lines[i]!;
          const t = j / rows;
          return point(h[0] + (e[0] - h[0]) * t, h[1] + (e[1] - h[1]) * t, side);
        },
        rows,
        () => [-uz * side, 0.05, ux * side],
      );
    const across = level === "near" ? 5 : 1;
    // The vault looks to the middle of the opening, the back away from it.
    for (const k of [0, 1] as const)
      sheet(
        (i, j) => point(lines[i]![k][0], lines[i]![k][1], (j / across) * 2 - 1),
        across,
        (i) => {
          const [x, y] = lines[i]![k];
          const [p, q] = [x - middle, y - high * 0.4];
          const sign = k === 0 ? -1 : 1;
          return [ux * p * sign, q * sign, uz * p * sign];
        },
      );
  };
  const rock = [kit.near(g.stuff), ...(g.band ? [kit.near(g.band)] : [])];
  const from = rock.map((shape) => shape.vertices.length);
  draw("near", 30, 6);
  soften(rock, from);
  draw("far", 12, 1);
  const spot = (x: number, y: number): V3 => [
    g.from[0] + ux * x - at[0],
    y - at[1],
    g.from[1] + uz * x - at[2],
  ];
  const [a, b] = [middle - wide / 2 - 2, middle + wide / 2 + 2];
  kit.solid(spot(-10, g.tops[0] / 2), spot(a, g.tops[0] / 2), g.thick[0] * 0.8, g.tops[0]);
  kit.solid(spot(b, g.tops[1] / 2), spot(long, g.tops[1] / 2), g.thick[1] * 0.9, g.tops[1]);
  const least = back(b);
  kit.solid(
    spot(a, (high + 3 + least) / 2),
    spot(b, (high + 3 + least) / 2),
    g.thick[1],
    Math.max(3, least - high - 3),
  );
}

/** A needle of chalk in the sea. */
export function needle(
  kit: Kit,
  at: V3,
  [x, z]: P2,
  r: number,
  high: number,
  stuff: StuffName,
  band: StuffName,
  seed: number,
): void {
  const sides = 22;
  const beds = 22;
  const ring = (t: number, level: Level): V3[] =>
    Array.from({ length: sides + 1 }, (_, i): V3 => {
      const a = ((i % sides) / sides) * Math.PI * 2;
      const wide =
        r *
        (1 - 0.3 * t - 0.62 * Math.max(0, t) ** 3.2) *
        (1 +
          (level === "near" ? 0.16 : 0) *
            noise(Math.cos(a) * 2 + t, Math.sin(a) * 2 + t * 5, seed)) *
        (1 + 0.5 * Math.max(0, 0.08 - t));
      return [
        x + Math.cos(a) * wide * 1.12 - at[0],
        t * high - at[1],
        z + Math.sin(a) * wide * 0.9 - at[2],
      ];
    }).toReversed();
  for (let j = 0; j < beds; j++) {
    const [a, b] = [(j - 1.5) / (beds - 1.5), (j - 0.5) / (beds - 1.5)];
    const thin = a + (b - a) * 0.14;
    if (j > 1) kit.near(band).grid([ring(a, "near"), ring(thin, "near")]);
    kit.near(stuff).grid([ring(j > 1 ? thin : a, "near"), ring(b, "near")]);
  }
  kit.far(stuff).grid([ring(-0.1, "far"), ring(0.5, "far"), ring(0.85, "far"), ring(1, "far")]);
  kit.solid(
    [x - at[0], -at[1], z - at[2]],
    [x - at[0], high * 0.9 - at[1], z - at[2]],
    r * 1.3,
    r * 1.3,
  );
}
