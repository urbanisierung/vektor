/**
 * Rainbow Bridge, 1993: 798 m in three spans, white towers 126 m high, a stiffening truss with two storeys. Above the expressway;
 * below, where the course runs, the street in two halves with the railway between them. White under floodlights, a string of lamps
 * along the cables. The approaches are the map's and `overhead`'s.
 */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import type { V3 } from "@vektor/shell";
import { type P2, rank, rect, type Shape } from "@vektor/shell/shape";

/** As in packages/cities/places/tokyo.json: along the way from Shibaura to Odaiba, the lower roadway's height. */
const MIDDLE = 285;
const END = 399;
/** Where a stretch begins and ends, from the middle: metres along, height, rise per metre. */
const STRETCHES = [
  [0, 53, 0, MIDDLE, 49, -0.02136],
  [MIDDLE, 49, -0.02136, END, 45, -0.0411],
] as const;
/** From one roadway up to the next. */
const STOREY = 8.6;
const TOP = 126;
/** Middles of the trusses, the cables and the legs. */
const TRUSS = 15.9;
const LEG = 20;
/** The lower roadway: through its stations as packages/newyork/tool/decks.py has it. */
export function deckAt(z: number): number {
  const u = Math.min(END, Math.abs(z));
  const [a, low, rise, b, high, fall] = STRETCHES[u < MIDDLE ? 0 : 1];
  const w = b - a;
  const t = (u - a) / w;
  const [t2, t3] = [t * t, t * t * t];
  const start = (2 * t3 - 3 * t2 + 1) * low + (t3 - 2 * t2 + t) * w * rise;
  return start + (3 * t2 - 2 * t3) * high + (t3 - t2) * w * fall;
}
const cable = (z: number): number => {
  const u = Math.abs(z);
  if (u <= MIDDLE) return 69 + (TOP - 1 - 69) * (u / MIDDLE) ** 2;
  const t = (u - MIDDLE) / (END + 8 - MIDDLE);
  return TOP - 1 + (57 - TOP + 1) * t - 14 * t * (1 - t);
};
const span = (from: number, to: number, step: number, put: (z: number) => V3): V3[] => {
  const n = Math.max(1, Math.round((to - from) / step));
  return Array.from({ length: n + 1 }, (_, i) => put(from + ((to - from) * i) / n));
};
const section = ([x, z, w, d]: readonly number[]): P2[] => rect(x!, z!, w!, d!);
const taper = (
  shape: Shape,
  a: readonly number[],
  b: readonly number[],
  from: number,
  to: number,
): void => {
  shape.walls(section(a), { from, to, into: section(b) });
};
/** A strut between the legs, arched below. */
function strut(
  shape: Shape,
  half: number,
  [spring, crown, top]: V3,
  z: number,
  deep: number,
  steps: number,
): void {
  const under = Array.from({ length: steps + 1 }, (_, i): P2 => {
    const a = (i / steps) * Math.PI;
    // Straight in the middle, round at the corners.
    const x = -Math.cos(a);
    return [x * half, spring + (1 - x ** 6) * (crown - spring)];
  });
  shape.plate([...under, [half, top], [-half, top]], [], [0, 0, z], [1, 0, 0], [0, 1, 0], deep);
}

function towers(kit: Kit): void {
  for (const z of [-MIDDLE, MIDDLE]) {
    // The pier in the water, with its fenders.
    kit.both("concrete").walls(rect(0, z, 64, 30), { from: -8, to: 5 });
    kit.both("concrete").walls(rect(0, z, 60, 26), { from: 5, to: 7 });
    for (const x of [-LEG, LEG]) {
      const lean = Math.sign(x) * 2.4;
      const white = kit.both("floodSteelWhite");
      taper(white, [x + lean, z, 6.4, 8.4], [x + lean * 0.35, z, 5.4, 6.8], 7, 74);
      taper(white, [x + lean * 0.35, z, 5.4, 6.8], [x, z, 4.6, 5.6], 74, TOP);
      kit.both("floodSteelWhite").box([x, TOP + 0.7, z], [5.4, 1.4, 6.6]);
      kit.both("lineLampRed").lamp([x, TOP + 3, z], 0.55);
      // Where the plates meet.
      for (let y = 16; y < TOP - 4; y += 11)
        kit
          .near("steelPale")
          .box([x + lean * Math.max(0, 1 - y / 74), y, z], [6.5 - y / 75, 0.16, 8.5 - y / 48]);
    }
    const inner = LEG - 2.2;
    const y = deckAt(z);
    for (const [low, crown, top] of [
      [y - 20, y - 11, y - 6],
      [TOP - 17, TOP - 9, TOP - 3],
    ] as const) {
      strut(kit.near("floodSteelWhite"), inner + 0.6, [low, crown, top], z, 5, 20);
      strut(kit.far("floodSteelWhite"), inner + 0.6, [low, crown, top], z, 5, 6);
    }
    strut(
      kit.near("floodSteelWhite"),
      inner + 0.6,
      [y + STOREY + 13, y + STOREY + 17, y + STOREY + 20],
      z,
      4.4,
      20,
    );
    kit.far("floodSteelWhite").box([0, y + STOREY + 18.5, z], [2 * inner, 3, 4.4]);
  }
}

function cables(kit: Kit): void {
  for (const x of [-LEG + 1.4, LEG - 1.4]) {
    const all = (step: number): V3[] => [
      ...span(-END - 8, -MIDDLE, step, (z) => [x, cable(z), z]),
      ...span(-MIDDLE, MIDDLE, step, (z) => [x, cable(z), z]).slice(1),
      ...span(MIDDLE, END + 8, step, (z) => [x, cable(z), z]).slice(1),
    ];
    kit.near("lineFloodWhite").line(all(11), 0.38, 0, 6);
    kit.far("lineFloodWhite").line(all(57), 0.5);
    const gap = 9.5;
    const n = Math.round((END - gap) / gap);
    for (let i = -n; i <= n; i++) {
      const z = i * gap;
      const [low, high] = [deckAt(z) + STOREY + 0.6, cable(z)];
      if (high - low < 1 || Math.abs(Math.abs(z) - MIDDLE) < 4) continue;
      const path: V3[] = [
        [Math.sign(x) * (TRUSS + 0.6), low, z],
        [x, high, z],
      ];
      kit.near("lineFloodWhite").line(path, 0.05, rank(i + n, gap));
      if (i % 8 === 0) kit.far("lineFloodWhite").line(path, 0.05, rank(i + n, gap));
    }
    for (let i = 0, z = -END; z <= END; i++, z += 13.3) {
      const at: V3 = [x, cable(z) + 0.8, z];
      kit.near("lineLamp").lamp(at, 0.24);
      if (i % 3 === 0) kit.far("lineLamp").lamp(at, 0.24);
    }
  }
}

/** Along the way, `x` to the side and `lift` over the lower roadway. */
const along = (x: number, lift: number, step: number, from = -END, to = END): V3[] =>
  span(from, to, step, (z) => [x, deckAt(z) + lift, z]);

function decks(kit: Kit): void {
  const white = kit.near("floodSteelWhite");
  const PANEL = 9.5;
  const n = Math.round((2 * END) / PANEL);
  for (const x of [-TRUSS, TRUSS]) {
    white.bars(along(x, -1, 19), 0.7, 0.9);
    white.bars(along(x, STOREY - 0.8, 19), 0.7, 0.9);
    kit.far("floodSteelWhite").bars(along(x, -1, 100), 0.8, 1.2);
    kit.far("floodSteelWhite").bars(along(x, STOREY - 0.8, 100), 0.8, 1.2);
    for (let i = 0; i <= n; i++) {
      const [z, next] = [-END + i * PANEL, -END + (i + 1) * PANEL];
      const at = (w: number, lift: number): V3 => [x, deckAt(w) + lift, w];
      white.bar(at(z, -0.8), at(z, STOREY - 1), 0.34, 0.34);
      if (i < n) {
        const up = i % 2 === 0;
        white.bar(at(z, up ? -0.8 : STOREY - 1), at(next, up ? STOREY - 1 : -0.8), 0.36, 0.42);
        if (i % 2 === 0)
          kit
            .far("lineFloodWhite")
            .line([at(z, -0.8), at(next, STOREY - 1), at(next + PANEL, -0.8)], 0.2, PANEL * 2);
      }
    }
  }
  // Cross beams under both storeys, and what the upper one rests on.
  for (let i = 0; i <= n; i++) {
    const z = -END + i * PANEL;
    const y = deckAt(z);
    white.box([0, y + STOREY - 1.15, z], [2 * TRUSS, 0.8, 0.45]);
    kit.near("steelPale").box([0, y - 1.35, z], [2 * TRUSS, 1, 0.45]);
    // Lamps below the upper roadway, over each half of the street.
    if (i % 2 === 0)
      for (const x of [-12.6, 12.6]) {
        kit.near("lampWhite").box([x, y + STOREY - 1.62, z], [0.35, 0.12, 1.5]);
        kit.far("lineLamp").lamp([Math.sign(x) * TRUSS, y + STOREY - 1.6, z], 0.12, PANEL * 2);
      }
  }
  for (const x of [-11, -6.4, -2, 2, 6.4, 11])
    kit.near("steelPale").bars(along(x, STOREY - 0.75, 19), 0.3, 0.7);
  // The upper roadway: its slab seen from below, parapets, two carriageways.
  kit.near("steelPale").bars(along(0, STOREY - 0.28, 19), 29.4, 0.42);
  kit.far("steelPale").bars(along(0, STOREY - 0.4, 100), 30, 0.8);
  for (const x of [-6.6, 6.6]) kit.near("road").road(along(x, STOREY + 0.02, 14), 12.4, 3);
  for (const x of [-14, 14, 0]) kit.near("steelWhite").bars(along(x, STOREY + 0.45, 19), 0.35, 1);
  for (let i = 0; i <= 20; i++) {
    const z = -END + 10 + i * 38.9;
    const y = deckAt(z) + STOREY;
    for (const x of [-14.2, 14.2]) {
      kit.near("lineWhite").line(
        [
          [x, y, z],
          [x, y + 9, z],
          [x * 0.86, y + 9.6, z],
        ],
        0.09,
      );
      kit.both("lineLampWarm").lamp([x * 0.86, y + 9.5, z], 0.24);
    }
  }
  // The lower one: a slab, the other half of the street, the railway between two walls, the paths outside.
  kit.near("steelPale").bars(along(0, -0.62, 19), 31.6, 0.5);
  kit.far("steelPale").bars(along(0, -0.9, 100), 31, 0.8);
  kit.near("road").road(along(9.6, 0.02, 14), 10.4, 3);
  kit.near("concrete").bars(along(-9.7, -0.32, 19), 11.4, 0.12);
  for (const x of [-3.9, 3.9]) kit.near("concrete").bars(along(x, 0.25, 19), 0.3, 1.5);
  kit.near("concrete").bars(along(0, 0.05, 19), 6.4, 0.6);
  for (const x of [-1.9, 1.9]) kit.near("steelDark").bars(along(x, 0.55, 19), 0.35, 0.5);
}

/** The blocks that hold the cables, at both ends in the water: high, with round shoulders, and open for the lower storey. */
function anchors(kit: Kit): void {
  for (const out of [-1, 1]) {
    const mid = out * (END + 26);
    const low = deckAt(END) - 2.2;
    kit.both("concrete").walls(rect(0, mid, 50, 56), { from: -8, to: 6 });
    kit.both("concrete").walls(rect(0, mid, 44, 50), { from: 6, to: low, bottom: true });
    for (const x of [-1, 1]) {
      kit.both("concrete").walls(rect(x * 19.6, mid, 6, 50), { from: low, to: low + 15 });
      kit
        .near("concrete")
        .walls(rect(x * 19.6, mid, 7, 51.2), { from: low + 13.4, to: low + 14.4, bottom: true });
      for (let i = -2; i <= 2; i++)
        kit.near("concrete").box([x * 22.4, low / 2 + 4, mid + i * 11], [1.6, low - 10, 3.4]);
    }
  }
}

const place = {
  at: [3150.8, 0, 2552.9] as V3,
  bearing: (Math.atan2(-0.932, 0.3625) * 180) / Math.PI,
};
export const bridge: Model = {
  id: "rainbow-bridge",
  marks: [1, 2],
  ...place,
  far: 1500,
  build(kit) {
    towers(kit);
    cables(kit);
    decks(kit);
    anchors(kit);
  },
};
