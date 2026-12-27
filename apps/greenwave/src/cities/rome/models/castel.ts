/** Castel Sant'Angelo: the square wall with its bastions, the great drum, the papal rooms on it and the angel. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { circle, type P2, rect, type V3 } from "@vektor/shell/shape";

/** The middle of the drum, at the ground. */
const AT: V3 = [-1131, 14.5, -782];
/** The curtain as the map has it, metres from the middle. */
const CURTAIN: readonly P2[] = (
  [
    [-1089, -742],
    [-1161, -737],
    [-1173, -749],
    [-1176, -809],
    [-1175, -825],
    [-1163, -825],
    [-1104, -827],
    [-1089, -828],
    [-1089, -813],
    [-1086, -744],
  ] as const
).map(([x, z]) => [x - AT[0], z - AT[2]]);
/** Round bastions at the four corners. */
const BASTIONS: readonly P2[] = [
  [-50, -46],
  [45, -49],
  [44, 40],
  [-43, 43],
];

const TURN = Math.PI * 2;
const polar = (r: number, a: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
/** A share of the circle, as a smooth ring from `from` to `to` high. */
function band(
  kit: Kit,
  stuff: Parameters<Kit["near"]>[0],
  r: number,
  from: number,
  to: number,
  a: number,
  b: number,
  steps = 1,
  top = r,
): void {
  kit.near(stuff).lathe(
    [0, 0, 0],
    [
      [from, r],
      [to, top],
    ],
    steps,
    [a, b],
  );
}
/** A ring of a cornice: a face, and its top. */
function ring(
  kit: Kit,
  stuff: Parameters<Kit["near"]>[0],
  r: number,
  inner: number,
  from: number,
  to: number,
  sides = 48,
): void {
  kit.near(stuff).lathe(
    [0, 0, 0],
    [
      [from, inner],
      [from, r],
      [to, r],
      [to, inner],
    ],
    sides,
  );
}

/** A window that faces outwards at angle `a`: a stone frame, and dark or light in it. */
function window(
  kit: Kit,
  r: number,
  a: number,
  y: number,
  w: number,
  h: number,
  lit: boolean,
): void {
  const along: V3 = [-Math.sin(a), 0, Math.cos(a)];
  const quad = (
    stuff: Parameters<Kit["near"]>[0],
    out: number,
    wide: number,
    lo: number,
    hi: number,
  ) => {
    const c = polar(r + out, a, 0);
    const p = (s: number, at: number): V3 => [c[0] + along[0] * s, at, c[2] + along[2] * s];
    kit
      .near(stuff)
      .facing([p(-wide / 2, lo), p(wide / 2, lo), p(wide / 2, hi), p(-wide / 2, hi)], c);
  };
  quad("floodStone", 0.12, w + 0.7, y - 0.35, y + h + 0.45);
  quad(lit ? "warmWindow" : "floodBrickDim", 0.18, w, y, y + h);
}

function drum(kit: Kit): void {
  const n = 48;
  // The great drum of rough brick: courses of blocks, here and there older or newer work, travertine at its foot.
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n) * TURN, ((i + 1) / n) * TURN];
    band(kit, i % 2 ? "floodStoneMid" : "floodStoneDim", 33, -2, 3.4, a, b, 1, 32.4);
    // Six courses, lit from below: each a step darker than what is under it.
    for (let k = 0; k < 6; k++) {
      const [from, to] = [3.4 + k * 3.1, 3.4 + (k + 1) * 3.1];
      const odd = (i * 17 + k * 29) % 23;
      const stuff =
        odd < 2
          ? "floodStoneDim"
          : odd < 4
            ? "floodOchreDim"
            : k < 2 && odd < 15
              ? "floodBrick"
              : odd < 6
                ? "floodBrick"
                : "floodBrickDim";
      band(kit, stuff, 32.4 - k * 0.07, from, to, a, b, 1, 32.4 - (k + 1) * 0.07);
    }
  }
  ring(kit, "floodStone", 32.9, 32, 3, 3.8);
  ring(kit, "floodStoneMid", 32.7, 31.8, 9, 9.7);
  ring(kit, "floodStoneMid", 32.5, 31.6, 16, 16.6);
  for (let i = 0; i < 16; i++)
    window(kit, 32.25, ((i + 0.4) / 16) * TURN, 11.5 + (i % 3) * 0.7, 0.9, 1.5, i % 5 === 2);
  for (let i = 0; i < 12; i++)
    window(kit, 32.05, ((i + 0.1) / 12) * TURN, 18, 0.8, 1.2, i % 4 === 1);
  // The corbels that carry the gallery, dark between them.
  band(kit, "floodStoneDim", 32.1, 22, 25, 0, TURN, n);
  const corbels = 80;
  for (let i = 0; i < corbels; i++) {
    const a = (i / corbels) * TURN;
    const stone = kit.near("floodStone");
    stone.bar(polar(32, a, 24.3), polar(34.1, a, 24.3), 1, 1.4, true);
    stone.bar(polar(32, a, 23), polar(33, a, 23), 1, 1.3, true);
  }
  ring(kit, "floodStone", 34.3, 32, 25, 26);
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n) * TURN, ((i + 1) / n) * TURN];
    band(kit, (i * 5) % 9 < 2 ? "floodBrickDim" : "floodBrick", 33.8, 26, 30.4, a, b);
  }
  for (let i = 0; i < 24; i++) window(kit, 33.9, ((i + 0.5) / 24) * TURN, 27, 1.4, 2, i % 3 !== 0);
  ring(kit, "floodStone", 34.5, 33, 30.4, 31.2);
  // Battlements.
  for (let i = 0; i < 56; i++) {
    const a = (i / 56) * TURN;
    kit.near("floodStoneMid").bar(polar(33.6, a, 32), polar(34.4, a, 32), 2, 1.7, true);
    kit.near("lampAmber").box(polar(33.6, a + TURN / 112, 31.5), [0.25, 0.25, 0.25]);
  }
  kit.near("floodStoneDim").lathe(
    [0, 0, 0],
    [
      [31, 33.4],
      [31, 0.1],
    ],
    24,
  );
  // Far away: the drum in three bands.
  for (const [stuff, r, from, to] of [
    ["floodStoneDim", 32.6, -2, 5],
    ["floodBrick", 32.2, 5, 22],
    ["floodStoneDim", 32.4, 22, 25],
    ["floodBrick", 34, 25, 31],
    ["floodStone", 34.4, 31, 32.5],
  ] as const)
    kit.far(stuff).lathe(
      [0, 0, 0],
      [
        [from, r],
        [to, r],
      ],
      20,
    );
  kit.far("floodStoneDim").lathe(
    [0, 0, 0],
    [
      [31, 33],
      [31, 0.1],
    ],
    20,
  );
}

/** A house on the terrace: walls, a cornice, rows of windows on all sides. */
function house(
  kit: Kit,
  [x, z]: P2,
  [w, d]: P2,
  from: number,
  to: number,
  stuff: "floodBrick" | "floodOchre" | "floodStoneMid" | "floodBrickDim",
  loggia = false,
): void {
  kit.both(stuff).walls(rect(x, z, w, d), { from, to });
  kit.near("floodStone").walls(rect(x, z, w + 1, d + 1), { from: to - 0.7, to, bottom: true });
  for (const [dx, dz, long] of [
    [0, -d / 2 - 0.1, w],
    [0, d / 2 + 0.1, w],
    [-w / 2 - 0.1, 0, d],
    [w / 2 + 0.1, 0, d],
  ] as const) {
    const side: V3 = dx ? [0, 0, 1] : [1, 0, 0];
    const out: V3 = dx ? [Math.sign(dx), 0, 0] : [0, 0, Math.sign(dz)];
    const count = Math.max(1, Math.floor(long / (loggia ? 3 : 4)));
    for (let i = 0; i < count; i++) {
      const s = ((i + 0.5) / count - 0.5) * long;
      const p = (side_: number, y: number): V3 => [
        x + dx + side[0] * (s + side_),
        y,
        z + dz + side[2] * (s + side_),
      ];
      const h = loggia ? 3.2 : 1.7;
      const half = loggia ? 1 : 0.55;
      const y = to - h - (loggia ? 1.4 : 2);
      kit
        .near(loggia ? "archGlow" : i % 3 === 1 ? "warmWindow" : "floodBrickDim")
        .facing([p(-half, y), p(half, y), p(half, y + h), p(-half, y + h)], out);
      kit
        .near("floodStone")
        .bar(p(-half - 0.3, y + h + 0.3), p(half + 0.3, y + h + 0.3), 0.35, 0.35);
    }
  }
}

function merlons(kit: Kit, a: V3, b: V3, stuff: "floodStoneMid" | "floodStone"): void {
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const count = Math.floor(long / 3);
  const u: V3 = [(b[0] - a[0]) / long, 0, (b[2] - a[2]) / long];
  for (let i = 0; i < count; i++) {
    const s = (i + 0.5) * (long / count);
    const p = (d: number): V3 => [a[0] + u[0] * d, a[1] + 0.6, a[2] + u[2] * d];
    kit.near(stuff).bar(p(s - 0.8), p(s + 0.8), 0.8, 1.2, true);
  }
}

function curtain(kit: Kit): void {
  // Walls with a batter at their foot, a round moulding of travertine, a parapet.
  const grown = CURTAIN.map(([x, z]): P2 => [x * 1.03, z * 1.03]);
  kit.both("floodBrick").walls(grown, { from: -3, to: 4, into: CURTAIN, top: false });
  kit.both("floodBrickDim").walls(CURTAIN, { from: 4, to: 10 });
  CURTAIN.forEach(([x, z], i) => {
    const [u, v] = CURTAIN[(i + 1) % CURTAIN.length]!;
    kit.near("floodStone").bar([x, 4.1, z], [u, 4.1, v], 0.9, 0.6);
    kit.near("floodStoneMid").bar([x, 9.6, z], [u, 9.6, v], 1.1, 0.8);
    merlons(kit, [x, 10, z], [u, 10, v], "floodStoneMid");
  });
  BASTIONS.forEach(([x, z]) => {
    const n = 16;
    const at = (r: number): P2[] => circle(x, z, r, n);
    kit.both("floodStoneDim").walls(at(14.2), { from: -3, to: 4.5, into: at(12.8), top: false });
    for (let i = 0; i < n; i++) {
      const [p, q] = [at(12.8)[i]!, at(12.8)[(i + 1) % n]!];
      kit.both((i * 3) % 7 < 2 ? "floodBrick" : "floodBrickDim").facing(
        [
          [p[0], 4.5, p[1]],
          [q[0], 4.5, q[1]],
          [q[0], 13, q[1]],
          [p[0], 13, p[1]],
        ],
        [p[0] - x, 0, p[1] - z],
      );
    }
    kit.near("floodStone").walls(at(13.3), { from: 4.3, to: 5, bottom: true, top: false });
    kit.near("floodStone").walls(at(13.6), { from: 12.6, to: 13.5, bottom: true });
    kit.far("floodStone").walls(at(13.2), { from: 12.6, to: 13.5 });
    for (let i = 0; i < 16; i++) {
      const a = ((i + 0.5) / 16) * TURN;
      const p = (r: number): V3 => [x + Math.cos(a) * r, 14.2, z + Math.sin(a) * r];
      kit.near("floodStoneMid").bar(p(12.3), p(13.3), 2.4, 1.4, true);
      if (i % 2 === 0) kit.near("lampAmber").box([p(13.8)[0], 12.2, p(13.8)[2]], [0.25, 0.3, 0.25]);
    }
  });
  // The gate towards the river, with light in it.
  const z = 43.2;
  kit.both("floodStoneMid").box([0, 6, z + 3.4], [14, 12, 2]);
  kit.near("floodStone").box([0, 12.3, z + 3.4], [15, 0.8, 2.8]);
  kit.near("archGlow").plate(
    [
      [-2.2, 0],
      [2.2, 0],
      [2.2, 4],
      [1.5, 5.6],
      [0, 6.2],
      [-1.5, 5.6],
      [-2.2, 4],
    ],
    [],
    [0, 0, z + 4.45],
    [1, 0, 0],
    [0, 1, 0],
    0.1,
  );
  for (const x of [-4.6, 4.6]) {
    kit.near("floodStone").box([x, 5.5, z + 4.6], [1.1, 11, 0.6]);
    kit.near("lampAmber").box([x * 0.65, 4.5, z + 4.8], [0.3, 0.5, 0.3]);
  }
}

/** Bronze, his wings spread and raised, the sword held over him: all one sees is that outline against the sky. */
function angel(kit: Kit, y: number): void {
  const k = 1.45;
  const at = (x: number, h: number, z = 0): V3 => [x * k, y + h * k, z * k];
  const bronze = kit.both("floodCopper");
  bronze.lathe(
    [0, y, 0],
    (
      [
        [0, 1],
        [1.4, 0.75],
        [2.6, 0.55],
        [3.4, 0.75],
        [3.9, 0.3],
        [4.2, 0.45],
        [4.7, 0.35],
        [4.9, 0],
      ] as const
    ).map(([h, r]): P2 => [h * k, r * k]),
    10,
  );
  for (const s of [-1, 1]) {
    const wing: P2[] = [
      [0.3, 2.6],
      [1.2, 2.2],
      [1.9, 3.1],
      [2.9, 3.9],
      [3.3, 6.4],
      [2.2, 5.7],
      [1.2, 4.6],
      [0.3, 3.9],
    ];
    bronze.plate(
      wing.map(([a, h]): P2 => [s * a * k, h * k]),
      [],
      [0, y, 0.35],
      [1, 0, 0],
      [0, 1, 0],
      0.3,
    );
    bronze.bar(at(s * 0.4, 3.4), at(s * 1.5, s > 0 ? 4.6 : 2.6, -0.4), 0.4, 0.4, true);
  }
  kit.both("floodGold").bar(at(1.5, 4.6, -0.4), at(0.5, 6.6, -0.5), 0.26, 0.26, true);
}

function rooms(kit: Kit): void {
  // Round the terrace: the papal rooms, one against the other, at different heights.
  house(kit, [1, 18.5], [18, 20], 31, 37, "floodOchre", true);
  house(kit, [-1, -26], [19, 13], 31, 36, "floodBrick");
  house(kit, [22, -3], [13, 30], 31, 34, "floodStoneMid");
  house(kit, [-21, -4], [13, 28], 31, 33, "floodBrickDim");
  // The tall block in the middle, with the terrace of the angel.
  house(kit, [-1, -1], [19, 17], 31, 42, "floodBrick");
  house(kit, [-1, 8], [9, 5], 37, 40, "floodOchre", true);
  const top = rect(-1, -1, 19, 17);
  top.forEach(([x, z], i) => {
    const [u, v] = top[(i + 1) % 4]!;
    merlons(kit, [x, 42, z], [u, 42, v], "floodStone");
  });
  kit.near("floodStoneMid").box([-1, 43, -1], [9, 2, 8]);
  kit.both("floodStone").box([0, 45, 0], [3.6, 3, 3.6]);
  kit.near("floodStone").box([0, 46.7, 0], [4.4, 0.5, 4.4]);
  angel(kit, 46.9);
}

export const CASTEL: Model = {
  id: "castel-sant-angelo",
  marks: [10],
  at: AT,
  far: 400,
  build(kit) {
    curtain(kit);
    drum(kit);
    rooms(kit);
  },
};
