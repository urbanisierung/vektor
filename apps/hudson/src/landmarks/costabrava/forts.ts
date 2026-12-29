/** Fortresses, a monastery and a dead city of the Empordà. */
import type { V3 } from "@vektor/shell";
import { battlements, inset, placed } from "../karlsruhe/parts";
import { church, moved, opening, rampart, tower } from "../cinqueterre/parts";
import { ERASE, type Kit, type Model, STAND } from "../kit/model";
import { area, circle, type P2, rect } from "../kit/shape";
import type { StuffName } from "../kit/stuffs";
import { BARRACKS, BASTIONS, FORUM, type Plan, QUARTERS } from "./data";

/** A low thick rampart: a sloping face of stone under a line of pale stone, turf on top. */
function earthwork(kit: Kit, outline: readonly P2[], foot: number, high: number): void {
  const top = foot + high;
  kit
    .both("castleStone")
    .walls(inset(outline, -2.5), { from: foot - 5, to: top, into: outline, top: false });
  kit.near("limestone").walls(inset(outline, -0.6), { from: top, to: top + 0.7, top: false });
  kit.near("limestone").walls(outline, { from: top, to: top + 0.7, top: false });
  kit.both("lawn").flat(outline, top + 0.25);
}

/** A bank of stone along a line: wide below, narrow above. */
function bank(kit: Kit, line: readonly P2[], foot: number, high: number, wide: number): void {
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1]!;
    const [bx, bz] = line[i]!;
    const long = Math.hypot(bx - ax, bz - az);
    const [u, v] = [(bx - ax) / long, (bz - az) / long];
    const corners = (w: number): P2[] => [
      [ax - u * w * 0.5 - v * w, az - v * w * 0.5 + u * w],
      [bx + u * w * 0.5 - v * w, bz + v * w * 0.5 + u * w],
      [bx + u * w * 0.5 + v * w, bz + v * w * 0.5 - u * w],
      [ax - u * w * 0.5 + v * w, az - v * w * 0.5 - u * w],
    ];
    const [low, up] = [corners(wide / 2), corners(wide / 4)];
    kit.both("castleStone").walls(low, { from: foot - 4, to: foot + high, into: up, top: false });
    kit.both("lawn").flat(up, foot + high + (i % 3) * 0.03);
    kit.solid(
      [ax, foot + high / 2 - 2, az],
      [bx, foot + high / 2 - 2, bz],
      wide * 0.8,
      high + 4,
      STAND,
    );
  }
}

/** A long house with a low roof of tiles on four corners of the map. */
function barrack(kit: Kit, corners: readonly P2[], ground: number, high: number): void {
  const o = area(corners) > 0 ? corners : corners.toReversed();
  kit.both("floodOchreDim").walls(o, { from: ground - 3, to: ground + high, top: false });
  const [a, b, c, d] = o as [P2, P2, P2, P2];
  const short = Math.hypot(b[0] - a[0], b[1] - a[1]) < Math.hypot(c[0] - b[0], c[1] - b[1]);
  const [p, q, r, s] = short ? [a, b, c, d] : [b, c, d, a];
  const mid = (u: P2, v: P2): V3 => [(u[0] + v[0]) / 2, ground + high + 3, (u[1] + v[1]) / 2];
  const at = (u: P2): V3 => [u[0], ground + high, u[1]];
  const [m, n] = [mid(p, q), mid(r, s)];
  kit.both("clayRoof").facing([at(q), at(r), n, m], [0, 1, 0]);
  kit.both("clayRoof").facing([at(s), at(p), m, n], [0, 1, 0]);
  kit.both("clayRoof").facing([at(p), at(q), m], [0, 1, 0]);
  kit.both("clayRoof").facing([at(r), at(s), n], [0, 1, 0]);
  const [x, z] = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
  kit.solid([x, ground - 2, z], [x, ground + high + 3, z], 24, 24, ERASE | STAND);
}

const FERRAN: V3 = [-18_400, 0, -8180];
const santFerran: Model = {
  id: "sant-ferran",
  marks: [7],
  at: FERRAN,
  far: 3000,
  build(kit) {
    for (const [ground, outline] of BASTIONS) earthwork(kit, moved(FERRAN, outline), ground, 9);
    for (const [ground, outline] of BARRACKS)
      barrack(kit, moved(FERRAN, outline), ground, ground > 100 ? 14 : 11);
  },
};

const ROSES: V3 = [20, 0, -7470];
const roses: Model = {
  id: "roses-citadel",
  marks: [8],
  at: ROSES,
  far: 2600,
  build(kit) {
    const ring = moved(ROSES, [
      [-34, -7690],
      [-178, -7670],
      [-234, -7467],
      [-226, -7336],
      [-84, -7299],
      [28, -7262],
      [106, -7268],
      [229, -7378],
      [301, -7395],
      [304, -7420],
      [235, -7506],
      [199, -7600],
      [217, -7607],
      [217, -7661],
      [204, -7673],
      [67, -7702],
      [-34, -7690],
    ]);
    bank(kit, ring, 6, 9, 14);
    // The five pointed bastions.
    for (const i of [1, 2, 5, 8, 13]) {
      const [x, z] = ring[i]!;
      const l = Math.hypot(x, z + 10);
      const [u, v] = [x / l, (z + 10) / l];
      const point: P2[] = [
        [x - v * 30, z + u * 30],
        [x + u * 42, z + v * 42],
        [x + v * 30, z - u * 30],
        [x - u * 12, z - v * 12],
      ];
      earthwork(kit, point, 6, 9);
    }
    // What is left of the town inside: the church's walls and rows of rooms.
    for (const [x, z, w, d] of [
      [-90, -40, 46, 22],
      [-30, 40, 30, 18],
      [60, -90, 60, 34],
      [110, 40, 24, 24],
      [-120, 90, 40, 14],
    ] as const) {
      const o = rect(x, z, w, d);
      for (let i = 0; i < 4; i++) {
        const [a, b] = [o[i]!, o[(i + 1) % 4]!];
        kit
          .near("dryStone")
          .bar([a[0], 6.5, a[1]], [b[0], 6.5, b[1]], 1.2, 4 + ((i * 3) % 4), true);
      }
      for (let u = x - w / 2 + 9; u < x + w / 2 - 4; u += 9)
        kit.near("dryStone").box([u, 6.5, z], [0.8, 3, d], false);
      kit.far("dryStone").box([x, 6, z], [w, 2.5, d], false);
    }
    kit.both("castleStone").box([-90, 14, -54], [9, 18, 9], false);
  },
};

const CASTLE: V3 = [-3164, 0, 16_425];
const montgri: Model = {
  id: "montgri",
  marks: [9],
  at: CASTLE,
  far: 3400,
  build(kit) {
    // A square of thirty metres with a round tower at every corner, never roofed.
    const square: P2[] = [
      [-15, -15],
      [13, -17],
      [16, 14],
      [-12, 17],
    ];
    const y = 268;
    kit.both("castleStone").walls(square, { from: y - 22, to: y + 15, top: false });
    kit.both("dryStone").walls(inset(square, 2.2), { from: y - 2, to: y + 15, top: false });
    const inner = inset(square, 2.2);
    for (let i = 0; i < 4; i++) {
      const [a, b] = [square[i]!, square[(i + 1) % 4]!];
      const [c, d] = [inner[i]!, inner[(i + 1) % 4]!];
      kit.both("castleStone").facing(
        [
          [a[0], y + 15, a[1]],
          [b[0], y + 15, b[1]],
          [d[0], y + 15, d[1]],
          [c[0], y + 15, c[1]],
        ],
        [0, 1, 0],
      );
    }
    kit.both("lawn").flat(inner, y + 1);
    battlements(kit.near("castleStone"), inset(square, 0.6), y + 15.4, 1.2);
    for (const [x, z] of square) tower(kit, [x, y, z], { r: 5, high: 19, stuff: "castleStone" });
    placed(kit.near("black"), [0, y, 0], -0.07, (s) => {
      opening(s, 0, 0, 3, 5, -16.2);
      for (const u of [-6, 0, 6]) opening(s, u, 9, 1.4, 2.6, -16.2);
    });
    kit.solid([0, y - 10, 0], [0, y + 16, 0], 32, 32, ERASE | STAND);
  },
};

const PERE: V3 = [-300, 0, -13_700];
/** Square tower with rows of round-headed windows. */
function keep(
  kit: Kit,
  x: number,
  z: number,
  side: number,
  from: number,
  to: number,
  rows: number,
) {
  const o = rect(x, z, side, side);
  kit.both("castleStone").walls(o, { from, to });
  battlements(kit.near("castleStone"), o, to, 1.1);
  for (let f = 0; f < rows; f++) {
    const y = to - 6 - f * 6.5;
    kit.near("dryStone").box([x, y - 0.8, z], [side + 0.5, 0.5, side + 0.5]);
    for (let k = 0; k < 4; k++)
      placed(kit.near("black"), [x, 0, z], (k * Math.PI) / 2, (s) => {
        for (const u of [-0.17, 0.17]) opening(s, u * side, y, side * 0.2, 3.8, -side / 2 - 0.08);
      });
  }
  kit.solid([x, from, z], [x, to, z], side, side, ERASE | STAND);
}
const santPere: Model = {
  id: "sant-pere-de-rodes",
  marks: [10],
  at: PERE,
  far: 2800,
  build(kit) {
    const wall = (points: readonly P2[], from: number, to: number): void =>
      rampart(kit, moved(PERE, points), from, to, "dryStone");
    // Three terraces down the mountainside: guests below, cloister, church.
    wall(
      [
        [-281, -13_661],
        [-262, -13_683],
        [-273, -13_716],
        [-280, -13_728],
        [-294, -13_736],
        [-297, -13_700],
        [-291, -13_677],
      ],
      470,
      508,
    );
    wall(
      [
        [-295, -13_734],
        [-313, -13_726],
        [-310, -13_719],
        [-327, -13_711],
        [-321, -13_697],
        [-297, -13_702],
      ],
      490,
      522,
    );
    // The cloister's court and the church behind it, its apses to the east.
    church(kit, [1, 0, -4], -Math.PI / 2 - 0.3, {
      wide: 16,
      long: 38,
      eaves: 15,
      rise: 4,
      y: 515,
      wall: "castleStone",
    });
    kit.both("castleStone").walls(rect(1, -4, 40, 24), { from: 480, to: 515, top: false });
    for (const [x, z, r] of [
      [22, 2, 6],
      [20, -6, 3.5],
      [17, 10, 3.5],
    ] as const) {
      kit.both("castleStone").walls(circle(x, z, r, 12), { from: 480, to: 527, top: false });
      kit.both("clayRoof").walls(circle(x, z, r + 0.4, 12), {
        from: 527,
        to: 527 + r * 0.6,
        into: circle(x, z, 0.2, 12),
      });
    }
    keep(kit, -24, -10, 9, 500, 546, 4);
    keep(kit, -33, 6, 10.5, 505, 540, 2);
  },
};

const EMPURIES: V3 = [-4250, 0, 7400];
/** The floor of what was dug out, its walls left a man's height. */
function quarter(kit: Kit, [ground, points]: Plan, i: number): void {
  const o = moved(EMPURIES, points);
  const y = ground + 0.25;
  kit.both("dryStone").flat(o, y);
  const wall = (a: P2, b: P2, high: number): void => {
    kit
      .near("dryStone")
      .bar([a[0], y + high / 2 - 0.3, a[1]], [b[0], y + high / 2 - 0.3, b[1]], 0.9, high, true);
  };
  o.forEach((a, k) => wall(a, o[(k + 1) % o.length]!, 1.4 + ((k + i) % 3) * 0.5));
  const xs = o.map((p) => p[0]);
  const zs = o.map((p) => p[1]);
  const within = (x: number, z: number): boolean => {
    let hit = false;
    o.forEach(([ax, az], k) => {
      const [bx, bz] = o[(k + 1) % o.length]!;
      if (az > z !== bz > z && x < ax + ((bx - ax) * (z - az)) / (bz - az)) hit = !hit;
    });
    return hit;
  };
  const floors = ["mosaic", "marble", "brownstone", "limestone"] satisfies StuffName[];
  let room = i;
  for (let x = Math.min(...xs) + 5; x < Math.max(...xs); x += 11)
    for (let z = Math.min(...zs) + 5; z < Math.max(...zs); z += 9) {
      room++;
      if (!within(x, z)) continue;
      if (within(x + 5, z)) wall([x + 5, z - 4], [x + 5, z + 3], 0.8 + (room % 4) * 0.35);
      if (within(x, z + 4)) wall([x - 5, z + 4], [x + 4, z + 4], 0.8 + (room % 3) * 0.4);
      if (room % 5 < 2) kit.near(floors[room % 4]!).flat(rect(x, z, 8, 6), y + 0.12);
    }
}
const empuries: Model = {
  id: "empuries",
  marks: [11],
  at: EMPURIES,
  far: 2000,
  build(kit) {
    QUARTERS.forEach((q, i) => quarter(kit, q, i));
    for (const [x, z, long, short, yaw, ground] of FORUM) {
      const [u, w] = [x - EMPURIES[0], z - EMPURIES[2]];
      if (long < 3.5 && short > 0.8 && long / short < 1.6) {
        // A column of the porticoes, put up again.
        const high = 3 + (Math.abs(Math.round(x + z)) % 3);
        kit.near("marble").walls(circle(u, w, 0.55, 6), { from: ground - 6, to: ground + high });
        kit.near("marble").box([u, ground + high + 0.2, w], [1.5, 0.4, 1.5]);
        continue;
      }
      const [c, s] = [(Math.cos(yaw) * long) / 2, (-Math.sin(yaw) * long) / 2];
      kit[long > 14 ? "both" : "near"]("limestone").bar(
        [u - c, ground - 2.5, w - s],
        [u + c, ground - 2.5, w + s],
        Math.max(1, Math.min(short, 6)),
        8,
        true,
      );
    }
    // The temple on its podium at the head of the forum.
    const floor = FORUM[0]![5];
    kit.both("limestone").box([-106, floor + 1, 66], [16, 6, 26], false);
    for (let i = 0; i < 4; i++)
      kit
        .both("marble")
        .walls(circle(-112 + i * 4, 78, 0.6, 8), { from: floor + 4, to: floor + 11 });
    kit.both("marble").box([-106, floor + 11.5, 78], [14, 1, 2], false);
  },
};

export const FORTS: readonly Model[] = [santFerran, roses, montgri, santPere, empuries];
