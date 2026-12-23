/** The data hall: contained aisles, trays, ducts, cooling along the back and one coffee table too many. */
import type { Rgb } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { cableTray, chair, duct, extinguisher, movable, piece, plant } from "../furnish";
import type { RoomKit } from "../kit";
import { Duty } from "../kit";
import { batten, shine } from "../lamps";
import { Quick } from "../mesher";
import { random } from "../outside";
import { type Design, type Part, solid } from "./design";

const BLUE: Rgb = [0.25, 0.55, 1];
const WARM: Rgb = [1, 0.66, 0.36];
/** Middles of the two contained aisles, and the faces of the racks at their ends. */
const AISLES = [-23.5, -18.5];
const [BACK, FRONT] = [-19.6, -7.9];
const CRACS = [-28.2, -25.4, -22.6, -19.8, -17, -14.2];
const TABLE: V3 = [-15.55, 0, -15.95];
const LADDER = -29.25;

function containment(r: RoomKit): void {
  const { darkSteel, glass, glassFrosted, chrome } = r.m;
  const blue = r.glow([0.5, 1.6, 5]);
  for (const [i, x] of AISLES.entries()) {
    for (const s of [-1, 1]) {
      // Roof rails on the rack fronts, a light line under each and one on the floor.
      r.slab(darkSteel, [x + s * 1.5 - 0.04, 2.5, BACK], [x + s * 1.5 + 0.04, 2.6, FRONT], 0.006);
      blue.box([x + s * 1.43, 2.515, (BACK + FRONT) / 2], [0.012, 0.008, (FRONT - BACK) / 2 - 0.1]);
      blue.box([x + s * 1.36, 0.006, (BACK + FRONT) / 2], [0.018, 0.003, (FRONT - BACK) / 2]);
    }
    for (let z = BACK; z < FRONT + 0.01; z += (FRONT - BACK) / 9) {
      r.slab(darkSteel, [x - 1.46, 2.56, z - 0.025], [x + 1.46, 2.61, z + 0.025]);
    }
    for (let k = 0; k < 9; k++) {
      const z = BACK + ((k + 0.5) * (FRONT - BACK)) / 9;
      // One roof panel is out, and one was replaced by what was there.
      if (i === 0 && k === 6) continue;
      r.mesh(k === 2 ? glassFrosted : glass, false).box(
        [x, 2.585, z],
        [1.44, 0.004, (FRONT - BACK) / 18 - 0.035],
      );
    }
    for (const z of [BACK - 0.03, FRONT + 0.03]) {
      for (const s of [-1, 1])
        r.slab(darkSteel, [x + s * 1.5 - 0.035, 0, z - 0.03], [x + s * 1.5 + 0.035, 2.6, z + 0.03]);
      r.slab(darkSteel, [x - 1.47, 2.42, z - 0.032], [x + 1.47, 2.62, z + 0.032], 0.008);
      r.glow([0.1, 1.6, 0.5]).box([x + 1.2, 2.52, z + 0.035], [0.05, 0.015, 0.002]);
    }
  }
  // Perforated doors: a frame and close slats, so that the light comes through.
  const leaf = (at: V3, yaw: number): void => {
    const f = piece(r, at, yaw);
    for (const u of [0.025, 1.375]) f.box(darkSteel, [u, 1.21, 0], [0.025, 1.19, 0.02], 0.004);
    for (const y of [0.05, 1.1, 2.37]) f.box(darkSteel, [0.7, y, 0], [0.655, 0.035, 0.018], 0.004);
    for (let u = 0.1; u < 1.32; u += 0.055)
      f.box(darkSteel, [u, 1.21, 0], [0.006, 1.14, 0.003], 0, 0, false);
    for (let y = 0.17; y < 2.3; y += 0.085)
      f.box(darkSteel, [0.7, y, 0], [0.65, 0.005, 0.004], 0, 0, false);
    for (const out of [-0.045, 0.045]) f.box(chrome, [1.29, 1.1, out], [0.012, 0.18, 0.012], 0.005);
  };
  const [a, b] = [AISLES[0]!, AISLES[1]!];
  leaf([a - 1.47, 0, FRONT + 0.03], 0);
  leaf([a + 1.47, 0, FRONT + 0.07], -1.42);
  leaf([b - 1.47, 0, BACK - 0.03], 0);
  leaf([b + 1.47, 0, BACK - 0.03], Math.PI);
  // Clear strips at the other ends, one of them hooked aside.
  const rand = random(7);
  for (const [x, z] of [
    [b, FRONT + 0.03],
    [a, BACK - 0.03],
  ] as const)
    for (let i = 0; i < 15; i++) {
      const u = x - 1.36 + i * 0.194;
      const aside = z === FRONT + 0.03 && i > 5 && i < 10;
      const lean = aside ? (i < 8 ? -0.55 : 0.55) : (rand() - 0.5) * 0.03;
      r.mesh(r.kit.shared(STRIP), false).grid([
        [
          [u - 0.11, 2.42, z + (i % 2) * 0.008],
          [u + 0.11, 2.42, z + (i % 2) * 0.008],
        ],
        [
          [u - 0.11 + lean, 0.06, z + rand() * 0.03],
          [u + 0.11 + lean, 0.06, z + rand() * 0.03],
        ],
      ]);
    }
}
const STRIP = {
  baseColor: [0.55, 0.75, 0.85] as Rgb,
  roughness: 0.06,
  opacity: 0.24,
};

/** Computer room air handlers: louvres above, two fans behind a slotted sheet below. */
function cooling(r: RoomKit): Part {
  const { paintWhite, paintGrey, paintBlack, plasticBlack, darkSteel, duct: zinc, chrome } = r.m;
  const fans: V3[] = [];
  for (const [n, x] of CRACS.entries()) {
    const f = piece(r, [x, 0, -22.2], 0);
    f.box(paintBlack, [0, 0.05, 0.47], [1.19, 0.05, 0.45]);
    f.box(paintBlack, [0, 1.2, 0.04], [1.18, 1.1, 0.03]);
    for (const s of [-1, 1]) f.box(paintWhite, [s * 1.165, 1.2, 0.5], [0.035, 1.1, 0.44], 0.012);
    f.box(paintWhite, [0, 2.33, 0.5], [1.2, 0.05, 0.45], 0.012);
    f.box(paintWhite, [0, 1.25, 0.9], [1.13, 0.09, 0.04], 0.008);
    f.box(paintWhite, [0, 0.14, 0.9], [1.13, 0.04, 0.04], 0.008);
    f.box(darkSteel, [0, 1.3, 0.55], [1.13, 0.03, 0.34]);
    for (let y = 1.4; y < 2.24; y += 0.07)
      f.box(paintGrey, [0, y, 0.9], [1.12, 0.014, 0.03], 0.006, 0, false);
    f.box(paintBlack, [0, 1.8, 0.62], [1.12, 0.45, 0.01]);
    for (const u of [-0.56, 0.56]) {
      fans.push([x + u, 0.69, -22.2 + 0.72]);
      const ring = Array.from({ length: 21 }, (_, k): V3 => {
        const a = (k / 20) * Math.PI * 2;
        return [u + Math.cos(a) * 0.48, 0.69 + Math.sin(a) * 0.48, 0.8];
      });
      f.pipe(darkSteel, ring, 0.022, 6);
    }
    for (let u = -1.08; u <= 1.09; u += 0.09)
      f.box(paintGrey, [u, 0.68, 0.925], [0.007, 0.49, 0.004], 0, 0, false);
    f.box(paintGrey, [0, 0.68, 0.928], [1.12, 0.012, 0.004]);
    // Controller, its little screen, a lamp that is not green on every unit.
    const u = n % 2 ? 0.75 : -0.75;
    f.box(plasticBlack, [u, 1.72, 0.945], [0.17, 0.12, 0.018], 0.008);
    r.glow([0.1, 0.55, 0.9]).box(f.p(u - 0.02, 1.74, 0.966), [0.11, 0.065, 0.001]);
    r.glow(n === 3 ? [5, 1.6, 0.05] : [0.2, 3, 0.7]).box(
      f.p(u + 0.135, 1.64, 0.966),
      [0.012, 0.012, 0.001],
    );
    f.box(chrome, [u > 0 ? -0.05 : 0.05, 1.8, 0.955], [0.012, 0.1, 0.012], 0.005);
    // The duct up into the ceiling.
    f.box(zinc, [0, 2.55, 0.45], [0.75, 0.17, 0.32], 0.02);
    f.pipe(
      zinc,
      [
        [0, 2.7, 0.45],
        [0, 7.7, 0.45],
      ],
      0.3,
      12,
    );
    for (let y = 3.3; y < 7.6; y += 1.3)
      f.pipe(
        zinc,
        [
          [0, y, 0.45],
          [0, y + 0.04, 0.45],
        ],
        0.315,
        12,
      );
  }
  const blades = new Quick();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const at = (radius: number, turn: number, z: number): V3 => [
      Math.cos(a + turn) * radius,
      Math.sin(a + turn) * radius,
      z,
    ];
    const rows = [
      [at(0.09, -0.3, -0.03), at(0.09, 0.3, 0.03)],
      [at(0.29, -0.1, -0.035), at(0.27, 0.55, 0.035)],
      [at(0.43, 0.05, -0.03), at(0.42, 0.52, 0.03)],
    ];
    blades.grid(rows);
    blades.grid(rows.map((row) => row.toReversed()));
  }
  blades.pipe(
    [
      [0, 0, -0.05],
      [0, 0, 0.06],
    ],
    0.1,
    14,
  );
  const fan = movable(r, [[blades, r.m.steel]], fans.length);
  fans.forEach((p, i) => fan.matrices.set(p, i * 16 + 12));
  return {
    update(_dt, time) {
      const { matrices } = fan;
      for (let i = 0; i < fans.length; i++) {
        const a = time * (i === 7 ? 0.7 : 4.5 + (i % 3) * 0.6) + i;
        const o = i * 16;
        matrices[o] = matrices[o + 5] = Math.cos(a);
        matrices[o + 1] = Math.sin(a);
        matrices[o + 4] = -matrices[o + 1]!;
      }
      fan.write();
    },
  };
}

function overhead(r: RoomKit): void {
  const top = 7.7;
  // Two levels: along the rack rows, and across them higher up.
  for (const [i, z] of [-18.4, -9].entries())
    cableTray(r, [-28.3, 3.1, z], [-13.6, 3.1, z], top, 3 + i, 0.5);
  for (const [i, x] of [-26.4, -20.6, -15.6].entries())
    cableTray(r, [x, 3.7, -20.8], [x, 3.7, -4.2], top, 11 + i, 0.4);
  const { cableBlue, cableBlack, cableYellow, cableOrange, darkSteel } = r.m;
  const rand = random(23);
  for (const x of [-26, -21, -16])
    for (const [z, over] of [
      [-18, -18.4],
      [-9.5, -9],
    ] as const) {
      for (let c = 0; c < 6; c++) {
        const u = x - 0.75 + c * 0.035 + (z > -12 ? 1.25 : 0);
        const colour = [cableBlue, cableBlack, cableBlue, cableYellow, cableBlack, cableOrange][c]!;
        r.mesh(colour, false).pipe(
          [
            [u, 3.12, over - 0.15],
            [u + rand() * 0.04, 3.02, over + 0.14],
            [u + rand() * 0.06, 2.7, over + 0.3 + rand() * 0.08],
            [u, 2.4, over + 0.36],
          ],
          0.008,
          5,
        );
      }
      r.slab(
        darkSteel,
        [x - 0.8 + (z > -12 ? 1.25 : 0), 2.401, over + 0.28],
        [x - 0.5 + (z > -12 ? 1.25 : 0), 2.44, over + 0.46],
      );
    }
  for (const x of [-27.8, -13.9]) {
    duct(
      r,
      [
        [x, 6.3, -22.2],
        [x, 6.3, -2.3],
      ],
      0.45,
      top,
    );
    for (let z = -19; z < -4; z += 3.4) {
      duct(
        r,
        [
          [x, 6.3, z],
          [x, 5.75, z],
        ],
        0.17,
        6.3,
      );
      r.mesh(r.m.paintGrey).lathe(
        [
          [-0.1, 0.001],
          [-0.06, 0.27],
          [0.02, 0.25],
          [0.03, 0.17],
        ],
        18,
        [x, 5.75, z],
        "y",
      );
    }
  }
  // Chilled water high on the back wall, lagged, with red valves.
  for (const [y, z] of [
    [5.1, -22],
    [5.55, -21.97],
  ] as const) {
    r.mesh(r.m.duct).pipe(
      [
        [-29.7, y, z],
        [-12.3, y, z],
      ],
      0.14,
      14,
    );
    for (let x = -28; x < -13; x += 2.3) {
      r.mesh(r.m.steel).pipe(
        [
          [x, y, z],
          [x + 0.06, y, z],
        ],
        0.155,
        14,
      );
      r.slab(darkSteel, [x + 0.4, y - 0.02, -22.2], [x + 0.46, y + 0.02, z - 0.1]);
    }
    for (const x of [-24.1, -18.3])
      r.mesh(y > 5.3 ? r.m.paintBlue : r.m.paintRed).box(
        [x, y, z + 0.15],
        [0.09, 0.09, 0.04],
        0.03,
      );
  }
}

function catwalk(r: RoomKit): void {
  const { darkSteel, perforated, paintYellow, steel } = r.m;
  const y = 3.9;
  for (let x = -29.7; x < -12.4; x += 1.45) {
    r.slab(
      perforated,
      [x + 0.008, y - 0.03, -3.14],
      [Math.min(x + 1.45, -12.3) - 0.008, y, -2.3],
      0.004,
    );
    r.slab(darkSteel, [x, y - 0.14, -3.16], [x + 0.06, y - 0.032, -2.3]);
    r.mesh(darkSteel).pipe(
      [
        [x + 0.03, y - 0.65, -2.32],
        [x + 0.03, y - 0.14, -2.95],
      ],
      0.02,
      6,
    );
  }
  r.slab(darkSteel, [-29.7, y - 0.14, -3.2], [-12.3, y - 0.035, -3.162]);
  r.slab(paintYellow, [-28.9, y + 0.002, -3.19], [-12.3, y + 0.1, -3.162]);
  for (const [h, radius] of [
    [1.05, 0.022],
    [0.58, 0.014],
  ] as const)
    r.mesh(h > 1 ? paintYellow : steel).pipe(
      [
        [-28.75, y + h, -3.21],
        [-12.3, y + h, -3.21],
      ],
      radius,
      8,
    );
  for (let x = -28.75; x < -12.3; x += 1.37)
    r.mesh(paintYellow).pipe(
      [
        [x, y - 0.08, -3.21],
        [x, y + 1.05, -3.21],
      ],
      0.018,
      8,
    );
  // The ladder up, with a chain across it.
  for (const s of [-1, 1])
    r.mesh(paintYellow).pipe(
      [
        [LADDER + s * 0.24, 0, -3.27],
        [LADDER + s * 0.24, y + 1.05, -3.27],
      ],
      0.024,
      8,
    );
  for (let h = 0.3; h < y; h += 0.29)
    r.mesh(steel).pipe(
      [
        [LADDER - 0.22, h, -3.27],
        [LADDER + 0.22, h, -3.27],
      ],
      0.014,
      6,
    );
  r.mesh(r.m.paintRed).pipe(
    [
      [LADDER - 0.24, 1.15, -3.3],
      [LADDER, 1.02, -3.33],
      [LADDER + 0.24, 1.15, -3.3],
    ],
    0.012,
    6,
  );
}

function power(r: RoomKit): void {
  const { paintGrey, paintBlack, paintRed, paintYellow, paintWhite, chrome, duct: zinc } = r.m;
  for (let i = 0; i < 6; i++) {
    const z = -12.1 + i * 1.02;
    const f = piece(r, [-12.3, 0, z], -Math.PI / 2);
    const high = i === 5 ? 1.85 : 2.2;
    f.box(paintBlack, [0, 0.05, 0.27], [0.49, 0.05, 0.27]);
    f.box(paintGrey, [0, 0.1 + high / 2, 0.29], [0.5, high / 2, 0.29], 0.01);
    for (const s of [-1, 1])
      f.box(paintGrey, [s * 0.247, 0.1 + high / 2, 0.588], [0.243, high / 2 - 0.02, 0.008], 0.004);
    f.box(chrome, [0.04, 1.15, 0.61], [0.01, 0.08, 0.012], 0.004);
    for (let k = 0; k < 3; k++) {
      f.box(paintBlack, [-0.38 + k * 0.14, 1.82, 0.6], [0.055, 0.055, 0.006], 0.006);
      f.box(paintWhite, [-0.38 + k * 0.14, 1.83, 0.608], [0.04, 0.032, 0.001]);
      r.glow(k === 2 && i === 2 ? [4, 0.3, 0.05] : [0.2, 2.4, 0.6]).box(
        f.p(0.14 + k * 0.1, 1.83, 0.6),
        [0.004, 0.014, 0.014],
      );
    }
    if (i % 2 === 0) {
      f.box(paintYellow, [0.25, 1.35, 0.599], [0.11, 0.11, 0.003], 0.002);
      f.box(paintRed, [0.25, 1.35, 0.62], [0.035, 0.075, 0.02], 0.014, 0, false);
    }
    for (let y = 0.3; y < 0.62; y += 0.055)
      f.box(paintBlack, [-0.25, y, 0.598], [0.17, 0.012, 0.003], 0, 0, false);
    f.pipe(
      zinc,
      [
        [-0.2, 0.1 + high, 0.2],
        [-0.2, 3.3, 0.2],
        [-0.2, 3.3, 1.35],
      ],
      0.04,
      10,
    );
  }
}

function floor(r: RoomKit): void {
  const { paintYellow, paintBlack, plasticBlack, darkSteel, steel, raised, paintRed, paintWhite } =
    r.m;
  const line = (x0: number, z0: number, x1: number, z1: number) =>
    r.slab(paintYellow, [x0, 0.001, z0], [x1, 0.004, z1], 0, false);
  for (const x of [-27.25, -22.0, -17.15])
    for (const z of [-19.85, -11.35]) {
      // Around each pair of racks, the sides that are not under the aisle's light.
      const [x0, x1] = [x, x + (x === -27.25 ? 2.45 : x === -22 ? 2.2 : 2.3)];
      line(x0, z, x1, z + 0.08);
      line(x0, z + 3.62, x1, z + 3.7);
    }
  line(-28.6, -20.9, -13.1, -20.82);
  for (let z = -20.9; z < -5; z += 1.2) line(-13.2, z, -13.12, z + 0.7);
  // One tile is up: the pit, its pedestals, what was found in it.
  const [cx, cz] = [-19.5, -5.7];
  r.slab(paintBlack, [cx - 0.3, 0.001, cz - 0.3], [cx + 0.3, 0.006, cz + 0.3], 0, false);
  for (const s of [-1, 1]) {
    r.slab(
      steel,
      [cx + s * 0.31 - 0.012, 0.001, cz - 0.32],
      [cx + s * 0.31 + 0.012, 0.022, cz + 0.32],
    );
    r.slab(
      steel,
      [cx - 0.298, 0.001, cz + s * 0.31 - 0.012],
      [cx + 0.298, 0.021, cz + s * 0.31 + 0.012],
    );
  }
  const rand = random(5);
  const { cableBlue, cableBlack, cableYellow, cableOrange } = r.m;
  for (let i = 0; i < 9; i++) {
    const colour = [cableBlue, cableBlack, cableYellow, cableBlue, cableOrange][i % 5]!;
    const u = cx - 0.22 + i * 0.05;
    const reach = 0.25 + rand() * 0.55;
    r.mesh(colour, false).pipe(
      [
        [u, 0.008, cz - 0.2],
        [u + (rand() - 0.5) * 0.1, 0.1 + rand() * 0.14, cz],
        [u + (rand() - 0.5) * 0.25, 0.045, cz + reach * 0.6],
        [u + (rand() - 0.5) * 0.6, 0.012, cz + reach],
      ],
      0.009,
      5,
    );
  }
  // The tile itself leans on its neighbour, with the suction lifter still on it.
  const tile = r.mesh(raised);
  const lean: V3[][] = [0, 1].map((k): V3[] => [
    [cx - 0.38 - k * 0.2, 0.004 + k * 0.56, cz - 0.3],
    [cx - 0.38 - k * 0.2, 0.004 + k * 0.56, cz + 0.3],
  ]);
  tile.grid(lean);
  tile.grid(lean.map((row) => row.toReversed()));
  // Warning trestle: two A frames and a striped board.
  const f = piece(r, [-19.35, 0, -4.95], 0.18);
  for (const s of [-1, 1])
    for (const e of [-1, 1])
      f.pipe(
        paintYellow,
        [
          [s * 0.4, 0.015, e * 0.2],
          [s * 0.38, 0.8, 0],
        ],
        0.018,
        8,
      );
  for (const y of [0.55, 0.77]) {
    f.box(paintWhite, [0, y, y > 0.6 ? 0.025 : 0.085], [0.46, 0.065, 0.008], 0.003);
    for (let u = -0.36; u < 0.4; u += 0.18)
      f.box(paintRed, [u, y, y > 0.6 ? 0.036 : 0.096], [0.045, 0.065, 0.002]);
  }
  r.glow([5, 2, 0.1]).box(f.p(0.38, 0.86, 0), [0.035, 0.035, 0.035], 0.015);
  r.slab(darkSteel, [-19.8, 0.001, -6.35], [-19.55, 0.06, -6.2]);
  r.mesh(plasticBlack).pipe(
    [
      [-19.78, 0.06, -6.27],
      [-19.68, 0.13, -6.27],
      [-19.57, 0.06, -6.27],
    ],
    0.014,
    6,
  );
}

function corner(r: RoomKit): void {
  const { oak, walnut, fabricCream, fabricOrange, darkSteel, ceramic, brass } = r.m;
  const f = piece(r, TABLE, 0);
  f.lathe(
    oak,
    [0, 0, 0],
    [
      [0.715, 0.001],
      [0.715, 0.37],
      [0.73, 0.385],
      [0.75, 0.375],
      [0.75, 0.001],
    ],
    32,
  );
  f.lathe(
    darkSteel,
    [0, 0, 0],
    [
      [0.001, 0.24],
      [0.025, 0.23],
      [0.05, 0.04],
      [0.715, 0.035],
    ],
    20,
  );
  r.slab(fabricOrange, [-16.2, 0.001, -16.35], [-14.1, 0.012, -15.0], 0.005);
  r.slab(fabricCream, [-16.08, 0.0125, -16.23], [-14.22, 0.015, -15.12], 0, false);
  chair(r, [-14.75, 0.015, -15.75], -1.75, fabricOrange, walnut);
  plant(r, [-14.55, 0, -16.55], 0.75, 4);
  // A standard lamp, leaning in to listen.
  const l = piece(r, [-14.3, 0, -15.2], 0);
  l.lathe(
    brass,
    [0, 0, 0],
    [
      [0.001, 0.17],
      [0.03, 0.15],
      [0.04, 0.012],
    ],
    20,
  );
  l.pipe(
    brass,
    [
      [0, 0.03, 0],
      [0, 1.35, 0],
      [-0.12, 1.55, -0.1],
      [-0.3, 1.56, -0.25],
    ],
    0.012,
    8,
  );
  l.lathe(
    ceramic,
    [-0.3, 0, -0.25],
    [
      [1.58, 0.001],
      [1.57, 0.08],
      [1.38, 0.17],
      [1.385, 0.155],
      [1.55, 0.072],
    ],
    24,
  );
  r.glow([9, 5.5, 2.4]).box(l.p(-0.3, 1.47, -0.25), [0.04, 0.04, 0.04], 0.025);
  shine(r, [-14.6, 1.42, -15.45], { tint: WARM, strength: 0.3, duty: Duty.always, range: 4 });
}

/** Caged service lamp on a short arm from a wall; `yaw` as for `piece`. */
function service(r: RoomKit, at: V3, yaw: number): void {
  const f = piece(r, at, yaw);
  f.box(r.m.paintBlack, [0, 0, 0.012], [0.07, 0.07, 0.012], 0.005);
  f.pipe(
    r.m.paintBlack,
    [
      [0, 0, 0.02],
      [0, 0.1, 0.2],
      [0, 0.05, 0.3],
    ],
    0.014,
    6,
  );
  r.glow([10, 5.5, 2]).box(f.p(0, -0.06, 0.3), [0.04, 0.075, 0.04], 0.028);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const [c, s] = [Math.cos(a) * 0.075, Math.sin(a) * 0.075];
    f.pipe(
      r.m.paintYellow,
      [
        [c * 0.6, 0.04, 0.3 + s * 0.6],
        [c, -0.06, 0.3 + s],
        [0, -0.18, 0.3],
      ],
      0.004,
      4,
    );
  }
  shine(r, f.p(0, -0.2, 0.34), {
    tint: WARM,
    strength: 0.45,
    duty: Duty.always,
    range: 6,
    outer: 1.2,
  });
}

export const nodes: Design = {
  solids: [
    ...CRACS.map((x) => solid(x - 1.2, 0, -22.2, x + 1.2, 2.4, -21.25)),
    ...AISLES.flatMap((x) =>
      [BACK - 0.03, FRONT + 0.03].flatMap((z) =>
        [-1, 1].map((s) =>
          solid(x + s * 1.5 - 0.035, 0, z - 0.03, x + s * 1.5 + 0.035, 2.6, z + 0.03),
        ),
      ),
    ),
    // The doors: shut, or swung open.
    solid(-24.97, 0, -7.9, -23.57, 2.4, -7.83),
    solid(-22.07, 0, -7.84, -21.97, 2.4, -6.44),
    solid(-19.97, 0, -19.66, -17.03, 2.4, -19.6),
    solid(-12.9, 0, -12.6, -12.3, 2.3, -6.48),
    solid(-19.9, 0, -5.2, -18.85, 0.8, -4.75),
    solid(-19.9, 0, -6, -19.2, 0.06, -5.4),
    solid(-15.92, 0, -16.32, -15.18, 0.75, -15.58),
    solid(-15, 0, -16, -14.5, 0.8, -15.5),
    solid(-14.75, 0, -16.75, -14.35, 0.5, -16.35),
    solid(-14.45, 0, -15.35, -14.15, 1.5, -15.05),
    solid(LADDER - 0.28, 0, -3.32, LADDER + 0.28, 3.9, -3.22),
  ],
  build(r) {
    containment(r);
    const fans = cooling(r);
    overhead(r);
    catwalk(r);
    power(r);
    floor(r);
    corner(r);
    extinguisher(r, [-18.35, 0, -2.3], Math.PI);
    extinguisher(r, [-22.1, 0, -2.3], Math.PI);
    extinguisher(r, [-12.3, 0, -16.2], -Math.PI / 2);
    // Cold light in the aisles, from the roof frames.
    for (const x of AISLES)
      for (const z of [-17.6, -13.7, -9.9])
        shine(r, [x, 2.48, z], { tint: BLUE, strength: 0.95, duty: Duty.always, range: 5.5 });
    // And a blue wash in front of the cooling and at the front.
    for (const x of [-25.4, -17])
      shine(r, [x, 3, -20.6], { tint: BLUE, strength: 0.7, range: 6, outer: 1.2 });
    shine(r, [-27.9, 4.6, -5.5], { tint: BLUE, strength: 1.6, range: 10 });
    shine(r, [-14.2, 4.6, -5.5], { tint: BLUE, strength: 1.4, range: 10 });
    for (const x of [-24, -17.4])
      for (const z of [-17.5, -11.5, -5.5])
        batten(r, [x, 7.7, z], 1.5, false, {
          tint: [0.85, 0.93, 1],
          strength: 0.8,
          range: 11,
        });
    service(r, [-29.7, 2.7, -17], Math.PI / 2);
    service(r, [-12.3, 2.7, -4.6], -Math.PI / 2);
    service(r, [-23.4, 3.45, -2.3], Math.PI);
    return [fans];
  },
};
