/** On and around Montjuïc: the palace of 1929 with its cascades, the ring of 1992, the castle; and the ground of the football club. */
import type { V3 } from "@vektor/shell";
import { battlements, inset, placed } from "../karlsruhe/parts";
import type { Kit, Model } from "../kit/model";
import { arch, circle, type Outline, type P2, rect } from "../kit/shape";
import type { StuffName } from "../kit/stuffs";
import { campanile, column, spire, turned, windows } from "../venice/parts";

const TURN = Math.PI * 2;
/** Points of an oval ring, clockwise seen from above, the first again at the end. */
const oval = (a: number, b: number, y: number, n: number, square = 1): V3[] =>
  Array.from({ length: n + 1 }, (_, i): V3 => {
    const t = ((n - (i % n)) / n) * TURN;
    const [c, s] = [Math.cos(t), Math.sin(t)];
    return [Math.sign(c) * Math.abs(c) ** square * a, y, Math.sign(s) * Math.abs(s) ** square * b];
  });
const flatOf = (ring: readonly V3[]): P2[] => ring.slice(1).map(([x, , z]): P2 => [x, z]);

const PALACE: V3 = [11148.1, 86.5, 9621.6];
const eight = (r: number): P2[] => circle(0, -40, r, 8, Math.PI / 8);
const hall = (r: number): P2[] =>
  circle(0, 30, 1, 28).map(([x, z]): P2 => [x * r * 1, 30 + (z - 30) * r * 0.78]);
const palace: Model = {
  id: "palau-nacional",
  marks: [11, 12],
  at: PALACE,
  // Down the steps, between the two towers, to the Plaça d'Espanya.
  bearing: 333.2,
  far: 1700,
  build(kit) {
    const [stone, trim]: [StuffName, StuffName] = ["floodCream", "floodStoneMid"];
    const body: P2[] = [
      [-78, -60],
      [-64, -60],
      [-64, -54],
      [64, -54],
      [64, -60],
      [78, -60],
      [78, -40],
      [84, -40],
      [84, -21],
      [78, -21],
      [78, 0],
      [49, 0],
      [49, 62],
      [16, 62],
      [16, 84],
      [-16, 84],
      [-16, 62],
      [-49, 62],
      [-49, 0],
      [-78, 0],
      [-78, -21],
      [-84, -21],
      [-84, -40],
      [-78, -40],
    ];
    kit.both(trim).walls(body, { from: -22, to: 0, top: false });
    kit.both(stone).walls(body, { from: 0, to: 20 });
    kit.near(trim).walls(inset(body, -0.8), { from: 18.4, to: 20, bottom: true });
    for (const [a, b, n] of [
      [[-64, -54], [-23, -54], 7],
      [[23, -54], [64, -54], 7],
      [[-78, 0], [-78, -21], 4],
      [[78, -21], [78, 0], 4],
      [[-49, 62], [-49, 0], 10],
      [[49, 0], [49, 62], 10],
    ] as [P2, P2, number][]) {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      windows(kit, a, b, 0, trim, { n, long, wide: 2.6, foot: 2, spring: 8, top: 9.3 });
      windows(kit, a, b, 0, trim, { n, long, wide: 2, foot: 12.4, spring: 15.4, top: 16.4 });
    }
    // The middle: columns, three great arches, on it the dome over an eight-sided room.
    kit.both(stone).walls(rect(0, -44, 46, 36), { from: -22, to: 30 });
    kit.near(trim).walls(rect(0, -44, 47.6, 37.6), { from: 28.4, to: 30.2, bottom: true });
    for (let i = 0; i < 8; i++)
      column(kit.near(stone), [(i - 3.5) * 5.9 + (i > 3 ? 0.8 : -0.8), 3, -63.6], 20, 1, 10);
    kit.near(stone).box([0, 24.4, -63.4], [46, 2.6, 3.6]);
    kit.near(stone).box([0, 1, -63.4], [46, 4, 4]);
    placed(kit.near("black"), [0, 0, -62.1], 0, (s) => {
      for (const x of [-11.8, 0, 11.8])
        s.facing(
          arch(x, 3, 6, 14, 18, 5).map(([u, y]): V3 => [u, y, -0.1]),
          [0, 0, -1],
        );
    });
    kit.both(stone).walls(eight(17), { from: 30, to: 41 });
    kit.near(trim).walls(eight(17.8), { from: 40, to: 41.2, bottom: true });
    for (let i = 0; i < 8; i++)
      placed(kit.near("glass"), [0, 0, -40], (i / 8) * TURN, (s) =>
        s.facing(
          arch(0, 32, 5, 36, 38.6, 5).map(([u, y]): V3 => [u, y, -15.85]),
          [0, 0, -1],
        ),
      );
    const shell: P2[] = [
      [0, 16.4],
      [4, 16],
      [8, 14.4],
      [11.6, 11.4],
      [14, 7.4],
      [15.2, 3.2],
    ];
    kit.near("leadGrey").lathe([0, 41, -40], shell, 32);
    kit.far("leadGrey").lathe([0, 41, -40], shell, 12);
    for (let i = 0; i < 16; i++) {
      const a = ((i + 0.5) / 16) * TURN;
      kit.near(trim).bars(
        shell.map(([y, r]): V3 => [Math.cos(a) * (r + 0.1), 41 + y, -40 + Math.sin(a) * (r + 0.1)]),
        0.6,
        0.4,
      );
    }
    kit.both(stone).walls(circle(0, -40, 3.4, 8), { from: 55, to: 61 });
    spire(kit.both("leadGrey"), [0, 61, -40], 3.6, 6, 8);
    // Smaller domes on the corners of the middle, and four towers after Santiago around the great hall.
    for (const x of [-20, 20]) {
      kit.both(stone).walls(circle(x, -58, 4.4, 8, Math.PI / 8), { from: 20, to: 37 });
      kit.both("leadGrey").lathe(
        [x, 37, -58],
        [
          [0, 4.6],
          [2.4, 4.1],
          [4.2, 2.5],
          [5, 0.9],
          [8, 0.05],
        ],
        10,
      );
    }
    for (const x of [-43, 43])
      for (const z of [-3, 55]) {
        kit.both(stone).walls(rect(x, z, 11, 11), { from: 0, to: 34 });
        kit.near(trim).walls(rect(x, z, 12.4, 12.4), { from: 33, to: 34.4, bottom: true });
        kit.both(stone).walls(rect(x, z, 8.4, 8.4), { from: 34, to: 43 });
        for (let k = 0; k < 4; k++)
          placed(kit.near("black"), [x, 0, z], (k * TURN) / 4, (s) => {
            for (const u of [-1.9, 1.9])
              s.facing(
                arch(u, 35.4, 2.1, 39.6, 41, 3).map(([p, y]): V3 => [p, y, -4.3]),
                [0, 0, -1],
              );
          });
        kit.near(trim).walls(rect(x, z, 9.6, 9.6), { from: 42.4, to: 43.4, bottom: true });
        kit.both(stone).walls(circle(x, z, 3.4, 8), { from: 43, to: 48 });
        kit.both("leadGrey").lathe(
          [x, 48, z],
          [
            [0, 3.7],
            [2, 3.2],
            [3.4, 1.4],
            [7, 0.05],
          ],
          8,
        );
      }
    // The oval hall behind: a low vault with a row of skylights.
    kit.both(stone).walls(hall(33), { from: 20, to: 26, top: false });
    kit.both("clayRoof").walls(hall(33.6), { from: 26, to: 30, into: hall(22), top: false });
    kit.both("vaultGlass").walls(hall(22), { from: 30, to: 32.6, into: hall(5) });
    for (const [x, z, w, d] of [
      [-64, -26, 26, 46],
      [64, -26, 26, 46],
    ] as const)
      kit
        .both("clayRoof")
        .walls(rect(x, z, w, d), { from: 20, to: 24, into: rect(x, z, 2, d - 24) });
    steps(kit);
    // The towers after Saint Mark's at the lower end of the avenue.
    for (const [x, z] of turned(
      [
        [10844, 8984.5],
        [10815, 8997.4],
      ],
      333.2,
      [-PALACE[0], -PALACE[2]],
    )) {
      campanile(kit, [x, -50, z], 0, {
        side: 7.4,
        shaft: 30,
        belfry: 37,
        wall: "floodBrick",
        arches: 3,
        bells: "floodRingMarble",
      });
      kit.both("floodRingMarble").box([x, -46, z], [10, 9, 10]);
      kit.both("floodRingMarble").box([x, -11, z], [5.6, 4, 5.6]);
      kit
        .both("clayRoof")
        .walls(rect(x, z, 6.2, 6.2), { from: -9, to: -2, into: rect(x, z, 0.3, 0.3) });
    }
    kit.solid([0, 0, -40], [0, 62, -40], 32);
    kit.solid([0, 0, 28], [0, 32, 28], 98, 66);
    kit.solid([-64, 0, -30], [-64, 23, -30], 34, 58);
    kit.solid([64, 0, -30], [64, 23, -30], 34, 58);
    for (const x of [-43, 43]) for (const z of [-3, 55]) kit.solid([x, 0, z], [x, 53, z], 11);
  },
};
/** Terraces with falling water in the middle, stairs on both sides, the round fountain at the bottom. */
function steps(kit: Kit): void {
  /** Metres before the palace, metres down: as the hill has it. */
  const hill: P2[] = [
    [70, -7],
    [104, -15],
    [138, -21.6],
    [172, -27.4],
    [206, -32],
    [240, -35.6],
    [274, -38.2],
  ];
  hill.forEach(([z, y], i) => {
    const wide = 66 - i * 3;
    const next = hill[i + 1];
    kit.both("floodStoneMid").box([0, y - 3.5, -z], [wide, 8, 25]);
    kit.near("floodCream").bar([-wide / 2, y + 1, -z - 12.4], [wide / 2, y + 1, -z - 12.4], 0.6, 1);
    kit.both("water").box([0, y + 0.7, -z], [15, 0.4, 20]);
    for (const x of [-7.8, 7.8]) kit.near("floodCream").box([x, y + 0.8, -z], [0.7, 0.8, 21]);
    for (const x of [-22, -14.5, 14.5, 22])
      kit.near("lawn").box([x, y + 1.1, -z + 2], [5.4, 1.2, 14]);
    if (!next) return;
    const down = next[1] - y;
    kit.both("floodFall").bar([0, y + 0.6, -z - 12], [0, next[1] + 1, -next[0] + 10], 11, 0.6);
    for (const k of [-1, 1])
      for (let j = 0; j < 9; j++) {
        const t = (j + 0.5) / 9;
        kit
          .near("floodStone")
          .box([k * (wide / 2 - 9), y + 0.4 + down * t, -z - 12 - t * 10], [14, 0.8, 1.3], false);
      }
  });
  const y = -39.5;
  const [round, at]: [(r: number) => P2[], number] = [
    (r) => circle(0, -360, r, 32).map(([x, z]): P2 => [x * 1.35, z]),
    0,
  ];
  kit.both("floodCream").walls(round(24), { from: y - 9, to: y - 3.6 + at });
  kit.both("water").walls(round(22.6), { from: y - 4, to: y - 3.4 });
  kit.near("floodCream").walls(round(12), { from: y - 4, to: y - 2.4 });
  kit.near("floodFall").walls(round(11), { from: y - 2.4, to: y - 2.1 });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TURN;
    spire(kit.near("floodFall"), [Math.cos(a) * 13, y - 2.2, -360 + Math.sin(a) * 9.6], 0.7, 9, 5);
  }
  spire(kit.near("floodFall"), [0, y - 2.2, -360], 2.4, 26, 6);
  // Four columns again in their old place since 2010, a hint of a flag.
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 9;
    column(kit.both("floodCream"), [x, -38, -306], 18, 1.1, 10);
  }
}

const RING: V3 = [11319, 96, 10021];
const stadium: Model = {
  id: "anella-olimpica",
  marks: [13, 14],
  at: RING,
  far: 2200,
  build(kit) {
    // The front of 1929 stayed as a shell, everything inside is new.
    const wall: P2[] = flatOf(oval(94, 137, 0, 44, 0.72));
    kit.both("floodYellow").walls(wall, { from: -12, to: 15, top: false });
    kit.near("floodYellow").walls(inset(wall, 2.4).toReversed(), { from: 6, to: 15, top: false });
    kit
      .near("floodStone")
      .walls(inset(wall, -0.7), { from: 13.6, to: 15.4, bottom: true, top: false });
    wall.forEach((a, i) => {
      const b = wall[(i + 1) % wall.length]!;
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const row = {
        long,
        wide: 3.4,
        foot: 1,
        spring: 7,
        top: 8.7,
        n: Math.max(1, Math.round(long / 6)),
      };
      windows(kit, b, a, 0, "floodStone", row);
      windows(kit, a, b, 0, "floodStone", row);
    });
    for (const [level, n] of [
      ["near", 72],
      ["far", 32],
    ] as const) {
      const s = kit[level]("floodRingDim");
      s.grid([oval(47, 91, 0.8, n, 0.86), oval(72, 114, 7, n, 0.8)].toReversed());
      s.grid([oval(72, 114, 7, n, 0.8), oval(73, 115, 8.6, n, 0.8)].toReversed());
      kit[level]("steelSlate").grid(
        [oval(73, 115, 8.6, n, 0.8), oval(92, 135, 14.6, n, 0.72)].toReversed(),
      );
    }
    kit.both("clay").flat(flatOf(oval(47.4, 91.4, 0, 48, 0.86)), 0.9);
    kit.both("turf").flat(rect(0, 0, 68, 110), 1.05);
    for (let i = 0; i < 5; i++) kit.near("turfDark").flat(rect(0, -44 + i * 22, 68, 11), 1.1);
    for (const f of [0, 2.4, 4.8, 7.2])
      kit.near("lineWhite").line(oval(46 - f, 90 - f, 1, 40, 0.86), 0.06, 2);
    // The long roof over the western stand on its girder.
    kit.both("steelWhite").box([-68, 26.5, 0], [34, 1.6, 130]);
    kit.both("steelPale").box([-84, 28.8, 0], [3, 4, 140]);
    for (const z of [-62, -21, 21, 62]) kit.both("concrete").box([-88, 9, z], [4, 40, 5]);
    for (let i = 0; i < 12; i++) kit.near("steelPale").box([-68, 27.9, -60 + i * 11], [34, 1, 0.8]);
    // The tower over the gate of the marathon, and the bowl of the flame.
    kit.both("floodYellow").box([-88, 18, -75], [9, 60, 9]);
    kit.near("floodStone").box([-88, 46.6, -75], [10.4, 2, 10.4]);
    spire(kit.both("clayRoof"), [-88, 48, -75], 5.4, 5, 4);
    kit.both("steelPale").lathe(
      [0, 14, 128],
      [
        [0, 0.8],
        [6, 0.8],
        [8, 3],
        [10, 4.6],
        [10.1, 4],
      ],
      14,
    );
    kit.solid([-88, 0, -75], [-88, 50, -75], 9);
    kit.solid([-70, 27, -65], [-70, 27, 65], 34, 5);
    needle(kit, [10896.4 - RING[0], 83 - RING[1], 10078.6 - RING[2]]);
  },
};
/** Calatrava's mast of 1992: a runner who holds up the flame; its shadow tells the hour on the square. */
function needle(kit: Kit, [x, y, z]: V3): void {
  const white = kit.both("floodSteelWhite");
  const on = (a: number, up: number, b = 0): V3 => [x + a, y + up, z + b];
  kit.both("white").walls(
    circle(x, z, 22, 24).map(([p, q]): P2 => [x + (p - x) * 1.2, q]),
    { from: y - 8, to: y + 1.4 },
  );
  kit.both("white").lathe(
    on(0, 1.4),
    [
      [0, 11],
      [4, 9],
      [8, 4.4],
      [9, 3],
    ],
    20,
  );
  // The leaning stem, thick in the middle.
  const stem: [number, number, number][] = [
    [0, 6, 2.2],
    [4.5, 24, 3.6],
    [9, 42, 3.2],
    [12, 54, 1.8],
  ];
  for (let i = 1; i < stem.length; i++) {
    const [p, q] = [stem[i - 1]!, stem[i]!];
    white.pipe([on(p[0], p[1]), on(q[0], q[1])], (p[2] + q[2]) / 2, 10);
  }
  // The open arc with its dishes.
  const curve = Array.from({ length: 19 }, (_, i): V3 => {
    const a = Math.PI * (0.82 + (i / 18) * 1.36);
    return on(2 + Math.cos(a) * 15 + 2, 74 + Math.sin(a) * 20);
  });
  curve.slice(1).forEach((p, i) => {
    const r = 1 + 1.7 * Math.sin(((i + 0.5) / 18) * Math.PI);
    white.pipe([curve[i]!, p], r, 8);
  });
  for (let i = 0; i < 9; i++) {
    const p = curve[3 + i]!;
    kit.near("steelPale").bar(p, [p[0] * 0.4 + (x + 5) * 0.6, p[1] + 5, p[2]], 0.5);
  }
  // The needle stands upright on the arc.
  white.lathe(
    on(4, 53),
    [
      [0, 0.5],
      [6, 1.7],
      [26, 1.5],
      [60, 0.7],
      [83, 0.1],
    ],
    10,
  );
  kit.near("lineLampRed").lamp(on(4, 136), 0.4);
  kit.solid(on(0, 0), on(11, 54), 7);
  kit.solid(on(4, 50), on(4, 135), 6);
  kit.solid(on(-9, 70), on(17, 70), 6, 24);
}

const FORT: V3 = [12193.6, 180, 10179.8];
const put = (o: Outline): P2[] => o.map(([x, z]) => [x - FORT[0], z - FORT[2]]);
const castle: Model = {
  id: "montjuic-castle",
  marks: [15],
  at: FORT,
  far: 1500,
  build(kit) {
    // A star whose points look along its own walls; the ditch in front is dry and green.
    const star = put([
      [12172.7, 10101.9],
      [12169.4, 10127],
      [12044.2, 10168.4],
      [12079.7, 10199.9],
      [12098.4, 10193.1],
      [12125.3, 10240.7],
      [12111.9, 10252.7],
      [12120.9, 10299.1],
      [12248, 10209.6],
      [12257.8, 10219],
      [12315.4, 10196.5],
      [12283.6, 10163.3],
      [12265.7, 10171.3],
      [12229.3, 10108.9],
      [12245.9, 10097.9],
      [12233.1, 10053.3],
      [12155.9, 10097.3],
    ]);
    kit
      .both("floodSandstoneDim")
      .walls(star, { from: -30, to: 5, into: inset(star, 1.6), top: false });
    kit.both("lawn").flat(inset(star, 1.6), 5);
    kit
      .near("floodStoneMid")
      .walls(inset(star, 1.2), { from: 4.6, to: 5.5, bottom: true, top: false });
    const top = inset(star, 4.4);
    kit.near("floodStoneMid").walls(top.toReversed(), { from: 5, to: 6.6, top: false });
    // The square house in the middle around its court, with the tower for signals.
    const keep = put([
      [12182.4, 10242.2],
      [12251.8, 10190.8],
      [12212.1, 10123.4],
      [12134.3, 10159],
    ]);
    const court = inset(keep, 17);
    kit.both("floodSandstone").walls(keep, { from: 0, to: 15, top: false });
    kit.both("floodSandstoneDim").walls(court.toReversed(), { from: 5, to: 15, top: false });
    kit.both("floodStoneMid").flat(keep, 14, true, [court]);
    kit.both("floodStoneMid").flat(court, 5.3);
    battlements(kit.near("floodSandstone"), inset(keep, 0.6), 15.4, 1.6);
    keep.forEach((a, i) => {
      const b = keep[(i + 1) % 4]!;
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      windows(kit, b, a, 5, "floodStoneMid", {
        n: 12,
        long,
        wide: 1.2,
        foot: 3,
        spring: 5,
        top: 5.6,
      });
      const [c, d] = [court[i]!, court[(i + 1) % 4]!];
      const inner = Math.hypot(d[0] - c[0], d[1] - c[1]);
      windows(kit, c, d, 5, "floodStoneMid", {
        n: 7,
        long: inner,
        wide: 3,
        foot: 0.4,
        spring: 4,
        top: 5.5,
      });
    });
    const [tx, tz] = inset(keep, 9)[1]!;
    kit.both("floodSandstone").box([tx, 14, tz], [9, 22, 9]);
    kit.near("floodStoneMid").box([tx, 24.4, tz], [10.4, 1, 10.4]);
    battlements(kit.near("floodSandstone"), rect(tx, tz, 9.4, 9.4), 25.5, 1.3);
    kit.near("lineGrey").line(
      [
        [tx, 25, tz],
        [tx, 40, tz],
      ],
      0.14,
    );
    // Little stone boxes for the guards on the corners, old guns towards the harbour.
    for (const i of [2, 7, 10, 15]) {
      const [x, z] = inset(star, 1)[i]!;
      kit.both("floodStoneMid").lathe(
        [x, 2, z],
        [
          [0, 0.4],
          [2.6, 1.7],
          [7, 1.7],
          [9.4, 0.1],
        ],
        8,
      );
    }
    for (let i = 0; i < 5; i++) {
      const [a, b] = [top[7]!, top[8]!];
      const t = 0.2 + i * 0.15;
      const p: V3 = [a[0] + (b[0] - a[0]) * t, 7.4, a[1] + (b[1] - a[1]) * t];
      kit.near("steelDark").bar(p, [p[0] + 3.4, 8.2, p[2] + 4.8], 0.8, 0.8, true);
      kit.near("concrete").box([p[0], 6, p[2]], [3, 2, 3]);
    }
    kit.solid([0, -5, 0], [0, 14, 0], 100, 100);
  },
};

/** Nearly a hundred thousand seats around the pitch, its highest ring built anew. */
const campNou: Model = {
  id: "camp-nou",
  marks: [16],
  at: [8577.5, 50, 8230.5],
  bearing: 332,
  far: 2000,
  build(kit) {
    const q = 0.82;
    for (const [level, n] of [
      ["near", 84],
      ["far", 36],
    ] as const) {
      const ring = (a: number, b: number, y: number) => oval(a, b, y, n, q);
      const bowl = (stuff: StuffName, rows: V3[][]) =>
        void kit[level](stuff).grid(rows.toReversed());
      bowl("seatBlue", [ring(38, 57, 1), ring(57, 77, 8)]);
      bowl("floodRingDim", [ring(57, 77, 8), ring(57.5, 77.5, 10)]);
      bowl("seatBlue", [ring(57.5, 77.5, 10), ring(72, 92, 21)]);
      bowl("floodRingDim", [ring(72, 92, 21), ring(72.6, 92.6, 26)]);
      bowl("seatBlue", [ring(72.6, 92.6, 26), ring(87, 110, 43)]);
      bowl("concrete", [ring(87, 110, 43), ring(89.5, 112.5, 43.4)]);
      kit[level]("concrete").grid([ring(74, 96, 2), ring(89.5, 112.5, 43.4)]);
      kit[level]("glass").grid([ring(77, 99, -8), ring(77.4, 99.4, 10)]);
      // Boxes for guests between the rings.
      kit[level]("vaultGlass").grid([ring(72.3, 92.3, 21.6), ring(72.4, 92.4, 25)].toReversed());
    }
    const [low, high] = [oval(79, 101, 6, 42, q), oval(88.8, 111.8, 41.5, 42, q)];
    for (let i = 0; i < 42; i++) kit.near("floodRingPale").bar(low[i]!, high[i]!, 1, 2.2);
    for (const [y, a, b] of [
      [11, 81.4, 103.6],
      [19, 83.6, 106],
      [27, 85.8, 108.4],
      [35, 87.8, 110.6],
    ] as const) {
      const ring = oval(a, b, y, 60, q);
      for (let i = 0; i < 60; i++) kit.near("floodRingPale").bar(ring[i]!, ring[i + 1]!, 3.4, 1);
    }
    // Gangways cut the seats in blocks.
    for (const [a, b, y, c, d, z] of [
      [38, 57, 1.2, 57, 77, 8.2],
      [57.5, 77.5, 10.2, 72, 92, 21.2],
      [72.6, 92.6, 26.2, 87, 110, 43.2],
    ] as const) {
      const [p, r] = [oval(a, b, y, 36, q), oval(c, d, z, 36, q)];
      for (let i = 0; i < 36; i++) kit.near("floodRingDim").bar(p[i]!, r[i]!, 1.2, 0.3);
    }
    // Red blocks among the blue.
    const [p, r] = [oval(72.8, 92.8, 26.4, 36, q), oval(86.8, 109.8, 43.1, 36, q)];
    for (let i = 0; i < 36; i += 3)
      kit.near("floodRed").facing([p[i]!, p[i + 1]!, r[i + 1]!, r[i]!], [-p[i]![0], 60, -p[i]![2]]);
    kit.both("turf").flat(flatOf(oval(38.4, 57.4, 0, 40, q)), 1.1);
    for (let i = 0; i < 6; i++) kit.near("turfDark").flat(rect(0, -47.7 + i * 19.1, 68, 9.5), 1.16);
    for (const [x, z, w, l] of [
      [0, 52.5, 68, 0.35],
      [0, -52.5, 68, 0.35],
      [34, 0, 0.35, 105],
      [-34, 0, 0.35, 105],
      [0, 0, 68, 0.35],
      [0, 36, 40, 0.35],
      [0, -36, 40, 0.35],
    ] as const)
      kit.near("white").flat(rect(x, z, w, l), 1.22);
    kit.near("lineWhite").line(
      circle(0, 0, 9.15, 28)
        .concat([[9.15, 0]])
        .map(([x, z]): V3 => [x, 1.25, z]),
      0.1,
      1,
    );
    const walls = oval(80, 102, 20, 20, q);
    for (let i = 0; i < 20; i++) kit.solid(walls[i]!, walls[i + 1]!, 16, 46);
  },
};

export const MONTJUIC: readonly Model[] = [palace, stadium, castle, campNou];
