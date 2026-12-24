/** Power: wind, sun, gas, coal, and the hall that keeps some for the evening. */
import type { V3 } from "@vektor/shell/shape";
import { type Model, turned } from "../kit/model";
import { circle, door, figure } from "../kit/parts";
import { sign } from "../kit/signs";
import { batteryHall } from "./battery";
import { coalPlant } from "./coal";
import { gasPlant } from "./gas";
import { heatingPlant } from "./heating";
import { solarField } from "./solar";

const HUB = 58;
const NOSE: V3 = [0, HUB, -3.4];
/** Half as wide as the one before it: chord and twist of a blade by its length. */
const BLADE = [
  [1.2, 0.9, 0.9],
  [3.5, 1.9, 0.62],
  [7, 1.75, 0.38],
  [13, 1.25, 0.2],
  [20, 0.8, 0.08],
  [25, 0.42, 0.02],
  [26, 0.12, 0],
] as const;

export const windTurbine: Model = {
  item: "wind-turbine",
  high: HUB + 27,
  ground: "grass",
  yard: [{ kind: "sand", ring: circle(0, 0, 5, 12) }],
  build(kit) {
    kit.near("concrete").lathe(
      [0, 0, 0],
      [
        [0, 3.4],
        [0.35, 3.3],
        [0.5, 2.4],
        [0.5, 0],
      ],
      24,
    );
    for (const [level, n] of [
      ["near", 24],
      ["far", 8],
    ] as const)
      kit[level]("white").lathe(
        [0, 0, 0],
        [
          [0.3, 2],
          [20, 1.72],
          [40, 1.4],
          [HUB - 1.6, 1.12],
          [HUB - 1.6, 0],
        ],
        n,
      );
    for (const y of [20, 40])
      kit.fine("steel").lathe(
        [0, y, 0],
        [
          [0, 1.76 - y * 0.008],
          [0.12, 1.76 - y * 0.008],
        ],
        24,
      );
    door(
      kit,
      { at: [0, 0.5, -1.98] },
      { wide: 0.9, high: 2, steps: 3, trim: "steelWhite", leaf: "teal" },
    );
    sign(kit.fine("sign"), "turbine", [2.6, 1.7, -4.2], 1.8, 0.45);
    kit.fine("lineGrey").line(
      [
        [2.6, 0, -4.18],
        [2.6, 1.5, -4.18],
      ],
      0.03,
    );
    kit.near("sheetGreen").box([4.4, 1.1, 2.6], [2.6, 2.2, 2], false);
    sign(kit.fine("picture"), "bolt", [4.4, 1.4, 1.58], 0.6, 0.6);
    // Somebody feeds it all the same.
    figure(kit, { at: [3.6, 0, -4.9], yaw: Math.PI }, "yellow", "blue");
    kit.fine("wood").box([3.2, 0.2, -4.4], [0.5, 0.4, 0.35]);
    kit.fine("orange").lathe(
      [3.2, 0.36, -4.4],
      [
        [0, 0.16],
        [0.12, 0.12],
        [0.2, 0.01],
      ],
      6,
    );
  },
  moving: [
    // The house on top turns into the wind.
    {
      build(kit) {
        const rows = (
          [
            [-2.6, 1.1],
            [-2, 1.45],
            [1, 1.6],
            [5, 1.45],
            [6, 0.9],
          ] as const
        ).map(([z, r]) =>
          circle(0, 0, 1, 14)
            .concat([[1, 0]])
            .map(([x, y]): V3 => [x * r, HUB + y * r * 0.95, z]),
        );
        kit.both("white").grid(rows);
        kit.both("white").face(rows[4]!.slice(0, 14).toReversed());
        kit.near("teal").box([0, HUB + 0.1, 2.4], [3.25, 0.5, 4.2]);
        kit
          .near("lineGrey")
          .line(
            [
              [0, HUB + 1.4, 4],
              [0, HUB + 3, 4],
            ],
            0.05,
          )
          .line(
            [
              [-0.5, HUB + 3, 4],
              [0.5, HUB + 3, 4],
            ],
            0.04,
          );
        kit.both("lineLampRed").lamp([0, HUB + 3.2, 4], 0.3);
      },
      move: (m, now) => turned(m, "y", now.windTurn, [0, 0, 0]),
    },
    {
      build(kit) {
        for (const [level, n] of [
          ["near", 14],
          ["far", 6],
        ] as const)
          kit[level]("white").grid(
            (
              [
                [0.7, 1.15],
                [0, 1.2],
                [-0.8, 0.8],
                [-1.3, 0.05],
              ] as const
            ).map(([z, r]) =>
              circle(0, 0, 1, n)
                .concat([[1, 0]])
                .map(([x, y]): V3 => [x * r, HUB + y * r, NOSE[2] + z])
                .toReversed(),
            ),
          );
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2;
          const put = (r: number, across: number, z: number): V3 => [
            Math.sin(a) * r + Math.cos(a) * across,
            HUB + Math.cos(a) * r - Math.sin(a) * across,
            NOSE[2] - 0.1 + z,
          ];
          for (const [level, step] of [
            ["near", 1],
            ["far", 3],
          ] as const) {
            const some = BLADE.filter((_, k) => k % step === 0);
            const rows = some.map(([r, chord, twist]) =>
              (
                [
                  [-0.35, 0],
                  [-0.12, -0.11],
                  [0.2, -0.07],
                  [0.65, 0],
                  [0.2, 0.05],
                  [-0.12, 0.08],
                  [-0.35, 0],
                ] as const
              ).map(([u, t]): V3 => {
                const [x, z] = [u * chord, t * chord * (r < 5 ? 2 : 1)];
                return put(
                  r,
                  x * Math.cos(twist) - z * Math.sin(twist),
                  x * Math.sin(twist) + z * Math.cos(twist),
                );
              }),
            );
            kit[level]("white").grid(rows);
          }
          // Red tips, so that storks see them.
          kit.near("red").bar(put(21.5, 0.1, -0.06), put(23.5, 0.08, -0.05), 0.62, 0.1);
        }
      },
      move(m, now) {
        spin(m, now.windTurn, now.time * Math.min(1.9, 0.5 + now.wind * 0.18) + now.seed * 6.28);
      },
    },
  ],
};
/** Turned around the hub's axis by `angle`, then with the house by `yaw`. */
function spin(m: Float32Array, yaw: number, angle: number): void {
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  const [p, q] = [Math.sin(angle), Math.cos(angle)];
  // Columns of (turn around y) times (turn around z through the hub's height).
  m[0] = c * q;
  m[1] = p;
  m[2] = -s * q;
  m[4] = -c * p;
  m[5] = q;
  m[6] = s * p;
  m[8] = s;
  m[9] = 0;
  m[10] = c;
  m[12] = c * p * HUB;
  m[13] = HUB - q * HUB;
  m[14] = -s * p * HUB;
}

export const powerModels: readonly Model[] = [
  windTurbine,
  gasPlant,
  coalPlant,
  solarField,
  batteryHall,
  heatingPlant,
];
