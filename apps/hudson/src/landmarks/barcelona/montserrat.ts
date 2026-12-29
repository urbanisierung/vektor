/**
 * Montserrat: hundreds of rounded pillars of pudding stone in rows along the ridge, the abbey on its shelf below them. The ground of the
 * map is smooth; every pillar stands deep in it.
 */
import type { V3 } from "@vektor/shell";
import { placed } from "../karlsruhe/parts";
import { noise } from "../dolomites/rock";
import type { Kit, Model } from "../kit/model";
import { arch, circle, type Outline, type P2, rect } from "../kit/shape";
import type { StuffName } from "../kit/stuffs";
import { hall, windows } from "../venice/parts";

/** Of each pillar: x, z, ground there, radius, metres that it stands out. Set on the edges of the map's ridges. */
// prettier-ignore
const RIDGE: readonly number[] = [
  -18068, -16884, 1133, 35, 96,
  -18008, -16911, 1081, 35, 89,
  -18120, -16874, 1116, 19, 107,
  -17969, -16887, 1080, 26, 110,
  -17012, -16672, 1127, 21, 94,
  -17040, -16728, 1093, 19, 101,
  -16596, -16322, 1053, 17, 97,
  -17340, -16717, 1190, 19, 92,
  -17042, -16977, 926, 19, 101,
  -17014, -16615, 1154, 28, 95,
  -19542, -17229, 1032, 18, 97,
  -17912, -16773, 1145, 37, 96,
  -17747, -16692, 1151, 22, 83,
  -18143, -16915, 1074, 35, 86,
  -18998, -17304, 1025, 34, 85,
  -17883, -16819, 1099, 20, 81,
  -17087, -16939, 961, 24, 100,
  -17394, -16629, 1196, 22, 93,
  -16758, -16400, 1094, 37, 106,
  -16432, -16212, 995, 19, 88,
  -19594, -17197, 1024, 24, 79,
  -16484, -16167, 1054, 25, 104,
  -16628, -16280, 1087, 19, 81,
  -19492, -17273, 1017, 34, 92,
  -18928, -17297, 1014, 32, 102,
  -17321, -16772, 1148, 17, 83,
  -17936, -16825, 1107, 28, 81,
  -17379, -16691, 1183, 36, 79,
  -17744, -16630, 1166, 22, 104,
  -17731, -16762, 1086, 19, 79,
  -17028, -16546, 1173, 19, 89,
  -16550, -16251, 1042, 28, 89,
  -17921, -16915, 1016, 17, 112,
  -18896, -16091, 880, 21, 95,
  -18849, -17191, 1028, 23, 105,
  -19254, -17268, 1018, 17, 87,
  -16716, -16365, 1078, 35, 81,
  -18882, -17258, 1017, 20, 109,
  -18252, -16940, 1037, 19, 73,
  -16812, -16435, 1088, 33, 105,
  -18619, -15764, 876, 35, 77,
  -18204, -16941, 1039, 18, 82,
  -17120, -16831, 1046, 28, 87,
  -16440, -16128, 1037, 22, 111,
  -17836, -16791, 1087, 36, 87,
  -18516, -17124, 958, 24, 80,
  -16655, -16344, 1062, 28, 78,
  -17092, -16656, 1148, 17, 102,
  -19034, -17267, 1037, 18, 109,
  -17962, -16036, 1065, 17, 76,
  -16619, -16225, 1088, 22, 74,
  -19194, -17280, 1005, 20, 98,
  -18844, -16081, 901, 25, 82,
  -17336, -16618, 1193, 19, 103,
  -16824, -16370, 1110, 30, 102,
  -19086, -17231, 1036, 32, 104,
  -17993, -16819, 1124, 23, 101,
  -16992, -16492, 1154, 24, 93,
  -17289, -16824, 1092, 17, 94,
  -16489, -16243, 1004, 28, 97,
  -17213, -16164, 1128, 30, 80,
  -17077, -16583, 1179, 36, 96,
  -16372, -16233, 925, 31, 64,
  -17279, -16695, 1181, 28, 101,
  -16952, -16514, 1128, 19, 98,
  -17040, -17049, 852, 35, 95,
  -18670, -15781, 860, 23, 72,
  -17809, -16626, 1163, 33, 93,
  -19299, -17294, 1000, 28, 97,
  -18848, -17131, 1039, 24, 73,
  -17753, -16592, 1160, 21, 80,
  -19531, -17171, 1018, 20, 78,
  -16791, -15088, 891, 35, 80,
  -18591, -17149, 953, 33, 97,
  -18316, -15948, 954, 24, 80,
  -18549, -17091, 971, 18, 79,
  -16165, -14942, 1084, 19, 88,
  -18731, -16162, 947, 23, 101,
  -17922, -16083, 1073, 18, 89,
  -18713, -15772, 839, 32, 88,
  -17669, -16758, 1052, 25, 90,
  -18324, -16934, 1029, 27, 82,
  -17165, -16135, 1111, 17, 89,
  -15795, -14050, 874, 17, 89,
  -19447, -17284, 1002, 31, 68,
  -19190, -17229, 1025, 30, 63,
  -16131, -14911, 1087, 31, 89,
  -18025, -16119, 1068, 38, 73,
  -18528, -15794, 888, 20, 80,
  -16149, -14759, 1083, 30, 99,
  -17371, -16784, 1114, 18, 68,
  -18874, -16037, 871, 30, 90,
  -18274, -15910, 962, 19, 94,
  -16730, -15086, 902, 32, 68,
  -16008, -14837, 1072, 24, 98,
  -18026, -16042, 1053, 17, 73,
  -17474, -16015, 1043, 31, 80,
  -17326, -16883, 1031, 17, 71,
  -16925, -16571, 1083, 23, 78,
  -18486, -17170, 915, 17, 95,
  -18232, -16870, 1070, 32, 93,
  -15326, -14308, 932, 18, 67,
  -16973, -16743, 1000, 31, 79,
  -18888, -16134, 881, 18, 96,
  -17940, -16729, 1149, 28, 91,
  -18951, -16617, 943, 37, 90,
  -18411, -17097, 942, 37, 79,
  -16375, -16179, 962, 17, 86,
  -17077, -16751, 1074, 17, 61,
  -17828, -16738, 1122, 26, 77,
  -17248, -16932, 985, 19, 59,
  -18007, -15289, 820, 27, 65,
  -14854, -14632, 818, 37, 72,
  -18575, -17207, 901, 32, 81,
  -18251, -15956, 968, 25, 70,
  -18677, -16147, 946, 29, 69,
  -17490, -16828, 1015, 20, 63,
  -16930, -16610, 1063, 23, 73,
  -16050, -14813, 1081, 23, 69,
  -16708, -16297, 1088, 18, 76,
  -18773, -16089, 913, 20, 74,
  -16197, -14732, 1068, 29, 65,
  -18329, -15872, 944, 18, 71,
  -14824, -14343, 850, 25, 82,
  -18390, -17037, 972, 24, 68,
  -18358, -15912, 940, 19, 83,
  -16183, -14993, 1065, 31, 67,
  -16690, -16242, 1089, 35, 91,
  -18045, -16961, 973, 18, 75,
  -18856, -16850, 996, 19, 81,
  -16530, -16129, 1052, 20, 62,
  -18831, -17294, 957, 18, 92,
  -18335, -17013, 978, 24, 68,
  -15738, -14040, 865, 17, 74,
  -17972, -15971, 1024, 17, 65,
  -14866, -14295, 864, 34, 65,
  -17468, -16592, 1148, 23, 63,
  -16239, -14620, 1026, 23, 70,
  -15820, -14112, 889, 34, 81,
  -18636, -16194, 958, 33, 86,
  -16480, -14894, 958, 26, 72,
  -19331, -17262, 1007, 33, 84,
  -16003, -15391, 1018, 36, 89,
  -17831, -16555, 1148, 35, 87,
  -18655, -15723, 844, 35, 76,
  -18548, -15733, 860, 20, 72,
  -17854, -16447, 1128, 19, 66,
  -17408, -16032, 1065, 21, 90,
  -18228, -16990, 989, 18, 67,
  -16155, -14829, 1086, 17, 61,
  -16724, -16489, 991, 35, 87,
  -17932, -16150, 1080, 29, 66,
  -16409, -16010, 1024, 23, 81,
  -17408, -16828, 1044, 26, 66,
  -15891, -14329, 945, 21, 83,
  -18419, -15809, 908, 21, 62,
  -15848, -14302, 935, 23, 81,
  -16900, -16440, 1104, 20, 52,
];
// prettier-ignore
const NEAR_ABBEY: readonly number[] = [
  -15358, -15705, 921, 38, 104,
  -15450, -15803, 924, 20, 111,
  -15316, -15636, 916, 36, 86,
  -15531, -15881, 913, 31, 96,
  -15504, -15813, 938, 26, 111,
  -15432, -15758, 937, 22, 84,
  -15161, -14910, 911, 25, 79,
  -15451, -15695, 949, 31, 88,
  -15291, -15572, 900, 31, 106,
  -15851, -15704, 1088, 18, 105,
  -15498, -15750, 960, 24, 85,
  -15198, -14862, 932, 34, 79,
  -15104, -14926, 868, 18, 98,
  -15459, -15872, 846, 29, 76,
  -15841, -15601, 1100, 32, 93,
  -15257, -15650, 842, 18, 82,
  -15271, -15529, 876, 19, 75,
  -15786, -15709, 1076, 33, 77,
  -15212, -14971, 875, 19, 85,
  -15572, -15726, 995, 22, 66,
  -15787, -15643, 1080, 29, 73,
  -15564, -15957, 865, 29, 79,
  -15572, -15788, 969, 37, 93,
  -15156, -14978, 857, 25, 61,
  -15052, -14912, 841, 31, 87,
  -15377, -14957, 930, 23, 88,
  -15211, -15484, 825, 17, 57,
  -15133, -14845, 902, 19, 91,
  -15891, -15584, 1091, 28, 85,
  -15846, -15459, 1049, 30, 68,
  -15439, -14997, 919, 34, 61,
  -15432, -15431, 896, 20, 58,
  -15625, -14868, 980, 24, 68,
  -15358, -15492, 889, 17, 76,
  -15736, -15316, 942, 18, 80,
  -15832, -15788, 1030, 17, 69,
  -15364, -15571, 916, 25, 85,
  -15745, -15679, 1058, 27, 71,
  -15534, -15005, 921, 37, 64,
  -15678, -15757, 1012, 19, 76,
  -15351, -15429, 857, 17, 48,
  -15744, -15755, 1036, 17, 89,
  -15655, -14932, 956, 37, 59,
  -15228, -15541, 841, 26, 64,
  -15924, -15478, 1058, 23, 70,
  -15264, -14847, 936, 28, 55,
  -15409, -15642, 939, 24, 70,
  -15432, -14927, 949, 33, 56,
  -15514, -15438, 919, 30, 68,
  -15371, -15008, 897, 18, 67,
  -15589, -15912, 897, 29, 64,
  -15716, -15401, 971, 21, 68,
  -15324, -14959, 909, 18, 64,
  -15810, -15321, 960, 19, 47,
  -15783, -15379, 984, 34, 70,
  -15722, -14830, 994, 37, 72,
  -15629, -15731, 1007, 18, 55,
];

/** A finger with a round head, a little thicker higher up, washed out along its beds, with some cracks from top to bottom. */
function pillar(kit: Kit, [x, y, z]: V3, r: number, high: number, seed: number): void {
  const lean = [noise(seed, 0.5, 1) * 0.12, noise(seed, 0.5, 2) * 0.12] as const;
  const [turn, flat] = [noise(seed, 0.5, 3) * 3, 0.74 + 0.2 * noise(seed, 0.5, 4)];
  const foot = Math.max(34, r * 1.5);
  const all = foot + high;
  for (const [level, rows, n] of [
    ["near", 12, 12],
    ["far", 3, 5],
  ] as const) {
    const grid = Array.from({ length: rows + 1 }, (_, k): V3[] => {
      // Closer together towards the head, where it is round.
      const f = 1 - (1 - k / rows) ** 1.35;
      const h = f * all;
      const belly = 1.04 - 0.12 * f + 0.05 * Math.sin(f * 4.2 + seed);
      const head = Math.sqrt(Math.max(0, 1 - Math.max(0, (f - 0.62) / 0.38) ** 2.4));
      const spread = 1 + 0.55 * Math.max(0, 1 - h / foot) ** 1.5;
      const bed = level === "near" ? 0.055 * (k % 2 ? 1 : -1) * Math.min(1, head * 1.6) : 0;
      return Array.from({ length: n + 1 }, (_none, i): V3 => {
        const a = (((n - i) % n) / n) * Math.PI * 2;
        const bump = noise((i % n) * 0.8 + 0.3, h / 26, seed + 11) * 0.13;
        const crack =
          level === "near" && noise((i % n) * 1.7 + 0.4, 0.5, seed + 5) > 0.45 ? -0.13 : 0;
        const q = r * head * (belly * spread + bed + bump + crack);
        const [u, v] = [Math.cos(a) * q, Math.sin(a) * q * flat];
        return [
          x + u * Math.cos(turn) - v * Math.sin(turn) + lean[0] * (h - foot),
          y - foot + h,
          z + u * Math.sin(turn) + v * Math.cos(turn) + lean[1] * (h - foot),
        ];
      });
    });
    const around = r * 5;
    kit[level]("conglomerate").grid(grid, (k, i) => [
      (i / n) * Math.max(1, Math.round(around / 130)) * 0.5 + seed * 0.37,
      -(grid[k]![0]![1] + y) / 320,
    ]);
  }
  kit.solid(
    [x, y - 20, z],
    [x + lean[0] * high, y + high * 0.93, z + lean[1] * high],
    r * 1.55,
    r * 1.55 * flat,
  );
  // Holm oaks where the wall meets the slope.
  for (let i = 0; i < 3; i++) {
    const a = seed * 1.7 + i * 2.1;
    const s = 3.2 + 1.8 * Math.abs(noise(seed + i, 0.5, 8));
    kit.near(i % 2 ? "foliageOlive" : "lawn").lathe(
      [x + Math.cos(a) * r * 1.22, y - 3.5, z + Math.sin(a) * r * 1.22],
      [
        [0, s * 0.7],
        [s * 0.9, s],
        [s * 1.7, s * 0.55],
        [s * 2, 0.1],
      ],
      5,
    );
  }
}
/** So wide that neighbours grow into one wall; one that would stand alone in the green is left out. */
const MASSED = 1.75;
function pillars(kit: Kit, [ox, oy, oz]: V3, table: readonly number[], first: number): void {
  const near = (x: number, z: number): number => {
    let n = 0;
    for (let i = 0; i < table.length; i += 5)
      if (Math.hypot(table[i]! - x, table[i + 1]! - z) < 130) n++;
    return n;
  };
  for (let i = 0; i < table.length; i += 5) {
    const [x, z, y, r, high] = table.slice(i, i + 5) as [number, number, number, number, number];
    if (near(x, z) < 4) continue;
    pillar(kit, [x - ox, y - oy, z - oz], r * MASSED, high * 1.15, first + i / 5);
  }
}

const MIDDLE: V3 = [-17600, 1080, -16500];
const ridge: Model = {
  id: "montserrat",
  at: MIDDLE,
  far: 4600,
  build: (kit) => pillars(kit, MIDDLE, RIDGE, 1),
};

/** Of the abbey's terrace: the church lies along x from here. */
const TERRACE: V3 = [-15230, 752, -15360];
const abbey: Model = {
  id: "montserrat-abbey",
  marks: [17],
  at: TERRACE,
  bearing: -18,
  far: 2600,
  build(kit) {
    const [wall, stone, tiles]: [StuffName, StuffName, StuffName] = [
      "terracotta",
      "floodSandstone",
      "clayRoof",
    ];
    /** A house of many floors that reaches down the slope. */
    const house = (x: number, z: number, w: number, d: number, from: number, to: number): void => {
      kit.both(stone).walls(rect(x, z, w + 0.6, d + 0.6), { from: from - 12, to: from + 4 });
      kit
        .both(wall)
        .walls(rect(x, z, w, d), { from: from + 4, to, top: false, bay: 3.2, storey: 3.6 });
      kit
        .near(stone)
        .walls(rect(x, z, w + 1.4, d + 1.4), { from: to - 0.7, to: to + 0.2, bottom: true });
      const m = Math.min(w, d);
      kit.both(tiles).walls(rect(x, z, w + 1.6, d + 1.6), {
        from: to + 0.2,
        to: to + 0.2 + m * 0.2,
        into: rect(x, z, w - m + 0.4, d - m + 0.4),
      });
    };
    // Over the slope to the south the tall fronts of the monastery, towards the rock lower ones.
    house(-15, 28, 56, 14, -34, 28);
    house(-35, 5, 14, 32, -14, 27);
    house(-10, 17, 36, 8, -14, 24);
    house(6, 5, 8, 30, -6, 20);
    house(-16, -16, 52, 11, 2, 24);
    house(-47, -20, 14, 20, 6, 27);
    house(-63, -24, 14, 24, 10, 30);
    house(-52, -43, 20, 14, 24, 42);
    house(-32, -46, 26, 16, 24, 40);
    house(-66, -52, 16, 16, 26, 44);
    kit.both("floodStoneMid").walls(rect(-12, 4, 34, 22), { from: -8, to: 0.4 });
    // The new front of 1968: three wide arches with reliefs above them.
    placed(kit.near(stone), [-9, 0, -21.8], 0, (s) => {
      s.box([0, 12, 0], [34, 23, 1]);
    });
    placed(kit.near("black"), [-9, 0, -22.4], 0, (s) => {
      for (const x of [-11, 0, 11])
        s.facing(
          arch(x, 2, 7.6, 7, 10.8, 6).map(([u, y]): V3 => [u, y, 0]),
          [0, 0, -1],
        );
      for (let i = 0; i < 9; i++) s.box([(i - 4) * 3.4, 17, 0], [1.3, 4, 0.1]);
    });
    // The church, its eight-sided lantern and the square bell tower.
    const quarter = Math.PI / 2;
    const [cx, cz] = [48, 5.6];
    kit.both(stone).walls(rect(cx, cz, 72, 30), { from: -40, to: 16 });
    hall(kit, [cx, 0, cz], quarter, { wide: 30, long: 72, eaves: 16, rise: 2, wall: stone });
    hall(kit, [cx, 0, cz], quarter, {
      wide: 17,
      long: 74,
      eaves: 27,
      rise: 4.4,
      wall: stone,
      from: 14,
    });
    kit.both(stone).lathe(
      [84, -40, cz],
      [
        [0, 11],
        [62, 11],
        [66, 7],
        [68, 0.3],
      ],
      14,
      [-quarter, quarter],
    );
    const row = { n: 8, long: 68, wide: 1.8, foot: 0, spring: 5, top: 6 };
    for (const [y, half] of [
      [6, 15],
      [18, 8.5],
    ] as const) {
      windows(kit, [cx + 34, cz + half], [cx - 34, cz + half], y, "floodStone", row);
      windows(kit, [cx - 34, cz - half], [cx + 34, cz - half], y, "floodStone", row);
    }
    for (let i = 0; i <= 8; i++)
      for (const k of [-1, 1])
        kit.near(stone).box([cx - 36 + i * 9, 9, cz + k * 15.4], [1.6, 18, 1.8]);
    const eight = (r: number): Outline => circle(64, cz, r, 8, Math.PI / 8);
    kit.both(stone).walls(eight(8.4), { from: 26, to: 39 });
    kit.both(tiles).walls(eight(9), { from: 39, to: 45, into: eight(0.6) });
    for (let i = 0; i < 8; i++)
      placed(kit.near("glass"), [64, 0, cz], (i / 8) * Math.PI * 2, (s) =>
        s.facing(
          arch(0, 31, 2, 35, 36.4, 3).map(([u, y]): V3 => [u, y, -7.85]),
          [0, 0, -1],
        ),
      );
    kit.both(stone).walls(rect(17, 17, 7.6, 7.6), { from: -10, to: 41 });
    kit.near("floodStone").walls(rect(17, 17, 8.8, 8.8), { from: 40, to: 41.4, bottom: true });
    kit
      .both(tiles)
      .walls(rect(17, 17, 8.4, 8.4), { from: 41.4, to: 46, into: rect(17, 17, 0.4, 0.4) });
    for (let k = 0; k < 4; k++)
      placed(kit.near("black"), [17, 0, 17], k * quarter, (s) => {
        for (const x of [-1.8, 1.8])
          s.facing(
            arch(x, 32, 1.8, 36.6, 38, 3).map(([u, y]): V3 => [u, y, -3.9]),
            [0, 0, -1],
          );
      });
    // The square in front hangs over the valley on arches.
    const square: P2[] = [
      [-92, 2],
      [-46, 2],
      [-46, 36],
      [-92, 30],
    ];
    kit.both("floodStoneMid").walls(square, { from: -42, to: 0.6 });
    windows(kit, [-46, 36.2], [-92, 30.2], -22, "floodStone", {
      n: 7,
      long: 46,
      wide: 4.6,
      foot: 0,
      spring: 12,
      top: 15,
    });
    for (let i = 0; i < 8; i++) kit.near(stone).box([-91 + i * 6.3, 4, 31 + i * 0.75], [1, 7, 1]);
    kit.near(stone).bar([-92, 7.8, 30.8], [-46, 7.8, 36.4], 1.2, 1);
    kit.solid([cx - 36, 0, cz], [cx + 47, 0, cz], 30, 60);
    kit.solid([-15, -20, 5], [-15, 28, 5], 56, 60);
    // Pillars of the rock right behind the roofs; the axes of the map again.
    const turn = (18 * Math.PI) / 180;
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    for (let i = 0; i < NEAR_ABBEY.length; i += 5) {
      const [x, z, y, r, high] = NEAR_ABBEY.slice(i, i + 5) as [
        number,
        number,
        number,
        number,
        number,
      ];
      const [dx, dz] = [x - TERRACE[0], z - TERRACE[2]];
      pillar(kit, [dx * c - dz * s, y - TERRACE[1], dz * c + dx * s], r, high, 400 + i / 5);
    }
  },
};

export const MONTSERRAT: readonly Model[] = [ridge, abbey];
