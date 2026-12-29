/** The gulf of poets: Portovenere and its islands, the castle of Lerici, the harbour of La Spezia. */
import type { V3 } from "@vektor/shell";
import { inset, placed } from "../karlsruhe/parts";
import { ERASE, type Kit, type Model, STAND } from "../kit/model";
import { circle, type P2, rect } from "../kit/shape";
import { crag } from "./crag";
import { PORTOVENERE } from "./data";
import { houses } from "./house";
import { church, moved, opening, rampart, striped, tower } from "./parts";

const PORTO: V3 = [2700, 0, 4390];
const portovenere: Model = {
  id: "portovenere",
  marks: [6],
  at: PORTO,
  far: 2200,
  build(kit) {
    // The wall of tall houses along the quay.
    houses(kit, { at: PORTO, lots: PORTOVENERE, floors: [4, 6] });
    // The castle of the Dorias on the hill above.
    const castle = moved(PORTO, [
      [2607, 4349],
      [2619, 4368],
      [2627, 4353],
      [2660, 4314],
      [2655, 4304],
      [2637, 4266],
      [2589, 4282],
      [2581, 4314],
    ]);
    rampart(kit, castle, 30, 62, "dryStone");
    rampart(kit, inset(castle, 12), 55, 74, "dryStone");
    for (const [x, z] of [castle[1]!, castle[5]!, castle[6]!])
      tower(kit, [x, 46, z], { r: 6, high: 20, stuff: "dryStone", sides: 10 });
    kit.solid([-80, 45, -75], [-40, 45, -75], 70, 60, ERASE | STAND);
    // The wall that runs down from it to the town.
    const down: V3[] = [
      [-60, 56, -110],
      [-25, 36, -130],
      [12, 14, -140],
    ];
    for (let i = 1; i < down.length; i++) {
      const [a, b] = [down[i - 1]!, down[i]!];
      kit.both("dryStone").bar(a, b, 3, 14, true);
    }
  },
};

const PIETRO: V3 = [2592, 0, 4630];
const sanPietro: Model = {
  id: "san-pietro",
  marks: [7],
  at: PIETRO,
  build(kit) {
    crag(kit, {
      outline: moved(PIETRO, [
        [2548, 4572],
        [2598, 4568],
        [2646, 4602],
        [2634, 4650],
        [2602, 4684],
        [2566, 4676],
        [2546, 4632],
      ]),
      foot: -8,
      top: 12,
      stuff: "rockSchist",
      seed: 2,
      columns: 56,
      beds: 6,
      rough: 7,
      lean: 0.08,
    });
    // The gothic nave in black and white bands, the older little church behind it.
    const yaw = -0.9;
    church(kit, [-3, 0, 5], yaw, {
      wide: 14,
      long: 24,
      eaves: 13,
      rise: 3.6,
      y: 13,
      striped: true,
      wall: "marble",
    });
    church(kit, [11, 0, -8], yaw, { wide: 9, long: 13, eaves: 8, rise: 2.6, y: 13 });
    // The square bell tower, banded at the top.
    const [x, z] = [8, 6];
    const side = rect(x, z, 6.4, 6.4);
    kit.both("castleStone").walls(side, { from: 8, to: 30, top: false });
    striped(kit, side, 30, 36);
    kit.both("clayRoof").walls(rect(x, z, 7.2, 7.2), {
      from: 36,
      to: 39.5,
      into: rect(x, z, 0.3, 0.3),
    });
    for (let k = 0; k < 4; k++)
      placed(kit.near("black"), [x, 0, z], (k * Math.PI) / 2, (s) => {
        for (const u of [-1.2, 1.2]) opening(s, u, 31, 1.4, 3.6, -3.3);
      });
    kit.solid([x, 8, z], [x, 39, z], 7, 7, ERASE | STAND);
    // The loggia of arches that looks out to the open sea.
    const wall = moved(PIETRO, [
      [2556, 4640],
      [2574, 4668],
    ]);
    const [a, b] = [wall[0]!, wall[1]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    placed(kit.both("castleStone"), [a[0], 11, a[1]], Math.atan2(a[1] - b[1], b[0] - a[0]), (s) => {
      s.box([long / 2, 1, 0], [long, 2.4, 2]);
      s.box([long / 2, 6.4, 0], [long, 1.2, 1.4]);
      for (let i = 0; i <= 6; i++) s.box([(i * long) / 6, 3.8, 0], [1.1, 4.4, 1.2]);
    });
    rampart(
      kit,
      moved(PIETRO, [
        [2560, 4580],
        [2596, 4576],
        [2636, 4606],
        [2628, 4612],
        [2592, 4584],
        [2562, 4588],
      ]),
      4,
      16,
      "dryStone",
    );
  },
};

const TINO: V3 = [4060, 0, 7020];
const tino: Model = {
  id: "tino",
  at: TINO,
  far: 2600,
  build(kit) {
    const shore = moved(TINO, [
      [3987, 6835],
      [3857, 6775],
      [3792, 6780],
      [3845, 6954],
      [3890, 7088],
      [3949, 7146],
      [4095, 7130],
      [4185, 7225],
      [4300, 7114],
      [4280, 6950],
      [4146, 6913],
      [4077, 6868],
    ]);
    // Cliffs all round, and the green cone on them with the lighthouse at its head.
    crag(kit, {
      outline: shore,
      foot: -8,
      top: 34,
      peak: 70,
      stuff: "rockPale",
      cap: "foliageOlive",
      seed: 21,
      columns: 64,
      beds: 4,
      rough: 12,
      lean: 0.1,
    });
    crag(kit, {
      outline: shore.map(([x, z]): P2 => [x * 0.62, z * 0.62]),
      foot: 25,
      top: 80,
      peak: 108,
      stuff: "foliageOlive",
      seed: 22,
      columns: 40,
      beds: 4,
      rough: 8,
      lean: 0.55,
    });
    const [x, z] = [10, -30];
    kit.both("rockPale").walls(circle(x, z, 20, 9), { from: 80, to: 103 });
    kit.both("white").walls(rect(x, z, 24, 12), { from: 100, to: 111 });
    kit.both("clayRoof").walls(rect(x, z, 25, 13), {
      from: 111,
      to: 113,
      into: rect(x, z, 18, 4),
    });
    kit.both("white").walls(rect(x, z, 7, 7), { from: 111, to: 119 });
    kit.near("white").walls(rect(x, z, 8.4, 8.4), { from: 119, to: 119.6, bottom: true });
    kit.both("glass").walls(circle(x, z, 2.4, 10), { from: 119.6, to: 122.4, top: false });
    kit.both("leadGrey").walls(circle(x, z, 2.8, 10), {
      from: 122.4,
      to: 124.6,
      into: circle(x, z, 0.3, 10),
    });
    kit.near("lampWhite").box([x, 121, z], [1.4, 1.8, 1.4]);
    for (let i = -4; i <= 4; i++)
      for (const k of [-1, 1] as const)
        kit.near("glass").facing(
          [
            [x + i * 2.6 - 0.5, 103, z + k * 6.05],
            [x + i * 2.6 + 0.5, 103, z + k * 6.05],
            [x + i * 2.6 + 0.5, 105, z + k * 6.05],
            [x + i * 2.6 - 0.5, 105, z + k * 6.05],
          ],
          [0, 0, k],
        );
    kit.solid([x, 100, z], [x, 125, z], 24, 12, STAND);
  },
};

const LERICI: V3 = [8870, 0, 1550];
const lerici: Model = {
  id: "lerici",
  marks: [8],
  at: LERICI,
  far: 2200,
  build(kit) {
    crag(kit, {
      outline: moved(LERICI, [
        [8805, 1488],
        [8885, 1490],
        [8938, 1552],
        [8914, 1612],
        [8826, 1620],
        [8798, 1560],
      ]),
      foot: -6,
      top: 17,
      stuff: "rockSchist",
      cap: "foliageOlive",
      seed: 31,
      columns: 44,
      rough: 6,
      lean: 0.12,
    });
    const walls = moved(LERICI, [
      [8818, 1497],
      [8880, 1501],
      [8925, 1560],
      [8906, 1582],
      [8836, 1600],
      [8822, 1574],
    ]);
    rampart(kit, walls, 12, 34, "dryStone");
    rampart(
      kit,
      moved(LERICI, [
        [8840, 1520],
        [8878, 1516],
        [8900, 1550],
        [8872, 1572],
        [8842, 1556],
      ]),
      30,
      46,
      "dryStone",
    );
    // The five-sided tower that the Genoese added.
    tower(kit, [-6, 40, -6], { r: 11, high: 24, sides: 5, turn: 0.3 });
    kit.solid([-40, 22, -5], [45, 22, -5], 70, 30, ERASE | STAND);
  },
};

/** A gantry that lifts boxes off ships: legs on the quay, its arm out over the water to +x. */
function crane(kit: Kit, z: number, colour: "steelRed" | "steelBlue" | "steelWhite"): void {
  const s = kit.both(colour);
  for (const x of [-9, 9])
    for (const d of [-8, 8]) s.bar([x, 1, z + d], [x * 0.85, 34, z + d], 1.4, 1.4);
  for (const d of [-8, 8]) {
    s.bar([-9, 16, z + d], [9, 16, z + d], 0.9, 1.6);
    s.bar([-24, 35, z + d * 0.4], [44, 35, z + d * 0.4], 1.2, 2);
    s.bar([0, 35, z + d * 0.4], [-2, 52, z], 1, 1);
    kit.near("lineGrey").line(
      [
        [-24, 36, z + d * 0.4],
        [-2, 52, z],
        [44, 36, z + d * 0.4],
      ],
      0.15,
    );
  }
  kit.both("steelWhite").box([-14, 38, z], [10, 4, 9]);
  kit.near("steelDark").box([24, 32.5, z], [4, 2.4, 3]);
  kit.near("lampRed").box([-2, 52.6, z], [0.7, 0.7, 0.7]);
  kit.solid([0, 0, z], [0, 52, z], 20, 20);
}

const SPEZIA: V3 = [2735, 0, -250];
const laSpezia: Model = {
  id: "la-spezia",
  at: SPEZIA,
  far: 3000,
  build(kit) {
    kit.both("concrete").box([-22, -0.5, 0], [76, 4, 420]);
    const colours = ["steelRed", "steelBlue", "steelRed", "steelWhite", "steelBlue"] as const;
    colours.forEach((c, i) => crane(kit, -170 + i * 75, c));
    // Stacks of containers behind them.
    const boxes = ["steelRed", "steelBlue", "steelTan", "steelGreen", "steelWhite"] as const;
    for (let i = 0; i < 60; i++) {
      const high = 2.6 * (1 + ((i * 7) % 4));
      kit
        .near(boxes[(i * 3) % 5]!)
        .box([-28 - (i % 4) * 9, high / 2 + 1.5, -180 + Math.floor(i / 4) * 24], [6, high, 18]);
    }
    for (let i = 0; i < 5; i++) kit.far(boxes[i]!).box([-42, 5, -150 + i * 75], [34, 8, 60], false);
    // The long mole across the gulf, open at both ends.
    const mole: readonly P2[] = [
      [4471, 2360],
      [6213, 1214],
    ];
    const [a, b] = [moved(SPEZIA, mole)[0]!, moved(SPEZIA, mole)[1]!];
    const [from, to]: [V3, V3] = [
      [a[0], 0.6, a[1]],
      [b[0], 0.6, b[1]],
    ];
    kit.both("rockPale").bar(from, to, 16, 4, true);
    kit.both("concrete").bar([a[0], 3.4, a[1]], [b[0], 3.4, b[1]], 5, 2, true);
    for (const [x, z] of [a, b]) {
      kit.both("concrete").walls(circle(x, z, 4, 10), { from: 0, to: 6 });
      kit.both("lampRed").walls(circle(x, z, 1.2, 8), { from: 6, to: 11 });
    }
    kit.solid(from, to, 16, 6, STAND);
  },
};

export const GULF: readonly Model[] = [portovenere, sanPietro, tino, lerici, laSpezia];
