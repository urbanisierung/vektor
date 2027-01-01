/** Three bridges over the Rhine, each of another kind: arches for trains, one leg with ropes, and cables. */
import type { V3 } from "@vektor/shell";
import { deckAlong, cables, solidDeck } from "../kit/bridge";
import { ERASE, type Model, STAND } from "../kit/model";
import { rect } from "../kit/shape";
import { train } from "../kit/rack";

const STEEL = "steelGreen" as const;

/** Hohenzollern Bridge, three bridges side by side, each with three arches. x runs east. */
const HOHENZOLLERN: V3 = [0, 14.6, -2381];
const SPANS = [
  [193, 312, 20],
  [313, 481, 25],
  [482, 607, 20],
] as const;
const archOf = (t: number): number => 4 * t * (1 - t);

const hohenzollern: Model = {
  id: "hohenzollern",
  marks: [13],
  at: HOHENZOLLERN,
  far: 2600,
  build(kit) {
    kit.both("steelDark").box([400, -1.6, 0], [432, 2.2, 45]);
    kit.solid([140, -1.6, 0], [690, -1.6, 0], 46, 3.5, STAND);
    for (const x of [312.5, 481.5]) {
      kit.both("castleStone").walls(rect(x, 0, 9, 52), { from: -19, to: -2.5 });
      kit.both("castleStone").walls(rect(x, 27, 11, 8), { from: -19, to: -0.5 });
      kit.both("castleStone").walls(rect(x, -27, 11, 8), { from: -19, to: -0.5 });
      kit.solid([x, -18, 0], [x, -1, 0], 10, 56, ERASE | STAND);
    }
    for (const x of [188, 612]) {
      kit.both("castleStone").walls(rect(x, 0, 14, 58), { from: -19, to: -0.4 });
      // Kings on horses at the four corners.
      for (const z of [-27, 27]) {
        kit
          .both("castleStone")
          .walls(rect(x, z, 5.5, 9), { from: -0.5, to: 6.5, into: rect(x, z, 4.4, 7.6) });
        const s = kit.near("bronzeDark");
        const k = x < 400 ? 1 : -1;
        s.box([x, 9.2, z], [4.4, 1.5, 1.3]);
        for (const [dx, dz] of [
          [1.7, 0.4],
          [1.7, -0.4],
          [-1.7, 0.4],
          [-1.7, -0.4],
        ] as const)
          s.bar([x + dx, 6.5, z + dz], [x + dx * 0.95, 8.8, z + dz], 0.35);
        s.bar([x - k * 1.9, 9.6, z], [x - k * 3, 11.4, z], 0.7, 1);
        s.bar([x - k * 2.8, 11.3, z], [x - k * 3.9, 10.9, z], 0.55);
        s.lathe(
          [x, 9.8, z],
          [
            [0, 0.5],
            [1.5, 0.62],
            [1.9, 0.25],
            [2.5, 0.3],
            [2.8, 0.05],
          ],
          7,
        );
      }
    }
    for (const [a, b, rise] of SPANS) {
      const long = b - a;
      const n = Math.round(long / 9);
      const low = (i: number): number => 0.6 + (rise - 4.4) * archOf(i / n);
      // The upper edge ends over the portal, not at the deck.
      const high = (i: number): number => 7.4 + (rise - 7.4) * archOf(i / n);
      const at = (i: number, y: number, z: number): V3 => [a + 1 + ((long - 2) * i) / n, y, z];
      for (const z of [-21.6, -8.6, -6.4, 6.4, 8.6, 21.6]) {
        const s = kit.near(STEEL);
        for (let i = 0; i < n; i++) {
          s.bar(at(i, low(i), z), at(i + 1, low(i + 1), z), 0.8, 1.1);
          s.bar(at(i, high(i), z), at(i + 1, high(i + 1), z), 0.8, 0.9);
          const web = kit.near(STEEL);
          const [p, q] = i < n / 2 ? [low(i), high(i + 1)] : [high(i), low(i + 1)];
          web.bar(at(i, p, z), at(i + 1, q, z), 0.35);
          web.bar(at(i, low(i), z), at(i, high(i), z), 0.4);
          if (i) web.bar(at(i, -0.6, z), at(i, low(i), z), 0.35);
        }
        s.bar(at(0, -0.5, z), at(0, high(0), z), 0.9);
        s.bar(at(n, -0.5, z), at(n, high(n), z), 0.9);
        if (Math.abs(z) > 20)
          for (const f of [low, high])
            for (let i = 0; i < n; i += 3)
              kit
                .far(STEEL)
                .bar(at(i, f(i), z), at(Math.min(n, i + 3), f(Math.min(n, i + 3)), z), 1, 1.1);
        // Girder at the height of the tracks.
        s.bar(at(0, 0, z), at(n, 0, z), 0.7, 1.4);
        for (let i = 0; i < n; i += 4)
          kit.solid(
            at(i, high(i) - 1.5, z),
            at(Math.min(n, i + 4), high(Math.min(n, i + 4)) - 1.5, z),
            1,
            4,
          );
      }
      for (const [z, w] of [
        [-15.1, 13],
        [0, 12.8],
        [15.1, 13],
      ] as const)
        for (let i = 2; i <= n - 2; i += 1)
          kit.near(STEEL).bar(at(i, high(i), z - w / 2), at(i, high(i), z + w / 2), 0.5);
    }
    // Six tracks, and trains on three of them.
    for (const z of [-17.3, -12.9, -2.3, 2.3, 12.9, 17.3]) {
      kit.both("steelBrown").box([400, -0.4, z], [432, 0.3, 3]);
      for (const k of [-0.72, 0.72])
        kit.near("steelGrey").box([400, -0.18, z + k], [432, 0.16, 0.09]);
    }
    const way = (z: number): V3[] => [
      [190, 14.4, HOHENZOLLERN[2] + z],
      [610, 14.4, HOHENZOLLERN[2] + z],
    ];
    train(kit, HOHENZOLLERN, way(-12.9), { from: 30, cars: 12, low: "white", high: "white" });
    train(kit, HOHENZOLLERN, way(2.3), { from: 210, cars: 8, low: "red", high: "red" });
    train(kit, HOHENZOLLERN, way(17.3), { from: 120, cars: 6, low: "red", high: "white" });
  },
};

/** One leg in the shape of an A, nearer to the right bank, and ropes that fan out of its tip. */
const SEVERIN = deckAlong(14, [
  [100, -1106, 11],
  [250, -1138, 14.5],
  [520, -1191, 17],
  [800, -1245, 15.5],
  [960, -1278, 12.5],
]);
const severin: Model = {
  id: "severin",
  marks: [14],
  at: SEVERIN.at,
  bearing: SEVERIN.bearing,
  far: 2400,
  build(kit) {
    // -z runs to the west. The ends of its ropes' spans: 302 and 151 metres from the leg.
    const [a, b] = [SEVERIN.stations[0]!, SEVERIN.stations.at(-1)!];
    const leg = 128;
    kit.both(STEEL).bars(SEVERIN.path(a, b, 25, 0, -2.4), 29.5, 3.6);
    for (const x of [-14.8, 14.8]) kit.both(STEEL).bars(SEVERIN.path(a, b, 25, x, -0.2), 0.4, 1.6);
    solidDeck(kit, SEVERIN, [a, b], 30, 4, 0);
    for (const z of [leg - 302, leg + 151, leg - 352, leg - 402])
      if (z > a && z < b) {
        kit.both("castleStone").walls(rect(0, z, 24, 4), { from: -6, to: SEVERIN.y(z) - 4 });
        kit.solid([0, -6, z], [0, SEVERIN.y(z) - 4, z], 24, 4, ERASE | STAND);
      }
    const top: V3 = [0, 77, leg];
    for (const k of [-1, 1]) {
      kit.both(STEEL).bar([k * 21, 2, leg], [k * 1.2, 78, leg], 3.4, 4.2, true);
      kit.both("castleStone").walls(rect(k * 21, leg, 10, 14), { from: -6, to: 4 });
      kit.solid([k * 21, 0, leg], [0, 78, leg], 4.5, 4.5, STAND);
      for (const [z, tie] of [
        [leg - 240, 76],
        [leg - 165, 70],
        [leg - 90, 64],
        [leg + 60, 64],
        [leg + 105, 70],
        [leg + 150, 76],
      ] as const) {
        const inner = (1 - (tie - 2) / 76) * 20 + 1;
        kit.both(STEEL).bar([k * inner, tie, leg], [k * 14.4, SEVERIN.y(z), z], 0.45);
        kit.solid([k * inner, tie, leg], [k * 14.4, SEVERIN.y(z), z], 0.5);
      }
    }
    kit.both(STEEL).box([0, top[1] - 1, leg], [5, 5, 4.6]);
  },
};

/** The first of its kind in Germany, built 1941, destroyed and built again, later made twice as wide. */
const RODENKIRCHEN = deckAlong(15, [
  [1975, 2486, 15],
  [2057, 2373, 17.5],
  [2142, 2257, 19],
  [2227, 2141, 17.5],
  [2309, 2028, 15],
]);
const rodenkirchen: Model = {
  id: "rodenkirchen",
  marks: [15],
  at: RODENKIRCHEN.at,
  bearing: RODENKIRCHEN.bearing,
  far: 2400,
  build(kit) {
    const [a, b] = [-284, 284];
    kit.both(STEEL).bars(RODENKIRCHEN.path(a, b, 25, 0, -1.9), 52, 3);
    solidDeck(kit, RODENKIRCHEN, [a, b], 53, 3.4, 0);
    const planes = [-25.5, 0, 25.5];
    for (const z of [-189, 189]) {
      kit.both("concrete").walls(rect(0, z, 62, 11), { from: -6, to: 9 });
      kit.solid([0, -4, z], [0, 9, z], 62, 11, ERASE | STAND);
      for (const x of planes) {
        kit.both(STEEL).walls(rect(x, z, 3.2, 4.4), { from: 8, to: 58 });
        kit.solid([x, 9, z], [x, 58, z], 3.4, 4.6, STAND);
      }
      for (const y of [15.2, 55]) kit.both(STEEL).bar([-25.5, y, z], [25.5, y, z], 3, 3.4);
    }
    for (const z of [a, b]) kit.both("concrete").walls(rect(0, z, 60, 14), { from: -6, to: 16.5 });
    cables(kit, RODENKIRCHEN, {
      towers: [-189, 189],
      ends: [a, b],
      top: 58,
      low: 21.5,
      foot: 17,
      x: planes,
      radius: 0.35,
      gap: 10.5,
      sideGap: 10.5,
      reach: 0.5,
      hanger: 0.07,
      stuff: "lineGreen",
      sag: 3,
    });
  },
};

export const BRIDGES: readonly Model[] = [hohenzollern, severin, rodenkirchen];
