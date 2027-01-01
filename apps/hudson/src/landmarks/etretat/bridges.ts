/** The two great bridges over the mouth of the Seine. */
import type { V3 } from "@vektor/shell";
import { cables, deckAlong, solidDeck } from "../kit/bridge";
import { type Model, ERASE, STAND } from "../kit/model";
import { rank, rect } from "../kit/shape";

/** Pont de Normandie, 1995: 856 metres between two pylons like a wishbone; no cable-stayed bridge had been longer. */
const NORMANDIE = deckAlong(
  11,
  [
    [3263, 19_043, 9],
    [3214, 18_498, 47],
    [3176, 18_072, 57],
    [3137, 17_646, 47],
    [3071, 16_911, 9],
  ],
  2,
);
const normandie: Model = {
  id: "pont-de-normandie",
  marks: [11],
  at: NORMANDIE.at,
  bearing: NORMANDIE.bearing,
  far: 4200,
  build(kit) {
    const s = NORMANDIE.stations as readonly [number, number, number, number, number];
    const [a, south, , north, b] = s;
    const slab = NORMANDIE.path(a, b, 24, 0, -1.3);
    kit.both("white").bars(slab, 22, 2.4);
    kit.near("steelPale").bars(NORMANDIE.path(a, b, 24, 0, -2.9), 12, 0.9);
    for (const x of [-10.9, 10.9])
      kit.near("steelWhite").bars(NORMANDIE.path(a, b, 24, x, 0.5), 0.25, 1.1);
    solidDeck(kit, NORMANDIE, [a, b], 23, 3, 0);
    const TOP = 214;
    for (const z of [south, north]) {
      const road = NORMANDIE.y(z);
      const w = kit.both("marble");
      // Legs lean in from the ground, meet over the road, and go on as one.
      const JOIN = 138;
      for (const k of [-1, 1]) {
        w.walls(rect(k * 24, z, 15, 16), { from: -7, to: 5 });
        w.walls(rect(k * 23, z, 7.5, 13), {
          from: 4,
          to: road - 2,
          into: rect(k * 17.6, z, 6.4, 11.4),
          top: false,
        });
        w.walls(rect(k * 17.6, z, 6.4, 11.4), {
          from: road - 2,
          to: JOIN,
          into: rect(k * 2.6, z, 5.4, 9.4),
          top: false,
        });
        kit.solid([k * 23, 0, z], [k * 17.6, road, z], 7, 12, ERASE | STAND);
        kit.solid([k * 17.6, road, z], [k * 2.6, JOIN, z], 6, 10);
      }
      w.box([0, road - 4.5, z], [34, 4, 8]);
      w.walls(rect(0, z, 10.6, 9.4), {
        from: JOIN - 1,
        to: TOP - 9,
        into: rect(0, z, 6.4, 7.6),
        top: false,
      });
      kit
        .both("steelSlate")
        .walls(rect(0, z, 6.8, 8), { from: TOP - 9, to: TOP, into: rect(0, z, 3, 4) });
      for (let y = JOIN + 8; y < TOP - 12; y += 6)
        kit.near("steelSlate").box([0, y, z], [9.2, 0.5, 9.4]);
      kit.near("lampRed").box([0, TOP + 0.6, z], [1, 1.2, 1]);
      kit.solid([0, JOIN, z], [0, TOP, z], 9, 9);
      // 23 ropes to each side of each pylon, in two planes.
      for (const way of [-1, 1])
        for (let i = 0; i < 23; i++) {
          const reach = 42 + i * 17.3;
          const end = z + way * reach;
          if (end < a || end > b) continue;
          const y = JOIN + 10 + i * 2.55;
          for (const k of [-1, 1]) {
            const rope: V3[] = [
              [k * 10.4, NORMANDIE.y(end), end],
              [k * 2.2, y, z],
            ];
            kit.near("lineWhite").line(rope, 0.09, rank(i, 17), 4);
            if (i % 3 === 1) kit.far("lineWhite").line(rope, 0.09);
            if (i % 5 === 4) kit.solid(rope[0]!, rope[1]!, 0.6);
          }
        }
    }
    // The long ramps stand on slim pillars.
    for (const [from, to] of [
      [a + 30, south - 60],
      [north + 60, b - 30],
    ] as const) {
      const n = Math.round(Math.abs(to - from) / 43.5);
      for (let i = 0; i <= n; i++) {
        const z = from + ((to - from) * i) / n;
        const y = NORMANDIE.y(z) - 2.4;
        if (y < 7) continue;
        for (const k of [-1, 1])
          kit.both("marble").walls(rect(k * 3.6, z, 2.2, 3.4), { from: -6, to: y, top: false });
        kit.solid([0, 0, z], [0, y, z], 10, 4, STAND);
      }
    }
    for (let z = a + 20; z < b; z += 50)
      for (const k of [-1, 1])
        kit.near("lineLampWarm").lamp([k * 10.6, NORMANDIE.y(z) + 1.4, z], 0.16, 12);
  },
};

/** Tancarville, 1959: a hanging bridge from the chalk on the right bank to the flat land on the left one. */
const TANCARVILLE = deckAlong(
  12,
  [
    [17_446, 14_348, 12],
    [17_207, 13_993, 42],
    [17_110, 13_847, 48],
    [16_938, 13_588, 52],
    [16_767, 13_329, 48],
    [16_670, 13_185, 47],
  ],
  3,
);
const tancarville: Model = {
  id: "tancarville",
  marks: [12],
  at: TANCARVILLE.at,
  bearing: TANCARVILLE.bearing,
  far: 3400,
  build(kit) {
    const [a, hold, south, , north, b] = TANCARVILLE.stations as unknown as [
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    kit.both("steelPale").bars(TANCARVILLE.path(hold, b, 24, 0, -3.6), 12.4, 5.2);
    kit.both("asphalt").bars(TANCARVILLE.path(a, b, 24, 0, -0.35), 12.6, 0.7);
    kit.both("concrete").bars(TANCARVILLE.path(a, hold, 24, 0, -1.7), 10.5, 2);
    for (const x of [-6.3, 6.3])
      kit.near("steelWhite").bars(TANCARVILLE.path(a, b, 24, x, 0.6), 0.2, 1);
    solidDeck(kit, TANCARVILLE, [a, b], 14, 5, 0);
    for (const z of [south, north]) {
      const s = kit.both("concrete");
      s.walls(rect(0, z, 30, 16), { from: -8, to: 6 });
      for (const k of [-1, 1]) {
        s.walls(rect(k * 10.6, z, 5.6, 7), { from: 4, to: 121, into: rect(k * 8, z, 3.8, 4.6) });
        kit.solid([k * 10.6, 0, z], [k * 8, 121, z], 5, 6, ERASE | STAND);
      }
      for (const [y, high] of [
        [41, 5],
        [84, 5],
        [116, 6],
      ] as const)
        s.box([0, y, z], [18, high, 4]);
      kit.near("lampRed").box([0, 120, z], [0.8, 1, 0.8]);
    }
    for (const [z, y] of [
      [hold, 40],
      [b, 46],
    ] as const)
      kit.both("concrete").walls(rect(0, z, 22, 20), { from: -6, to: y - 1 });
    cables(kit, TANCARVILLE, {
      towers: [south, north],
      ends: [hold, b],
      top: 120,
      low: 55,
      foot: [43, 47],
      x: [-7.4, 7.4],
      radius: 0.32,
      gap: 11,
      sideGap: 11,
      reach: 0.4,
      hanger: 0.06,
      stuff: "lineGrey",
      sag: 4,
    });
    for (let z = a + 24; z < hold - 20; z += 50) {
      const y = TANCARVILLE.y(z) - 2.6;
      if (y < 9) continue;
      for (const k of [-1, 1])
        kit.both("concrete").walls(rect(k * 3.4, z, 1.8, 2.6), { from: -4, to: y, top: false });
      kit.solid([0, 0, z], [0, y, z], 9, 3, STAND);
    }
  },
};

export const BRIDGES: readonly Model[] = [normandie, tancarville];
