/** Villa Carlotta over its stairs, Balbianello on its point, the church of the island. */
import type { V3 } from "@vektor/shell";
import { crown, gabled, windows } from "../allgaeu/parts";
import { inset } from "../karlsruhe/parts";
import type { Model } from "../kit/model";
import { arch, circle, type P2, rect } from "../kit/shape";
import { figure } from "../venice/parts";
import { balustrade, belltower, cypress, here, palazzo, storeys, tree } from "./parts";

/** Its front looks to the south-southeast, across the lake. */
const carlotta: Model = {
  id: "villa-carlotta",
  marks: [3],
  at: [-709, 0, -711],
  bearing: 150,
  far: 1800,
  build(kit) {
    const body = rect(0, 2, 42, 20);
    palazzo(kit, body, {
      from: 18,
      floor: 30,
      eaves: 45,
      wall: "floodRingMarble",
      storey: 4.7,
      shutter: "limestone",
    });
    // The middle stands out, with a gable and a clock.
    const middle = rect(0, -8.6, 14, 2.4);
    kit.both("floodRingMarble").walls(middle, { from: 26, to: 46 });
    windows(kit, middle, storeys(31, 3, 4.7, "limestone"), { only: [0] });
    kit.both("floodRingPale").plate(
      [
        [-7.5, 0],
        [7.5, 0],
        [0, 4.2],
      ],
      [],
      [0, 46, -9],
      [1, 0, 0],
      [0, 1, 0],
      1.8,
    );
    kit.near("white").facing(
      circle(0, 47.6, 1.1, 12).map(([x, y]): V3 => [x, y, -10]),
      [0, 0, -1],
    );
    for (const x of [-7, 0, 7]) figure(kit.near("marble"), [x, x ? 46 : 50, -9], 2.2);
    for (const y of [34.4, 45]) kit.near("marble").box([0, y, 2], [43.4, 0.5, 21.4]);
    // Terraces down to the lake, with stairs that part and meet again.
    const steps = [
      [30, -20, 58],
      [22, -34, 52],
      [14, -48, 46],
      [7, -62, 52],
    ] as const;
    steps.forEach(([y, z, wide], i) => {
      kit.both("limestone").box([0, y - 6, z + 4], [wide, 12, 14]);
      kit.both("lawn").box([0, y + 0.1, z + 4], [wide - 2, 0.2, 12]);
      balustrade(kit, [
        [-wide / 2, y, z - 3],
        [-9, y, z - 3],
      ]);
      balustrade(kit, [
        [9, y, z - 3],
        [wide / 2, y, z - 3],
      ]);
      const next = steps[i + 1]?.[0] ?? 2;
      for (const side of [-1, 1]) {
        kit
          .both("marble")
          .bar([side * 2, y - 0.3, z - 3.4], [side * 12, next, z - 6], 3.2, 1, true);
        balustrade(kit, [
          [side * 2, y - 0.3, z - 5],
          [side * 12, next + 0.2, z - 7.6],
        ]);
      }
      kit.near("black").facing(
        arch(0, y - 7, 3.4, y - 4.4, y - 2.6, 4).map(([x, h]): V3 => [x, h, z - 3.05]),
        [0, 0, -1],
      );
      // Azaleas.
      for (let k = -3; k <= 3; k++)
        if (Math.abs(k) > 1)
          tree(kit, [k * 6.6, y - 1, z + 4], 2.4, 0.6, k % 2 ? "red" : "floodRose");
    });
    kit.both("graniteGrey").box([0, 0, -74], [62, 5, 6]);
    balustrade(
      kit,
      [
        [-31, 2.5, -76.6],
        [31, 2.5, -76.6],
      ],
      "steelDark",
    );
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++)
        cypress(kit, [side * (33 + i * 2), 26 - i * 7, -10 - i * 17], 17 - i);
    tree(kit, [-42, 30, 4], 9);
    tree(kit, [44, 30, 0], 8);
    kit.solid([-21, 38, 2], [21, 38, 2], 20, 16);
  },
};

const BALBI: V3 = [-2900, 0, 1650];
const balbianello: Model = {
  id: "villa-balbianello",
  marks: [4],
  at: BALBI,
  far: 1800,
  build(kit) {
    const point = here(BALBI, [
      [-2928, 1622],
      [-2905, 1602],
      [-2888, 1620],
      [-2872, 1652],
      [-2876, 1676],
      [-2903, 1699],
      [-2916, 1688],
      [-2932, 1662],
      [-2938, 1640],
    ]);
    // Rock out of the water, then garden on walls of stone, step by step.
    kit.both("graniteGrey").walls(point, { from: -3, to: 4, into: inset(point, 1.5) });
    const lower = inset(point, 4);
    kit.both("brickPale").walls(lower, { from: 4, to: 8, top: false });
    kit.both("lawn").flat(lower, 8);
    balustrade(
      kit,
      [...lower, lower[0]!].map(([x, z]): V3 => [x, 8, z]),
    );
    for (const [x, z] of lower) figure(kit.near("marble"), [x, 9.2, z], 2);
    const upper = here(BALBI, [
      [-2920, 1652],
      [-2890, 1646],
      [-2880, 1668],
      [-2900, 1690],
      [-2915, 1678],
    ]);
    kit.both("brickPale").walls(upper, { from: 8, to: 15, top: false });
    kit.both("lawn").flat(upper, 15);
    balustrade(
      kit,
      [...upper, upper[0]!].map(([x, z]): V3 => [x, 15, z]),
    );

    // The loggia on the crest: three open arches between two rooms.
    const yaw = 0.62;
    const [cx, cz] = [-2899 - BALBI[0], 1669 - BALBI[2]];
    const [u, v]: [V3, V3] = [
      [Math.cos(yaw), 0, -Math.sin(yaw)],
      [0, 1, 0],
    ];
    const off = (d: number): [number, number] => [cx + u[0] * d, cz + u[2] * d];
    for (const back of [-3.6, 3.6]) {
      const at: V3 = [cx + Math.sin(yaw) * back, 15, cz + Math.cos(yaw) * back];
      kit.both("floodRingPale").plate(
        [
          [-7, 0],
          [7, 0],
          [7, 8.4],
          [-7, 8.4],
        ],
        [-4.3, 0, 4.3].map((x) => arch(x, 0.2, 3.3, 4.6, 6.4, 6)),
        at,
        u,
        v,
        0.8,
      );
    }
    for (const d of [-10.4, 10.4]) {
      const [x, z] = off(d);
      const room = rect(0, 0, 7, 8.4);
      kit.both("floodRingPale").place([x, 0, z], yaw).walls(room, { from: 15, to: 24, top: false });
      kit
        .both("clayRoof")
        .place([x, 0, z], yaw)
        .walls(rect(0, 0, 8, 9.4), { from: 24, to: 26.4, into: rect(0, 0, 2, 4) });
      kit.both("floodRingPale").place();
      kit.both("clayRoof").place();
      kit.near("black").place([x, 0, z], yaw);
      for (const e of [-1, 1])
        kit.near("black").facing(
          arch(0, 15.2, 2.2, 18.6, 19.7, 4).map(([a, b]): V3 => [a, b, e * 4.3]),
          [0, 0, e],
        );
      kit.near("black").place();
    }
    kit
      .both("clayRoof")
      .place([cx, 0, cz], yaw)
      .walls(rect(0, 0, 14.4, 8.8), { from: 23.4, to: 25.6, into: rect(0, 0, 11, 1) });
    kit.both("clayRoof").place();
    // The clipped holm oak beside it, one umbrella of leaves.
    tree(kit, [cx - 12, 15, cz - 12], 7, 0.45);

    // The house below, ochre with red tiles.
    const house = here(BALBI, [
      [-2902, 1641],
      [-2916, 1651],
      [-2909, 1662],
      [-2902, 1657],
      [-2892, 1670],
      [-2883, 1664],
      [-2898, 1643],
    ]);
    palazzo(kit, house, {
      from: 4,
      floor: 8,
      eaves: 17,
      wall: "floodOchreDim",
      storey: 4,
      shutter: "steelGreen",
    });
    // What is left of the friars' church: a small front between two slim towers.
    const chapel = here(BALBI, [
      [-2922, 1615],
      [-2914, 1610],
      [-2904, 1627],
      [-2912, 1632],
    ]) as [P2, P2, P2, P2];
    gabled(kit, chapel, { from: 4, eaves: 16, rise: 3, wall: "floodRingPale", roof: "clayRoof" });
    for (const [x, z] of [
      [-2924, 1614],
      [-2913, 1607],
    ] as const)
      belltower(kit, x - BALBI[0], z - BALBI[2], {
        side: 3.2,
        foot: 4,
        shaft: 21,
        belfry: 25.5,
        wall: "floodRingPale",
        cap: 4.5,
        kind: "dome",
        cover: "leadGrey",
        yaw: 0.55,
      });
    for (const [x, z, y, h] of [
      [-2930, 1640, 4, 15],
      [-2927, 1650, 8, 13],
      [-2885, 1630, 4, 14],
      [-2881, 1641, 4, 12],
      [-2886, 1678, 8, 11],
      [-2907, 1688, 15, 10],
      [-2935, 1590, 2, 18],
      [-2940, 1600, 2, 16],
    ] as const)
      cypress(kit, [x - BALBI[0], y, z - BALBI[2]], h);
    for (const [x, z] of [
      [-2938, 1622],
      [-2948, 1612],
      [-2921, 1592],
      [-2952, 1596],
    ] as const)
      tree(kit, [x - BALBI[0], 3, z - BALBI[2]], 7);
    // The landing with its striped posts.
    kit.both("limestone").box([-2868 - BALBI[0], 0.3, 1662 - BALBI[2]], [10, 1.6, 6]);
    for (let i = 0; i < 4; i++)
      kit
        .near(i % 2 ? "steelRed" : "steelWhite")
        .box([-2862 - BALBI[0], 1.2, 1655 + i * 4.5 - BALBI[2]], [0.35, 4, 0.35]);
    kit.solid([cx, 15, cz], [cx, 27, cz], 26, 18);
  },
};

const ISLE: V3 = [-4800, 0, 1612];
const comacina: Model = {
  id: "isola-comacina",
  marks: [5],
  at: ISLE,
  far: 1800,
  build(kit) {
    const nave = here(ISLE, [
      [-4807, 1606],
      [-4806, 1616],
      [-4779, 1612],
      [-4781, 1602],
    ]) as [P2, P2, P2, P2];
    gabled(kit, nave, {
      from: 6,
      eaves: 22,
      rise: 4,
      wall: "floodRingPale",
      roof: "clayRoof",
      trim: "marble",
    });
    windows(kit, nave, [{ y: 15, w: 1.4, h: 3, bay: 7 }], { only: [1, 3] });
    // The front to the west: pilasters, a door, a half round window.
    const front = here(ISLE, [[-4807.5, 1611]])[0]!;
    for (const dz of [-4, -1.8, 1.8, 4])
      kit.near("marble").box([front[0], 16, front[1] + dz], [0.5, 12, 0.8]);
    kit.near("black").facing(
      arch(0, 10, 2.4, 13, 14.2, 4).map(([u, y]): V3 => [front[0] - 0.3, y, front[1] + u]),
      [-1, 0, 0],
    );
    kit.near("black").facing(
      arch(0, 17, 3, 17.1, 18.6, 6).map(([u, y]): V3 => [front[0] - 0.3, y, front[1] + u]),
      [-1, 0, 0],
    );
    belltower(kit, -4782 - ISLE[0], 1619 - ISLE[2], {
      side: 4.4,
      foot: 6,
      shaft: 27,
      belfry: 33,
      wall: "brickPale",
      cap: 4,
    });
    // What Como left of the great church in 1169: stumps of walls, the round end, columns.
    for (const [ax, az, bx, bz, h] of [
      [-4860, 1628, -4830, 1622, 3],
      [-4858, 1646, -4828, 1640, 2.2],
      [-4860, 1628, -4858, 1646, 1.6],
    ] as const)
      kit
        .both("graniteGrey")
        .bar(
          [ax - ISLE[0], 10 + h / 2, az - ISLE[2]],
          [bx - ISLE[0], 10 + h / 2, bz - ISLE[2]],
          1.4,
          h + 6,
          true,
        );
    const apse = circle(-4829 - ISLE[0], 1631 - ISLE[2], 9, 14, -Math.PI / 2).slice(0, 8);
    apse.forEach(([x, z], i) => {
      if (i === 0) return;
      const [a, b] = apse[i - 1]!;
      kit.both("graniteGrey").bar([a, 11, b], [x, 11, z], 1.3, 9 - (i % 3), true);
    });
    crown(
      kit,
      "graniteGrey",
      here(ISLE, [
        [-4858, 1630],
        [-4832, 1625],
        [-4830, 1638],
        [-4856, 1643],
      ]),
      9,
      1.8,
      2.4,
    );
    for (let i = 0; i < 5; i++)
      kit.near("marble").lathe(
        [-4854 + i * 6 - ISLE[0], 9, 1636 - i - ISLE[2]],
        [
          [0, 0.7],
          [3 + (i % 3), 0.6],
        ],
        8,
      );
    for (const [x, z, h] of [
      [-4815, 1598, 13],
      [-4770, 1600, 11],
      [-4790, 1625, 12],
      [-4868, 1652, 14],
      [-4842, 1612, 10],
    ] as const)
      cypress(kit, [x - ISLE[0], 9, z - ISLE[2]], h);
    for (let i = 0; i < 14; i++)
      tree(
        kit,
        [-5070 + i * 18 - ISLE[0], 9 + (i % 3) * 3, 1745 - i * 6 - ISLE[2] + (i % 2) * 16],
        6 + (i % 3),
        0.8,
        i % 4 ? "foliageOlive" : "foliageDark",
      );
    kit.both("planks").box([-4770 - ISLE[0], 0.4, 1590 - ISLE[2]], [12, 0.8, 4]);
  },
};

export const VILLAS: readonly Model[] = [carlotta, balbianello, comacina];
