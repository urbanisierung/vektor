/** The great houses of yellow sandstone along the course: Town Hall, Queen Victoria Building, Department of Lands, and the brick barracks of 1819. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { arch, type P2, rect, type V3 } from "@vektor/shell/shape";
import { gable } from "../../san-francisco/models/parts";
import { block, clocks, dome, front } from "./parts";

const FLAG_HIGH = 9;
function flagpole(kit: Kit, [x, y, z]: V3): void {
  kit.near("lineWhite").line(
    [
      [x, y, z],
      [x, y + FLAG_HIGH, z],
    ],
    0.07,
  );
}
/** A storey of a tower with a round opening on every side, columns at its corners. */
function belfry(kit: Kit, [x, y, z]: V3, w: number, high: number): void {
  const half = w / 2;
  const wall: P2[] = [
    [-half, 0],
    [half, 0],
    [half, high],
    [-half, high],
  ];
  const hole = arch(0, high * 0.16, w * 0.42, high * 0.62, high * 0.62 + w * 0.21, 6);
  for (const s of [-1, 1]) {
    kit
      .near("floodSandstone")
      .plate(wall, [hole], [x, y, z + s * (half - 0.4)], [1, 0, 0], [0, 1, 0], 0.8);
    kit
      .near("floodSandstone")
      .plate(wall, [hole], [x + s * (half - 0.4), y, z], [0, 0, 1], [0, 1, 0], 0.8);
    for (const t of [-1, 1])
      kit.near("floodSandstoneBright").lathe(
        [x + s * (half + 0.1), y, z + t * (half + 0.1)],
        [
          [0, w * 0.09],
          [high * 0.08, w * 0.07],
          [high * 0.85, w * 0.06],
          [high * 0.92, w * 0.1],
          [high, w * 0.1],
        ],
        8,
      );
  }
  kit.near("leadedAmber").box([x, y + high / 2, z], [w * 0.5, high * 0.8, w * 0.5]);
  kit.far("floodSandstone").walls(rect(x, z, w, w), { from: y, to: y + high });
  kit.both("floodSandstoneBright").box([x, y + high + 0.3, z], [w + 1.4, 0.7, w + 1.4]);
}

export const townHall: Model = {
  id: "town-hall",
  marks: [5],
  at: [-261, 18.5, 1245],
  bearing: 97,
  far: 700,
  build(kit) {
    const stone = { from: 2, bay: 4.6, storeys: [7.5, 7.5], round: [0, 1], lit: 0.6 } as const;
    // The great hall behind, the vestibule in front, pavilions at the corners.
    block(kit, [0, 16, 50, 62], stone);
    const top = block(kit, [0, -30, 54, 30], { ...stone, storeys: [8, 8.5] });
    kit
      .both("slate")
      .walls(rect(0, 16, 34, 56), { from: top - 1.5, to: top + 6, into: rect(0, 16, 20, 50) });
    for (const x of [-22, 22])
      for (const z of [-37, 38]) {
        const peak = block(kit, [x, z, 11, 13], { ...stone, storeys: [8, 8.5, 4], bay: 5 });
        kit
          .both("slate")
          .walls(rect(x, z, 11.4, 13.4), { from: peak, to: peak + 7, into: rect(x, z, 5.5, 7) });
        kit
          .near("floodSandstoneBright")
          .walls(rect(x, z, 5.9, 7.4), { from: peak + 7, to: peak + 7.6 });
        flagpole(kit, [x, peak + 7, z]);
      }
    // The tower over the entrance: porch, clock, belfry, a dome with a lantern.
    const z = -39;
    kit.near("floodSandstone").walls(rect(0, z, 13, 13), { from: -4, to: 27 });
    kit.far("floodSandstone").walls(rect(0, z, 13, 13), { from: -4, to: 27 });
    front(kit, [-6.5, z - 6.5], [6.5, z - 6.5], {
      from: 2,
      bay: 4.3,
      storeys: [8, 8.5, 7.5],
      round: [0, 1, 2],
      lit: 1,
      trim: "floodSandstoneBright",
    });
    belfry(kit, [0, 27.5, z], 10.6, 8.5);
    kit.both("floodSandstone").walls(rect(0, z, 9.4, 9.4), { from: 36.6, to: 43 });
    clocks(kit, [0, 39.8, z], 9.4, 2.4);
    kit.both("floodSandstoneBright").box([0, 43.3, z], [10.8, 0.7, 10.8]);
    belfry(kit, [0, 43.6, z], 7, 6);
    dome(kit, [0, 50.4, z], 3.7, 5, "floodSandstone", "floodSandstoneBright");
    for (const x of [-4.4, 4.4])
      for (const dz of [-4.4, 4.4])
        kit.near("floodSandstoneBright").lathe(
          [x, 43.6, z + dz],
          [
            [0, 0.8],
            [1.6, 0.7],
            [2.4, 0.9],
            [4, 0.1],
          ],
          8,
        );
    // Steps, and columns of the porch.
    for (let i = 0; i < 7; i++)
      kit.near("floodSandstoneDim").box([0, 0.2 + i * 0.32, z - 12 + i * 0.8], [22 - i, 0.33, 2]);
    for (const x of [-7.8, -4.6, 4.6, 7.8])
      kit.near("floodSandstoneBright").lathe(
        [x, 2.2, z - 7.4],
        [
          [0, 0.8],
          [0.6, 0.6],
          [5.4, 0.5],
          [6, 0.85],
        ],
        10,
      );
    kit.near("floodSandstoneBright").box([0, 8.7, z - 7.2], [18, 1, 2.6]);
  },
};

export const queenVictoriaBuilding: Model = {
  id: "queen-victoria-building",
  marks: [6],
  at: [-214, 21, 1085],
  // Its middle line, from the hall's end to the north.
  bearing: 178,
  far: 700,
  build(kit) {
    const [w, d] = [30, 187];
    const top = block(kit, [0, 0, w, d], {
      from: 0,
      bay: 5.2,
      storeys: [6.5, 6, 5.4],
      round: [1, 2],
      lit: 0.75,
    });
    // A glass vault runs the whole length.
    const vault = Array.from({ length: 11 }, (_, i): V3[] => {
      const a = (i / 10) * Math.PI;
      return [-1, 1].map((s): V3 => [
        Math.cos(a) * 6.5,
        top + 0.6 + Math.sin(a) * 5,
        s * (d / 2 - 8),
      ]);
    });
    kit.near("vaultGlass").grid(vault).grid(vault.toReversed());
    kit
      .far("vaultGlass")
      .walls(rect(0, 0, 13, d - 16), { from: top, to: top + 4, into: rect(0, 0, 5, d - 16) });
    for (let z = -d / 2 + 10; z < d / 2 - 8; z += 5.2)
      kit.near("lineDark").line(
        vault.map((r): V3 => [r[0]![0] * 1.01, r[0]![1] + 0.05, z]),
        0.1,
      );
    // The awning with lamps under its edge, all along both streets.
    for (const s of [-1, 1]) {
      kit.near("copper").box([s * (w / 2 + 1.7), 4.7, 0], [3.4, 0.3, d]);
      for (let z = -d / 2 + 4; z < d / 2; z += 5.2)
        kit.near("lampWarm").box([s * (w / 2 + 2), 4.5, z], [1.6, 0.06, 0.3]);
    }
    // Domes: the great one in the middle, a small one at every corner and halfway.
    const small = (x: number, z: number, r: number): void => {
      kit.near("floodSandstone").lathe(
        [x, top, z],
        [
          [0, r * 1.05],
          [r * 1.5, r * 1.05],
          [r * 1.5, r * 1.2],
          [r * 1.7, r * 1.2],
        ],
        16,
      );
      for (let k = 0; k < 8; k++) {
        const a = ((k + 0.5) / 8) * Math.PI * 2;
        kit
          .near("warmWindow")
          .box(
            [x + Math.cos(a) * r * 1.03, top + r * 0.75, z + Math.sin(a) * r * 1.03],
            [0.7, r * 0.8, 0.7],
          );
      }
      kit.far("floodSandstone").box([x, top + r * 0.8, z], [r * 1.8, r * 1.6, r * 1.8]);
      dome(kit, [x, top + r * 1.7, z], r, r * 1.05, "floodCopper", "floodSandstoneBright");
    };
    for (const x of [-11.6, 11.6]) for (const z of [-89, -46, 46, 89]) small(x, z, 3);
    for (const [x, z] of [
      [-12, -12],
      [12, -12],
      [-12, 12],
      [12, 12],
    ] as const)
      small(x, z, 2.4);
    kit.near("floodSandstone").lathe(
      [0, top, 0],
      [
        [0, 12],
        [5, 12],
        [5, 10.4],
        [13, 10.4],
        [13, 11.6],
        [14, 11.6],
      ],
      32,
    );
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      kit.near("leadedAmber").box([c * 10.3, top + 8.8, s * 10.3], [1.4, 5, 1.4]);
      kit
        .near("floodSandstoneBright")
        .box([Math.cos(a + 0.196) * 10.9, top + 9, Math.sin(a + 0.196) * 10.9], [0.7, 8, 0.7]);
    }
    kit.far("floodSandstone").box([0, top + 7, 0], [20, 14, 20]);
    dome(kit, [0, top + 14, 0], 10.4, 11, "floodCopper", "floodSandstoneBright");
  },
};

export const landsDepartment: Model = {
  id: "lands-department",
  marks: [9],
  at: [91, 11.5, 213],
  bearing: -7,
  far: 600,
  build(kit) {
    const top = block(kit, [0, 0, 54, 62], {
      from: 0,
      bay: 4.4,
      storeys: [6, 5.6, 5.6, 4.6],
      round: [0, 2],
      lit: 0.3,
    });
    kit
      .both("slate")
      .walls(rect(0, 0, 44, 52), { from: top, to: top + 3, into: rect(0, 0, 36, 44) });
    // Pavilions stand out in the middle of the fronts.
    for (const s of [-1, 1])
      kit.near("floodSandstone").plate(
        [
          [-6, 0],
          [6, 0],
          [0, 3.4],
        ],
        [],
        [0, top + 0.6, s * 31],
        [1, 0, 0],
        [0, 1, 0],
        1,
      );
    // The clock tower with its dome of copper and an onion on it; another dome in the middle.
    const z = -22;
    kit.both("floodSandstone").walls(rect(0, z, 9, 9), { from: top - 2, to: top + 9 });
    belfry(kit, [0, top + 9.4, z], 8, 7);
    kit.both("floodSandstone").walls(rect(0, z, 7.4, 7.4), { from: top + 16.6, to: top + 22 });
    clocks(kit, [0, top + 19.2, z], 7.4, 1.9);
    kit.both("floodSandstoneBright").box([0, top + 22.2, z], [8.6, 0.6, 8.6]);
    dome(kit, [0, top + 22.5, z], 3.9, 5.4, "floodCopper", "floodSandstoneBright");
    kit.near("floodSandstoneDim").lathe(
      [0, top + 3, 8],
      [
        [0, 8],
        [5, 8],
      ],
      24,
    );
    dome(kit, [0, top + 8, 8], 8.2, 6, "floodCopperDim", "floodSandstoneDim");
  },
};

export const barracks: Model = {
  id: "hyde-park-barracks",
  marks: [10],
  at: [351, 28.4, 844],
  bearing: 277,
  far: 500,
  build(kit) {
    // Three storeys of small red brick, blind arches through all of them, a gable of stone with the clock.
    const [w, d, high] = [18, 40, 11.5];
    kit.both("brickPlain").walls(rect(0, 0, w, d), { from: -3, to: high });
    gable(kit, "slate", [0, high, 0], w + 1.4, d + 1.4, 4.6);
    for (const s of [-1, 1]) {
      kit.near("brickPlain").plate(
        [
          [-w / 2, 0],
          [w / 2, 0],
          [w / 2, high],
          [0, high + 4.8],
          [-w / 2, high],
        ],
        [-5.6, 0, 5.6].map((x) => arch(x, 0.8, 4, high * 0.72, high * 0.72 + 2, 6)),
        [0, 0, (s * d) / 2],
        [1, 0, 0],
        [0, 1, 0],
        0.8,
      );
      for (const x of [-5.6, 0, 5.6])
        for (const y of [2.2, 5.6, 8.4])
          kit
            .near(y < 3 || x === 0 ? "warmWindow" : "glass")
            .box([x, y, s * (d / 2 + 0.06)], [1.3, 1.7, 0.1]);
      for (let i = 0; i < 8; i++)
        for (const y of [2.2, 5.6, 8.8])
          kit
            .near((i * 7 + y * 10) % 3 < 1 ? "warmWindow" : "glass")
            .box([s * (w / 2 + 0.05), y, -16.6 + i * 4.75], [0.1, 1.9, 1.2]);
      for (let i = 0; i <= 8; i++)
        kit
          .near("brickPlain")
          .box([s * (w / 2 + 0.15), high / 2, -19 + i * 4.75], [0.3, high, 0.9]);
      kit.near("floodSandstoneBright").box([s * (w / 2 + 0.2), high - 0.2, 0], [0.6, 0.5, d]);
    }
    kit
      .near("floodWhite")
      .plate(rect(0, high + 1.4, 1.9, 1.9), [], [0, 0, -d / 2 - 0.5], [1, 0, 0], [0, 1, 0], 0.1);
    // The wall of the yard towards the street with its gate and two round lodges.
    kit.near("brickPlain").box([-14, 1.3, -34], [22, 2.6, 0.5]);
    kit.near("brickPlain").box([14, 1.3, -34], [22, 2.6, 0.5]);
    for (const x of [-3, 3]) kit.near("floodSandstoneBright").box([x, 1.8, -34], [0.9, 3.8, 0.9]);
  },
};
