/** Old Amsterdam and what stands around it: steeples of brick with lace of wood on top, the museums, the station, the castle at the lake. */
import type { V3 } from "@vektor/shell";
import { gabled, hipped, tower, windows } from "../allgaeu/parts";
import { rampart } from "../cinqueterre/parts";
import { block, inset, placed } from "../karlsruhe/parts";
import { ERASE, type Kit, type Model } from "../kit/model";
import { arch, circle, type P2, rect } from "../kit/shape";
import type { StuffName } from "../kit/stuffs";

const BRICK = "brickOld" as const;
const STONE = "limestone" as const;

interface Tier {
  /** Half its width. */
  r: number;
  to: number;
  stuff: StuffName;
  /** Four corners, or eight. */
  sides?: 4 | 8;
  /** One may look through: posts with arches between them. */
  open?: boolean;
  clock?: boolean;
}
/** Tier on tier, each narrower, then a crown of the given heights and radii. */
function steeple(
  kit: Kit,
  [x, y, z]: V3,
  tiers: readonly Tier[],
  top: { stuff: StuffName; profile: readonly P2[] },
  turn = 0,
): void {
  let from = -5;
  for (const t of tiers) {
    const sides = t.sides ?? 4;
    const ring = (r: number): P2[] =>
      sides === 4 ? block(x, z, r * 2, r * 2, turn) : circle(x, z, r * 1.08, 8, Math.PI / 8 + turn);
    const both = kit.both(t.stuff);
    if (t.open) {
      kit.both(t.stuff).walls(ring(t.r), { from: y + from, to: y + from + 0.8 });
      for (const [px, pz] of ring(t.r * 0.86))
        kit
          .both(t.stuff)
          .walls(block(px, pz, t.r * 0.3, t.r * 0.3, turn), { from: y + from, to: y + t.to });
      kit.both(t.stuff).walls(ring(t.r * 0.35), { from: y + from, to: y + t.to });
      kit.both(t.stuff).walls(ring(t.r), { from: y + t.to - 1, to: y + t.to, bottom: true });
    } else {
      both.walls(ring(t.r), { from: y + from, to: y + t.to });
      const high = t.to - Math.max(0, from);
      windows(
        kit,
        ring(t.r),
        [
          {
            y: y + t.to - Math.min(high * 0.62, 9),
            w: Math.min(2.4, t.r * 0.55),
            h: Math.min(high * 0.45, 6),
            bay: t.r * 1.9,
            pane: "domGlass",
          },
        ],
        { least: 1.2 },
      );
    }
    kit
      .near(STONE)
      .walls(ring(t.r + 0.55), { from: y + t.to - 0.6, to: y + t.to + 0.2, bottom: true });
    if (sides === 4 && t.r > 2.4)
      for (const [px, pz] of ring(t.r + 0.1))
        kit.near(STONE).lathe(
          [px, y + t.to, pz],
          [
            [0, 0.6],
            [1, 0.35],
            [1.6, 0.7],
            [2.6, 0.05],
          ],
          6,
        );
    if (t.clock)
      for (let q = 0; q < 4; q++)
        placed(kit.near("gold"), [x, y + t.to - 3, z], -turn + (q * Math.PI) / 2, (s) =>
          s.facing(
            circle(0, 0, 1.7, 14).map(([a, b]): V3 => [a, b, -t.r - 0.35]),
            [0, 0, -1],
          ),
        );
    from = t.to;
  }
  kit.both(top.stuff).lathe([x, y + from, z], top.profile, 10);
  const end = from + top.profile.at(-1)![0];
  kit.near("gold").bar([x, y + end - 0.5, z], [x, y + end + 2.4, z], 0.18);
  const wide = tiers[0]!.r * 2;
  kit.solid([x, y, z], [x, y + from * 0.72, z], wide, wide, 3);
  kit.solid([x, y + from * 0.72, z], [x, y + end, z], wide * 0.5, wide * 0.5, 3);
}

/** The blue crown of an emperor on the highest steeple of the city. */
const westerkerk: Model = {
  id: "westerkerk",
  marks: [1],
  at: [5702, 7.7, 1717],
  bearing: 3,
  far: 2400,
  build(kit) {
    gabled(
      kit,
      [
        [-22, -8],
        [-22, 8],
        [25, 8],
        [25, -8],
      ],
      { from: -5, eaves: 23, rise: 11, wall: BRICK, roof: "slate" },
    );
    for (const x of [-9, 13])
      for (const k of [-1, 1] as const)
        gabled(
          kit,
          k > 0
            ? [
                [x - 5, 14.5],
                [x + 5, 14.5],
                [x + 5, 0],
                [x - 5, 0],
              ]
            : [
                [x + 5, -14.5],
                [x - 5, -14.5],
                [x - 5, 0],
                [x + 5, 0],
              ],
          { from: -5, eaves: 23, rise: 10, wall: BRICK, roof: "slate" },
        );
    for (const k of [-1, 1]) {
      kit.both(BRICK).walls(rect(1.5, k * 11, 47, 6), { from: -5, to: 13 });
      kit.both("slate").walls(rect(1.5, k * 11, 47.6, 6.6), {
        from: 13,
        to: 17,
        into: rect(1.5, k * 8.6, 47.4, 1),
      });
      windows(kit, rect(1.5, k * 11, 47, 6), [{ y: 2.5, w: 3, h: 8.5, bay: 6, pane: "domGlass" }], {
        least: 20,
      });
    }
    kit.solid([-22, 12, 0], [25, 12, 0], 28, 30, 3);
    steeple(
      kit,
      [-27, 0, 0],
      [
        { r: 5.6, to: 41, stuff: BRICK, clock: true },
        { r: 4.5, to: 53, stuff: STONE },
        { r: 3.5, to: 64, stuff: "leadGrey", open: true },
        { r: 2.6, to: 71, stuff: "leadGrey", open: true },
      ],
      {
        stuff: "crownBlue",
        profile: [
          [0, 2.9],
          [0.7, 3],
          [1.1, 2.3],
          [2, 3.1],
          [4, 3.3],
          [5.8, 2.3],
          [6.8, 0.8],
          [7.6, 1],
          [8.4, 0.9],
          [9.2, 0.1],
        ],
      },
    );
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      kit.near("gold").bars(
        [
          [-27 + Math.cos(a) * 3.1, 72, Math.sin(a) * 3.1],
          [-27 + Math.cos(a) * 3.5, 75, Math.sin(a) * 3.5],
          [-27 + Math.cos(a) * 2.3, 77, Math.sin(a) * 2.3],
          [-27, 78.6, 0],
        ],
        0.35,
      );
    }
  },
};

/** Cuypers' palace for trains on three islands in the IJ, with roofs of glass behind it. x runs along the tracks. */
const station: Model = {
  id: "central-station",
  marks: [2],
  at: [6830, 3.2, 1206],
  bearing: 30,
  far: 2200,
  build(kit) {
    const vault = (z: number, half: number, rise: number, long: number, at = 0): void => {
      const ring = (x: number, g = 0): V3[] =>
        Array.from({ length: 9 }, (_, i): V3 => {
          const a = (i / 8) * Math.PI;
          return [x, 7 + Math.sin(a) * (rise + g), z + Math.cos(a) * half];
        });
      const n = 22;
      kit.both("vaultGlass").grid([ring(at + long / 2), ring(at - long / 2)]);
      for (let i = 0; i <= n; i++)
        kit.near("steelWhite").bars(ring(at - long / 2 + (long * i) / n, 0.2), 0.6);
      for (const k of [-1, 1] as const) {
        const end = ring(at + (k * long) / 2, 0);
        kit.both("glass").facing(end, [k, 0, 0]);
        kit.near("steelWhite").bars(
          end.map(([x, y, q]): V3 => [x + k * 0.3, y, q]),
          1,
        );
      }
      kit.both("steelGrey").walls(rect(at, z, long, half * 2), { from: -3, to: 7, top: false });
      kit.solid([at - long / 2, 9, z], [at + long / 2, 9, z], half * 2, 18, ERASE);
    };
    vault(-18, 22, 17, 352, -5);
    vault(18, 14, 9, 352, -5);
    vault(-54, 15, 15, 330, 5);
    // The long front to the city.
    const front = (x: number, w: number, d: number, eaves: number, rise: number): void => {
      hipped(kit, rect(x, 46, w, d), {
        from: -4,
        eaves,
        rise,
        deep: d * 0.42,
        wall: BRICK,
        roof: "slate",
      });
      windows(
        kit,
        rect(x, 46, w, d),
        [
          { y: 2, w: 1.6, h: 3.4, bay: 4 },
          { y: 7.4, w: 1.6, h: 3, bay: 4 },
          { y: 12, w: 1.4, h: 2.4, bay: 4 },
        ],
        { least: 9 },
      );
      kit.near(STONE).walls(inset(rect(x, 46, w, d), -0.25), { from: 6, to: 6.7, bottom: true });
      kit
        .near(STONE)
        .walls(inset(rect(x, 46, w, d), -0.4), { from: eaves - 0.9, to: eaves, bottom: true });
    };
    front(0, 300, 17, 16, 9);
    for (const x of [-148, 148]) front(x, 30, 24, 21, 11);
    for (const x of [-72, 72]) front(x, 18, 21, 20, 11);
    front(0, 54, 25, 24, 12);
    for (const [x, wind] of [
      [-23, true],
      [23, false],
    ] as const) {
      kit.both(BRICK).walls(rect(x, 56, 9, 9), { from: -4, to: 38, top: false });
      windows(kit, rect(x, 56, 9, 9), [
        { y: 20, w: 1.3, h: 4, bay: 3 },
        { y: 12, w: 1.3, h: 4, bay: 3 },
      ]);
      kit
        .both("slate")
        .walls(rect(x, 56, 10, 10), { from: 38, to: 49, into: rect(x, 56, 2.4, 2.4) });
      kit
        .both("slate")
        .walls(rect(x, 56, 2.4, 2.4), { from: 49, to: 53, into: rect(x, 56, 0.2, 0.2) });
      for (const [px, pz] of rect(x, 56, 9, 9))
        kit
          .near(STONE)
          .walls(circle(px, pz, 0.9, 6), { from: 34, to: 42, into: circle(px, pz, 0.1, 6) });
      // A clock on one, on the other a dial for the wind.
      placed(kit.near(wind ? "white" : "gold"), [x, 32, 56], Math.PI, (s) =>
        s.facing(
          circle(0, 0, 3, 18).map(([a, b]): V3 => [a, b, -4.8]),
          [0, 0, -1],
        ),
      );
      placed(kit.near("black"), [x, 32, 56], Math.PI, (s) => {
        s.bar([0, 0, -4.95], [0, 2.4, -4.95], 0.3);
        s.bar([0, 0, -4.95], [1.5, -0.8, -4.95], 0.3);
      });
      kit.solid([x, 0, 56], [x, 50, 56], 9, 9, 3);
    }
    placed(kit.near("domGlass"), [0, 0, 58.6], Math.PI, (s) => {
      for (const x of [-9, 0, 9])
        s.facing(
          arch(x, 9, 6, 16, 21, 5).map(([a, b]): V3 => [a, b, -0.3]),
          [0, 0, -1],
        );
    });
    kit.solid([-163, 8, 46], [163, 8, 46], 20, 26, 3);
  },
};

const palace: Model = {
  id: "royal-palace",
  marks: [3],
  at: [6205, 12.8, 1871],
  bearing: 1.5,
  far: 2000,
  build(kit) {
    const stone = "floodSandstone" as const;
    // East is the front to the Dam.
    const wings: readonly P2[][] = [
      rect(0, -33, 58, 14),
      rect(0, 33, 58, 14),
      rect(-23, 0, 12, 60),
      rect(23, 0, 12, 60),
      rect(0, 0, 50, 24),
    ];
    wings.forEach((w, i) =>
      hipped(kit, w, {
        from: -6,
        eaves: 24,
        rise: 6,
        deep: i < 2 ? 5.5 : 5,
        wall: stone,
        roof: "slate",
      }),
    );
    for (const k of [-1, 1]) {
      kit.both(stone).walls(rect(k * 29, 0, 8, 26), { from: -6, to: 24 });
      for (const s of [-1, 1] as const)
        kit.both(stone).facing(
          [
            [k * 29 + s * 4, 24, -13],
            [k * 29 + s * 4, 24, 13],
            [k * 29 + s * 4, 31, 0],
          ],
          [s, 0, 0],
        );
      for (const s of [-1, 1] as const)
        kit.both("slate").facing(
          [
            [k * 29 - 4, 24, s * 13],
            [k * 29 + 4, 24, s * 13],
            [k * 29 + 4, 31, 0],
            [k * 29 - 4, 31, 0],
          ],
          [0, 1, s],
        );
    }
    const outline = rect(0, 0, 58.2, 80.2);
    const rows = [
      { y: 2, w: 1.2, h: 1.8, bay: 3.6, flat: true },
      { y: 6.5, w: 1.6, h: 4.2, bay: 3.6, flat: true },
      { y: 11.6, w: 1.5, h: 1.6, bay: 3.6, flat: true },
      { y: 15.4, w: 1.6, h: 3.8, bay: 3.6, flat: true },
      { y: 20.2, w: 1.5, h: 1.6, bay: 3.6, flat: true },
    ];
    windows(kit, outline, rows);
    for (const k of [-1, 1]) windows(kit, rect(k * 29, 0, 8, 26), rows, { least: 20 });
    for (const y of [5.4, 14.2, 23])
      kit.near("marble").walls(inset(outline, -0.3), { from: y, to: y + 0.7, bottom: true });
    steeple(kit, [20, 24, 0], [{ r: 6.2, to: 9, stuff: stone, sides: 8 }], {
      stuff: "leadGrey",
      profile: [
        [0, 6.6],
        [3, 6.3],
        [6, 4.6],
        [8.4, 2],
        [9, 1.6],
        [13, 1.5],
        [13.4, 1.9],
        [15, 1],
        [16, 0.1],
      ],
    });
    kit.solid([-29, 12, 0], [29, 12, 0], 82, 26, 3);
  },
};

const rijks: Model = {
  id: "rijksmuseum",
  marks: [4],
  at: [5785, 6, 3330],
  // Its front looks north-east over the canal: -z.
  bearing: 39,
  far: 2400,
  build(kit) {
    const wing = (
      x: number,
      z: number,
      w: number,
      d: number,
      eaves: number,
      rise: number,
    ): void => {
      hipped(kit, rect(x, z, w, d), {
        from: -4,
        eaves,
        rise,
        deep: Math.min(w, d) * 0.4,
        wall: BRICK,
        roof: "slate",
      });
      windows(
        kit,
        rect(x, z, w, d),
        [
          { y: 2, w: 1.8, h: 3, bay: 5 },
          { y: 8, w: 1.8, h: 4.6, bay: 5 },
        ],
        { least: 8 },
      );
      for (const y of [6.4, eaves - 1])
        kit
          .near(STONE)
          .walls(inset(rect(x, z, w, d), -0.25), { from: y, to: y + 0.6, bottom: true });
      kit.solid([x - w / 2, eaves / 2, z], [x + w / 2, eaves / 2, z], d, eaves + rise * 0.6, 3);
    };
    wing(0, -34, 120, 16, 17, 9);
    wing(0, 32, 120, 14, 16, 8);
    for (const x of [-54, 54]) wing(x, 0, 16, 62, 16, 8);
    wing(0, 0, 22, 62, 20, 9);
    for (const k of [-1, 1]) {
      kit
        .both("vaultGlass")
        .walls(rect(k * 29, 0, 34, 48), { from: 12, to: 17, into: rect(k * 29, 0, 4, 40) });
      kit.both(BRICK).walls(rect(k * 29, 0, 35, 50), { from: -4, to: 12 });
      for (const x of [k * 56]) {
        kit.both(BRICK).walls(rect(x, -38, 12, 12), { from: -4, to: 25, top: false });
        kit
          .both("slate")
          .walls(rect(x, -38, 13, 13), { from: 25, to: 37, into: rect(x, -38, 2, 2) });
        windows(kit, rect(x, -38, 12, 12), [{ y: 17, w: 1.6, h: 4, bay: 4 }]);
      }
      // The two towers beside the gate through which one cycles.
      const x = k * 14;
      kit.both(BRICK).walls(rect(x, -42, 10, 10), { from: -4, to: 38, top: false });
      windows(kit, rect(x, -42, 10, 10), [
        { y: 8, w: 1.5, h: 5, bay: 4 },
        { y: 20, w: 1.5, h: 5, bay: 4 },
        { y: 30, w: 1.3, h: 4, bay: 3 },
      ]);
      for (const y of [16, 27.5, 37])
        kit.near(STONE).walls(rect(x, -42, 10.7, 10.7), { from: y, to: y + 0.9, bottom: true });
      kit
        .both("slate")
        .walls(rect(x, -42, 11, 11), { from: 38, to: 54, into: rect(x, -42, 2.6, 2.6) });
      kit
        .both("slate")
        .walls(rect(x, -42, 2.6, 2.6), { from: 54, to: 62, into: rect(x, -42, 0.2, 0.2) });
      for (const [px, pz] of rect(x, -42, 10, 10))
        kit
          .near("slate")
          .walls(circle(px, pz, 1, 6), { from: 37, to: 45, into: circle(px, pz, 0.1, 6) });
      kit.solid([x, 0, -42], [x, 56, -42], 10, 10, 3);
    }
    gabled(
      kit,
      [
        [8.5, -46],
        [-8.5, -46],
        [-8.5, -20],
        [8.5, -20],
      ],
      { from: -4, eaves: 25, rise: 11, wall: BRICK, roof: "slate" },
    );
    placed(kit.near("domGlass"), [0, 0, -46], 0, (s) => {
      s.facing(
        arch(0, 11, 11, 18, 23, 6).map(([a, b]): V3 => [a, b, -0.2]),
        [0, 0, -1],
      );
    });
    placed(kit.near("black"), [0, 0, -46], 0, (s) => {
      for (const x of [-5.6, 0, 5.6])
        s.facing(
          arch(x, 0, 4.2, 5, 7.4, 4).map(([a, b]): V3 => [a, b, -0.2]),
          [0, 0, -1],
        );
    });
  },
};

/** A white bird on the other bank of the IJ, all edges. */
const film: Model = {
  id: "film-museum",
  marks: [5],
  at: [6851, 1.8, 626],
  far: 2000,
  build(kit) {
    const white = kit.both("eyeWhite");
    const foot: readonly P2[] = [
      [62, 32],
      [62, 13],
      [4, -17],
      [-19, -30],
      [-37, 2],
      [-20, 23],
      [33, 28],
    ];
    const roof: readonly P2[] = [
      [63, 24],
      [60, 14],
      [6, -20],
      [-22, -45],
      [-50, -42],
      [-43, -10],
      [-34, 22],
      [28, 27],
    ];
    white.walls(foot, { from: -3, to: 6, into: inset(foot, -1.2) });
    kit.both("glass").walls(inset(foot, 1), { from: 6, to: 12, into: inset(roof, 3).slice(0, 7) });
    // The upper body leans out over the water to the west.
    const y = [13, 13, 15, 19, 20, 17, 13, 12];
    const top = [15, 16, 22, 26, 24, 24, 17, 14];
    const at = (i: number, h: readonly number[], k = 1): V3 => [
      roof[i]![0] * k,
      h[i]!,
      roof[i]![1] * k,
    ];
    const peak: V3 = [-6, 28, -12];
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      const [a, b] = [roof[i]!, roof[j]!];
      const out: V3 = [b[1] - a[1], 0, a[0] - b[0]];
      const sign = out[0] * (a[0] - 4) + out[2] * (a[1] + 4) > 0 ? 1 : -1;
      const n: V3 = [out[0] * sign, 0, out[2] * sign];
      white.facing([at(i, y), at(j, y), at(j, top)], n);
      white.facing([at(i, y), at(j, top), at(i, top)], n);
      white.facing([at(i, top), at(j, top), peak], [n[0] * 0.1, 30, n[2] * 0.1]);
      white.facing([at(i, y), at(j, y), [0, 8, 0]], [0, -1, 0]);
    }
    kit.near("glass").facing(
      [
        [-46, 20.4, -43.2],
        [-26, 20.4, -45.4],
        [-26, 23.4, -45.5],
        [-46, 22.8, -43.4],
      ],
      [0, 0, -1],
    );
    kit.solid([-44, 14, -14], [60, 14, 10], 44, 24, 3);
  },
};

const ijTower: Model = {
  id: "ij-tower",
  marks: [6],
  at: [6937, 3, 682],
  bearing: 20,
  far: 2400,
  build(kit) {
    kit.both("curtain").walls(rect(0, 0, 22, 22), { from: -3, to: 62, bay: 2.8, storey: 3.5 });
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      kit
        .both("steelWhite")
        .walls(block(Math.cos(a) * 12.5, Math.sin(a) * 12.5, 4, 9, a), { from: -3, to: 66 });
    }
    kit.both("glass").walls(block(0, 0, 17, 17, Math.PI / 4), { from: 62, to: 69 });
    kit.both("curtain").walls(block(0, 0, 21, 21, Math.PI / 4), {
      from: 69,
      to: 79,
      bay: 2.8,
      storey: 3.4,
      bottom: true,
    });
    kit
      .both("steelDark")
      .walls(block(0, 0, 22, 22, Math.PI / 4), { from: 79, to: 80.4, bottom: true });
    // A swing for the brave hangs over the edge.
    for (const k of [-1, 1]) kit.near("red").bar([k * 2, 80, 10], [k * 2, 85, 16], 0.5);
    kit.near("red").bar([-2, 85, 16], [2, 85, 16], 0.5);
    kit.solid([0, 0, 0], [0, 81, 0], 24, 24, 3);
  },
};

const footOf = (p: P2): V3 => [p[0] * 0.88, -3, p[1] * (p[1] < 0 ? 0.84 : 1)];

/** The bow of a green ship over the mouth of the tunnel. */
const nemo: Model = {
  id: "nemo",
  marks: [7],
  at: [7631, 1.6, 1755],
  bearing: 2,
  far: 2200,
  build(kit) {
    const rows: readonly (readonly [number, number, number])[] = [
      // z, half width, height
      [58, 15, 9],
      [30, 19, 15],
      [0, 20, 21],
      [-20, 20, 25.5],
      [-38, 17.5, 29.5],
      [-50, 12, 31.5],
      [-58, 4, 32],
    ];
    const edge = [
      ...rows.map(([z, w]): P2 => [w, z]),
      ...rows.toReversed().map(([z, w]): P2 => [-w, z]),
    ];
    const high = [...rows.map((r) => r[2]), ...rows.toReversed().map((r) => r[2])];
    edge.forEach((a, i) => {
      const j = (i + 1) % edge.length;
      const b = edge[j]!;
      const n: V3 = [(a[0] + b[0]) / 2, 0, i === 6 ? -40 : j === 0 ? 40 : 0];
      // The hull leans outwards at the bow.
      kit
        .both("nemoGreen")
        .facing([footOf(a), footOf(b), [b[0], high[j]!, b[1]], [a[0], high[i]!, a[1]]], n);
    });
    // The roof is a square with steps, water and grass.
    for (let i = 0; i + 1 < rows.length; i++) {
      const [[z, w, h], [q, v, g]] = [rows[i]!, rows[i + 1]!];
      kit.both("plaza").facing(
        [
          [-w, h - 0.6, z],
          [w, h - 0.6, z],
          [v, g - 0.6, q],
          [-v, g - 0.6, q],
        ],
        [0, 1, 0],
      );
    }
    for (let z = 48; z > -36; z -= 6) {
      const t = (58 - z) / 116;
      kit.near("marble").box([3, 9.2 + t * 23, z], [22, 0.5, 1.4]);
      kit.near(z % 12 === 0 ? "lawn" : "water").box([-10, 9.1 + t * 23, z], [7, 0.6, 3.4]);
    }
    for (let i = 0; i < 3; i++) kit.near("glass").box([-20.05, 8 + i * 4, -8], [0.4, 1.6, 24]);
    kit.solid([0, 6, 58], [0, 6, 0], 40, 14, 3);
    kit.solid([0, 13, 0], [0, 13, -56], 38, 30, 3);
  },
};

const zuider: Model = {
  id: "zuiderkerk",
  marks: [8],
  at: [6777, 7.2, 2189],
  bearing: 30,
  far: 1800,
  build(kit) {
    gabled(
      kit,
      [
        [-22, -7],
        [-22, 7],
        [22, 7],
        [22, -7],
      ],
      { from: -5, eaves: 15, rise: 8, wall: BRICK, roof: "slate" },
    );
    for (const k of [-1, 1])
      for (const x of [-16, -5, 6, 17])
        gabled(
          kit,
          k > 0
            ? [
                [x - 4.5, 13],
                [x + 4.5, 13],
                [x + 4.5, 3],
                [x - 4.5, 3],
              ]
            : [
                [x + 4.5, -13],
                [x - 4.5, -13],
                [x - 4.5, -3],
                [x + 4.5, -3],
              ],
          { from: -5, eaves: 12, rise: 6, wall: BRICK, roof: "slate" },
        );
    windows(kit, rect(0, 0, 44, 26), [{ y: 2, w: 2.6, h: 7, bay: 11, pane: "domGlass" }], {
      least: 40,
    });
    kit.solid([-22, 8, 0], [22, 8, 0], 26, 20, 3);
    steeple(
      kit,
      [-25, 0, -5],
      [
        { r: 4.4, to: 30, stuff: BRICK, clock: true },
        { r: 3.7, to: 41, stuff: STONE, sides: 8 },
        { r: 2.8, to: 51, stuff: "leadGrey", sides: 8, open: true },
      ],
      {
        stuff: "leadGrey",
        profile: [
          [0, 3.1],
          [1, 2.9],
          [3, 2.9],
          [5.4, 1.4],
          [6.4, 1],
          [9, 0.9],
          [9.4, 1.3],
          [12, 0.5],
          [17, 0.06],
        ],
      },
    );
  },
};
const small = (
  id: string,
  mark: number,
  at: V3,
  turn: number,
  tiers: readonly Tier[],
  profile: readonly P2[],
): Model => ({
  id,
  marks: [mark],
  at,
  far: 1500,
  bearing: turn,
  build: (kit) => steeple(kit, [0, 0, 0], tiers, { stuff: "leadGrey", profile }),
});
const montelbaan = small(
  "montelbaan",
  9,
  [7178, 3.6, 1995],
  12,
  [
    { r: 5, to: 17, stuff: BRICK, sides: 8 },
    { r: 4, to: 25, stuff: "ligCream", sides: 8, clock: true },
    { r: 3, to: 32, stuff: "ligCream", sides: 8, open: true },
  ],
  [
    [0, 3.3],
    [1.6, 2.8],
    [3.6, 1.2],
    [4.4, 1.1],
    [7, 1],
    [7.5, 1.5],
    [9.4, 0.6],
    [14, 0.06],
  ],
);
const munt = small(
  "munt",
  10,
  [6333, 8.9, 2548],
  8,
  [
    { r: 5.2, to: 15, stuff: BRICK, sides: 8 },
    { r: 3.6, to: 24, stuff: STONE, clock: true },
    { r: 2.5, to: 30, stuff: "leadGrey", sides: 8, open: true },
  ],
  [
    [0, 2.9],
    [1.4, 2.6],
    [3.2, 1],
    [4, 0.9],
    [6, 0.8],
    [6.4, 1.2],
    [8, 0.5],
    [11, 0.06],
  ],
);

/** The great church of Haarlem. */
const bavo: Model = {
  id: "bavo",
  marks: [12],
  at: [-11_055, 7.7, 992],
  far: 2600,
  build(kit) {
    const wall = "castleStone" as const;
    gabled(
      kit,
      [
        [-58, -8],
        [-58, 8],
        [48, 8],
        [48, -8],
      ],
      { from: -5, eaves: 27, rise: 13, wall, roof: "slate" },
    );
    gabled(
      kit,
      [
        [16, -28],
        [0, -28],
        [0, 28],
        [16, 28],
      ],
      { from: -5, eaves: 27, rise: 13, wall, roof: "slate" },
    );
    kit.both(wall).walls(circle(48, 0, 8, 12), { from: -5, to: 27, top: false });
    kit
      .both("slate")
      .walls(circle(48, 0, 8.3, 12), { from: 27, to: 40, into: circle(47, 0, 0.3, 12) });
    for (const k of [-1, 1]) {
      for (const [x, w] of [
        [-29, 56],
        [34, 34],
      ] as const) {
        kit.both(wall).walls(rect(x, k * 13, w, 10), { from: -5, to: 12, top: false });
        kit
          .both("slate")
          .walls(rect(x, k * 13, w, 11), { from: 12, to: 18, into: rect(x, k * 9, w, 1.5) });
        windows(kit, rect(x, k * 13, w, 10), [{ y: 2, w: 3, h: 8, bay: 7, pane: "domGlass" }], {
          least: 20,
        });
        for (let u = -w / 2 + 3.5; u < w / 2; u += 7)
          kit.near(wall).box([x + u, 6, k * 18.4], [1.2, 14, 1.6]);
      }
      windows(kit, rect(-5, 0, 106, 16.1), [{ y: 18.6, w: 3, h: 7, bay: 7, pane: "domGlass" }], {
        least: 40,
        only: k > 0 ? [0, 1, 2, 3] : [],
      });
      windows(kit, rect(8, 0, 16, 56.1), [{ y: 7, w: 7, h: 17, bay: 12, pane: "domGlass" }], {
        least: 10,
        only: k > 0 ? [0, 1, 2, 3] : [],
      });
    }
    kit.both(wall).walls(circle(55, 0, 9, 10), { from: -5, to: 12 });
    steeple(
      kit,
      [8, 36, 0],
      [
        { r: 4.2, to: 10, stuff: "leadGrey" },
        { r: 3.4, to: 19, stuff: "leadGrey", sides: 8, open: true },
        { r: 2.4, to: 26, stuff: "leadGrey", sides: 8, open: true },
      ],
      {
        stuff: "leadGrey",
        profile: [
          [0, 2.8],
          [1.4, 2.5],
          [3, 1.2],
          [5, 1.1],
          [5.6, 1.6],
          [7.6, 1],
          [9, 0.1],
        ],
      },
    );
    kit.solid([-58, 16, 0], [60, 16, 0], 38, 42, 3);
  },
};

/** Four round towers and a moat: the castle of a count, where a poet lived later. */
const muiderslot: Model = {
  id: "muiderslot",
  marks: [13],
  at: [18_431, 1.4, 6174],
  bearing: 12,
  far: 2400,
  build(kit) {
    kit.both("water").flat(circle(0, 0, 48, 28), 0.35);
    kit.both("lawn").walls(circle(0, 0, 27, 20), { from: -2, to: 1.4 });
    const ring = rect(0, 0, 32, 35);
    rampart(kit, ring, -3, 12, BRICK);
    kit.both("plaza").flat(inset(ring, 1), 1.6);
    const house = (plan: readonly [P2, P2, P2, P2]): void => {
      gabled(kit, plan, { from: -3, eaves: 15, rise: 7.5, wall: BRICK, roof: "slate", steps: 4 });
      windows(
        kit,
        plan,
        [
          { y: 10, w: 1.3, h: 2.4, bay: 4, flat: true },
          { y: 5, w: 1.3, h: 2.4, bay: 4, flat: true },
        ],
        { least: 9 },
      );
    };
    house([
      [-16, -17],
      [-16, -7.5],
      [16, -7.5],
      [16, -17],
    ]);
    house([
      [6, -8],
      [16, -8],
      [16, 16],
      [6, 16],
    ]);
    for (const [x, z] of ring) {
      tower(kit, {
        x,
        z,
        r: 5,
        from: -3,
        to: 17,
        wall: BRICK,
        roof: 9,
        cover: "slate",
        slits: [5, 9, 13],
      });
      kit.solid([x, 0, z], [x, 22, z], 9, 9, 3);
    }
    kit.both(BRICK).walls(rect(0, 18, 10, 9), { from: -3, to: 17, top: false });
    kit.both("slate").walls(rect(0, 18, 11, 10), { from: 17, to: 23, into: rect(0, 18, 4, 1) });
    kit.near("black").facing(
      arch(0, 1.4, 3.6, 4, 6, 4).map(([a, b]): V3 => [a, b, 22.7]),
      [0, 0, 1],
    );
    kit.both("planks").box([0, 1.2, 36], [3.6, 0.4, 28]);
    kit.solid([0, 9, -17], [0, 9, 17], 32, 20, 3);
  },
};

/** The steam engine that drank a lake: a castle on the outside, eight arms on the inside reach out through its wall. */
const cruquius: Model = {
  id: "cruquius",
  marks: [14],
  at: [-10_998, 1.4, 5765],
  far: 1800,
  build(kit) {
    kit.both("ligCream").walls(circle(0, 0, 12.5, 20), { from: -4, to: 15, top: false });
    kit
      .both("slate")
      .walls(circle(0, 0, 11.6, 20), { from: 14.4, to: 21, into: circle(0, 0, 0.5, 20) });
    for (let i = 0; i < 40; i++) {
      const a = (i * Math.PI) / 20;
      kit.near("ligCream").box([Math.cos(a) * 12.4, 15.8, Math.sin(a) * 12.4], [1, 1.6, 1]);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + 0.3;
      const p = (r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
      kit.near("domGlass").facing(
        [0, 1, 2, 3].map((k): V3 => [
          Math.cos(a) * 12.56 - Math.sin(a) * (k === 1 || k === 2 ? 1 : -1),
          k > 1 ? 7 : 2,
          Math.sin(a) * 12.56 + Math.cos(a) * (k === 1 || k === 2 ? 1 : -1),
        ]),
        [Math.cos(a), 0, Math.sin(a)],
      );
      if (i === 2 || i === 3) continue;
      kit.both("steelDark").bar(p(10, 10.6), p(20, 9 + (i % 2) * 2.4), 0.8, 1.3, true);
      kit.near("lineDark").line([p(19.6, 9 + (i % 2) * 2.4), p(19.6, 0)], 0.12);
    }
    hipped(kit, rect(-4, 17, 18, 14), {
      from: -4,
      eaves: 10,
      rise: 5,
      deep: 5,
      wall: "ligCream",
      roof: "slate",
    });
    kit
      .both(BRICK)
      .walls(circle(-15, 20, 2, 10), { from: -4, to: 27, into: circle(-15, 20, 1.3, 10) });
    kit.both("water").flat(circle(0, 0, 21, 20), 0.2);
    kit.solid([0, 0, 0], [0, 18, 0], 25, 25, 3);
  },
};

const ovalOf = (k: number, n = 36): P2[] =>
  circle(0, 0, 1, n).map(([x, z]): P2 => [x * 92 * k, z * 116 * k]);

const stadium: Model = {
  id: "stadium",
  marks: [18],
  at: [9631, 6, 8405],
  bearing: 35,
  far: 3000,
  build(kit) {
    kit
      .both("curtain")
      .walls(ovalOf(1), { from: -4, to: 27, into: ovalOf(1.05), bay: 6, storey: 6, top: false });
    kit.both("steelWhite").walls(ovalOf(1.06), { from: 27, to: 30, bottom: true });
    for (const k of [-1, 1] as const) {
      // The shell of each side bulges up to the beams over the pitch.
      const ring = (x: number): V3[] =>
        Array.from({ length: 13 }, (_, i): V3 => {
          const t = (i / 12) * 2 - 1;
          const edge = Math.sqrt(Math.max(0, 1 - (x / 97) ** 2)) * 122;
          return [k * x, 30 + 34 * (1 - (x / 97) ** 2) ** 0.8 * (1 - t * t) ** 0.5, t * edge];
        });
      const shells = [22, 40, 58, 75, 88, 96.5].map(ring);
      kit.both("roofPale").grid(k > 0 ? shells : shells.toReversed());
      const beam = Array.from({ length: 15 }, (_, i): V3 => {
        const t = (i / 14) * 2 - 1;
        return [k * 23, 30 + 40 * (1 - t * t), t * 122];
      });
      kit.both("steelWhite").bars(beam, 2.4, 3.4);
      for (const z of [-118, 118])
        kit.both("steelWhite").walls(circle(k * 26, z, 7, 12), { from: -4, to: 33 });
    }
    kit.both("roofPale").grid(
      [-22.5, 22.5].map((x): V3[] =>
        Array.from({ length: 13 }, (_, i): V3 => {
          const t = (i / 12) * 2 - 1;
          return [x, 30 + 34 * (1 - t * t), t * 119];
        }),
      ),
    );
    kit.solid([0, 10, -110], [0, 10, 110], 180, 50, 3);
  },
};

/** Nine arches of white wood that open for boats, by hand for most of its life. */
const magere: Model = {
  id: "magere-brug",
  at: [6960, 3.5, 2934],
  bearing: -22,
  far: 1200,
  build(kit) {
    const white = kit.both("white");
    white.box([0, 1.2, 0], [76, 0.7, 5]);
    for (let i = -4; i <= 4; i++) {
      if (!i) continue;
      const x = i * 8.4 - Math.sign(i) * 2;
      kit.near(BRICK).box([x, -1.6, 0], [1.2, 5, 5.4]);
    }
    for (const k of [-1, 1]) {
      for (const z of [-2.7, 2.7]) {
        white.bar([k * 6.5, 1.4, z], [k * 6.5, 9, z], 0.6);
        white.bar([k * 12, 9.9, z * 0.8], [k * 1, 8.6, z * 0.8], 0.45);
        kit.near("lineWhite").line(
          [
            [k * 1, 8.6, z * 0.8],
            [k * 1, 1.6, z],
          ],
          0.06,
        );
      }
      white.bar([k * 6.5, 9, -2.9], [k * 6.5, 9, 2.9], 0.6);
      white.box([k * 11.6, 9.6, 0], [2, 1, 4.6]);
      for (const z of [-2.5, 2.5])
        for (const y of [2, 2.6]) kit.near("white").bar([-38, y, z], [38, y, z], 0.1);
    }
    for (let x = -38; x <= 38; x += 2.4)
      for (const z of [-2.5, 2.5]) kit.near("white").bar([x, 1.4, z], [x, 2.7, z], 0.1);
  },
};

export const CITY: readonly Model[] = [
  westerkerk,
  station,
  palace,
  rijks,
  film,
  ijTower,
  nemo,
  zuider,
  montelbaan,
  munt,
  bavo,
  muiderslot,
  cruquius,
  stadium,
  magere,
];
