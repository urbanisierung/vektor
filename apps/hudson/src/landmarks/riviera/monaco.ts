/** Monaco: casino and opera, the harbour full of yachts, the rock with palace, cathedral and the museum in the cliff. */
import type { V3 } from "@vektor/shell";
import { tower as round } from "../allgaeu/parts";
import { balustrade, cypress, here, palazzo, tree } from "../como/parts";
import { battlements, house, inset } from "../karlsruhe/parts";
import { hipped, windows } from "../allgaeu/parts";
import type { Kit, Model } from "../kit/model";
import { cliff, type Station } from "../kit/cliff";
import { arch, circle, rect, type P2 } from "../kit/shape";
import { column, dome, figure } from "../venice/parts";
import { yacht } from "./yachts";

const CASINO: V3 = [10_307, 48, -6572];
/** From the middle of the front: along it to the north-east, and into the building. */
const at = (u: number, v: number): P2 => [u * 0.72 + v * 0.69, -u * 0.69 + v * 0.72];
const quad = (u0: number, u1: number, v0: number, v1: number): P2[] => [
  at(u0, v0),
  at(u1, v0),
  at(u1, v1),
  at(u0, v1),
];

/** A belvedere tower of the casino: open arches under a tall copper cap. */
function turret(kit: Kit, u: number, v: number, foot: number, high: number, half = 3): void {
  const [x, z] = at(u, v);
  const shaft = quad(u - half, u + half, v - half, v + half);
  kit.both("limestone").walls(shaft, { from: foot, to: high, top: false });
  kit.near("black").walls(inset(shaft, -0.05), { from: high - 6, to: high - 1.6, top: false });
  for (const k of [-1, 0, 1])
    for (const [a, b] of [
      [k, -1],
      [k, 1],
      [-1, k],
      [1, k],
    ] as const) {
      const [px, pz] = at(u + a * (half + 0.05), v + b * (half + 0.05));
      kit.near("limestone").box([px, high - 3.8, pz], [0.9, 4.6, 0.9]);
    }
  kit.near("limestone").walls(inset(shaft, -0.8), { from: high - 1.6, to: high, bottom: true });
  kit
    .both("copper")
    .walls(inset(shaft, -0.3), { from: high, to: high + 3.4, into: inset(shaft, 0.9), top: false });
  kit
    .both("copper")
    .walls(inset(shaft, 0.9), { from: high + 3.4, to: high + 7, into: inset(shaft, 2.4) });
  kit.near("gold").lathe(
    [x, high + 6.8, z],
    [
      [0, 0.5],
      [0.9, 0.5],
      [1.3, 0.12],
      [4, 0.05],
    ],
    7,
  );
}

const casino: Model = {
  id: "monte-carlo",
  marks: [14],
  at: CASINO,
  far: 2600,
  build(kit) {
    const cream = "limestone";
    // The gaming halls along the gardens.
    const halls = here(CASINO, [
      [10_319, -6584],
      [10_381, -6666],
      [10_411, -6647],
      [10_357, -6557],
    ]);
    hipped(kit, halls, {
      from: -8,
      eaves: 14,
      rise: 5,
      deep: 9,
      wall: cream,
      roof: "copper",
      trim: "white",
    });
    windows(
      kit,
      halls,
      [
        { y: 1.4, w: 2.2, h: 5.4, bay: 6, pane: "warmWindow" },
        { y: 9, w: 1.4, h: 2.4, bay: 6, flat: true, pane: "glass" },
      ],
      { least: 20 },
    );
    // The front on the square: two towers, between them the clock, a glass canopy over the steps.
    const front = quad(-17, 17, 0, 26);
    house(kit, front, {
      from: -8,
      eaves: 17,
      wall: cream,
      roof: "copper",
      slopes: [
        [2.4, 4.6],
        [6, 6],
      ],
      trim: "white",
    });
    windows(
      kit,
      front,
      [
        { y: 1.2, w: 2.4, h: 5.6, bay: 5.4, pane: "warmWindow" },
        { y: 9.4, w: 1.8, h: 4.4, bay: 5.4, pane: "warmWindow" },
      ],
      { least: 20 },
    );
    turret(kit, -13, 3, 15, 27);
    turret(kit, 13, 3, 15, 27);
    for (const [stuff, r, out] of [
      ["white", 2.4, 0],
      ["black", 1.9, -0.3],
      ["white", 1.6, -0.4],
    ] as const) {
      const [x, z] = at(0, -0.4 + out);
      kit.near(stuff).facing(
        circle(0, 0, r, 16).map(([a, b]): V3 => {
          const [dx, dz] = at(a, 0);
          return [x + dx, 20.6 + b, z + dz];
        }),
        [-0.69, 0, -0.72],
      );
    }
    kit.both(cream).walls(quad(-3.4, 3.4, 0, 2.6), { from: 17, to: 24.4, top: false });
    kit.near("copper").walls(quad(-3.8, 3.8, -0.4, 3), {
      from: 24.4,
      to: 26.6,
      into: quad(-0.6, 0.6, 1, 1.6),
    });
    kit.near("steelDark").walls(quad(-8, 8, -7, 0), { from: 6.2, to: 6.6, bottom: true });
    for (const u of [-7.4, 7.4]) {
      const [x, z] = at(u, -6.6);
      kit.near("steelDark").box([x, 3.2, z], [0.3, 6.2, 0.3]);
    }
    // Garnier's opera towards the sea: a high hall under copper, two towers, statues, three tall windows.
    const opera = quad(-17, 15, 26, 62);
    house(kit, opera, {
      from: -14,
      eaves: 20,
      wall: cream,
      roof: "copper",
      slopes: [
        [3, 5.4],
        [9, 9.4],
      ],
      trim: "white",
    });
    windows(
      kit,
      opera,
      [
        { y: 1.5, w: 3.4, h: 11, bay: 7.6, pane: "warmWindow" },
        { y: 15, w: 1.5, h: 2.4, bay: 7.6, flat: true, pane: "glass" },
      ],
      { least: 20 },
    );
    turret(kit, -14, 59, 18, 34, 3.4);
    turret(kit, 12, 59, 18, 34, 3.4);
    const [dx, dz] = at(-1, 42);
    dome(kit, [dx, 28, dz], {
      r: 7.5,
      drum: 1.6,
      rise: 5.6,
      lantern: 4,
      wall: "white",
      roof: "copper",
      ribs: 12,
    });
    for (const u of [-9, -1, 7]) {
      const [x, z] = at(u, 62);
      figure(kit.near("bronze"), [x, 20.4, z], 3);
    }
    // Its terrace over the sea.
    const terrace = quad(-34, 32, 62, 82);
    kit.both("limestone").walls(terrace, { from: -30, to: -1 });
    balustrade(
      kit,
      [at(-34, 62), at(-34, 82), at(32, 82), at(32, 62)].map(([x, z]): V3 => [x, -1, z]),
      "white",
    );
    // Lawn, basin and palms before the front.
    const [gx, gz] = at(4, -26);
    kit.near("limestone").lathe(
      [gx, 0, gz],
      [
        [0, 9],
        [0.9, 9],
        [0.9, 8.4],
      ],
      24,
    );
    kit.near("water").flat(circle(gx, gz, 8.4, 24), 0.8);
    for (const u of [-28, -20, 30, 40, 52, 64, 78]) {
      const [x, z] = at(u, u < 20 ? -9 : -16);
      palm(kit, [x, 0, z], 9);
    }
    kit.solid([...at3(0, 4)], [...at3(0, 58)], 32, 36);
    kit.solid([...at3(24, 24)], [...at3(100, 12)], 34, 20);
  },
};
const at3 = (u: number, v: number): V3 => {
  const [x, z] = at(u, v);
  return [x, -8, z];
};

/** A palm: a thin trunk and a star of hanging leaves. */
export function palm(kit: Kit, [x, y, z]: V3, high: number): void {
  kit.near("planks").lathe(
    [x, y - 1, z],
    [
      [0, 0.34],
      [high + 1, 0.2],
    ],
    5,
  );
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + high;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const p = (r: number, h: number, w: number): V3 => [
      x + c * r - s * w,
      y + high + h,
      z + s * r + c * w,
    ];
    kit.near("foliageOlive").facing([p(0, 0, 0), p(1.6, 0.9, 0.5), p(1.6, 0.9, -0.5)], [0, 1, 0]);
    kit
      .near("foliageOlive")
      .facing([p(1.6, 0.9, 0.5), p(1.6, 0.9, -0.5), p(3.4, -0.8, 0)], [c, 1, s]);
  }
}

const HARBOUR: V3 = [10_180, 0, -6150];
/** In the harbour, from map metres. */
const h = (x: number, z: number): P2 => [x - HARBOUR[0], z - HARBOUR[2]];
const harbour: Model = {
  id: "port-hercule",
  at: HARBOUR,
  far: 2400,
  build(kit) {
    const mole = (a: P2, b: P2, wide: number, high: number): void => {
      const [p, q] = [h(...a), h(...b)];
      kit
        .both("concrete")
        .bar([p[0], high / 2 - 1.5, p[1]], [q[0], high / 2 - 1.5, q[1]], wide, high + 3, true);
      kit.solid([p[0], 0, p[1]], [q[0], 0, q[1]], wide, high);
    };
    // The floating breakwater from the rock's foot, and the short one from the other side.
    mole([10_410, -6030], [10_600, -6285], 28, 5);
    mole([10_440, -6350], [10_428, -6285], 16, 4);
    const head = h(10_600, -6285);
    round(kit, {
      x: head[0],
      z: head[1],
      r: 3.2,
      from: 0,
      to: 15,
      wall: "white",
      roof: 3,
      cover: "steelRed",
      sides: 12,
    });
    const tip = h(10_428, -6285);
    round(kit, {
      x: tip[0],
      z: tip[1],
      r: 2,
      from: 0,
      to: 10,
      wall: "white",
      roof: 2.4,
      cover: "steelGreen",
      sides: 10,
    });
    // Jetties with yachts side by side, stern to the quay.
    let k = 0;
    for (const x of [9930, 10_010, 10_090, 10_170]) {
      const [a, b] = [h(x, -6262), h(x, -6120)];
      kit.both("concrete").bar([a[0], 0.5, a[1]], [b[0], 0.5, b[1]], 4.5, 1.6, true);
      for (let z = -6250; z < -6124; z += 11)
        for (const side of [-1, 1]) {
          k++;
          const long = 16 + ((k * 7) % 9);
          const [px, pz] = h(x + side * (3.4 + long / 2), z);
          yacht(kit, [px, 0, pz], side > 0 ? 0 : Math.PI, long, k % 4 === 0);
        }
    }
    // The great ones lie at the outer quays.
    for (const [x, z, long, yaw] of [
      [10_262, -6236, 62, 1.57],
      [10_286, -6230, 74, 1.57],
      [10_312, -6238, 56, 1.57],
      [10_336, -6232, 68, 1.57],
      [10_362, -6240, 50, 1.57],
      [10_240, -5990, 78, 0.12],
      [10_330, -6040, 96, 0.8],
      [10_130, -5992, 48, 0.05],
    ] as const) {
      const [px, pz] = h(x, z);
      yacht(kit, [px, 0, pz], yaw, long, false);
    }
  },
};

/** The edge of the Rock from the west round to the museum. */
const ROCK: readonly Station[] = [
  { wall: [9622, -5672], foot: 6, lip: 40, back: [9660, -5700] },
  { wall: [9668, -5622], foot: 6, lip: 44, back: [9705, -5665] },
  { wall: [9735, -5572], foot: 5, lip: 49, back: [9765, -5635] },
  { wall: [9812, -5530], foot: 4, lip: 53, back: [9826, -5600] },
  { wall: [9900, -5506], foot: 3, lip: 57, back: [9900, -5580] },
  { wall: [9985, -5524], foot: 3, lip: 52, back: [9970, -5595] },
  { wall: [10_050, -5566], foot: 3, lip: 42, back: [10_022, -5625] },
];
const PALACE: V3 = [9680, 50, -5695];
const o = (points: readonly P2[]): P2[] => here(PALACE, points);
const palace: Model = {
  id: "prince-palace",
  marks: [1],
  at: PALACE,
  far: 2400,
  build(kit) {
    const front = o([
      [9680, -5658],
      [9733, -5700],
      [9720, -5716],
      [9668, -5676],
    ]);
    const blocks: readonly (readonly [P2[], number, "ligCream" | "ligRose" | "castleStone"])[] = [
      [front, 14, "ligCream"],
      [
        o([
          [9613, -5706],
          [9666, -5664],
          [9674, -5677],
          [9624, -5717],
        ]),
        14.5,
        "ligCream",
      ],
      [
        o([
          [9623, -5734],
          [9668, -5752],
          [9672, -5739],
          [9626, -5718],
        ]),
        13,
        "ligRose",
      ],
      [
        o([
          [9665, -5739],
          [9716, -5721],
          [9711, -5709],
          [9662, -5727],
        ]),
        13,
        "ligCream",
      ],
      [
        o([
          [9655, -5636],
          [9664, -5628],
          [9686, -5652],
          [9676, -5661],
        ]),
        11,
        "ligRose",
      ],
    ];
    for (const [body, eaves, wall] of blocks)
      palazzo(kit, body, { from: -14, floor: 1, eaves, wall, storey: 4.2, shutter: "white" });
    battlements(kit.near("ligCream"), inset(front, -0.7), 15, 1.1);
    // Gate and the clock over it.
    const [mx, mz] = [(front[0]![0] + front[1]![0]) / 2, (front[0]![1] + front[1]![1]) / 2];
    const [nx, nz] = [0.62, 0.78];
    kit
      .both("marble")
      .bar([mx - 0.2, 5, mz - 0.2], [mx + nx * 1.6, 5, mz + nz * 1.6], 8, 10.5, true);
    kit
      .near("black")
      .bar([mx + nx * 1.4, 2.6, mz + nz * 1.4], [mx + nx * 1.75, 2.6, mz + nz * 1.75], 3.6, 5.6);
    // The towers of the Genoese fortress of 1215 that the palace grew out of.
    for (const [x, z, half, high] of [
      [9689, -5672, 4.4, 24],
      [9726, -5706, 4, 21],
      [9666, -5668, 5, 27],
      [9622, -5712, 4.6, 23],
      [9660, -5742, 5, 25],
    ] as const) {
      const [cx, cz] = o([[x, z]])[0]!;
      const ring = rect(cx, cz, half * 2, half * 2).map(([a, b]): P2 => [
        cx + (a - cx) * 0.78 + (b - cz) * 0.62,
        cz - (a - cx) * 0.62 + (b - cz) * 0.78,
      ]);
      kit.both("castleStone").walls(ring, { from: -12, to: high });
      kit
        .near("castleStone")
        .walls(inset(ring, -0.6), { from: high - 1.4, to: high, bottom: true });
      battlements(kit.near("castleStone"), inset(ring, -0.6), high + 0.5, 1);
      windows(kit, ring, [{ y: high - 7, w: 1, h: 2, bay: 4, pane: "black" }], { least: 5 });
      kit.solid([cx, -12, cz], [cx, high, cz], half * 2, half * 2);
    }
    const [fx, fz] = o([[9666, -5668]])[0]!;
    kit.near("lineGrey").line(
      [
        [fx, 27, fz],
        [fx, 37, fz],
      ],
      0.1,
    );
    kit.near("red").box([fx + 2, 36, fz], [4, 1.4, 0.1]);
    kit.near("white").box([fx + 2, 34.6, fz], [4, 1.4, 0.1]);
    // The Rock itself: pale cliffs to the west and to the sea.
    cliff(kit, PALACE, {
      stations: ROCK,
      stuff: "rockPale",
      meadow: "foliageOlive",
      seed: 181,
      rough: 5,
    });
    // The bastion over the harbour, and the gardens to the west.
    kit.both("castleStone").walls(
      o([
        [9640, -5760],
        [9676, -5772],
        [9700, -5752],
        [9690, -5738],
        [9640, -5742],
      ]),
      { from: -34, to: -0.5 },
    );
    for (const [x, z, r] of [
      [9612, -5688, 5],
      [9622, -5676, 5],
      [9634, -5664, 6],
      [9646, -5650, 5],
      [9600, -5700, 4],
    ] as const)
      tree(kit, [x - PALACE[0], -4, z - PALACE[2]], r, 0.8);
    for (const x of [9608, 9618, 9630]) cypress(kit, [x - PALACE[0], -5, 44], 12);
  },
};

const CATHEDRAL: V3 = [9877, 58.5, -5596];
const cathedral: Model = {
  id: "monaco-cathedral",
  marks: [2],
  at: CATHEDRAL,
  far: 1800,
  build(kit) {
    // White stone from La Turbie. The front looks to the south, the choir to the north.
    const s = "marble";
    const nave = rect(0, -3, 11, 58);
    const aisles = rect(0, -3, 21, 54);
    const transept = rect(0, -13, 34, 12);
    for (const [body, eaves, rise, deep] of [
      [aisles, 9.5, 2.4, 5],
      [nave, 16, 3, 5],
      [transept, 16, 3, 5],
    ] as const)
      hipped(kit, body, { from: -8, eaves, rise, deep, wall: s, roof: "clayRoof", trim: s });
    windows(kit, aisles, [{ y: 3, w: 1.2, h: 3.6, bay: 5, pane: "glass" }], { least: 20 });
    windows(kit, nave, [{ y: 12, w: 1.1, h: 2.4, bay: 5, pane: "glass" }], { least: 20 });
    kit.both(s).walls(circle(0, -31, 6, 12), { from: -8, to: 12 });
    kit.both("clayRoof").lathe(
      [0, 12, -31],
      [
        [0, 6.5],
        [3, 0.2],
      ],
      12,
    );
    // Crossing tower.
    const lantern = rect(0, -13, 11, 11);
    kit.both(s).walls(lantern, { from: 14, to: 25, top: false });
    windows(kit, lantern, [{ y: 19, w: 1.2, h: 3.4, bay: 2.6, pane: "black" }], { least: 5 });
    kit.near(s).walls(inset(lantern, -0.6), { from: 24.3, to: 25.2, bottom: true });
    kit
      .both("clayRoof")
      .walls(inset(lantern, -0.5), { from: 25.2, to: 29.4, into: inset(lantern, 5.2) });
    // Front with three doors, a rose, two short towers.
    kit.both(s).walls(rect(0, 27, 21, 4), { from: -8, to: 17 });
    kit.both(s).facing(
      [
        [-6, 17, 29],
        [6, 17, 29],
        [0, 21.5, 29],
      ],
      [0, 0, 1],
    );
    for (const x of [-9.5, 9.5]) {
      const t = rect(x, 26, 6, 6);
      kit.both(s).walls(t, { from: -8, to: 25, top: false });
      windows(kit, t, [{ y: 19, w: 1.1, h: 3.4, bay: 2.4, pane: "black" }], { least: 4 });
      kit.near(s).walls(inset(t, -0.5), { from: 24.4, to: 25.2, bottom: true });
      kit.both(s).walls(inset(t, 0.2), { from: 25.2, to: 31, into: inset(t, 2.8) });
    }
    kit.near("glass").facing(
      circle(0, 0, 2.4, 14).map(([a, b]): V3 => [a, 12.6 + b, 29.15]),
      [0, 0, 1],
    );
    for (const x of [-5.4, 0, 5.4])
      kit.near("black").facing(
        arch(x, 0, 2.6, 3.6, 5, 4).map(([a, b]): V3 => [a, b, 29.15]),
        [0, 0, 1],
      );
    kit.near(s).walls(rect(0, 32, 26, 7), { from: -6, to: -0.2 });
    kit.solid([0, -5, -26], [0, -5, 26], 14, 26);
    kit.solid([0, 12, -13], [0, 28, -13], 11, 11);
  },
};

const MUSEUM: V3 = [10_106, 37, -5626];
// Along the cliff: u to the north-east, v out over the sea.
const p = (u: number, v: number): P2 => [u * 0.79 + v * 0.61, -u * 0.61 + v * 0.79];
const q = (u0: number, u1: number, v0: number, v1: number): P2[] => [
  p(u0, v0),
  p(u1, v0),
  p(u1, v1),
  p(u0, v1),
];
const museum: Model = {
  id: "oceanographic-museum",
  marks: [3],
  at: MUSEUM,
  far: 3000,
  build(kit) {
    const s = "limestone";
    // A foot of rough stone out of the sea, then two storeys of polished stone, 85 metres from the water to the roof.
    const foot = q(-51, 51, -9, 13);
    kit.both("dryStone").walls(q(-54, 54, -9, 19), { from: -45, to: -9, into: foot, top: false });
    kit.both(s).walls(foot, { from: -9, to: 25, top: false });
    kit
      .both("dryStone")
      .walls(q(-15, 15, 10, 25), { from: -45, to: -9, into: q(-13, 13, 10, 20), top: false });
    const middle = q(-13, 13, -14, 20);
    kit.both(s).walls(middle, { from: -9, to: 34, top: false });
    for (const [ring, y] of [
      [foot, 25],
      [middle, 34],
    ] as const) {
      kit.both(s).walls(inset(ring, -1), { from: y - 1.6, to: y + 0.6, bottom: true });
      balustrade(
        kit,
        [...inset(ring, -0.8), inset(ring, -0.8)[0]!].map(([x, z]): V3 => [x, y + 0.5, z]),
        "limestone",
      );
    }
    // Great arches in the wings, a loggia of columns in the middle.
    windows(
      kit,
      foot,
      [
        { y: -6, w: 2.4, h: 5.6, bay: 8, pane: "black" },
        { y: 3, w: 3.6, h: 9, bay: 8, pane: "glass" },
        { y: 16, w: 3.6, h: 6.4, bay: 8, pane: "glass" },
      ],
      { least: 30 },
    );
    for (const v of [-14.1, 20.1]) {
      const out = v > 0 ? 1 : -1;
      for (let i = 0; i < 6; i++) {
        const [x, z] = p(-10 + i * 4, v + out * 1.1);
        column(kit.near(s), [x, 5, z], 17, 0.95, 10);
        const [fx, fz] = p(-10 + i * 4, v + out * 0.1);
        kit.near("glass").bar([fx, 13, fz], [fx + p(2, 0)[0], 13, fz + p(2, 0)[1]], 0.5, 14);
      }
      const [ax, az] = p(-13, v + out);
      const [bx, bz] = p(13, v + out);
      kit.both(s).bar([ax, 23.4, az], [bx, 23.4, bz], 3, 2.6, true);
      kit.both(s).bar([ax, 3.8, az], [bx, 3.8, bz], 3.4, 2.4, true);
      for (const u of [-12, -4, 4, 12]) {
        const [x, z] = p(u, v + out * 0.6);
        figure(kit.near(s), [x, 34.6, z], 3.4);
      }
    }
    kit.solid([...p3(p(-50, 2), -40)], [...p3(p(50, 2), -40)], 24, 66);
    kit.solid([...p3(p(0, -13), 20)], [...p3(p(0, 19), 20)], 26, 16);
  },
};
const p3 = ([x, z]: P2, y: number): V3 => [x, y, z];

const ODEON: V3 = [10_482, 94, -7545];
/** How it narrows, 0..1 of its height. */
const width = (t: number): number => 1 - 0.3 * t ** 2.4;
const odeon: Model = {
  id: "tour-odeon",
  marks: [13],
  at: ODEON,
  far: 6000,
  build(kit) {
    // Two shells of glass back to back, one a little higher, 170 metres.
    const shell = (side: 1 | -1, high: number): void => {
      const line = (k: number): P2[] => {
        const outer = Array.from({ length: 9 }, (_, i): P2 => {
          const t = i / 8 - 0.5;
          return [t * 44 * k, side * (4 + 13 * k * Math.cos(t * 2.5))];
        });
        return [...outer, [22 * k, side * 1.2], [-22 * k, side * 1.2]];
      };
      const n = 14;
      for (let i = 0; i < n; i++) {
        const [a, b] = [i / n, (i + 1) / n];
        kit.near("glass").walls(line(width(a)), {
          from: a * high,
          to: b * high,
          into: line(width(b)),
          top: i === n - 1,
        });
      }
      kit.far("glassBlue").walls(line(1), { from: -20, to: high, into: line(0.72) });
      for (let y = 0; y < high; y += 3.5)
        kit
          .near("white")
          .walls(inset(line(width(y / high)), -0.35), { from: y, to: y + 0.7, top: false });
      kit.near("concrete").walls(line(1.08), { from: -20, to: 0.6 });
    };
    shell(1, 170);
    shell(-1, 158);
    kit.solid([0, -10, 0], [0, 168, 0], 38, 30);
  },
};

export const MONACO: readonly Model[] = [casino, harbour, palace, cathedral, museum, odeon];
