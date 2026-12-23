/** The vault: a round door too heavy to shut, a wall of little drawers and one rug nobody may explain. */
import type { MaterialId } from "@vektor/engine";
import type { Mesher, V3 } from "@vektor/shell";
import { piece } from "../furnish";
import type { RoomKit } from "../kit";
import { downlight, shine } from "../lamps";
import { random } from "../outside";
import { type Design, solid } from "./design";

const [X0, X1, Z0, Z1, TOP] = [9.3, 20, -22.2, -12.3, 3.7];
/** Depth of the walls of boxes. */
const DEEP = 0.3;
/** The doorway from the operator room. */
const DOOR = 16;
/** Middle of the round door, which stands open beside the doorway, and its radius. */
const SAFE: V3 = [18.35, 1.25, -12.62];
const R = 1.2;
/** Heights of the rows of boxes. */
const ROWS = [0.34, 0.34, 0.26, 0.26, 0.26, 0.26, 0.26, 0.26] as const;
const PLINTH = 0.2;
const CROWN = PLINTH + ROWS.reduce<number>((a, b) => a + b, 0);

/** A wall of safe deposit boxes; `at` on the floor at its left end on the real wall, `yaw` as for `piece`. */
function boxes(r: RoomKit, at: V3, yaw: number, length: number, seed: number): void {
  const f = piece(r, at, yaw);
  const { darkSteel, steel, brass, chrome, screen, marbleDark, paper } = r.m;
  const rand = random(seed);
  f.box(
    darkSteel,
    [length / 2, CROWN / 2, DEEP / 2 - 0.02],
    [length / 2, CROWN / 2, DEEP / 2 - 0.02],
    0,
  );
  f.box(marbleDark, [length / 2, PLINTH / 2, DEEP - 0.012], [length / 2, PLINTH / 2, 0.012], 0.004);
  f.box(
    brass,
    [length / 2, CROWN + 0.035, DEEP / 2 + 0.01],
    [length / 2, 0.035, DEEP / 2 + 0.01],
    0.012,
  );
  f.box(
    darkSteel,
    [length / 2, CROWN + 0.11, DEEP / 2 - 0.02],
    [length / 2, 0.04, DEEP / 2 - 0.02],
    0.008,
  );
  const cols = Math.max(1, Math.round(length / 0.45));
  const w = length / cols;
  let y = PLINTH;
  for (const h of ROWS) {
    for (let i = 0; i < cols; i++) {
      const u = (i + 0.5) * w;
      const [hw, hh] = [w / 2 - 0.009, h / 2 - 0.009];
      const open = y > 0.5 && y < 1.6 && rand() < 0.035;
      if (open) {
        // Dark inside, the door swung out, sometimes the drawer left half out.
        f.box(screen, [u, y + h / 2, DEEP - 0.018], [hw, hh, 0.002], 0, 0, false);
        const turn = -1.35 - rand() * 0.4;
        f.box(
          steel,
          [u - hw + Math.cos(turn) * hw, y + h / 2, DEEP - 0.005 - Math.sin(turn) * hw],
          [hw, hh, 0.008],
          0.004,
          turn,
        );
        if (rand() < 0.5) {
          f.box(darkSteel, [u + 0.02, y + h * 0.3, DEEP + 0.05], [hw * 0.75, 0.035, 0.09], 0.006);
          f.box(
            paper,
            [u + 0.03, y + h * 0.3 + 0.037, DEEP + 0.07],
            [0.06, 0.002, 0.045],
            0,
            0.3,
            false,
          );
        }
        continue;
      }
      f.box(rand() < 0.12 ? brass : steel, [u, y + h / 2, DEEP - 0.012], [hw, hh, 0.012], 0.006);
      f.box(brass, [u, y + h / 2 - 0.02, DEEP + 0.003], [0.11, 0.034, 0.003], 0, 0, false);
      for (const s of [-1, 1])
        f.box(
          chrome,
          [u + s * 0.07, y + h / 2 - 0.02, DEEP + 0.01],
          [0.022, 0.022, 0.004],
          0,
          0,
          false,
        );
      f.box(paper, [u, y + h / 2 + hh * 0.55, DEEP + 0.002], [0.045, 0.017, 0.002], 0, 0, false);
    }
    y += h;
  }
}

/** Rings of `profile` (distance towards who looks, radius) around a level axis that points along `yaw`. */
function turned(
  m: Mesher,
  at: V3,
  yaw: number,
  profile: readonly (readonly [number, number])[],
  segments = 40,
  from = 0,
  sweep = Math.PI * 2,
): void {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const closed = sweep === Math.PI * 2;
  const n = closed ? segments : segments + 1;
  m.grid(
    profile.map(([out, radius]) =>
      Array.from({ length: n }, (_, k): V3 => {
        const a = from + (k / segments) * sweep;
        const [u, v] = [Math.cos(a) * radius, Math.sin(a) * radius];
        return [at[0] + c * u + s * out, at[1] + v, at[2] - s * u + c * out];
      }),
    ),
    closed,
  );
}

/** The stepped steel arch around the grille, on the inside of the wall. */
function portal(r: RoomKit): void {
  const at: V3 = [DOOR, 1.2, Z1];
  const a = -0.92;
  const sweep = Math.PI - 2 * a;
  const ring = (material: MaterialId, profile: readonly (readonly [number, number])[]): void =>
    turned(r.mesh(material), at, Math.PI, profile, 40, a, sweep);
  ring(r.m.darkSteel, [
    [0, 1.7],
    [0.05, 1.69],
    [0.06, 1.58],
    [0.1, 1.56],
    [0.11, 1.45],
    [0.08, 1.42],
    [0, 1.42],
  ]);
  ring(r.m.brass, [
    [0.1, 1.53],
    [0.122, 1.52],
    [0.122, 1.49],
    [0.1, 1.48],
  ]);
  for (let i = 0; i <= 12; i++) {
    const t = a + (i / 12) * sweep;
    turned(
      r.mesh(r.m.chrome),
      [DOOR - Math.cos(t) * 1.63, 1.2 + Math.sin(t) * 1.63, Z1],
      Math.PI,
      [
        [0.05, 0.028],
        [0.075, 0.02],
        [0.08, 0.001],
      ],
      8,
    );
  }
}

/** The door itself: 2.4 m of steel, stepped, bolted, with a wheel. */
function safeDoor(r: RoomKit): void {
  const { steel, darkSteel, chrome, brass, paintBlack } = r.m;
  const [x, y, z] = SAFE;
  // Local frame: out is towards the room (-Z), u towards -X.
  const yaw = Math.PI;
  turned(r.mesh(steel), SAFE, yaw, [
    [-0.175, 0.001],
    [-0.175, 1.08],
    [-0.13, 1.1],
    [-0.12, R - 0.03],
    [-0.08, R],
    [0.05, R],
    [0.07, R - 0.03],
    [0.075, 1.09],
    [0.11, 1.07],
    [0.115, 0.97],
    [0.09, 0.95],
  ]);
  turned(r.mesh(darkSteel), SAFE, yaw, [
    [0.09, 0.95],
    [0.135, 0.92],
    [0.14, 0.001],
  ]);
  for (const [out, radius] of [
    [0.14, 0.86],
    [0.14, 0.46],
  ] as const)
    turned(r.mesh(brass), SAFE, yaw, [
      [out, radius + 0.028],
      [out + 0.018, radius + 0.018],
      [out + 0.018, radius - 0.008],
      [out, radius - 0.018],
    ]);
  const f = piece(r, SAFE, yaw);
  // Bolts that are out, round the edge.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.13;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    f.pipe(
      chrome,
      [
        [c * (R - 0.05), s * (R - 0.05), -0.02],
        [c * (R + 0.04), s * (R + 0.04), -0.02],
      ],
      0.04,
      12,
    );
    turned(
      r.mesh(chrome),
      f.p(c * 1.02, s * 1.02, 0),
      yaw,
      [
        [0.1, 0.045],
        [0.14, 0.035],
        [0.152, 0.001],
      ],
      10,
    );
  }
  // Seven-spoked would be somebody's logo: five.
  turned(
    r.mesh(brass),
    SAFE,
    yaw,
    [
      [0.14, 0.13],
      [0.22, 0.1],
      [0.24, 0.05],
      [0.245, 0.001],
    ],
    24,
  );
  turned(r.mesh(brass), SAFE, yaw, [
    [0.2, 0.33],
    [0.195, 0.355],
    [0.215, 0.375],
    [0.235, 0.355],
    [0.23, 0.33],
    [0.2, 0.33],
  ]);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 1.75;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    f.pipe(
      chrome,
      [
        [c * 0.08, s * 0.08, 0.215],
        [c * 0.35, s * 0.35, 0.215],
      ],
      0.022,
      10,
    );
    f.pipe(
      brass,
      [
        [c * 0.37, s * 0.37, 0.215],
        [c * 0.47, s * 0.47, 0.215],
      ],
      0.027,
      10,
    );
    turned(
      r.mesh(brass),
      f.p(c * 0.49, s * 0.49, 0),
      yaw,
      [
        [0.185, 0.001],
        [0.19, 0.035],
        [0.24, 0.035],
        [0.245, 0.001],
      ],
      10,
    );
  }
  // Two combination dials and the maker's blank plate.
  for (const v of [-0.66, 0.66]) {
    turned(
      r.mesh(chrome),
      f.p(0, v, 0),
      yaw,
      [
        [0.14, 0.11],
        [0.165, 0.1],
        [0.17, 0.055],
        [0.2, 0.045],
        [0.205, 0.001],
      ],
      24,
    );
    f.box(paintBlack, [0, v + 0.085, 0.171], [0.004, 0.012, 0.002], 0, 0, false);
  }
  f.box(brass, [-0.66, 0, 0.145], [0.1, 0.06, 0.006], 0.004);
  // The hinge: a column on the doorway side with two arms.
  const hinge = x - R - 0.02;
  r.mesh(darkSteel).pipe(
    [
      [hinge, 0, z + 0.2],
      [hinge, 2.35, z + 0.2],
    ],
    0.075,
    16,
  );
  for (const h of [0.45, 2.05]) {
    r.slab(darkSteel, [hinge - 0.09, h - 0.09, z + 0.16], [hinge + 0.55, h + 0.09, z + 0.32], 0.02);
    r.slab(
      brass,
      [hinge - 0.095, h - 0.035, z + 0.105],
      [hinge + 0.095, h + 0.035, z + 0.295],
      0.015,
    );
  }
  // It has been open so long that it rests on a wedge.
  r.slab(r.m.oak, [x - 0.14, 0, z - 0.11], [x + 0.14, y - R, z + 0.11], 0.008);
}

/** The viewing table, the banker's lamp, the lectern. */
function furniture(r: RoomKit): void {
  const { marble, marbleDark, brass, walnut, leather, glassGreen } = r.m;
  const t = piece(r, [12.6, 0, -15.6], 0);
  t.box(marble, [0, 0.875, 0], [0.8, 0.025, 0.42], 0.008);
  t.box(marbleDark, [0, 0.83, 0], [0.72, 0.02, 0.35], 0.004);
  for (const u of [-0.55, 0.55]) {
    t.box(marbleDark, [u, 0.43, 0], [0.09, 0.38, 0.26], 0.012);
    t.box(brass, [u, 0.03, 0], [0.12, 0.03, 0.3], 0.008);
  }
  t.box(leather, [0.1, 0.902, 0.02], [0.3, 0.002, 0.24], 0, -0.04);
  // The lamp.
  const lamp = t.p(-0.55, 0.9, -0.14);
  r.mesh(brass).lathe(
    [
      [0, 0.001],
      [0, 0.085],
      [0.018, 0.08],
      [0.03, 0.02],
      [0.31, 0.012],
      [0.33, 0.001],
    ],
    20,
    lamp,
    "y",
  );
  const shade = r.glow([0.08, 0.65, 0.22], [0.02, 0.1, 0.05]);
  shade.box([lamp[0], lamp[1] + 0.345, lamp[2]], [0.15, 0.035, 0.062], 0.03);
  r.mesh(glassGreen, false).box([lamp[0], lamp[1] + 0.36, lamp[2]], [0.158, 0.032, 0.07], 0.028);
  r.glow([8, 6, 3.4]).box([lamp[0], lamp[1] + 0.307, lamp[2]], [0.12, 0.004, 0.035]);
  r.mesh(brass, false).pipe(
    [
      [lamp[0] + 0.07, lamp[1] + 0.34, lamp[2] + 0.07],
      [lamp[0] + 0.07, lamp[1] + 0.2, lamp[2] + 0.07],
    ],
    0.002,
    5,
  );
  shine(r, [lamp[0], lamp[1] + 0.29, lamp[2]], {
    tint: [1, 0.72, 0.4],
    strength: 0.12,
    range: 2.5,
    outer: 1.3,
  });

  const l = piece(r, [13.9, 0, -13.9], Math.PI);
  l.box(walnut, [0, 0.025, 0], [0.24, 0.025, 0.2], 0.01);
  l.box(walnut, [0, 0.54, 0], [0.07, 0.49, 0.06], 0.014);
  l.box(walnut, [0, 1.05, 0], [0.27, 0.028, 0.2], 0.01);
  l.box(brass, [0, 1.085, 0.195], [0.26, 0.012, 0.006], 0.003);
}

/** Posts and a red velvet rope in front of the door, which is not going anywhere. */
function rope(r: RoomKit): void {
  const { brass, fabricRed } = r.m;
  const posts = [16.95, 17.97, 19] as const;
  for (const x of posts)
    r.mesh(brass).lathe(
      [
        [0, 0.001],
        [0, 0.15],
        [0.025, 0.14],
        [0.05, 0.025],
        [0.9, 0.022],
        [0.91, 0.04],
        [0.95, 0.04],
        [0.99, 0.001],
      ],
      16,
      [x, 0, -14.5],
      "y",
    );
  for (let i = 1; i < posts.length; i++) {
    const [a, b] = [posts[i - 1]!, posts[i]!];
    r.mesh(fabricRed).pipe(
      Array.from({ length: 9 }, (_, k): V3 => {
        const t = k / 8;
        return [a + (b - a) * t, 0.89 - Math.sin(t * Math.PI) * 0.17, -14.5];
      }),
      0.028,
      10,
    );
  }
}

/** Thick pile, a gold border, two medallions and fringes: more than the accounts allow. */
function rug(r: RoomKit): void {
  const { carpetRed, carpetBlue, carpetCream, brass } = r.m;
  const [x, z, w, d] = [13.3, -16.4, 2.4, 1.75];
  const layer = (m: MaterialId, hw: number, hd: number, y: number): void =>
    r.slab(m, [x - hw, 0.001, z - hd], [x + hw, y, z + hd], 0, false);
  layer(carpetRed, w, d, 0.014);
  layer(brass, w - 0.12, d - 0.12, 0.017);
  layer(carpetBlue, w - 0.135, d - 0.135, 0.02);
  layer(carpetCream, w - 0.36, d - 0.36, 0.023);
  layer(carpetRed, w - 0.39, d - 0.39, 0.026);
  // Medallions: a diamond in a diamond, one large and two small.
  for (const s of [-1, 0, 1])
    [carpetCream, carpetBlue, carpetRed, brass].forEach((m, i) => {
      const half = (s ? 0.3 : 0.62) * (1 - i * 0.26);
      r.mesh(m, false).box(
        [x + s * 1.4, 0.027 + i * 0.001, z],
        [half, 0.001, half],
        0,
        Math.PI / 4,
      );
    });
  for (let k = -d + 0.03; k < d; k += 0.07)
    for (const s of [-1, 1]) {
      const a = x + s * (w + 0.05);
      r.slab(carpetCream, [a - 0.05, 0.001, z + k], [a + 0.05, 0.006, z + k + 0.025], 0, false);
    }
}

/** Steel beams with a brass lip, a lamp in the middle of every field. */
function ceiling(r: RoomKit): void {
  const { darkSteel, brass } = r.m;
  const xs = [X0, X0 + 3.57, X0 + 7.13, X1];
  const zs = [Z0, Z0 + 3.3, Z0 + 6.6, Z1];
  const beam = (min: V3, max: V3): void => {
    r.slab(darkSteel, min, max, 0.012);
  };
  for (const [i, x] of xs.entries()) {
    const h = i === 0 || i === 3 ? 0.16 : 0.09;
    const c = i === 0 ? x + h : i === 3 ? x - h : x;
    beam([c - h, TOP - 0.16, Z0], [c + h, TOP - 0.002, Z1]);
    for (const s of [-1, 1])
      if (c + s * h > X0 && c + s * h < X1)
        r.slab(
          brass,
          [c + s * h - 0.012, TOP - 0.168, Z0],
          [c + s * h + 0.012, TOP - 0.14, Z1],
          0.004,
          false,
        );
  }
  for (const [i, z] of zs.entries()) {
    const h = i === 0 || i === 3 ? 0.16 : 0.09;
    const c = i === 0 ? z + h : i === 3 ? z - h : z;
    beam([X0, TOP - 0.155, c - h], [X1, TOP - 0.004, c + h]);
  }
  for (let i = 0; i < 3; i++)
    for (let k = 0; k < 3; k++)
      downlight(r, [(xs[i]! + xs[i + 1]!) / 2, TOP, (zs[k]! + zs[k + 1]!) / 2], {
        tint: [1, 0.78, 0.55],
        strength: 0.8,
        range: 6.5,
      });
}

export const vault: Design = {
  solids: [
    solid(X0, 0, Z0, X0 + DEEP, CROWN, -12.6),
    solid(X0, 0, Z0, 13.9, CROWN, Z0 + DEEP),
    solid(15.3, 0, Z0, X1, CROWN, Z0 + DEEP),
    solid(X1 - DEEP, 0, Z0, X1, CROWN, -13.4),
    solid(SAFE[0] - R - 0.1, 0, SAFE[2] - 0.23, SAFE[0] + R + 0.05, 2.5, Z1),
    solid(16.9, 0, -14.54, 19.05, 0.95, -14.46),
    solid(11.8, 0, -16.02, 13.4, 0.9, -15.18),
    solid(13.63, 0, -14.1, 14.17, 1.08, -13.7),
  ],
  build(r) {
    boxes(r, [X0, 0, -12.6], Math.PI / 2, -12.6 - Z0, 3);
    boxes(r, [X0 + DEEP, 0, Z0], 0, 13.9 - X0 - DEEP, 5);
    boxes(r, [15.3, 0, Z0], 0, X1 - DEEP - 15.3, 8);
    boxes(r, [X1, 0, Z0], -Math.PI / 2, -13.4 - Z0, 13);
    // Behind the terminal the boxes stop at a plain steel niche.
    r.slab(r.m.darkSteel, [13.9, 0, Z0], [15.3, CROWN + 0.07, Z0 + 0.04], 0.006);
    for (const x of [13.93, 15.27])
      r.slab(r.m.brass, [x - 0.02, 0, Z0 + 0.04], [x + 0.02, CROWN, Z0 + 0.07], 0.006);
    portal(r);
    safeDoor(r);
    furniture(r);
    rope(r);
    rug(r);
    ceiling(r);
    // A lamp that shows the door off.
    r.mesh(r.m.brass).pipe(
      [
        [18.35, TOP - 0.16, -14.2],
        [18.35, TOP - 0.3, -14.15],
      ],
      0.07,
      14,
    );
    r.glow([9, 6.5, 3.8]).box([18.35, TOP - 0.31, -14.145], [0.04, 0.004, 0.04], 0.002);
    shine(
      r,
      [18.35, TOP - 0.36, -14.1],
      { tint: [1, 0.82, 0.6], strength: 0.45, range: 5, outer: 0.65 },
      [0, -0.75, 0.66],
    );
  },
};
