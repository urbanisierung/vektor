/** The clock tower at Westminster: 96 m, four dials of 6.9 m lit from behind, belfry and cast iron spire. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { circle, rect, type V3 } from "@vektor/shell/shape";
import { pane, pinnacle, sides, slab, spot } from "./kit";

const HALF = 6.1;
/** The middle of the dials. */
const DIAL = 55;
const RADIUS = 3.45;
/** What the clocks say. */
const [HOUR, MINUTE] = [4, 45];

export const ELIZABETH_TOWER: Model = {
  id: "elizabeth-tower",
  marks: [2],
  at: [-871.1, 4.6, 755],
  bearing: 6.3,
  far: 900,
  build(kit) {
    const all = spot(kit);
    // The core is dim, what stands out of it catches the floodlights.
    all.near("floodStoneMid").walls(rect(0, 0, HALF * 2, HALF * 2), { from: -4, to: 48.6 });
    all.near("graniteGrey").walls(rect(0, 0, 13.5, 13.5), { from: -4, to: 1.4 });
    all
      .near("floodStoneMid")
      .walls(rect(0, 0, 13.3, 13.3), { from: 48.6, to: 50.2, into: rect(0, 0, 14.1, 14.1) })
      .walls(rect(0, 0, 13.5, 13.5), { from: 50.2, to: 60.6 })
      .walls(rect(0, 0, 14.1, 14.1), { from: 60.6, to: 61.4, into: rect(0, 0, 14.5, 14.5) });
    sides(kit, [0, 0, 0], (s) => {
      // Corner piers, ribs between the panels, courses.
      for (const x of [-1, 1])
        slab(
          s.near("floodStone"),
          [x > 0 ? 4.55 : -HALF - 0.3, x > 0 ? HALF + 0.3 : -4.55],
          [1.4, 48.6],
          -HALF,
          0.3,
        );
      for (let i = 0; i < 7; i++) {
        const x = (i - 3) * 1.3;
        slab(
          s.near("floodStone"),
          [x - 0.14, x + 0.14],
          [4.4, 47.4],
          -HALF,
          i % 2 ? 0.16 : 0.26,
          false,
        );
      }
      for (let y = 4; y < 48; y += 7.25) {
        slab(s.near("floodStone"), [-HALF - 0.4, HALF + 0.4], [y, y + 0.55], -HALF, 0.4);
        if (y > 46) continue;
        for (let i = 0; i < 6; i++) {
          const x = (i - 2.5) * 1.3;
          // Heads of the panels, and slits in every other one.
          pane(s.near("floodStoneDim"), x, y + 1, 0.85, y + 5.9, y + 6.7, -HALF - 0.02);
          if (i === 1 || i === 4)
            pane(s.near("glass"), x, y + 2, 0.42, y + 5, y + 5.5, -HALF - 0.04);
        }
      }
      // The clock's storey: a golden frame, spandrels, the dial.
      const face = -6.75;
      for (const x of [-1, 1])
        slab(
          s.near("floodStone"),
          [x > 0 ? 4.9 : -7.1, x > 0 ? 7.1 : -4.9],
          [50.2, 60.6],
          face,
          0.4,
        );
      slab(s.near("floodGold"), [-4.7, 4.7], [DIAL - 4.7, DIAL + 4.7], face, 0.05, false);
      slab(s.near("floodStoneDim"), [-4.35, 4.35], [DIAL - 4.35, DIAL + 4.35], face, 0.1, false);
      for (const [x, y] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const)
        disc(s.near("floodGold"), [x * 3.5, DIAL + y * 3.5], 0.55, face - 0.13, 8);
      ring(s.near("floodGold"), [0, DIAL], RADIUS, RADIUS + 0.32, face - 0.16, 40);
      disc(s.near("lampWindow"), [0, DIAL], RADIUS, face - 0.14, 40);
      ring(s.near("black"), [0, DIAL], RADIUS - 0.2, RADIUS - 0.1, face - 0.17, 40);
      ring(s.near("black"), [0, DIAL], RADIUS - 1.12, RADIUS - 1.02, face - 0.17, 40);
      for (let h = 0; h < 12; h++)
        hand(
          s.near("black"),
          (h / 12) * Math.PI * 2,
          RADIUS - 1,
          RADIUS - 0.25,
          h % 3 ? 0.13 : 0.2,
          face - 0.17,
        );
      for (let m = 0; m < 24; m++)
        hand(s.near("black"), (m / 24) * Math.PI * 2, 0.9, RADIUS - 1.1, 0.025, face - 0.16);
      disc(s.near("black"), [0, DIAL], 0.32, face - 0.2, 12);
      hand(s.near("black"), ((HOUR + MINUTE / 60) / 12) * Math.PI * 2, -0.5, 2, 0.2, face - 0.2);
      hand(s.near("black"), (MINUTE / 60) * Math.PI * 2, -0.7, 3.1, 0.12, face - 0.22);
      // The belfry: open arches with light behind them.
      slab(s.near("lampWarm"), [-5.2, 5.2], [62, 66.2], -4.9, 0.02, false);
      for (let i = 0; i <= 7; i++) {
        const x = (i - 3.5) * 1.6;
        s.near("floodStone").box([x, 64.1, -5.9], [i % 7 ? 0.42 : 1, 5.4, 0.9], false);
        if (i < 7)
          s.near("floodStone").facing(
            [
              [x + 0.2, 65.4, -6.3],
              [x + 0.8, 66.4, -6.3],
              [x + 0.2, 66.4, -6.3],
            ],
            [0, 0, -1],
          );
        if (i < 7)
          s.near("floodStone").facing(
            [
              [x + 1.4, 65.4, -6.3],
              [x + 0.8, 66.4, -6.3],
              [x + 1.4, 66.4, -6.3],
            ],
            [0, 0, -1],
          );
      }
      slab(s.near("floodGold"), [-6.5, 6.5], [66.35, 66.8], -6.3, 0.25);
      // Rows of little dormers with golden caps.
      for (const [y, n, half] of [
        [68.4, 4, 5.4],
        [71.6, 3, 4.55],
      ] as const)
        for (let i = 0; i < n; i++) {
          const x = (i - (n - 1) / 2) * 1.75;
          s.near("steelDark").box([x, y + 0.5, -half + 0.3], [0.7, 1.1, 0.9], false);
          pinnacle(s.near("floodGold"), [x, y + 1, -half + 0.25], 0.75, 0, 0.9);
        }
      // The lantern under the spire: the light burns while Parliament sits.
      for (let i = 0; i < 5; i++)
        s.near("floodGold").box([(i - 2) * 1.35, 78, -2.85], [0.28, 4.6, 0.28], false);
      slab(s.near("lampWarm"), [-2.3, 2.3], [76.2, 79.4], -2.3, 0.02, false);
    });
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      pinnacle(all.near("floodStone"), [x * 6.7, 61.2, z * 6.7], 1, 3.4, 3.2);
      all.near("floodGold").box([x * 6.7, 68.1, z * 6.7], [0.16, 0.7, 0.16]);
    }
    all
      .near("floodStoneMid")
      .walls(rect(0, 0, 12.6, 12.6), { from: 66.2, to: 67.2, into: rect(0, 0, 13, 13) });
    all
      .near("steelSlate")
      .walls(rect(0, 0, 12, 12), { from: 67.2, to: 75.4, into: rect(0, 0, 6.6, 6.6) })
      .walls(rect(0, 0, 6.8, 6.8), { from: 80.2, to: 91.6, into: rect(0, 0, 0.5, 0.5) });
    all
      .near("floodGold")
      .walls(rect(0, 0, 6.9, 6.9), { from: 75.4, to: 75.9 })
      .walls(rect(0, 0, 7, 7), { from: 79.8, to: 80.3 });
    // Gold along the hips.
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      all.near("floodGold").bar([x * 6, 67.2, z * 6], [x * 3.3, 75.4, z * 3.3], 0.22);
      all.near("floodGold").bar([x * 3.4, 80.2, z * 3.4], [x * 0.25, 91.6, z * 0.25], 0.2);
    }
    finial(all.near("floodGold"), 91.4);

    const far = spot(kit);
    far
      .far("floodStoneMid")
      .walls(rect(0, 0, 12.4, 12.4), { from: -4, to: 49 })
      .walls(rect(0, 0, 13.8, 13.8), { from: 49, to: 61 });
    far.far("floodStone").walls(rect(0, 0, 12.4, 12.4), { from: 61, to: 67 });
    far
      .far("steelSlate")
      .walls(rect(0, 0, 12, 12), { from: 67, to: 75.4, into: rect(0, 0, 6.6, 6.6) })
      .walls(rect(0, 0, 6.8, 6.8), { from: 80, to: 95, into: rect(0, 0, 0.4, 0.4) });
    far.far("lampWarm").walls(rect(0, 0, 5.6, 5.6), { from: 75.4, to: 80 });
    sides(kit, [0, 0, 0], (s) => {
      disc(s.far("lampWindow"), [0, DIAL], RADIUS, -7, 12);
    });
  },
};

type Drawn = ReturnType<ReturnType<typeof spot>["near"]>;
/** On a wall that looks to -z. */
function disc(shape: Drawn, [x, y]: readonly [number, number], r: number, z: number, n: number) {
  shape.facing(
    circle(x, y, r, n).map(([u, v]): V3 => [u, v, z]),
    [0, 0, -1],
  );
}
function ring(
  shape: Drawn,
  [x, y]: readonly [number, number],
  inner: number,
  outer: number,
  z: number,
  n: number,
) {
  const [a, b] = [circle(x, y, inner, n), circle(x, y, outer, n)];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    shape.facing(
      [a[i]!, b[i]!, b[j]!, a[j]!].map(([u, v]): V3 => [u, v, z]),
      [0, 0, -1],
    );
  }
}
/** From `from` to `to` metres out of the dial's middle, `turn` radians clockwise as one looks at it: its right is -x. */
function hand(shape: Drawn, turn: number, from: number, to: number, wide: number, z: number) {
  const [s, c] = [-Math.sin(turn), Math.cos(turn)];
  const w = wide / 2;
  shape.facing(
    [
      [from, -w],
      [to, -w],
      [to, w],
      [from, w],
    ].map(([r = 0, t = 0]): V3 => [s * r + c * t, DIAL + c * r - s * t, z]),
    [0, 0, -1],
  );
}
function finial(shape: Drawn, y: number) {
  shape.box([0, y + 2, 0], [0.18, 4, 0.18]);
  shape.box([0, y + 3.1, 0], [1.3, 0.16, 0.16]).box([0, y + 3.1, 0], [0.16, 0.16, 1.3]);
  shape.lathe(
    [0, y + 0.7, 0],
    [
      [0, 0.05],
      [0.35, 0.42],
      [0.7, 0.05],
    ],
    8,
  );
}
