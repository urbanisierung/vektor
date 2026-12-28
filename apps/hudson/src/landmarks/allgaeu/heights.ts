/** The summit of the Zugspitze with the cable car up to it, and the long foot bridge by Reutte. */
import type { V3 } from "@vektor/shell";
import { rock, touchable } from "../dolomites/rock";
import { inset } from "../karlsruhe/parts";
import type { Kit, Model } from "../kit/model";
import { circle, type P2, rank } from "../kit/shape";
import type { LineName } from "../kit/stuffs";
import { gabled, windows } from "./parts";

/** A rope that hangs `sag` metres through between two points. */
const rope = (a: V3, b: V3, sag: number, n: number): V3[] =>
  Array.from({ length: n + 1 }, (_, i): V3 => {
    const t = i / n;
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t),
      a[2] + (b[2] - a[2]) * t,
    ];
  });

/** Floors of glass between bands of metal, over any outline, on a foot of concrete that reaches down into the rock. */
function floors(
  kit: Kit,
  outline: readonly P2[],
  foot: number,
  base: number,
  top: number,
  high = 4.2,
): void {
  kit.both("concrete").walls(outline, { from: foot, to: base, top: false });
  const n = Math.max(1, Math.round((top - base) / high));
  for (let i = 0; i < n; i++) {
    const y = base + (i * (top - base)) / n;
    kit
      .both("glass")
      .walls(inset(outline, 0.35), { from: y + 1, to: y + (top - base) / n, top: false });
    kit.both("steelPale").walls(outline, { from: y, to: y + 1.1, bottom: true });
  }
  kit
    .both("steelPale")
    .walls(inset(outline, -0.7), { from: top - 0.4, to: top + 0.5, bottom: true });
  const ring = inset(outline, 0.2);
  for (const up of [0.6, 1.2])
    kit.near("lineGrey").line(
      [...ring, ring[0]!].map(([x, z]): V3 => [x, top + 0.5 + up, z]),
      0.04,
    );
  for (const [x, z] of ring)
    kit.near("lineGrey").line(
      [
        [x, top + 0.5, z],
        [x, top + 1.7, z],
      ],
      0.04,
    );
}

const TOP: V3 = [11690, 2900, 6530];
/** From the outlines of the map's houses to the model's axes. */
const at = (points: readonly P2[], dx = 11660 - TOP[0], dz = 6535 - TOP[2]): P2[] =>
  points.map(([a, b]) => [a + dx, b + dz]);
const zugspitze: Model = {
  id: "zugspitze",
  marks: [3],
  at: TOP,
  far: 2600,
  build(kit) {
    // East of the stations the last rocks, and the cross on them.
    const summit = {
      outline: [
        [52, -22],
        [70, -30],
        [92, -22],
        [112, -2],
        [108, 16],
        [84, 26],
        [62, 20],
        [50, 0],
      ] as P2[],
      foot: -50,
      ridge: [
        [64, 60, -3],
        [82, 57, -4],
      ] as [V3, V3],
      steep: () => 0.3,
      rough: 6,
      step: 3,
      jag: 5,
      beds: 20,
      columns: 56,
      seed: 8,
      snow: 0,
      picture: [220, 300, -260] as const,
    };
    rock(kit, summit);
    rock(kit, summit, "far", 0.4);
    touchable(kit, summit);
    const [x, y, z] = [69, 60.5, -2];
    kit.both("gold").box([x, y + 2.4, z], [0.36, 5, 0.36]);
    kit.both("gold").box([x, y + 3.6, z], [2.5, 0.34, 0.34]);
    kit.near("gold").place([x, y + 3.6, z]);
    for (let i = 0; i < 12; i++) {
      const a = ((i + 0.5) / 12) * Math.PI * 2;
      kit
        .near("gold")
        .bar(
          [Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0],
          [Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0],
          0.09,
        );
    }
    kit.near("gold").place();
    // Around the saddle where the houses stand the rock comes up to them.
    const saddle = {
      outline: [
        [-330, -20],
        [-200, -125],
        [0, -135],
        [120, -130],
        [235, -60],
        [250, 70],
        [160, 200],
        [0, 280],
        [-180, 280],
        [-335, 160],
      ] as P2[],
      foot: -112,
      ridge: [
        [-110, 44, 14],
        [100, 42, 4],
      ] as [V3, V3],
      steep: (_: number, south: number) => 0.3 - 0.25 * south,
      bulge: 1.2,
      scale: 0.45,
      rough: 17,
      step: 6,
      jag: 5,
      beds: 28,
      columns: 130,
      seed: 17,
      picture: [220, 300, -260] as const,
    };
    rock(kit, saddle);
    rock(kit, saddle, "far", 0.3);
    kit.solid([-12, 26, 0], [46, 26, 0], 44, 60);
    kit.solid([-104, 26, -8], [-62, 26, -8], 36, 52);
    // The Bavarian station: halls of glass and terraces one above the other.
    floors(
      kit,
      at([
        [17.9, -2.4],
        [16.4, 9.8],
        [28.2, 10.5],
        [26.3, 22.9],
        [35.7, 24],
        [46.9, 19.5],
        [59.3, 26.3],
        [68.1, 7.7],
        [72.3, 5],
        [74.8, -6.3],
        [72.3, -15.8],
        [62.4, -19.4],
        [50.9, -19.7],
        [53.5, -37.5],
        [23.9, -32.2],
      ]),
      -14,
      24,
      49.5,
    );
    floors(
      kit,
      at([
        [27.3, -24.4],
        [24.4, -1.6],
        [31.5, -2.9],
        [38, -8],
        [45, -9.5],
        [47.5, -28],
      ]),
      40,
      49.5,
      57.5,
    );
    floors(
      kit,
      at([
        [53.2, 1.4],
        [64.9, 7.7],
        [70.3, 3.5],
        [69.9, -8.5],
        [62.5, -12.2],
        [53.6, -1.8],
      ]),
      40,
      49.5,
      54,
    );
    // The Tyrolean one, west of it, and the passage between.
    floors(
      kit,
      at([
        [-54.6, 11.2],
        [-29.5, -11.5],
        [-46.4, -30.8],
        [-55.7, -32.4],
        [-72.4, -35.2],
        [-77.2, -23.3],
        [-63, -17.7],
        [-58.4, -14.3],
        [-69.1, -5.2],
        [-67.3, 4.8],
      ]),
      -14,
      26,
      52,
    );
    floors(
      kit,
      at([
        [17.4, 1.5],
        [6.2, 2.7],
        [-14.4, 20.6],
        [-23.4, 23],
        [-27.5, 13.4],
        [-30, -8],
        [-42, 3],
        [-31.3, 11.7],
        [-26, 30],
        [-16.1, 30.6],
        [12.1, 5.1],
      ]),
      10,
      39,
      49.5,
      3.4,
    );
    // Münchner Haus, the old timber hut with its shingled tower.
    const hut = at([
      [-18.7, 16.2],
      [-14.4, 20.6],
      [5.3, 3.5],
      [-1.2, -2.7],
    ]) as [P2, P2, P2, P2];
    gabled(kit, hut, { from: 30, eaves: 54.5, rise: 4, wall: "steelBrown", roof: "steelPale" });
    windows(kit, hut, [{ y: 51, w: 1, h: 1.4, bay: 2.6, flat: true, frame: "white" }]);
    const [tx, tz] = at([[-13.5, 13.5]])[0]!;
    kit.both("steelBrown").box([tx, 55, tz], [4.6, 14, 4.6]);
    kit.both("steelPale").walls(circle(tx, tz, 3.6, 4, 0.78), {
      from: 62,
      to: 64,
      into: circle(tx, tz, 0.4, 4, 0.78),
    });
    for (const [a, b, up] of [
      [tx, tz, 71],
      [-2, 18, 68],
      [-40, 24, 66],
    ] as const)
      kit.near("lineRed").line(
        [
          [a, 40, b],
          [a, up, b],
        ],
        0.12,
      );
    kit.near("white").lathe(
      [-30, 49.6, 22],
      [
        [0, 2.2],
        [2, 2.6],
        [4, 1.8],
        [5, 0.1],
      ],
      12,
    );
    cableway(kit);
  },
};

const on = (x: number, y: number, z: number): V3 => [x - TOP[0], y - TOP[1], z - TOP[2]];

/** 3.2 kilometres without a support, then the tallest steel tower of its kind. */
function cableway(kit: Kit): void {
  const [top, foot, valley] = [on(11696, 2951, 6500), on(12054, 1268, 3736), on(12201, 1012, 2616)];
  const head: V3 = [foot[0], foot[1] + 127, foot[2]];
  // Across the ropes.
  const l = Math.hypot(top[0] - foot[0], top[2] - foot[2]);
  const [sx, sz] = [-(top[2] - foot[2]) / l, (top[0] - foot[0]) / l];
  const aside = (p: V3, d: number): V3 => [p[0] + sx * d, p[1], p[2] + sz * d];
  for (const lane of [-1, 1]) {
    for (const d of [5.2, 6.4]) {
      kit.both("lineDark").line(rope(aside(top, lane * d), aside(head, lane * d), 118, 40), 0.036);
      kit
        .both("lineDark")
        .line(rope(aside(head, lane * d), aside(valley, lane * d), 22, 14), 0.036);
    }
    // One cabin high under the summit, the other one just as far from the valley.
    const long = rope(aside(top, lane * 5.8), aside(head, lane * 5.8), 118, 40);
    const low = rope(aside(head, lane * 5.8), aside(valley, lane * 5.8), 22, 14);
    const [x, y, z] = lane > 0 ? long[5]! : low[7]!;
    const [a, b] = lane > 0 ? [long[4]!, long[6]!] : [low[6]!, low[8]!];
    kit
      .both("steelDark")
      .bar(
        [x + (a[0] - x) * 0.05, y + (a[1] - y) * 0.05 + 0.3, z + (a[2] - z) * 0.05],
        [x + (b[0] - x) * 0.05, y + (b[1] - y) * 0.05 + 0.3, z + (b[2] - z) * 0.05],
        1.6,
        0.7,
        true,
      );
    kit.near("steelDark").bar([x, y, z], [x, y - 5, z], 0.35);
    const turn = Math.atan2(sx, sz) + Math.PI / 2;
    for (const [stuff, high, size] of [
      ["steelWhite", -8.4, 0.9],
      ["glass", -6.6, 2.7],
      ["steelWhite", -5.1, 0.5],
    ] as const) {
      const shape = kit.both(stuff);
      shape.place([x, y, z], turn);
      shape.box([0, high, 0], [4.6, size, 9.6]);
      shape.place();
    }
  }
  // The tower: four legs that lean in, braced, with arms for the ropes.
  const corner = (f: number, i: number): V3 => {
    const half = 9 - 6 * f;
    const [a, b] = [
      [1, 1],
      [1, -1],
      [-1, -1],
      [-1, 1],
    ][i % 4]! as [number, number];
    return [
      foot[0] + sx * a * half - sz * b * half,
      foot[1] - 8 + 133 * f,
      foot[2] + sz * a * half + sx * b * half,
    ];
  };
  for (let i = 0; i < 4; i++) {
    kit.both("steelPale").bar(corner(0, i), corner(1, i), 1.1);
    for (let k = 0; k < 11; k++) {
      kit.near("lineGrey").line([corner(k / 11, i), corner((k + 1) / 11, i + 1)], 0.14);
      kit.near("lineGrey").line([corner((k + 1) / 11, i), corner(k / 11, i + 1)], 0.14);
      kit.near("lineGrey").line([corner((k + 1) / 11, i), corner((k + 1) / 11, i + 1)], 0.12);
    }
  }
  kit.both("steelPale").bar(aside(head, -9), aside(head, 9), 4, 1.6, true);
  kit.solid([foot[0], foot[1] - 10, foot[2]], [foot[0], head[1] + 1, foot[2]], 12, 12);
}

const BRIDGE: V3 = [-8331, 944, 1761];
/** A net to walk on, hung between the ruin and the fort across the valley. */
const highline: Model = {
  id: "highline179",
  at: BRIDGE,
  far: 1800,
  build(kit) {
    const [west, east]: [V3, V3] = [
      [-196, 126, -62.5],
      [197, 126, 62.5],
    ];
    const l = Math.hypot(east[0] - west[0], east[2] - west[2]);
    const [sx, sz] = [-(east[2] - west[2]) / l, (east[0] - west[0]) / l];
    const n = 81;
    const deck = rope(west, east, 12, n);
    const off = (d: number, up: number): V3[] =>
      deck.map(([x, y, z]): V3 => [x + sx * d, y + up, z + sz * d]);
    const [a, b] = [off(-0.6, 0), off(0.6, 0)];
    kit.both("steelPale").bars(deck, 1.25, 0.08);
    for (const side of [-1, 1]) {
      const thin: LineName = "lineGrey";
      kit.both("lineDark").line(off(side * 0.62, -0.1), 0.05);
      kit.both("lineDark").line(off(side * 0.75, 1.25), 0.045);
      for (const up of [0.4, 0.8]) kit.near(thin).line(off(side * 0.7, up), 0.012);
      // The net's uprights, every five metres.
      const [low, high] = [side < 0 ? a : b, off(side * 0.75, 1.25)];
      low.forEach((p, i) => kit.near(thin).line([p, high[i]!], 0.02, rank(i, 5)));
      // Ropes to the sides, against the wind.
      for (const [p, t] of [
        [deck[14]!, west],
        [deck[n - 14]!, east],
      ] as const)
        kit.near(thin).line(
          [
            [p[0], p[1], p[2]],
            [t[0] + sx * side * 26, t[1] - 24, t[2] + sz * side * 26],
          ],
          0.02,
        );
    }
    // Where it is held: blocks of concrete in the rock.
    for (const [p, s] of [
      [west, -1],
      [east, 1],
    ] as const) {
      const u: P2 = [(east[0] - west[0]) / l, (east[2] - west[2]) / l];
      kit
        .both("concrete")
        .bar(
          [p[0] + u[0] * s, p[1] - 3.6, p[2] + u[1] * s],
          [p[0] + u[0] * s * 9, p[1] - 3.6, p[2] + u[1] * s * 9],
          5,
          8,
          true,
        );
      for (const d of [-1, 1])
        kit
          .both("steelPale")
          .bar(
            [p[0] + sx * d, p[1] - 1, p[2] + sz * d],
            [p[0] + sx * d, p[1] + 2, p[2] + sz * d],
            0.4,
          );
    }
    for (let i = 0; i < n; i += 9) kit.solid(deck[i]!, deck[i + 9]!, 1.6, 1.6);
  },
};

export const HEIGHTS: readonly Model[] = [zugspitze, highline];
