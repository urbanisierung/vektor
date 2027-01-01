/** What bridges share: the measured deck of landmarks.json, cables, trusses, lamps along the cables. */
import type { V3 } from "@vektor/shell";
import table from "../../../../../packages/newyork/landmarks.json";
import { type Kit, STAND } from "./model";
import { type P2, rank } from "./shape";
import type { LineName } from "./stuffs";

export interface Deck {
  /** Id in landmarks.json. */
  mark: number;
  /** Middle of the main span, y 0. */
  at: V3;
  /** Bearing of its way from the last measured place to the first: -z runs there. */
  bearing: number;
  /** Local z of the measured places, the first is the least. */
  stations: readonly number[];
  /** Height of the roadway above the sea at local z. */
  y(z: number): number;
  /** Points along the middle of the roadway, `lift` over it. */
  path(from: number, to: number, step: number, x?: number, lift?: number): V3[];
}

/** The deck of a straight bridge, exactly as the map's roads run over it. `middle`: index of the place where its axes begin, or
 * between two of them. */
export function deckOf(name: string, middle?: number): Deck {
  const found = table.find((l) => l.name === name);
  if (!found?.deck) throw new Error(`no deck ${name}`);
  return deckAlong(found.id, found.deck as unknown as V3[], middle);
}

/** The same of a bridge on another map: its places as in `packages/cities/places`, [x, z, height]. */
export function deckAlong(mark: number, deck: readonly V3[], middle?: number): Deck {
  const m = middle ?? (deck.length - 1) / 2;
  const [a, b] = [deck[Math.floor(m)]!, deck[Math.ceil(m)]!];
  const at: V3 = [(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2];
  const [first, last] = [deck[0]!, deck.at(-1)!];
  const long = Math.hypot(first[0] - last[0], first[1] - last[1]);
  const t: P2 = [(first[0] - last[0]) / long, (first[1] - last[1]) / long];
  const stations = deck.map(([x, z]) => -((x - at[0]) * t[0] + (z - at[2]) * t[1]));
  const heights = deck.map((p) => p[2]);
  const y = monotone(stations, heights);
  return {
    mark,
    at,
    bearing: (Math.atan2(t[0], -t[1]) * 180) / Math.PI,
    stations,
    y,
    path(from, to, step, x = 0, lift = 0) {
      const n = Math.max(1, Math.round(Math.abs(to - from) / step));
      return Array.from({ length: n + 1 }, (_, i): V3 => {
        const z = from + ((to - from) * i) / n;
        return [x, y(z) + lift, z];
      });
    },
  };
}

/** Curve through points without overshooting (Fritsch and Carlson), the same as the map's tool uses. */
export function monotone(x: readonly number[], y: readonly number[]): (at: number) => number {
  const n = x.length;
  const h = x.slice(1).map((v, i) => v - x[i]!);
  const d = h.map((w, i) => (y[i + 1]! - y[i]!) / w);
  const slope = x.map((_, i): number => {
    if (i > 0 && i < n - 1) {
      const [p, q] = [d[i - 1]!, d[i]!];
      if (p * q <= 0) return 0;
      const [a, b] = [2 * h[i]! + h[i - 1]!, h[i]! + 2 * h[i - 1]!];
      return (a + b) / (a / p + b / q);
    }
    if (n === 2) return d[0]!;
    const [h0, h1, d0, d1] =
      i === 0 ? [h[0]!, h[1]!, d[0]!, d[1]!] : [h[n - 2]!, h[n - 3]!, d[n - 2]!, d[n - 3]!];
    const s = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
    if (s * d0 <= 0) return 0;
    return d0 * d1 <= 0 && Math.abs(s) > 3 * Math.abs(d0) ? 3 * d0 : s;
  });
  return (at) => {
    let i = 0;
    while (i < n - 2 && at > x[i + 1]!) i++;
    const w = h[i]!;
    const t = Math.min(1, Math.max(0, (at - x[i]!) / w));
    const [t2, t3] = [t * t, t * t * t];
    return (
      (2 * t3 - 3 * t2 + 1) * y[i]! +
      (t3 - 2 * t2 + t) * w * slope[i]! +
      (3 * t2 - 2 * t3) * y[i + 1]! +
      (t3 - t2) * w * slope[i + 1]!
    );
  };
}

export interface Cables {
  /** Where the towers stand, local z, and where the cables end. */
  towers: readonly [number, number];
  ends: readonly [number, number];
  /** Heights: over the towers, in the middle, at the ends. */
  top: number;
  low: number;
  foot: number | readonly [number, number];
  /** Side by side. */
  x: readonly number[];
  radius: number;
  /** Metres between hangers; 0 for none in the side spans. Hangers end `reach` over the roadway. */
  gap: number;
  sideGap?: number;
  reach?: number;
  /** Radius of a hanger. */
  hanger?: number;
  stuff?: LineName;
  /** Metres between lamps on the outer cables. Default 0: none. */
  lamps?: number;
  /** How far side spans sag under the straight line, metres. Default 5. */
  sag?: number;
  /** Whether an aircraft can touch each cable by itself. Default true. */
  touch?: boolean;
}

/** Height of a main cable at local z. */
export function cableAt(c: Cables): (z: number) => number {
  const [a, b] = c.towers;
  const foot = typeof c.foot === "number" ? [c.foot, c.foot] : c.foot;
  const sag = c.sag ?? 5;
  return (z) => {
    if (z >= a && z <= b) {
      const t = (2 * (z - a)) / (b - a) - 1;
      return c.low + (c.top - c.low) * t * t;
    }
    const side = z < a ? 0 : 1;
    const t = Math.min(1, side === 0 ? (a - z) / (a - c.ends[0]) : (z - b) / (c.ends[1] - b));
    return c.top + (foot[side]! - c.top) * t - 4 * sag * t * (1 - t);
  };
}

/** Main cables, hangers and lamps, near and far, and what an aircraft can touch of them. */
export function cables(kit: Kit, deck: Deck, c: Cables): void {
  const y = cableAt(c);
  const stuff = c.stuff ?? "line";
  const reach = c.reach ?? 1;
  const points = (step: number, x: number): V3[] => {
    const zs = [c.ends[0], ...c.towers, c.ends[1]];
    return zs.slice(1).flatMap((to, i) => {
      const from = zs[i]!;
      const n = Math.max(2, Math.round((to - from) / step));
      return Array.from({ length: n + (i === 2 ? 1 : 0) }, (_, k): V3 => {
        const z = from + ((to - from) * k) / n;
        return [x, y(z), z];
      });
    });
  };
  const thin = c.hanger ?? 0.045;
  const outer = Math.max(...c.x.map(Math.abs));
  for (const x of c.x) {
    kit.near(stuff).line(points(12, x), c.radius, 0, 6);
    kit.far(stuff).line(points(75, x), c.radius);
    const solid = c.touch === false ? [] : points(60, x);
    for (let i = 1; i < solid.length; i++) kit.solid(solid[i - 1]!, solid[i]!, 1);
    const hang = (from: number, to: number, gap: number): void => {
      const n = gap > 0 ? Math.round((to - from) / gap) : 0;
      for (let i = 1; i < n; i++) {
        const z = from + ((to - from) * i) / n;
        const [low, high] = [deck.y(z) + reach, y(z)];
        if (high - low < 0.6) continue;
        const path: V3[] = [
          [x, low, z],
          [x, high, z],
        ];
        kit.near(stuff).line(path, thin, rank(i, gap));
        if (i % 16 === 0 && Math.abs(x) === outer) kit.far(stuff).line(path, thin, rank(i, gap));
      }
    };
    hang(c.towers[0], c.towers[1], c.gap);
    hang(c.ends[0], c.towers[0], c.sideGap ?? c.gap);
    hang(c.towers[1], c.ends[1], c.sideGap ?? c.gap);
    if (c.lamps && Math.abs(x) === outer)
      for (let i = 0, z = c.ends[0]; z <= c.ends[1]; i++, z += c.lamps) {
        const at: V3 = [x, y(z) + c.radius + 0.12, z];
        kit.near("lineLamp").lamp(at, 0.12, rank(i, c.lamps) / 4);
        if (i % 4 === 0) kit.far("lineLamp").lamp(at, 0.12);
      }
  }
}

/** A lattice girder along a path: chords, posts, diagonals. Measures are metres; `bar` and `chord` are radii. */
export function truss(
  kit: Kit,
  stuff: LineName,
  path: (z: number) => V3,
  [from, to]: P2,
  t: { up: number; panel: number; bar: number; chord?: number; crossed?: boolean; far?: boolean },
): void {
  const n = Math.max(1, Math.round((to - from) / t.panel));
  const at = (i: number, high: number): V3 => {
    const [x, y, z] = path(from + ((to - from) * i) / n);
    return [x, y + high, z];
  };
  const near = kit.near(stuff);
  const chord = t.chord ?? t.bar * 1.5;
  const chords = (step: number): V3[][] =>
    [0, t.up].map((high) => {
      const m = Math.max(1, Math.round(n / step));
      return Array.from({ length: m + 1 }, (_, i) => at((i * n) / m, high));
    });
  for (const c of chords(4)) near.line(c, chord, 0, 4);
  if (t.far ?? true) for (const c of chords(80 / t.panel)) kit.far(stuff).line(c, chord);
  for (let i = 0; i <= n; i++) {
    const apart = rank(i, t.panel);
    near.line([at(i, 0), at(i, t.up)], t.bar, apart);
    if (i === n) break;
    if (t.crossed || i % 2 === 0) near.line([at(i, 0), at(i + 1, t.up)], t.bar, apart);
    if (t.crossed || i % 2 === 1)
      near.line([at(i, t.up), at(i + 1, 0)], t.bar, t.crossed ? apart : rank(i - 1, t.panel));
  }
}

/** The deck as an aircraft touches it: from `low` under the roadway to `high` over it. */
export function solidDeck(
  kit: Kit,
  deck: Deck,
  [from, to]: P2,
  wide: number,
  low: number,
  high: number,
  step = 40,
): void {
  const path = deck.path(from, to, step, 0, (high - low) / 2);
  for (let i = 1; i < path.length; i++) kit.solid(path[i - 1]!, path[i]!, wide, high + low, STAND);
}
