/** Nobody has been here since 2021. The toastmaster-2000 has not noticed. */
import type { MaterialId, Rgb } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { chair, movable, mover, piece, tipped } from "../furnish";
import type { RoomKit } from "../kit";
import { Duty } from "../kit";
import { batten, shine } from "../lamps";
import { Quick } from "../mesher";
import { random } from "../outside";
import { type Design, type Part, solid } from "./design";

const [X0, X1, Z0, Z1, TOP] = [22.6, 29.7, -22.2, -14.3, 3.7];
/** The machine: x from, x to, its face. It stands away from the wall; somebody walks behind it. */
const [MX0, MX1, FACE, BACK] = [26.9, 29.35, -15.45, -14.65];
const DRIP: V3 = [24.1, 0, -20.9];
const AMBER: Rgb = [6, 2.6, 0.3];

/** A hoop around the z axis. */
function ring(m: Quick, radius: number, thick: number, z: number): void {
  m.pipe(
    Array.from({ length: 29 }, (_, i): V3 => {
      const a = (i / 28) * Math.PI * 2;
      return [Math.cos(a) * radius, Math.sin(a) * radius, z];
    }),
    thick,
    6,
  );
}

/** Two reels, rows of lamps, vents, and on top a toaster. */
function toastmaster(r: RoomKit): Part {
  const {
    paintBeige,
    paintBlack,
    chrome,
    darkSteel,
    plasticBlack,
    walnut,
    paper,
    cableBlack,
    rubber,
    glass,
  } = r.m;
  const mid = (MX0 + MX1) / 2;
  // Seen from the front: u to the right, out towards the room.
  const f = piece(r, [mid, 0, FACE], Math.PI);
  const half = (MX1 - MX0) / 2;
  const deep = (BACK - FACE) / 2;
  f.box(plasticBlack, [0, 0.06, -deep - 0.03], [half - 0.05, 0.06, deep - 0.05], 0.004);
  f.box(paintBeige, [0, 1.05, -deep], [half, 0.93, deep], 0.03);
  f.box(walnut, [0, 1.995, -deep], [half + 0.02, 0.022, deep + 0.02], 0.008);
  // Cabinet with the reels, left of the middle for who looks.
  f.box(paintBlack, [-0.55, 1.42, 0.008], [0.54, 0.5, 0.008], 0.006);
  for (const u of [-0.82, -0.28]) {
    f.box(chrome, [u, 1.6, 0.022], [0.025, 0.025, 0.012], 0.008);
  }
  for (const [u, y] of [
    [-0.72, 1.12],
    [-0.38, 1.12],
    [-0.55, 1.06],
  ] as const)
    f.box(chrome, [u, y, 0.032], [0.018, 0.018, 0.02], 0.014);
  f.pipe(
    walnut,
    [
      [-1.02, 1.6, 0.035],
      [-0.73, 1.12, 0.035],
      [-0.55, 1.043, 0.035],
      [-0.37, 1.12, 0.035],
      [-0.08, 1.6, 0.035],
    ],
    0.004,
    5,
  );
  f.box(glass, [-0.55, 1.42, 0.062], [0.54, 0.5, 0.002], 0, 0, false);
  for (const u of [-1.1, 0]) f.box(chrome, [u, 1.42, 0.035], [0.012, 0.51, 0.035], 0.004);
  for (const y of [0.91, 1.93]) f.box(chrome, [-0.55, y, 0.035], [0.55, 0.012, 0.035], 0.004);
  // Lamp panel and switches on the right.
  f.box(paintBlack, [0.6, 1.5, 0.008], [0.52, 0.36, 0.008], 0.006);
  for (let i = 0; i < 12; i++) {
    f.box(chrome, [0.16 + i * 0.08, 1.02, 0.022], [0.012, 0.026, 0.016], 0.006, 0, false);
    f.box(paper, [0.16 + i * 0.08, 0.955, 0.002], [0.026, 0.012, 0.001], 0, 0, false);
  }
  for (const u of [0.28, 0.62, 0.96]) {
    f.box(chrome, [u, 1.2, 0.012], [0.11, 0.075, 0.012], 0.008);
    f.box(paper, [u, 1.2, 0.025], [0.095, 0.06, 0.001], 0, 0, false);
    f.box(plasticBlack, [u + 0.015, 1.19, 0.028], [0.004, 0.05, 0.001], 0, 0, false);
  }
  // Vents and a punched tape that never ends.
  for (let i = 0; i < 9; i++)
    for (const u of [-0.55, 0.6])
      f.box(plasticBlack, [u, 0.24 + i * 0.055, 0.002], [0.46, 0.012, 0.002], 0, 0, false);
  f.box(plasticBlack, [0.02, 0.83, 0.008], [0.14, 0.02, 0.008], 0.003);
  f.pipe(
    paper,
    [
      [0.02, 0.83, 0.02],
      [0.03, 0.6, 0.09],
      [0.0, 0.25, 0.07],
      [0.08, 0.02, 0.18],
      [0.3, 0.015, 0.28],
      [0.12, 0.012, 0.34],
    ],
    0.012,
    4,
  );
  // The toaster: chrome, two slots, orange inside.
  const t = f.p(0.45, 2.017, -deep);
  r.mesh(chrome).box([t[0], t[1] + 0.17, t[2]], [0.36, 0.17, 0.2], 0.1);
  for (const s of [-1, 1]) {
    r.glow(AMBER).box([t[0], t[1] + 0.342, t[2] + s * 0.075], [0.24, 0.004, 0.03], 0.002);
    r.slab(
      darkSteel,
      [t[0] - 0.27, t[1] + 0.338, t[2] + s * 0.075 - 0.048],
      [t[0] + 0.27, t[1] + 0.343, t[2] + s * 0.075 - 0.033],
      0.002,
      false,
    );
    r.slab(
      darkSteel,
      [t[0] - 0.27, t[1] + 0.338, t[2] + s * 0.075 + 0.033],
      [t[0] + 0.27, t[1] + 0.343, t[2] + s * 0.075 + 0.048],
      0.002,
      false,
    );
  }
  r.slab(
    plasticBlack,
    [t[0] - 0.4, t[1] + 0.2, t[2] - 0.04],
    [t[0] - 0.355, t[1] + 0.235, t[2] + 0.04],
    0.012,
  );
  // A slice that has been waiting.
  r.mesh(walnut).box([t[0] + 0.02, t[1] + 0.39, t[2] - 0.075], [0.11, 0.075, 0.016], 0.03);
  shine(
    r,
    [t[0], t[1] + 0.45, t[2] - 0.1],
    { tint: [1, 0.45, 0.1], strength: 0.3, duty: Duty.always, range: 3.5, outer: 1.4 },
    [0, 0.85, -0.5],
  );
  shine(
    r,
    f.p(0.1, 2.3, 0.7),
    { tint: [1, 0.72, 0.42], strength: 0.3, range: 4, outer: 0.9 },
    [0, -0.75, 0.66],
  );
  // Fat cables into the floor.
  for (const u of [-0.9, -0.75, 0.95])
    f.pipe(
      cableBlack,
      [
        [u, 0.2, -0.02],
        [u + 0.03, 0.03, 0.12],
        [u + 0.3, 0.02, 0.2],
      ],
      0.022,
      8,
    );
  f.box(rubber, [0, 0.006, 0.3], [0.9, 0.006, 0.22], 0.003);

  // The reels, each with three holes so that one sees it turn.
  const reel = new Quick();
  const hub = new Quick();
  ring(reel, 0.215, 0.014, 0);
  ring(reel, 0.19, 0.008, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    reel.pipe(
      [
        [0, 0, 0],
        [Math.cos(a) * 0.21, Math.sin(a) * 0.21, 0],
      ],
      0.022,
      6,
    );
  }
  ring(hub, 0.08, 0.04, -0.004);
  ring(hub, 0.135, 0.018, -0.008);
  const reels = movable(
    r,
    [
      [reel, chrome],
      [hub, walnut],
    ],
    2,
  );
  const places = [-0.82, -0.28].map((u) => f.p(u, 1.6, 0.038));
  const spin = (i: number, angle: number): void => {
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const o = i * 16;
    // Turns about z, then faces the room.
    reels.matrices[o] = c;
    reels.matrices[o + 1] = s;
    reels.matrices[o + 4] = -s;
    reels.matrices[o + 5] = c;
    reels.matrices[o + 12] = places[i]![0];
    reels.matrices[o + 13] = places[i]![1];
    reels.matrices[o + 14] = places[i]![2];
  };
  spin(0, 0);
  spin(1, 1);
  reels.write();

  // Lamps in rows: two sets that take turns.
  const banks = [new Quick(), new Quick()];
  const rand = random(81);
  for (let i = 0; i < 12; i++)
    for (let k = 0; k < 6; k++)
      banks[rand() < 0.5 ? 0 : 1]!.box(
        f.p(0.17 + i * 0.078, 1.24 + 0.1 * k + (k > 0 ? 0.04 : 0.08), 0.02),
        [0.016, 0.016, 0.006],
        0.005,
      );
  const lit = [
    movable(r, [[banks[0]!, r.kit.glow([6, 1.6, 0.2])]]),
    movable(r, [[banks[1]!, r.kit.glow([0.3, 4, 0.9])]]),
  ];
  let step = -1;
  return {
    update(_, time) {
      spin(0, time * 1.3);
      spin(1, 1 + time * 1.9);
      reels.write();
      const now = Math.floor(time * 2.5);
      if (now === step) return;
      step = now;
      for (let i = 0; i < 2; i++) {
        const on = (now + i * 2) % (3 + i) === 0 ? 0 : 1;
        const m = lit[i]!.matrices;
        m[0] = m[5] = m[10] = on;
        lit[i]!.write();
      }
    },
  };
}

/** Around the screen of the terminal a beige tube monitor, and desks on both sides of it. */
function crt(r: RoomKit): void {
  const { paintBeige, plasticBlack, walnut, darkSteel, paper, plasticGrey } = r.m;
  const [x, z] = [29.4, -18];
  // Hood and cheeks, all behind the face of the screen.
  r.slab(paintBeige, [x, 1.575, z - 0.49], [x + 0.26, 1.66, z + 0.49], 0.025);
  for (const s of [-1, 1])
    r.slab(paintBeige, [x, 1.0, z + s * 0.425], [x + 0.26, 1.575, z + s * 0.49], 0.02);
  r.slab(paintBeige, [x + 0.1, 1.05, z - 0.36], [X1 - 0.004, 1.55, z + 0.36], 0.08);
  for (let i = 0; i < 6; i++)
    r.slab(
      plasticBlack,
      [x + 0.04, 1.661, z - 0.3 + i * 0.11],
      [x + 0.2, 1.663, z - 0.26 + i * 0.11],
      0,
      false,
    );
  for (const side of [-1, 1]) {
    const [a, b] = side < 0 ? [-19.2, -18.56] : [-17.44, -16.8];
    r.slab(walnut, [28.95, 0.72, a], [X1 - 0.02, 0.76, b], 0.008);
    for (const lx of [29.0, 29.62])
      for (const lz of [a + 0.05, b - 0.05])
        r.slab(darkSteel, [lx - 0.018, 0, lz - 0.018], [lx + 0.018, 0.72, lz + 0.018], 0.004);
    r.slab(paper, [29.3, 0.761, a + 0.14], [29.58, 0.775 + (side > 0 ? 0.04 : 0), a + 0.38], 0.003);
    r.slab(plasticGrey, [29.05, 0.3, a + 0.08], [29.6, 0.34, b - 0.08], 0.008);
  }
}

/** Cloth over something that was once important. */
function cover(
  r: RoomKit,
  [x0, , z0]: V3,
  [x1, h, z1]: V3,
  seed: number,
  cloth: MaterialId = r.m.fabricCream,
): void {
  const rand = random(seed);
  const n = 8;
  const m = r.mesh(cloth);
  const sag = Array.from({ length: (n + 1) * (n + 1) }, () => rand());
  const top = Array.from({ length: n + 1 }, (_row, k) =>
    Array.from({ length: n + 1 }, (_, i): V3 => {
      const [u, v] = [i / n, k / n];
      const edge = i === 0 || k === 0 || i === n || k === n;
      return [
        x0 + (x1 - x0) * u,
        h -
          (edge ? 0.06 : 0) -
          sag[k * (n + 1) + i]! * 0.07 -
          0.05 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI),
        z0 + (z1 - z0) * v,
      ];
    }),
  );
  m.grid(top.toReversed());
  // The sides hang in folds.
  const rim: V3[] = [
    ...top[0]!,
    ...top.slice(1).map((row) => row[n]!),
    ...top[n]!.slice(0, n).toReversed(),
    ...top
      .slice(1, n)
      .toReversed()
      .map((row) => row[0]!),
  ];
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const hem = rim.map(([x, , z], i): V3 => {
    const d = Math.hypot(x - cx, z - cz) || 1;
    const out = i % 2 ? 0.07 : 0.015;
    return [x + ((x - cx) / d) * out, 0.02 + rand() * 0.09, z + ((z - cz) / d) * out];
  });
  m.grid([hem, rim], true);
  m.grid([rim, hem], true);
}

/** Towers, tubes and boxes that were kept for spare parts. */
function junk(r: RoomKit): void {
  const {
    paintBeige,
    plasticBlack,
    screen,
    cardboard,
    plasticGrey,
    cableBlack,
    cableBlue,
    cableYellow,
  } = r.m;
  const rand = random(91);
  const tower = (x: number, y: number, z: number, lie = false): void => {
    const f = piece(r, [x, y, z], rand() * 6);
    const half: V3 = lie ? [0.23, 0.09, 0.2] : [0.095, 0.22, 0.21];
    f.box(paintBeige, [0, half[1], 0], half, 0.012);
    f.box(
      plasticBlack,
      [0, half[1] * 1.4, half[2] + 0.001],
      [half[0] * 0.7, 0.008, 0.001],
      0,
      0,
      false,
    );
  };
  const tube = (x: number, y: number, z: number, yaw: number): void => {
    const f = piece(r, [x, y, z], yaw);
    f.box(paintBeige, [0, 0.19, 0], [0.22, 0.19, 0.17], 0.05);
    f.box(paintBeige, [0, 0.18, -0.2], [0.14, 0.13, 0.08], 0.05);
    f.box(screen, [0, 0.2, 0.171], [0.17, 0.13, 0.004], 0.002);
  };
  // South-west corner.
  tower(22.9, 0, -14.6);
  tower(23.15, 0, -14.62);
  tower(23.0, 0.45, -14.62, true);
  tower(23.55, 0, -14.55);
  tube(24.1, 0, -14.6, 2.9);
  tube(24.12, 0.39, -14.62, 3.4);
  // North-east corner: cartons and more.
  for (const [y, z, w, h] of [
    [0, -21.85, 0.55, 0.45],
    [0, -21.25, 0.5, 0.4],
    [0.45, -21.8, 0.48, 0.35],
    [0.4, -21.3, 0.4, 0.3],
  ] as const) {
    const f = piece(r, [29.36, y, z], (rand() - 0.5) * 0.25);
    f.box(cardboard, [0, h / 2, 0], [w / 2 - 0.02, h / 2, w * 0.42], 0.015);
  }
  tube(29.36, 0.81, -21.75, -1.3);
  tower(29.34, 0.71, -21.3, true);
  // Cable spaghetti in a crate.
  r.slab(plasticGrey, [23.55, 0, -22.15], [24.0, 0.24, -21.65], 0.02);
  [cableBlack, cableBlue, cableYellow, cableBlack].forEach((m, c) =>
    r.mesh(m, false).pipe(
      Array.from({ length: 16 }, (): V3 => [
        23.6 + rand() * 0.35,
        0.23 + rand() * 0.07 + c * 0.004,
        -22.1 + rand() * 0.4,
      ]),
      0.007,
      5,
    ),
  );
}

/** Cables across the floor, held by grey tape every so often. */
function cables(r: RoomKit): void {
  const { cableBlack, cableBlue, plasticGrey } = r.m;
  const runs: V3[][] = [
    [
      [29.55, 0.012, -18.2],
      [28.3, 0.012, -17.9],
      [27.4, 0.012, -16.9],
      [27.6, 0.012, -15.8],
    ],
    [
      [29.55, 0.012, -17.8],
      [28.0, 0.012, -17.4],
      [26.8, 0.012, -17.9],
      [24.9, 0.012, -17.3],
      [23.5, 0.012, -16.0],
      [22.9, 0.012, -14.9],
    ],
  ];
  runs.forEach((run, c) => {
    r.mesh(c ? cableBlue : cableBlack, false).pipe(run, 0.012, 6);
    r.mesh(cableBlack, false).pipe(
      run.map(([x, y, z]): V3 => [x + 0.04, y, z + 0.03]),
      0.01,
      6,
    );
    for (let i = 1; i < run.length; i++) {
      const [a, b] = [run[i - 1]!, run[i]!];
      const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
      r.mesh(plasticGrey, false).box(
        [(a[0] + b[0]) / 2 + 0.02, 0.026, (a[2] + b[2]) / 2 + 0.015],
        [0.09, 0.002, 0.03],
        0,
        yaw,
      );
    }
  });
}

/** Ceiling tiles that have opinions, a brown stain, and the bucket that answers it. */
function damp(r: RoomKit): Part {
  const { acoustic, paintGrey, chrome, steel } = r.m;
  const stain = (color: Rgb, opacity: number) =>
    r.kit.shared({ baseColor: color, roughness: 0.8, opacity });
  const tile = (x: number, z: number, lean: number, axis: V3): void => {
    const y = TOP - 0.03;
    tipped(r, [x, y, z], axis, lean).slab(
      acoustic,
      [x - 0.29, y - 0.02, z - 0.29],
      [x + 0.29, y, z + 0.29],
      0.004,
    );
  };
  for (const [x, z] of [
    [23.5, -15.3],
    [23.5, -15.9],
    [24.7, -18.3],
    [28.3, -20.1],
    [28.9, -20.1],
    [28.3, -20.7],
    [23.5, -19.5],
    [24.7, -16.5],
  ] as const)
    r.slab(acoustic, [x - 0.29, TOP - 0.05, z - 0.29], [x + 0.29, TOP - 0.03, z + 0.29], 0.004);
  tile(24.1, -15.3, 0.14, [0, 0, 1]);
  tile(27.9, -16.6, -0.2, [1, 0, 0]);
  tile(24.7, -21.3, 0.3, [1, 0, 0]);
  const brown = stain([0.12, 0.06, 0.015], 0.7);
  const dark = stain([0.07, 0.035, 0.01], 0.6);
  const patch = (
    m: MaterialId,
    y: number,
    x: number,
    z: number,
    radius: number,
    seed: number,
  ): void => {
    const rand = random(seed);
    const rim = Array.from({ length: 18 }, (_, i): V3 => {
      const a = (i / 18) * Math.PI * 2;
      const d = radius * (0.7 + rand() * 0.5);
      return [x + Math.cos(a) * d, y, z + Math.sin(a) * d];
    });
    for (let i = 0; i < 18; i++)
      r.mesh(m, false).face([[x, y, z], rim[i]!, rim[(i + 1) % 18]!], [0, -1, 0]);
  };
  patch(brown, TOP - 0.003, DRIP[0], DRIP[2], 0.75, 3);
  patch(dark, TOP - 0.006, DRIP[0] + 0.1, DRIP[2] - 0.05, 0.3, 4);
  // Where it ran down the west wall.
  for (const [dz, w, low] of [
    [0, 0.34, 1.2],
    [0.45, 0.13, 2.1],
    [-0.3, 0.08, 2.5],
  ] as const)
    r.slab(
      brown,
      [X0 + 0.002, low, DRIP[2] + dz - w],
      [X0 + 0.004, TOP - 0.02, DRIP[2] + dz + w],
      0,
      false,
    );
  r.mesh(paintGrey).lathe(
    [
      [0.001, 0.001],
      [0, 0.13],
      [0.3, 0.17],
      [0.315, 0.178],
      [0.31, 0.162],
      [0.02, 0.122],
    ],
    24,
    DRIP,
    "y",
  );
  r.slab(
    r.m.glass,
    [DRIP[0] - 0.1, 0.19, DRIP[2] - 0.1],
    [DRIP[0] + 0.1, 0.194, DRIP[2] + 0.1],
    0,
    false,
  );
  r.mesh(steel, false).pipe(
    [
      [DRIP[0] - 0.175, 0.3, DRIP[2]],
      [DRIP[0] - 0.12, 0.2, DRIP[2] + 0.19],
      [DRIP[0] + 0.12, 0.2, DRIP[2] + 0.19],
      [DRIP[0] + 0.175, 0.3, DRIP[2]],
    ],
    0.005,
    6,
  );
  const drop = mover(r, chrome, (m) => m.box([0, 0, 0], [0.007, 0.016, 0.007], 0.006));
  drop.matrix[12] = DRIP[0];
  drop.matrix[14] = DRIP[2];
  return {
    update(_, time) {
      const t = (time % 1.7) / 0.8;
      drop.matrix[13] = TOP - 0.05 - (TOP - 0.3) * Math.min(1, t * t);
      drop.matrix[5] = t < 1 ? 1 : 0;
      drop.write();
    },
  };
}

/** A tube that cannot decide. */
function flicker(r: RoomKit): Part {
  const group = r.kit.group(Duty.always);
  const lamp = batten(r, [24.6, TOP - 0.02, -18.6], 1.2, false, {
    tint: [0.8, 0.9, 0.75],
    strength: 0.5,
    group,
    range: 7,
  });
  let step = -1;
  return {
    update(_, time) {
      const now = Math.floor(time * 14);
      if (now === step) return;
      step = now;
      r.kit.dim(lamp, now % 37 < 5 ? (now % 2) * 0.8 : 1);
    },
  };
}

/** The shelf with old manuals' places, and a pinboard on a frame. */
function furniture(r: RoomKit): void {
  const { walnut, darkSteel, cardboard, fabricBlue, oak } = r.m;
  const s = piece(r, [25, 0, Z0], 0);
  for (const u of [-0.7, 0.7]) s.box(walnut, [u, 1.1, 0.15], [0.02, 1.1, 0.15], 0.004);
  s.box(walnut, [0, 1.1, 0.008], [0.68, 1.1, 0.008], 0);
  for (const y of [0.08, 0.55, 1.02, 1.62, 2.19])
    s.box(walnut, [0, y, 0.148], [0.68, 0.014, 0.14], 0.003);
  const b = piece(r, [25, 0, Z1], Math.PI);
  b.box(walnut, [0, 1.45, 0.27], [0.62, 0.45, 0.028], 0.008);
  b.box(cardboard, [0, 1.45, 0.3], [0.57, 0.4, 0.004], 0);
  for (const u of [-0.55, 0.55]) {
    b.box(darkSteel, [u, 0.52, 0.26], [0.022, 0.5, 0.022], 0.006);
    b.box(darkSteel, [u, 0.015, 0.22], [0.03, 0.015, 0.2], 0.006);
  }
  // Somebody's chair, and the jacket that says they are only out for a minute.
  const at: V3 = [27.8, 0, -19.6];
  chair(r, at, 1.9, oak, darkSteel);
  const j = piece(r, at, 1.9);
  j.box(fabricBlue, [0, 0.74, -0.268], [0.24, 0.2, 0.028], 0.025);
  j.box(fabricBlue, [0, 0.95, -0.25], [0.19, 0.035, 0.05], 0.03);
  for (const u of [-0.26, 0.26]) {
    j.pipe(
      fabricBlue,
      [
        [u * 0.85, 0.91, -0.25],
        [u, 0.75, -0.24],
        [u * 1.08, 0.36, -0.2],
      ],
      0.045,
      8,
    );
  }
}

export const legacy: Design = {
  solids: [
    solid(MX0 - 0.02, 0, FACE, MX1 + 0.02, 2.0, BACK),
    solid(28.95, 0, -19.2, X1, 0.76, -18.56),
    solid(28.95, 0, -17.44, X1, 0.76, -16.8),
    solid(24.3, 0, Z0, 25.7, 2.2, Z0 + 0.3),
    solid(24.38, 0, Z1 - 0.3, 25.62, 1.9, Z1),
    solid(27.55, 0, -19.85, 28.05, 0.95, -19.35),
    solid(22.75, 0, -14.85, 24.35, 0.9, Z1),
    solid(29.05, 0, Z0, X1, 1.2, -21.0),
    solid(22.7, 0, Z0, 23.45, 1.05, -21.5),
    solid(23.5, 0, Z0, 24.0, 0.3, -21.65),
    solid(DRIP[0] - 0.18, 0, DRIP[2] - 0.18, DRIP[0] + 0.18, 0.31, DRIP[2] + 0.18),
  ],
  build(r) {
    crt(r);
    junk(r);
    cover(r, [22.72, 0, -22.1], [23.4, 1.05, -21.55], 6);
    cover(r, [22.75, 0, -17.95], [22.95, 0.3, -17.45], 12, r.m.fabricGrey);
    cables(r);
    furniture(r);
    shine(
      r,
      [29.1, 1.75, -18],
      { tint: [0.5, 1, 0.55], strength: 0.08, duty: Duty.always, range: 2.5, outer: 1.4 },
      [-1, -0.4, 0],
    );
    // One bulb over the door end, warm and weak.
    const f = piece(r, [23.6, 0, -16.2], 0);
    f.pipe(
      r.m.cableBlack,
      [
        [0, TOP, 0],
        [0.02, 2.7, 0.01],
      ],
      0.005,
      5,
    );
    f.box(r.m.plasticBlack, [0.02, 2.67, 0.01], [0.025, 0.04, 0.025], 0.008);
    r.glow([8, 4.5, 1.6]).box(f.p(0.02, 2.58, 0.01), [0.04, 0.052, 0.04], 0.034);
    shine(r, f.p(0.02, 2.5, 0.01), { tint: [1, 0.66, 0.34], strength: 0.3, range: 5, outer: 1.45 });
    return [toastmaster(r), damp(r), flicker(r)];
  },
};
