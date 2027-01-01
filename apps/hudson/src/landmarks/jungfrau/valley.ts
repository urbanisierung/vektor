/** The Lauterbrunnen valley's west wall with its two great falls, and the revolving restaurant above Mürren. */
import type { V3 } from "@vektor/shell";
import { windows } from "../allgaeu/parts";
import { inset } from "../karlsruhe/parts";
import { cliff, waterfall, type Station } from "../kit/cliff";
import type { Model } from "../kit/model";
import { circle, type P2 } from "../kit/shape";
import { needles } from "../montblanc/rock";
import { railing, ropeway } from "../montblanc/ropes";
import { WALL } from "./ground";

const stations = (from: number, to: number): Station[] =>
  WALL.filter((s) => s[1]! >= from && s[1]! <= to).map(([x, z, foot, lip, back]) => ({
    wall: [x!, z!],
    foot: foot!,
    lip: lip!,
    back: [back!, z!],
  }));

const STAUBBACH: V3 = [400, 1000, 2000];
const staubbach: Model = {
  id: "staubbach",
  at: STAUBBACH,
  far: 5000,
  build(kit) {
    const at = STAUBBACH;
    cliff(kit, at, {
      stations: stations(700, 3300),
      stuff: "alpGranite",
      meadow: "lawn",
      seed: 121,
    });
    // Nearly three hundred metres through the air: more dust than water at its foot.
    waterfall(kit, [426 - at[0], 1262 - at[1], 1180 - at[2]], {
      dx: 1,
      dz: -0.25,
      high: 292,
      wide: 20,
      out: 26,
    });
  },
};

const MUERREN: V3 = [0, 1000, 4600];
const muerren: Model = {
  id: "muerren",
  at: MUERREN,
  far: 5000,
  build(kit) {
    const at = MUERREN;
    cliff(kit, at, {
      stations: stations(3300, 5800),
      stuff: "alpGranite",
      meadow: "lawn",
      seed: 131,
    });
    waterfall(kit, [-150 - at[0], 1422 - at[1], 4965 - at[2]], {
      dx: 1,
      dz: 0.1,
      high: 415,
      wide: 17,
      out: 60,
    });
    ropeway(kit, at, {
      points: [
        [-683, 1650, 4667],
        [-1700, 2040, 4482],
        [-3209, 2618, 4208],
      ],
      sag: 24,
      big: true,
      pylons: 34,
      cabins: [
        [0, 0.55, 1],
        [1, 0.6, -1],
      ],
    });
  },
};

const PIZ: V3 = [-4972, 2934, 4739];
const piz: Model = {
  id: "piz-gloria",
  marks: [1],
  at: PIZ,
  far: 3200,
  build(kit) {
    const at = PIZ;
    // The Schilthorn's top: broken grey limestone, falling away on all sides.
    needles(kit, at, [
      {
        x: -4970,
        z: 4742,
        top: 2961,
        foot: 2800,
        base: 2885,
        r: 118,
        seed: 141,
        along: [1, 0.3, 1.25],
        taper: 0.42,
        snow: 3000,
        white: -0.3,
      },
    ]);
    const y = 27;
    const deck: P2[] = (
      [
        [-5003, 4735],
        [-4998, 4742],
        [-4979, 4750],
        [-4962, 4760],
        [-4947, 4758],
        [-4934, 4745],
        [-4940, 4733],
        [-4950, 4728],
        [-4965, 4729],
        [-4985, 4732],
      ] as const
    ).map(([x, z]) => [x - at[0], z - at[2]]);
    kit.both("concrete").walls(deck, { from: 6, to: y });
    railing(kit, deck, y);
    // The station below, the round restaurant above with glass all about, its roof a flat cone.
    const [cx, cz] = [15, 8];
    const base = circle(cx, cz, 8, 18);
    kit.both("concrete").walls(base, { from: y, to: y + 4.5, top: false });
    kit.near("warmWindow").walls(inset(base, -0.06), { from: y + 1, to: y + 3.2, top: false });
    const ring = circle(cx, cz, 10.5, 24);
    kit.both("steelPale").walls(base, { from: y + 4.5, to: y + 5.4, into: ring, top: false });
    kit.both("steelPale").walls(ring, { from: y + 5.4, to: y + 6.4, top: false });
    kit.both("glass").walls(inset(ring, 0.15), { from: y + 6.4, to: y + 8.8, top: false });
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      kit
        .near("steelWhite")
        .box([cx + Math.cos(a) * 10.4, y + 7.6, cz + Math.sin(a) * 10.4], [0.22, 2.5, 0.22]);
    }
    for (const level of ["near", "far"] as const)
      kit[level]("steelGrey").lathe(
        [cx, y + 8.8, cz],
        [
          [0, 11.3],
          [0.6, 11.4],
          [2.6, 4.2],
          [3.3, 4],
          [3.9, 0.1],
        ],
        level === "near" ? 24 : 10,
      );
    kit.near("lineGrey").line(
      [
        [cx, y + 12, cz],
        [cx, y + 18, cz],
      ],
      0.09,
    );
    const house: P2[] = [
      [-30, -3],
      [-26, 3],
      [-7, 11],
      [-3, 2],
      [-13, -5],
    ];
    kit.both("concrete").walls(house, { from: y - 16, to: y + 5.5 });
    windows(kit, house, [
      { y: y + 1, w: 2.4, h: 2, bay: 3, flat: true, frame: "steelGrey", pane: "glass" },
    ]);
    ropeway(kit, at, {
      points: [
        [-3268, 2618, 4247],
        [-4000, 2790, 4460],
        [-4990, 2962, 4738],
      ],
      sag: 26,
      big: true,
      pylons: 36,
      cabins: [
        [0, 0.45, 1],
        [1, 0.5, -1],
      ],
    });
    kit.solid([cx, 0, cz], [cx, y + 13, cz], 22, 22);
  },
};

export const VALLEY: readonly Model[] = [staubbach, muerren, piz];
