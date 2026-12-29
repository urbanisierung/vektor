/** Como: the cathedral with the Broletto beside it, Volta's temple, and the seaplanes' hangar on the shore. */
import type { V3 } from "@vektor/shell";
import { placed, portico } from "../karlsruhe/parts";
import type { Kit, Model } from "../kit/model";
import { arch, circle, type P2, rect } from "../kit/shape";
import type { StuffName } from "../kit/stuffs";
import { figure, hall, spire } from "../venice/parts";
import { balustrade } from "./parts";

const MARBLE: StuffName = "floodRingMarble";

/** A half round apse: wall with tall windows under a half dome, open to the church. `turn`: where it swells to. */
function apse(kit: Kit, x: number, z: number, r: number, eaves: number, turn: number): void {
  const arc: P2 = [turn - Math.PI / 2, turn + Math.PI / 2];
  kit.both(MARBLE).lathe(
    [x, 0, z],
    [
      [-3, r],
      [eaves, r],
      [eaves, r + 0.6],
      [eaves + 1, r + 0.6],
    ],
    12,
    arc,
  );
  kit.both("leadGrey").lathe(
    [x, 0, z],
    [
      [eaves + 1, r + 0.3],
      [eaves + r * 0.45, r * 0.8],
      [eaves + r * 0.7, 0.1],
    ],
    12,
    arc,
  );
  for (const d of [-1, -0.35, 0.35, 1]) {
    const a = turn + d * 1.05;
    const n: V3 = [Math.cos(a), 0, Math.sin(a)];
    const on = (u: number, y: number, out: number): V3 => [
      x + n[0] * (r + out) - n[2] * u,
      y,
      z + n[2] * (r + out) + n[0] * u,
    ];
    kit.near("leadedAmber").facing(
      arch(0, eaves * 0.3, 1.8, eaves * 0.68, eaves * 0.75, 3).map(([u, y]) => on(u, y, 0.15)),
      n,
    );
    const b = turn + d * 1.45;
    kit
      .near("marble")
      .box(
        [x + Math.cos(b) * (r + 0.2), eaves / 2 - 1, z + Math.sin(b) * (r + 0.2)],
        [0.9, eaves + 4, 0.9],
      );
    spire(
      kit.near("marble"),
      [x + Math.cos(b) * (r + 0.2), eaves + 1, z + Math.sin(b) * (r + 0.2)],
      0.7,
      4,
      6,
    );
  }
}

/** Front at z = 0, looking to -z; the choir at +z. */
const duomo: Model = {
  id: "como-cathedral",
  marks: [6],
  at: [-12127.5, 20, 18705],
  bearing: 235,
  far: 2200,
  build(kit) {
    // Aisles, the high nave over them, the arms of the cross and the choir.
    for (const side of [-1, 1]) {
      kit.both(MARBLE).walls(rect(side * 15.5, 28, 12, 54), { from: -3, to: 21, top: false });
      kit.both("leadGrey").facing(
        [
          [side * 22, 21, 1],
          [side * 22, 21, 55],
          [side * 9.5, 27, 55],
          [side * 9.5, 27, 1],
        ],
        [side, 2, 0],
      );
      for (let i = 0; i < 6; i++) {
        const z = 8 + i * 9;
        kit.near("leadedAmber").facing(
          arch(0, 6, 2.4, 16, 18.5, 3).map(([u, y]): V3 => [side * 21.7, y, z + u]),
          [side, 0, 0],
        );
        kit.near("marble").box([side * 22, 10, z + 4.5], [1.4, 24, 1.2]);
        spire(kit.near("marble"), [side * 22, 22, z + 4.5], 1, 6, 6);
      }
    }
    hall(kit, [0, 0, 28], 0, {
      wide: 19,
      long: 56,
      eaves: 32,
      rise: 7,
      wall: MARBLE,
      roof: "leadGrey",
    });
    for (let i = 0; i < 6; i++)
      for (const side of [-1, 1])
        kit.near("leadedAmber").facing(
          arch(0, 27.5, 2, 29.6, 30.8, 3).map(([u, y]): V3 => [side * 9.6, y, 8 + i * 9 + u]),
          [side, 0, 0],
        );
    hall(kit, [0, 0, 63], Math.PI / 2, {
      wide: 18,
      long: 46,
      eaves: 30,
      rise: 7,
      wall: MARBLE,
      roof: "leadGrey",
    });
    hall(kit, [0, 0, 76], 0, {
      wide: 19,
      long: 10,
      eaves: 30,
      rise: 7,
      wall: MARBLE,
      roof: "leadGrey",
    });
    apse(kit, -23, 63, 9, 25, Math.PI);
    apse(kit, 23, 63, 9, 25, 0);
    apse(kit, 0, 80, 9.5, 26, Math.PI / 2);

    // Juvarra's dome: eight sides of drum with tall windows, the green shell, the lantern.
    const eight = circle(0, 63, 10.5, 8, Math.PI / 8);
    kit.both(MARBLE).walls(eight, { from: 30, to: 51 });
    for (const y of [38.5, 50])
      kit
        .both("marble")
        .walls(circle(0, 63, 11.6, 8, Math.PI / 8), { from: y, to: y + 1.2, bottom: true });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 4;
      const n: V3 = [Math.cos(a), 0, Math.sin(a)];
      const flat = 10.5 * Math.cos(Math.PI / 8) + 0.15;
      kit.near("leadedAmber").facing(
        arch(0, 41, 3, 46.5, 48, 4).map(([u, y]): V3 => [
          n[0] * flat - n[2] * u,
          y,
          63 + n[2] * flat + n[0] * u,
        ]),
        n,
      );
      const [x, z] = [Math.cos(a + Math.PI / 8) * 11, 63 + Math.sin(a + Math.PI / 8) * 11];
      kit.near("marble").lathe(
        [x, 0, z],
        [
          [39.5, 0.8],
          [49.5, 0.7],
        ],
        8,
      );
      figure(kit.near("marble"), [x, 51.2, z], 3);
    }
    const shell: P2[] = [
      [51.2, 10.4],
      [55, 10],
      [59, 8.6],
      [62.5, 6.4],
      [65, 3.4],
      [65.6, 2.8],
    ];
    kit.near("copper").lathe([0, 0, 63], shell, 16);
    kit.far("copper").lathe([0, 0, 63], shell, 8);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
      kit.near("linePale").line(
        shell.map(([y, r]): V3 => [
          Math.cos(a) * (r + 0.1),
          y + 0.05,
          63 + Math.sin(a) * (r + 0.1),
        ]),
        0.25,
      );
    }
    kit.both(MARBLE).lathe(
      [0, 0, 63],
      [
        [65, 2.8],
        [66, 2.8],
        [66.2, 2],
        [70.5, 2],
        [71, 2.5],
        [71.4, 2.4],
      ],
      8,
    );
    kit.both("copper").lathe(
      [0, 0, 63],
      [
        [71.4, 2.3],
        [73, 1.2],
        [73.6, 0.3],
        [74.5, 0.1],
      ],
      8,
    );
    kit.near("gold").box([0, 75.3, 63], [0.2, 2.4, 0.2]);
    kit.near("gold").box([0, 75.8, 63], [1.2, 0.2, 0.2]);

    // The marble front: one flat gable, four buttresses with niches, five pinnacles, rose and portals.
    kit.both(MARBLE).plate(
      [
        [-22, -3],
        [22, -3],
        [22, 23],
        [9.5, 30],
        [9.5, 37],
        [0, 42],
        [-9.5, 37],
        [-9.5, 30],
        [-22, 23],
      ],
      [],
      [0, 0, 0.6],
      [1, 0, 0],
      [0, 1, 0],
      1.4,
    );
    for (const [x, high] of [
      [-21.6, 29],
      [-10, 40],
      [10, 40],
      [21.6, 29],
    ] as const) {
      kit.both("marble").box([x, high / 2 - 2, -0.4], [2.2, high + 2, 1.6]);
      spire(kit.both("marble"), [x, high - 1, -0.4], 1.3, 8, 6);
      for (let y = 7; y < high - 6; y += 7) {
        kit.near("black").facing(
          arch(x, y, 1.1, y + 2.8, y + 3.4, 3).map(([u, v]): V3 => [u, v, -1.25]),
          [0, 0, -1],
        );
        figure(kit.near("marble"), [x, y + 0.1, -1.4], 2.6);
      }
    }
    spire(kit.both("marble"), [0, 42, 0.4], 1, 5, 6);
    figure(kit.near("marble"), [0, 46, 0.4], 3);
    const rose = (r: number, y: number, stuff: StuffName, out: number): void =>
      kit.near(stuff).facing(
        circle(0, y, r, 24).map(([u, v]): V3 => [u, v, -out]),
        [0, 0, -1],
      );
    rose(5.2, 25, "marble", 0.2);
    rose(4.3, 25, "leadedBlue", 0.3);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      kit
        .near("marble")
        .bar([0, 25, -0.4], [Math.cos(a) * 4.5, 25 + Math.sin(a) * 4.5, -0.4], 0.25, 0.15);
    }
    for (const [x, wide, high] of [
      [0, 5.4, 11],
      [-15.5, 3.4, 8],
      [15.5, 3.4, 8],
    ] as const) {
      const door = (f: number, stuff: StuffName, out: number): void =>
        kit.near(stuff).facing(
          arch(x, 0, wide + f * 2, high - wide / 2, high + f, 5).map(([u, v]): V3 => [u, v, -out]),
          [0, 0, -1],
        );
      door(1.1, "marble", 0.2);
      door(0, "bronzeDark", 0.3);
      // Tall windows over the side doors, small ones beside the rose.
      for (const [dx, y] of x
        ? ([[0, 12]] as const)
        : ([
            [-5.5, 13],
            [5.5, 13],
            [-3, 33],
            [3, 33],
          ] as const))
        kit.near("leadedAmber").facing(
          arch(x + dx, y, 1.6, y + 6, y + 7, 3).map(([u, v]): V3 => [u, v, -0.3]),
          [0, 0, -1],
        );
    }
    for (const y of [13.5, 20]) kit.near("marble").box([0, y - 0.5, -0.2], [44, 0.45, 0.5]);

    broletto(kit);
    kit.solid([0, 14, 2], [0, 14, 85], 44, 34);
    kit.solid([-30, 14, 63], [30, 14, 63], 18, 34);
    kit.solid([0, 30, 63], [0, 74, 63], 18);
  },
};

/** The old town hall in stripes of grey, rose and white marble, with its tower of rough stone. */
function broletto(kit: Kit): void {
  const [a, b] = [22.4, 41.6];
  const mid = (a + b) / 2;
  // Open below: pointed arches on heavy piers.
  const holes = [0, 1, 2, 3].map((i) => arch(a + 2.6 + i * 4.66, 0, 3.6, 3.4, 6, 5));
  for (const z of [0.6, 15.4])
    kit.both("floodRing").plate(
      [
        [a, -0.5],
        [b, -0.5],
        [b, 7],
        [a, 7],
      ],
      holes.map((h) => h.map(([x, y]): P2 => [x, Math.max(0.05, y)])),
      [0, 0, z],
      [1, 0, 0],
      [0, 1, 0],
      1,
    );
  const stripes: StuffName[] = ["floodRingMarble", "floodRose", "graniteGrey"];
  for (let i = 0; i < 9; i++)
    kit.both(stripes[i % 3]!).box([mid, 7.5 + i, 8], [b - a, 1, 15.8], i === 0);
  kit
    .both("clayRoof")
    .walls(rect(mid, 8, b - a + 1, 17), { from: 16, to: 20, into: rect(mid, 8, b - a - 4, 1) });
  for (let i = 0; i < 3; i++)
    for (const d of [-1.3, 0, 1.3])
      kit.near("black").facing(
        arch(a + 3.4 + i * 6.2 + d, 9, 1.1, 12.4, 13, 3).map(([u, v]): V3 => [u, v, -0.05]),
        [0, 0, -1],
      );
  const [x, z] = [47, 5];
  kit.both("graniteGrey").walls(rect(x, z, 9.6, 9.6), { from: -3, to: 34 });
  for (let k = 0; k < 4; k++)
    placed(kit.near("black"), [x, 0, z], (k * Math.PI) / 2, (s) => {
      for (const u of [-1.7, 1.7])
        s.facing(
          arch(u, 27, 2.2, 30.6, 31.8, 4).map(([p, q]): V3 => [p, q, -4.86]),
          [0, 0, -1],
        );
    });
  kit.near("white").facing(
    circle(x, 22, 2.3, 16).map(([u, v]): V3 => [u, v, z - 4.9]),
    [0, 0, -1],
  );
  kit.both("graniteGrey").box([x, 34.5, z], [10.4, 1, 10.4]);
  kit
    .both("clayRoof")
    .walls(rect(x, z, 9.6, 9.6), { from: 35, to: 40, into: rect(x, z, 0.4, 0.4) });
  kit.solid([x, 0, z], [x, 39, z], 10);
  kit.solid([mid, 0, 8], [mid, 18, 8], 19, 16);
}

/** A white temple under a low dome, for the man of the electric pile. Its porch looks back to the town. */
const tempio: Model = {
  id: "tempio-voltiano",
  marks: [7],
  at: [-12744, 2, 18343],
  bearing: 162,
  far: 1600,
  build(kit) {
    kit.both("floodMarble").box([0, 0, 0], [22, 3, 22]);
    kit.both("floodMarble").walls(rect(0, 0, 18, 18), { from: 1.5, to: 11 });
    kit.both("marble").box([0, 11.4, 0], [19.2, 0.9, 19.2]);
    balustrade(
      kit,
      [...rect(0, 0, 18.4, 18.4), [-9.2, -9.2] as const].map(([x, z]): V3 => [x, 11.8, z]),
    );
    for (let k = 1; k < 4; k++)
      placed(kit.near("marble"), [0, 0, 0], (k * Math.PI) / 2, (s) => {
        for (const x of [-8.6, -3.6, 3.6, 8.6]) s.box([x, 6.2, -9.1], [0.9, 9.4, 0.4]);
        s.facing(
          arch(0, 2.5, 3.2, 7, 8.6, 5).map(([u, v]): V3 => [u, v, -9.05]),
          [0, 0, -1],
        );
      });
    portico(kit, [0, 1.8, -9], 0, 6, 15, 8, 5, 2.8, "floodMarble");
    kit.near("black").facing(
      arch(0, 1.8, 3, 6.4, 7.9, 5).map(([u, v]): V3 => [u, v, -9.1]),
      [0, 0, -1],
    );
    kit.both("floodMarble").walls(circle(0, 0, 8, 16), { from: 11.8, to: 16.5 });
    kit.both("marble").walls(circle(0, 0, 8.6, 16), { from: 16.3, to: 17, bottom: true });
    for (let k = 0; k < 16; k++) {
      const a = ((k + 0.5) / 16) * Math.PI * 2;
      kit.near("black").box([Math.cos(a) * 7.9, 14.2, Math.sin(a) * 7.9], [0.8, 1.6, 0.8]);
    }
    const shell: P2[] = [
      [17, 8],
      [18.5, 7.6],
      [20.5, 6.2],
      [22, 4],
      [22.8, 1.6],
    ];
    kit.near("leadGrey").lathe([0, 0, 0], shell, 24);
    kit.far("leadGrey").lathe([0, 0, 0], shell, 10);
    kit.both("floodMarble").lathe(
      [0, 0, 0],
      [
        [22.8, 1.7],
        [24.6, 1.6],
        [24.8, 2],
        [25.8, 0.5],
        [27, 0.08],
      ],
      10,
    );
    kit.solid([0, 1, 0], [0, 24, 0], 18);
  },
};

const HANGAR: V3 = [-13088, 0, 18444];
/** A floatplane, its nose to -z before it is turned. */
function floatplane(kit: Kit, at: V3, yaw: number, paint: StuffName): void {
  const all = (stuff: StuffName, draw: (s: ReturnType<Kit["both"]>) => void): void =>
    placed(kit.near(stuff), at, yaw, draw);
  all("white", (s) => {
    s.bar([0, 2.6, -3.2], [0, 2.7, 0.6], 1.2, 1.3, true);
    s.bar([0, 2.7, 0.6], [0, 3, 4.8], 0.7, 0.8, true);
    s.box([0, 3.45, -0.8], [11, 0.18, 1.6]);
    s.box([0, 3, 4.5], [3.6, 0.12, 1]);
  });
  all(paint, (s) => {
    s.box([0, 3.9, 4.6], [0.14, 1.7, 1]);
    s.box([0, 2.55, -1], [1.26, 0.35, 4.4]);
    for (const x of [-1.4, 1.4]) s.bar([x, 0.5, -3.6], [x, 0.5, 2.4], 0.7, 0.65, true);
  });
  all("glass", (s) => s.box([0, 3.1, -1], [1.24, 0.55, 1.7]));
  all("steelDark", (s) => {
    s.box([0, 2.6, -3.4], [0.14, 2.1, 0.08]);
    for (const x of [-1.4, 1.4])
      for (const z of [-2, 0.8]) s.bar([x, 0.8, z], [x * 0.3, 2.2, z], 0.12);
    for (const x of [-2.6, 2.6]) s.bar([x, 3.4, -0.8], [x * 0.2, 2.3, -0.8], 0.1);
  });
  placed(kit.far(paint), at, yaw, (s) => s.box([0, 2.6, 0], [11, 0.5, 2]));
}

const hangar: Model = {
  id: "aero-club",
  marks: [8],
  at: HANGAR,
  far: 1600,
  build(kit) {
    const g = 3;
    // A long vault of sheet metal, its doors to the lake.
    const w = 17;
    const vault = Array.from({ length: 13 }, (_, i): P2 => {
      const a = (i / 12) * Math.PI;
      return [-Math.cos(a) * w, g + 6 + Math.sin(a) * 6];
    });
    kit.both("floodRingPale").walls(rect(0, 3, w * 2, 30), { from: -2, to: g + 6, top: false });
    kit
      .both("steelPale")
      .grid([vault.map(([x, y]): V3 => [x, y, -12]), vault.map(([x, y]): V3 => [x, y, 18])]);
    for (const [z, out] of [
      [-12, -1],
      [18, 1],
    ] as const)
      kit.both("floodRingPale").facing(
        vault.map(([x, y]): V3 => [x, y, z]),
        [0, 0, out],
      );
    for (let i = 0; i < 6; i++) {
      const x = -12.5 + i * 5;
      kit.near("leadedBlue").box([x, g + 3.2, -12.1], [4.6, 6, 0.1]);
      kit.near("steelRed").box([x + 2.5, g + 3.2, -12.2], [0.35, 6.2, 0.2]);
    }
    kit.near("steelRed").box([0, g + 6.5, -12.2], [30, 0.5, 0.2]);
    for (let i = 0; i < 5; i++)
      kit.near("linePale").line(
        vault.map(([x, y]): V3 => [x, y + 0.1, -10 + i * 7]),
        0.15,
      );
    // The apron and the ramp into the water.
    kit.both("concrete").box([0, g / 2 - 1, -20], [30, g + 2, 16]);
    kit.both("concrete").facing(
      [
        [-9, g, -28],
        [9, g, -28],
        [9, -0.8, -70],
        [-9, -0.8, -70],
      ],
      [0, 1, 0],
    );
    // The pier with its turning crane.
    kit.both("planks").box([20, 0.8, -55], [4, 0.6, 40]);
    for (let i = 0; i < 6; i++) kit.near("steelDark").box([20, -0.5, -38 - i * 7], [3.6, 2.4, 0.5]);
    kit.both("steelOrange").box([20, 5, -70], [1.2, 9, 1.2]);
    kit.both("steelOrange").bar([20, 9.4, -70], [11, 9.4, -74], 0.7, 0.8, true);
    kit.near("lineDark").line(
      [
        [11.5, 9, -73.8],
        [11.5, 4, -73.8],
      ],
      0.06,
    );
    floatplane(kit, [5, 0, -78], 0.5, "steelRed");
    floatplane(kit, [33, 0, -62], -0.3, "steelBlue");
    floatplane(kit, [-2, 2.2, -36], 0, "steelRed");
    kit.near("lineDark").line(
      [
        [-17, 0, -26],
        [-17, 10, -26],
      ],
      0.1,
    );
    kit.near("steelOrange").bar([-17, 10, -26], [-13.6, 9.4, -26], 1, 1);
    kit.solid([0, -1, 3], [0, 13, 3], 34, 30);
  },
};

export const TOWN: readonly Model[] = [duomo, tempio, hangar];
