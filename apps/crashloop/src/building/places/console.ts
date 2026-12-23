/** The Console Hall: the start-up's show room, desks at the window and dreams on the navy wall. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import {
  cableTray,
  duct,
  monitor,
  officeChair,
  piece,
  plant,
  sofa,
  sprinklers,
  table,
  vent,
} from "../furnish";
import type { RoomKit } from "../kit";
import { downlight, linear } from "../lamps";
import { random } from "../outside";
import { type Design, solid } from "./design";
import { loaf, loafSign, loafSolids } from "./loaf";

const BANKS = [13.4, 21.8];
const BOOTHS = [9.9, 11.3];

const solids = [
  ...BANKS.map((x) => solid(x, 0, 18.4, x + 4.8, 0.74, 20)),
  solid(28.9, 0, 4.6, 29.7, 0.74, 9.4),
  solid(28.9, 0, 13.8, 29.7, 0.74, 17),
  ...BOOTHS.map((x) => solid(x, 0, 2.3, x + 1.2, 2.3, 3.55)),
  solid(18.2, 0, 2.3, 22.4, 0.45, 4.6),
  solid(18.2, 0.45, 2.3, 22.4, 0.9, 3.4),
  solid(10.25, 0, 15, 11.55, 0.92, 16.4),
  solid(8.3, 0, 16.5, 9.2, 0.85, 18.5),
  solid(25.95, 0, 4.6, 27.85, 1.9, 5.8),
  ...loafSolids,
  solid(13.1, 0, 9.18, 15.1, 0.6, 9.62),
  solid(13.1, 0, 13.38, 15.1, 0.6, 13.82),
];

/** Two rows of three desks, back to back, with a felt screen between. */
function bank(r: RoomKit, x: number, seed: number): void {
  const rand = random(seed);
  for (let i = 0; i < 3; i++) {
    const u = x + 0.8 + i * 1.6;
    for (const s of [-1, 1]) {
      table(
        r,
        [u + (rand() - 0.5) * 0.008, 0, 19.2 + s * 0.4],
        0,
        [1.592, 0.74, 0.79],
        r.m.oak,
        r.m.paintWhite,
      );
      // The desk nearest to the walkway keeps its top free.
      if (s < 0 ? i === 0 : i === 2) continue;
      const at: V3 = [u + (rand() - 0.5) * 0.3, 1.08, 19.2 + s * 0.2];
      const yaw = (s < 0 ? Math.PI : 0) + (rand() - 0.5) * 0.25;
      monitor(r, at, yaw, 0.6, rand() < 0.6 ? [0.05, 0.12, 0.3] : null);
      const f = piece(r, [at[0], 0.74, at[2]], yaw);
      f.box(r.m.chrome, [0, 0.08, -0.04], [0.02, 0.08, 0.012]);
      f.box(r.m.chrome, [0, 0.006, -0.02], [0.11, 0.006, 0.09], 0.004);
    }
    // Some chairs went to another team and never came back.
    for (const s of [-1, 1])
      if ((i + seed + (s > 0 ? 1 : 0)) % 3 !== 0)
        officeChair(
          r,
          [u + (rand() - 0.5) * 0.4, 0, 19.2 + s * (1.22 + rand() * 0.15)],
          (s < 0 ? 0 : Math.PI) + (rand() - 0.5) * 1.3,
          rand() < 0.2 ? r.m.fabricOrange : r.m.fabricGrey,
        );
  }
  r.slab(r.m.fabricBlue, [x + 0.05, 0.76, 19.18], [x + 4.75, 1.12, 19.22], 0.012);
  cableTray(r, [x + 0.1, 0.56, 19.2], [x + 4.7, 0.56, 19.2], 0.71, seed, 0.2);
}

function eastDesks(r: RoomKit): void {
  const rand = random(5);
  for (const z of [5.4, 7, 8.6, 14.6, 16.2]) {
    table(r, [29.3, 0, z], -Math.PI / 2, [1.592, 0.74, 0.79], r.m.oak, r.m.paintWhite);
    if (z === 5.4 || z === 14.6) continue;
    monitor(r, [29.45, 1.08, z + 0.2], -Math.PI / 2 + (rand() - 0.5) * 0.3, 0.6, [0.04, 0.1, 0.25]);
    r.slab(r.m.chrome, [29.47, 0.74, z + 0.16], [29.55, 0.92, z + 0.24]);
  }
  for (const z of [7.2, 9, 14.8]) officeChair(r, [28.45, 0, z], Math.PI / 2 + (rand() - 0.5));
}

/** A booth of dark felt for calls that should not be heard. They all are. */
function booth(r: RoomKit, x: number): void {
  const { fabricGreen, oak, glass, paintBlack, steel, fabricOrange } = r.m;
  r.slab(fabricGreen, [x, 0.06, 2.31], [x + 1.2, 2.24, 2.39], 0.02);
  for (const [a, b] of [
    [x, x + 0.08],
    [x + 1.12, x + 1.2],
  ] as const)
    r.slab(fabricGreen, [a, 0.06, 2.39], [b, 2.24, 3.52], 0.02);
  r.slab(oak, [x - 0.01, 2.24, 2.3], [x + 1.21, 2.33, 3.56], 0.02);
  r.slab(paintBlack, [x, 0, 2.31], [x + 1.2, 0.06, 3.52]);
  r.slab(glass, [x + 0.12, 0.1, 3.5], [x + 1.08, 2.18, 3.51], 0.002, false);
  for (const u of [x + 0.08, x + 1.08])
    r.slab(paintBlack, [u, 0.06, 3.48], [u + 0.04, 2.24, 3.53], 0.005);
  r.slab(steel, [x + 0.96, 0.95, 3.53], [x + 0.99, 1.25, 3.56], 0.008);
  r.slab(oak, [x + 0.14, 1.02, 2.39], [x + 1.06, 1.06, 2.75], 0.006);
  r.slab(fabricOrange, [x + 0.4, 0.46, 2.6], [x + 0.8, 0.54, 3.0], 0.03);
  r.mesh(steel).pipe(
    [
      [x + 0.6, 0.06, 2.8],
      [x + 0.6, 0.47, 2.8],
    ],
    0.025,
    8,
  );
  r.glow([2.4, 1.9, 1.3]).box([x + 0.6, 2.23, 2.9], [0.3, 0.006, 0.05]);
}

/** Plywood steps with cushions, for all-hands about the runway. */
function podium(r: RoomKit): void {
  r.slab(r.m.oak, [18.2, 0, 2.3], [22.4, 0.45, 4.6], 0.012);
  r.slab(r.m.oak, [18.2, 0.452, 2.3], [22.4, 0.9, 3.4], 0.012);
  for (const [y, z] of [
    [0.445, 4.6],
    [0.895, 3.4],
  ] as const)
    r.slab(r.m.walnut, [18.21, y - 0.05, z - 0.002], [22.39, y - 0.04, z + 0.003], 0.001, false);
  const cushions: [number, number, number, number, MaterialId][] = [
    [18.8, 0.9, 2.95, 0.2, r.m.fabricOrange],
    [19.6, 0.9, 2.8, -0.15, r.m.fabricBlue],
    [21.5, 0.9, 2.9, 0.4, r.m.fabricGreen],
    [18.9, 0.45, 4.05, -0.3, r.m.fabricBlue],
    [21.8, 0.45, 4.1, 0.15, r.m.fabricRed],
  ];
  for (const [x, y, z, yaw, skin] of cushions)
    r.mesh(skin).box([x, y + 0.055, z], [0.27, 0.052, 0.27], 0.045, yaw);
}

const at = (x: number, y: number): V3 => [x, y, 2.335];

/** A heartbeat in neon that rises to a slice of toast. */
function neon(r: RoomKit): void {
  const line = r.glow([5, 0.9, 1.8]);
  const path: [number, number][] = [
    [12.8, 2.95],
    [15.2, 2.95],
    [15.45, 2.75],
    [15.75, 3.25],
    [16.05, 2.95],
    [19.55, 2.95],
    [19.55, 2.2],
    [20.65, 2.2],
    [20.65, 2.95],
    [20.76, 3.06],
    [20.74, 3.2],
    [20.56, 3.31],
    [20.32, 3.37],
    [20.1, 3.385],
    [19.88, 3.37],
    [19.64, 3.31],
    [19.46, 3.2],
    [19.44, 3.06],
    [19.55, 2.95],
  ];
  // It smiles.
  for (const x of [19.88, 20.32]) line.box([x, 2.82, 2.335], [0.035, 0.035, 0.012], 0.012);
  line.pipe([at(19.86, 2.62), at(19.98, 2.52), at(20.22, 2.52), at(20.34, 2.62)], 0.014, 6);
  line.pipe(
    path.map(([x, y]) => at(x, y)),
    0.014,
    6,
  );
  line.pipe(
    [at(20.65, 2.95), at(22.6, 2.95), at(22.8, 3.15), at(23, 2.95), at(28.6, 2.95)],
    0.014,
    6,
  );
  for (const [x, y] of path)
    r.slab(r.m.darkSteel, [x - 0.012, y - 0.012, 2.3], [x + 0.012, y + 0.012, 2.32]);
}

const ring = (u: number, radius: number): V3[] =>
  Array.from({ length: 25 }, (_, i): V3 => {
    const a = (i / 24) * Math.PI * 2;
    return [u + Math.cos(a) * radius, 1.55 + Math.sin(a) * radius, 0.1];
  });

/** Somebody cycles to work. Once did. */
function bike(r: RoomKit): void {
  const f = piece(r, [8.3, 0, 15.9], Math.PI / 2);
  for (const u of [-0.55, 0.55]) {
    f.pipe(r.m.rubber, ring(u, 0.33), 0.022, 6);
    f.pipe(r.m.chrome, ring(u, 0.3), 0.008, 5);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      const [c, s] = [Math.cos(a) * 0.3, Math.sin(a) * 0.3];
      f.pipe(
        r.m.chrome,
        [
          [u - c, 1.55 - s, 0.1],
          [u + c, 1.55 + s, 0.1],
        ],
        0.002,
        3,
      );
    }
  }
  const tube = (...path: V3[]): void => f.pipe(r.m.paintYellow, path, 0.016, 8);
  tube(
    [-0.55, 1.55, 0.13],
    [-0.06, 1.48, 0.13],
    [0.36, 1.92, 0.13],
    [-0.18, 1.9, 0.13],
    [-0.55, 1.55, 0.13],
  );
  tube([-0.22, 2, 0.13], [-0.06, 1.48, 0.13]);
  tube([0.34, 2.03, 0.13], [0.55, 1.55, 0.13]);
  f.pipe(
    r.m.plasticBlack,
    [
      [0.25, 2.04, 0.13],
      [0.34, 2.06, 0.13],
      [0.42, 1.99, 0.18],
    ],
    0.014,
  );
  f.box(r.m.leather, [-0.23, 2.02, 0.13], [0.09, 0.018, 0.045], 0.014);
  for (const u of [-0.3, 0.3]) {
    f.box(r.m.darkSteel, [u, 1.88, 0.06], [0.015, 0.015, 0.06]);
    f.box(r.m.oak, [u, 1.89, 0.004], [0.06, 0.09, 0.004]);
  }
}

/** Table football, still in mint condition: nobody has had time. */
function foosball(r: RoomKit): void {
  const f = piece(r, [10.9, 0, 15.7], Math.PI / 2);
  const { walnut, chrome, paintGreen, paintRed, paintBlue, plasticBlack, paintWhite } = r.m;
  for (const s of [-1, 1])
    for (const e of [-1, 1]) f.box(walnut, [s * 0.58, 0.35, e * 0.28], [0.045, 0.35, 0.045], 0.01);
  f.box(paintGreen, [0, 0.74, 0], [0.64, 0.015, 0.34]);
  f.box(paintWhite, [0, 0.756, 0], [0.005, 0.001, 0.34], 0);
  for (const s of [-1, 1]) {
    f.box(walnut, [0, 0.8, s * 0.36], [0.7, 0.12, 0.022], 0.008);
    f.box(walnut, [s * 0.68, 0.8, 0], [0.022, 0.12, 0.338], 0.008);
    f.box(plasticBlack, [s * 0.655, 0.8, 0], [0.002, 0.04, 0.09], 0);
  }
  for (let i = 0; i < 6; i++) {
    const u = -0.52 + i * 0.208;
    f.pipe(
      chrome,
      [
        [u, 0.87, -0.5],
        [u, 0.87, 0.5],
      ],
      0.008,
      6,
    );
    f.box(plasticBlack, [u, 0.87, i % 2 ? 0.55 : -0.55], [0.018, 0.018, 0.055], 0.012);
    for (const v of i % 5 === 0 ? [0] : [-0.19, 0, 0.19])
      f.box(i % 2 ? paintRed : paintBlue, [u, 0.83, v], [0.018, 0.055, 0.022], 0.008);
  }
}

/** A whiteboard on castors, wiped before the investors came. */
function whiteboard(r: RoomKit): void {
  const f = piece(r, [26.9, 0, 5.2], -0.35);
  const { chrome, rubber, plasticWhite, plasticGrey } = r.m;
  for (const u of [-0.82, 0.82]) {
    f.box(chrome, [u, 0.95, 0], [0.02, 0.88, 0.02]);
    f.box(chrome, [u, 0.09, 0], [0.025, 0.02, 0.3]);
    for (const out of [-0.26, 0.26]) f.box(rubber, [u, 0.035, out], [0.025, 0.035, 0.035], 0.02);
  }
  f.box(plasticWhite, [0, 1.35, 0], [0.8, 0.55, 0.012]);
  for (const y of [0.79, 1.91]) f.box(chrome, [0, y, 0], [0.8, 0.012, 0.018]);
  f.box(plasticGrey, [0, 0.79, 0.05], [0.5, 0.008, 0.035]);
}

/** Services under the dark ceiling, and felt against the echo of pitches. */
function ceiling(r: RoomKit): void {
  duct(
    r,
    [
      [8.5, 3.45, 5.2],
      [29.5, 3.45, 5.2],
    ],
    0.2,
    3.7,
  );
  duct(
    r,
    [
      [8.5, 3.48, 16.4],
      [29.5, 3.48, 16.4],
    ],
    0.16,
    3.7,
  );
  for (const x of [11, 17, 23]) {
    vent(r, [x, 3.7, 8]);
    vent(r, [x + 2, 3.7, 14.2]);
  }
  cableTray(r, [9, 3.42, 10.6], [29, 3.42, 10.6], 3.7, 7);
  cableTray(r, [9, 3.42, 21], [29, 3.42, 21], 3.7, 8);
  for (const z of [7, 15]) sprinklers(r, [8.4, 3.6, z], [29.6, 3.6, z]);
  const rand = random(3);
  for (const x of BANKS)
    for (let i = 0; i < 4; i++) {
      const z = 18.1 + i * 0.62;
      const u = x + 2.4 + (rand() - 0.5) * 0.7;
      r.slab(
        i % 2 ? r.m.fabricBlue : r.m.fabricGrey,
        [u - 1.9, 3.34, z - 0.025],
        [u + 1.9, 3.62, z + 0.025],
        0.01,
      );
      for (const s of [-1.6, 1.6])
        r.slab(
          r.m.steel,
          [u + s - 0.002, 3.62, z - 0.002],
          [u + s + 0.002, 3.7, z + 0.002],
          0,
          false,
        );
    }
}

export const consoleHall: Design = {
  solids,
  build(r) {
    for (const [i, x] of BANKS.entries()) bank(r, x, 20 + i);
    eastDesks(r);
    for (const x of BOOTHS) booth(r, x);
    podium(r);
    neon(r);
    loaf(r);
    loafSign(r);
    // A runner in front of the machines.
    r.slab(r.m.carpetBlue, [13.2, 0.001, 6], [23.2, 0.007, 7.4], 0.002, false);
    // Where people wait for a build: between the loaf and the machines.
    for (const [x, z] of [
      [14.1, 9.4],
      [14.1, 13.6],
    ] as const) {
      r.slab(r.m.walnut, [x - 1, 0.03, z - 0.22], [x + 1, 0.6, z + 0.22], 0.012);
      r.slab(r.m.soil, [x - 0.97, 0.6, z - 0.19], [x + 0.97, 0.612, z + 0.19], 0.002, false);
      for (const u of [-0.6, 0.6])
        plant(r, [x + u, 0.34, z], 1.05 + 0.1 * u, 60 + Math.round(z + u), r.m.soil);
    }
    bike(r);
    foosball(r);
    whiteboard(r);
    sofa(r, [8.75, 0, 17.5], Math.PI / 2, 2, r.m.fabricBlue);
    for (const [x, z, h, seed] of [
      [20.1, 19.3, 1.9, 2],
      [29.1, 3, 1.9, 3],
      [29.1, 21.4, 1.6, 4],
      [8.9, 21.3, 2.1, 5],
    ] as const)
      plant(r, [x, 0, z], h, seed);
    ceiling(r);
    const top = r.max[1];
    for (const x of [13.5, 19, 24.5])
      for (const z of [6.6, 10.8])
        linear(r, [x, 2.95, z], 2.4, top, true, { strength: 2.1, range: 9 });
    for (const x of BANKS)
      linear(r, [x + 2.4, 2.75, 19.2], 3.6, top, true, { strength: 0.8, range: 5 });
    for (const z of [7, 15.4])
      linear(r, [28.6, 2.75, z], 2.6, top, false, { strength: 0.7, range: 5 });
    downlight(r, [20.3, top, 3.9], { strength: 1.5 });
    downlight(r, [10, top, 18], { strength: 0.9 });
  },
};
