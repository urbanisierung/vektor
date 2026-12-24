/** Security: a department of one. Bob works here, eats here and, judging by the pillow, lives here. */
import type { Rgb } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { cableTray, chair, duct, mover, officeChair, piece, plant, sofa } from "../furnish";
import type { RoomKit } from "../kit";
import { Duty } from "../kit";
import { panel, shine } from "../lamps";
import { random } from "../outside";
import { type Design, type Part, solid } from "./design";
import { neon } from "./signs";

const Y = 4;
const [X0, X1, Z0, Z1] = [9.3, 20, -12, -2.3];
const [E, W] = [-Math.PI / 2, Math.PI / 2];

/** A heavy pedestal desk. Six stands for six monitors, and not one monitor. */
function desk(r: RoomKit): void {
  const { walnut, leather, brass, darkSteel, plasticBlack, paintBlack, cableBlack, paper } = r.m;
  const f = piece(r, [17, Y, -5.05], 0);
  f.box(walnut, [0, 0.735, 0], [1.2, 0.025, 0.5], 0.008);
  f.box(leather, [0, 0.761, 0.1], [0.55, 0.001, 0.3], 0, -0.02);
  for (const s of [-1, 1]) {
    f.box(walnut, [s * 0.85, 0.355, 0], [0.3, 0.355, 0.43], 0.012);
    for (const y of [0.14, 0.36, 0.58]) {
      f.box(walnut, [s * 0.85, y, -0.437], [0.26, 0.095, 0.008], 0.004);
      f.box(brass, [s * 0.85, y + 0.02, -0.452], [0.06, 0.009, 0.008], 0.004);
    }
  }
  f.box(walnut, [0, 0.42, 0.4], [0.55, 0.29, 0.015], 0.006);
  const rand = random(4);
  for (let i = 0; i < 6; i++) {
    const u = -0.95 + i * 0.38;
    const back = -0.3 + (rand() - 0.5) * 0.08 - (i % 2) * 0.05;
    const h = 0.2 + rand() * 0.18;
    const turn = (rand() - 0.5) * 0.5;
    f.box(plasticBlack, [u, 0.767, back], [0.09, 0.007, 0.07], 0.004, turn);
    f.pipe(
      darkSteel,
      [
        [u, 0.77, back],
        [u, 0.77 + h, back - 0.015],
      ],
      0.016,
      8,
    );
    f.box(paintBlack, [u, 0.77 + h, back + 0.01], [0.055, 0.055, 0.006], 0.003, turn);
    for (const s of [-1, 1])
      f.box(
        darkSteel,
        [u + s * 0.035, 0.77 + h, back + 0.017],
        [0.006, 0.006, 0.002],
        0,
        turn,
        false,
      );
    // Its cable, going nowhere.
    f.pipe(
      cableBlack,
      [
        [u + 0.02, 0.77 + h - 0.04, back],
        [u + 0.09, 0.766, back - 0.04],
        [u + 0.05, 0.766, -0.49],
        [u + 0.04 + rand() * 0.1, 0.35 + rand() * 0.3, -0.52],
      ],
      0.005,
      5,
    );
  }
  f.box(paper, [-0.75, 0.772, 0.22], [0.11, 0.012, 0.15], 0.002, 0.15);
}

/** The lamp on the desk looks at the visitor, not at the paper. */
function interrogation(r: RoomKit): void {
  const { paintGreen, darkSteel, brass } = r.m;
  const f = piece(r, [17.95, Y + 0.76, -5.25], 0);
  f.lathe(
    darkSteel,
    [0, 0, 0],
    [
      [0, 0.001],
      [0, 0.09],
      [0.025, 0.08],
      [0.035, 0.001],
    ],
    20,
  );
  f.pipe(
    brass,
    [
      [0, 0.03, 0],
      [0.04, 0.36, -0.08],
      [-0.07, 0.52, 0.12],
    ],
    0.012,
    8,
  );
  f.pipe(
    paintGreen,
    [
      [-0.07, 0.53, 0.08],
      [-0.1, 0.49, 0.22],
    ],
    0.065,
    16,
  );
  const face = f.p(-0.103, 0.484, 0.235);
  r.glow([12, 10, 7]).box(face, [0.038, 0.038, 0.012], 0.01);
  shine(
    r,
    f.p(-0.11, 0.47, 0.27),
    { tint: [1, 0.86, 0.62], strength: 0.3, range: 3.5, outer: 0.7 },
    [-0.3, -0.25, 0.92],
  );
}

/** A wall of small screens showing corridors where nothing happens, and one with snow. */
function cctv(r: RoomKit): Part {
  const { paintBlack, darkSteel, plasticBlack, screen, walnut } = r.m;
  const f = piece(r, [X1, Y, -4.35], E);
  f.box(paintBlack, [0, 1.7, 0.03], [1.42, 0.74, 0.03], 0.006);
  const dim = [r.glow([0.012, 0.045, 0.08]), r.glow([0.03, 0.075, 0.045])];
  const pale = r.glow([0.14, 0.24, 0.3]);
  const rand = random(19);
  let odd: ReturnType<typeof mover> | undefined;
  for (let i = 0; i < 4; i++)
    for (let k = 0; k < 3; k++) {
      const u = -1.035 + i * 0.69;
      const y = 1.25 + k * 0.45;
      f.box(plasticBlack, [u, y, 0.08], [0.32, 0.2, 0.025], 0.008);
      const at = f.p(u, y, 0.107);
      if (i === 2 && k === 1) {
        f.box(screen, [u, y, 0.104], [0.29, 0.17, 0.001], 0);
        odd = mover(r, r.kit.glow([0.7, 0.8, 0.85]), (m) => {
          for (let n = 0; n < 9; n++)
            m.box([0, -0.15 + n * 0.037, 0], [0.001, 0.009, 0.27 - (n % 3) * 0.04]);
        });
        odd.matrix[12] = at[0];
        odd.matrix[13] = at[1];
        odd.matrix[14] = at[2];
        odd.write();
        continue;
      }
      if (i === 0 && k === 2) continue;
      dim[(i + k) % 2]!.box(at, [0.001, 0.17, 0.29]);
      // A corridor in perspective: walls running to a far door, sometimes a person who should not be there.
      const q = (du: number, dy: number): V3 => f.p(u + du, y + dy, 0.11);
      const line = (a: V3, b: V3): void => void pale.pipe([a, b], 0.0025, 3);
      const [far, tall] = [0.07 + rand() * 0.03, 0.06];
      for (const s of [-1, 1]) {
        line(q(s * 0.28, -0.165), q(s * far, -tall));
        line(q(s * 0.28, 0.165), q(s * far, tall));
        line(q(s * far, -tall), q(s * far, tall));
      }
      line(q(-far, tall), q(far, tall));
      line(q(-far, -tall), q(far, -tall));
      if (rand() < 0.35) pale.box(q(-0.13, -0.06), [0.001, 0.06, 0.018]);
      pale.box(q(0.22, 0.14), [0.001, 0.008, 0.04]);
    }
  // The console below, with its knobs.
  f.box(walnut, [0, 0.74, 0.2], [1.3, 0.025, 0.2], 0.008);
  for (const u of [-1.2, 1.2]) f.box(darkSteel, [u, 0.36, 0.2], [0.02, 0.357, 0.18], 0.004);
  f.box(darkSteel, [0, 0.82, 0.2], [0.35, 0.055, 0.1], 0.02);
  for (let i = 0; i < 6; i++)
    f.box(plasticBlack, [-0.25 + i * 0.1, 0.885, 0.2], [0.022, 0.012, 0.022], 0.01);
  let step = -1;
  return {
    update(_, time) {
      const now = Math.floor(time * 11);
      if (now === step || !odd) return;
      step = now;
      // Rolls, and drops out now and then.
      odd.matrix[5] = now % 17 < 3 ? 0 : 1;
      odd.matrix[0] = now % 5 === 0 ? 0 : 1;
      odd.write();
    },
  };
}

/** Where visitors must badge before they may be turned away. */
function gate(r: RoomKit): void {
  const { steel, darkSteel, chrome, plasticBlack } = r.m;
  for (const x of [12.95, 15.05]) {
    const f = piece(r, [x, Y, -3.7], 0);
    f.box(steel, [0, 0.5, 0], [0.09, 0.5, 0.22], 0.02);
    f.box(darkSteel, [0, 1.015, 0], [0.095, 0.015, 0.23], 0.006);
    f.box(plasticBlack, [0, 1.045, 0.08], [0.06, 0.015, 0.08], 0.008);
    r.glow([2.5, 0.1, 0.06]).box(f.p(0, 1.062, 0.08), [0.022, 0.002, 0.022]);
  }
  // The arm has been up since the motor gave in.
  for (let i = 0; i < 6; i++) {
    const at = (k: number): V3 => [13.05 + k * 0.035, Y + 0.93 + k * 0.125, -3.7];
    r.mesh(i % 2 ? r.m.paintWhite : r.m.paintRed).pipe([at(i), at(i + 1)], 0.022, 10);
  }
  r.mesh(chrome).pipe(
    [
      [13.02, Y + 0.93, -3.7],
      [13.1, Y + 0.93, -3.7],
    ],
    0.04,
    12,
  );
}

/** A steel cupboard of keys, its door open. */
function keys(r: RoomKit): void {
  const { paintGrey, darkSteel, brass, chrome, paintRed, paintYellow, paintBlue } = r.m;
  const f = piece(r, [12.6, Y, Z1], Math.PI);
  f.box(paintGrey, [0, 1.5, 0.012], [0.3, 0.38, 0.012], 0.004);
  for (const u of [-0.31, 0.31]) f.box(paintGrey, [u, 1.5, 0.045], [0.012, 0.39, 0.045], 0.003);
  for (const y of [1.11, 1.89]) f.box(paintGrey, [0, y, 0.045], [0.3, 0.012, 0.045], 0.003);
  const rand = random(23);
  const tags = [brass, paintRed, paintYellow, paintBlue, brass];
  for (let k = 0; k < 4; k++) {
    f.box(darkSteel, [0, 1.79 - k * 0.18, 0.03], [0.27, 0.006, 0.006], 0);
    for (let i = 0; i < 8; i++) {
      if (rand() < 0.25) continue;
      const u = -0.245 + i * 0.07;
      const y = 1.79 - k * 0.18;
      f.box(chrome, [u, y - 0.035, 0.038], [0.006, 0.035, 0.003], 0, 0, false);
      f.box(tags[(i + k) % 5]!, [u, y - 0.095, 0.04], [0.02, 0.025, 0.004], 0.003, 0, false);
    }
  }
  f.box(paintGrey, [0.43, 1.5, 0.21], [0.012, 0.38, 0.13], 0.003, 0.9);
}

/** A shredder that has given up, and what it could not swallow. */
function shredder(r: RoomKit): void {
  const { plasticBlack, plasticGrey, paper, glassFrosted } = r.m;
  const at: V3 = [19.35, Y, -2.85];
  const f = piece(r, at, -2.4);
  f.box(glassFrosted, [0, 0.27, 0], [0.19, 0.26, 0.15], 0.02, 0, false);
  f.box(plasticGrey, [0, 0.015, 0], [0.2, 0.015, 0.16], 0.008);
  f.box(plasticBlack, [0, 0.6, 0], [0.21, 0.07, 0.17], 0.025);
  f.box(paper, [0.02, 0.73, 0], [0.105, 0.07, 0.003], 0, 0.05);
  const rand = random(31);
  const strips = r.mesh(paper, false);
  const strip = (a: V3, b: V3, c: V3): void => strips.pipe([a, b, c], 0.0028, 4);
  for (let i = 0; i < 70; i++) {
    const u = (rand() - 0.5) * 0.3;
    const out = 0.17 + rand() * 0.03;
    const end = 0.1 + rand() * 0.4;
    strip(
      f.p(u * 0.6, 0.6, 0.15),
      f.p(u, 0.5, out + 0.03),
      f.p(u * 1.4, 0.55 - end, out + rand() * 0.08),
    );
  }
  for (let i = 0; i < 110; i++) {
    const a = rand() * Math.PI * 2;
    const d = rand() * 0.4;
    const p: V3 = [
      at[0] - 0.22 + Math.cos(a) * d,
      Y + 0.006 + (0.4 - d) * 0.2 * rand(),
      at[2] - 0.05 + Math.sin(a) * d * 0.8,
    ];
    strip(
      p,
      [p[0] + (rand() - 0.5) * 0.1, p[1] + 0.01 * rand(), p[2] + (rand() - 0.5) * 0.1],
      [p[0] + (rand() - 0.5) * 0.18, Y + 0.004, p[2] + (rand() - 0.5) * 0.16],
    );
  }
}

/** Grey filing cabinets with a hasp and padlock through everything. */
function cabinets(r: RoomKit): void {
  const { paintGrey, paintGreen, steel, brass, chrome, paper, darkSteel } = r.m;
  const xs = [16.45, 16.95, 17.45, 17.95, 18.45];
  xs.forEach((x, i) => {
    const body = i === 3 ? paintGreen : paintGrey;
    const f = piece(r, [x, Y, Z0], 0);
    f.box(body, [0, 0.625, 0.3], [0.235, 0.625, 0.3], 0.008);
    for (let k = 0; k < 3; k++) {
      const y = 0.23 + k * 0.39;
      // One drawer does not shut, because of what is in it.
      const out = i === 1 && k === 1 ? 0.16 : 0;
      f.box(body, [0, y, 0.608 + out], [0.215, 0.18, 0.008], 0.004);
      if (out) {
        f.box(darkSteel, [0, y - 0.04, 0.6 + out / 2], [0.2, 0.11, out / 2], 0.002);
        f.box(paper, [0.03, y + 0.1, 0.6 + out / 2], [0.15, 0.05, 0.012], 0, 0.2);
      }
      f.box(chrome, [0, y + 0.08, 0.624 + out], [0.07, 0.01, 0.01], 0.005);
      f.box(paper, [0, y + 0.135, 0.618 + out], [0.045, 0.018, 0.001], 0, 0, false);
    }
    if (i % 2 === 0) {
      f.box(steel, [0.17, 0.65, 0.632], [0.022, 0.55, 0.005], 0.002);
      f.box(brass, [0.17, 1.12, 0.655], [0.028, 0.026, 0.014], 0.006);
      f.pipe(
        chrome,
        [
          [0.155, 1.14, 0.655],
          [0.155, 1.175, 0.655],
          [0.185, 1.175, 0.655],
          [0.185, 1.14, 0.655],
        ],
        0.006,
        8,
      );
    }
  });
}

/** Blinds over a window onto a shaft, drawn, with two slats bent by somebody who looks. */
function blinds(r: RoomKit): void {
  const { paintWhite, darkSteel, plasticWhite } = r.m;
  const f = piece(r, [X0, Y, -10], W);
  r.glow([0.35, 0.5, 0.75]).box(f.p(0, 1.75, 0.008), [0.003, 0.62, 0.82]);
  for (const u of [-0.87, 0, 0.87]) f.box(darkSteel, [u, 1.75, 0.035], [0.025, 0.67, 0.035], 0.006);
  for (const y of [1.08, 2.42]) f.box(darkSteel, [0, y, 0.045], [0.9, 0.025, 0.045], 0.006);
  f.box(plasticWhite, [0, 2.47, 0.1], [0.92, 0.025, 0.04], 0.008);
  for (let i = 0; i < 25; i++) {
    const y = 1.13 + i * 0.052;
    const bent = i === 12 || i === 13;
    if (!bent) {
      f.box(paintWhite, [0, y, 0.095], [0.89, 0.019, 0.003], 0, 0, false);
      continue;
    }
    const s = i === 12 ? -1 : 1;
    f.box(paintWhite, [-0.45, y, 0.095], [0.44, 0.019, 0.003], 0, 0, false);
    f.box(paintWhite, [0.62, y, 0.095], [0.27, 0.019, 0.003], 0, 0, false);
    f.pipe(
      paintWhite,
      [
        [-0.01, y, 0.095],
        [0.17, y + s * 0.045, 0.11],
        [0.35, y, 0.095],
      ],
      0.008,
      5,
    );
  }
  for (const u of [-0.6, 0.6])
    f.pipe(
      plasticWhite,
      [
        [u, 2.45, 0.11],
        [u, 1.12, 0.11],
      ],
      0.003,
      4,
    );
}

function cactus(r: RoomKit, at: V3): void {
  const { leaf, soil, fabricOrange, plasticWhite } = r.m;
  const f = piece(r, at, 0);
  f.lathe(
    fabricOrange,
    [0, 0, 0],
    [
      [0, 0.001],
      [0, 0.065],
      [0.12, 0.085],
      [0.14, 0.085],
      [0.14, 0.072],
      [0.12, 0.07],
    ],
    20,
  );
  f.lathe(
    soil,
    [0, 0, 0],
    [
      [0.125, 0.071],
      [0.13, 0.001],
    ],
    16,
  );
  f.pipe(
    leaf,
    [
      [0, 0.12, 0],
      [0, 0.4, 0],
    ],
    0.048,
    10,
  );
  f.pipe(
    leaf,
    [
      [0.03, 0.22, 0],
      [0.11, 0.24, 0],
      [0.115, 0.34, 0],
    ],
    0.028,
    8,
  );
  f.pipe(
    leaf,
    [
      [-0.03, 0.27, 0],
      [-0.09, 0.29, 0.01],
      [-0.095, 0.35, 0.01],
    ],
    0.023,
    8,
  );
  const rand = random(41);
  for (let i = 0; i < 40; i++) {
    const a = rand() * Math.PI * 2;
    f.box(
      plasticWhite,
      [Math.cos(a) * 0.05, 0.16 + rand() * 0.23, Math.sin(a) * 0.05],
      [0.006, 0.001, 0.001],
      0,
      -a,
      false,
    );
  }
}

/** The corner where he sleeps. */
function bed(r: RoomKit): void {
  const { fabricCream, fabricBlue, walnut, darkSteel, rubber } = r.m;
  sofa(r, [9.78, Y, -4.3], W, 2.1, r.m.fabricGreen);
  const f = piece(r, [9.78, Y, -4.3], W);
  f.box(fabricCream, [0.62, 0.53, 0.02], [0.22, 0.07, 0.24], 0.065, 0.22);
  // A blanket thrown over the other end, down to the floor.
  f.box(fabricBlue, [-0.45, 0.462, 0.1], [0.4, 0.018, 0.33], 0.016, -0.08);
  f.box(fabricBlue, [-0.5, 0.25, 0.44], [0.33, 0.21, 0.014], 0.012, -0.08);
  const t = piece(r, [10.9, Y, -4.3], 0);
  t.box(walnut, [0, 0.43, 0], [0.3, 0.02, 0.4], 0.008);
  for (const u of [-0.25, 0.25])
    for (const out of [-0.35, 0.35])
      t.box(darkSteel, [u, 0.205, out], [0.015, 0.205, 0.015], 0.004);
  // Slippers, not quite side by side.
  for (const [u, turn] of [
    [0.1, 1.5],
    [-0.05, 1.85],
  ] as const) {
    f.box(rubber, [u + 0.75, 0.012, 0.66], [0.05, 0.012, 0.12], 0.01, turn - 1.6);
    f.box(fabricBlue, [u + 0.75, 0.04, 0.69], [0.052, 0.02, 0.06], 0.018, turn - 1.6);
  }
}

/** What has been taken from people, shelved and labelled, and a coat stand with a dressing gown. */
function confiscated(r: RoomKit): void {
  const {
    darkSteel,
    cardboard,
    paper,
    plasticBlack,
    plasticGrey,
    paintBeige,
    walnut,
    fabricBlue,
    fabricRed,
    brass,
    paintWhite,
    steel,
  } = r.m;
  const rand = random(53);
  const f = piece(r, [X1, Y, -10.9], E);
  for (const u of [-0.95, 0, 0.95])
    for (const out of [0.03, 0.42]) f.box(darkSteel, [u, 1.0, out], [0.018, 1.0, 0.018], 0.004);
  for (const y of [0.12, 0.66, 1.2, 1.74]) {
    f.box(steel, [0, y, 0.225], [0.97, 0.01, 0.215], 0.003);
    for (let u = -0.88; u < 0.7;) {
      const w = 0.22 + rand() * 0.18;
      const h = 0.16 + rand() * 0.24;
      const m = [cardboard, cardboard, plasticGrey, paintBeige, plasticBlack][
        Math.floor(rand() * 5)
      ]!;
      f.box(
        m,
        [u + w / 2, y + 0.011 + h / 2, 0.23],
        [w / 2, h / 2, 0.17],
        0.012,
        (rand() - 0.5) * 0.15,
      );
      f.box(paper, [u + w / 2, y + 0.011 + h * 0.55, 0.408], [0.05, 0.03, 0.001], 0, 0, false);
      u += w + 0.03 + rand() * 0.14;
    }
  }
  // A whiteboard frame, wiped often, never clean.
  const b = piece(r, [X1, Y, -8.5 - 1.1], E);
  b.box(steel, [0, 1.55, 0.008], [0.62, 0.47, 0.008], 0.004);
  b.box(paintWhite, [0, 1.55, 0.017], [0.59, 0.44, 0.002], 0);
  b.box(steel, [0, 1.07, 0.045], [0.45, 0.01, 0.035], 0.004);
  // Coat stand.
  const c = piece(r, [9.75, Y, -2.75], 0);
  c.lathe(
    darkSteel,
    [0, 0, 0],
    [
      [0, 0.001],
      [0, 0.22],
      [0.02, 0.2],
      [0.04, 0.025],
    ],
    20,
  );
  c.pipe(
    walnut,
    [
      [0, 0.02, 0],
      [0, 1.75, 0],
    ],
    0.022,
    10,
  );
  for (let i = 0; i < 4; i++) {
    const [x, z] = [Math.cos(i * 1.57) * 0.13, Math.sin(i * 1.57) * 0.13];
    c.pipe(
      brass,
      [
        [0, 1.66, 0],
        [x, 1.73, z],
      ],
      0.009,
      6,
    );
  }
  c.box(fabricRed, [0.09, 1.3, 0.04], [0.05, 0.3, 0.12], 0.045, 0.2);
  c.box(fabricRed, [0.1, 0.83, 0.04], [0.04, 0.2, 0.14], 0.035, 0.2);
  c.box(fabricBlue, [0.11, 1.02, 0.04], [0.045, 0.02, 0.13], 0.012, 0.2);
  for (const out of [-0.11, 0.17])
    c.pipe(
      fabricRed,
      [
        [0.06, 1.55, out],
        [0.1, 1.2, out + 0.02],
        [0.11, 0.88, out],
      ],
      0.035,
      8,
    );
  // Bob's small fridge beside the bed.
  const i = piece(r, [9.62, Y, -5.85], W);
  i.box(paintWhite, [0, 0.42, 0], [0.26, 0.42, 0.28], 0.035);
  i.box(plasticGrey, [0.17, 0.62, 0.295], [0.012, 0.11, 0.012], 0.006);
  i.box(plasticBlack, [0, 0.855, 0], [0.19, 0.015, 0.14], 0.01);
}

/** A dark rug under the desk, so that the department has a middle. */
function mat(r: RoomKit): void {
  r.slab(r.m.carpetRed, [15.1, Y + 0.001, -6.8], [18.9, Y + 0.012, -3.45], 0.004, false);
  r.slab(r.m.carpetBlue, [15.28, Y + 0.012, -6.62], [18.72, Y + 0.015, -3.63], 0, false);
}

export const security: Design = {
  solids: [
    solid(15.78, Y, -5.55, 18.22, Y + 0.76, -4.55),
    solid(17.6, Y, -4.2, 18.15, Y + 0.9, -3.65),
    solid(12.86, Y, -3.92, 13.04, Y + 1.05, -3.48),
    solid(14.96, Y, -3.92, 15.14, Y + 1.05, -3.48),
    solid(19.6, Y, -5.8, X1, Y + 2.45, -2.9),
    solid(19.1, Y, -3.1, 19.6, Y + 0.7, -2.6),
    solid(16.2, Y, Z0, 18.7, Y + 1.25, -11.38),
    solid(X0, Y, -5.35, 10.22, Y + 0.85, -3.25),
    solid(10.6, Y, -4.7, 11.2, Y + 0.45, -3.9),
    solid(X0, Y, -10.9, 9.45, Y + 2.5, -9.1),
    solid(10, Y, -11.9, 10.6, Y + 0.55, -11.3),
    solid(19.55, Y, -11.9, X1, Y + 2, -9.9),
    solid(9.5, Y, -3.0, 10.0, Y + 1.8, -2.5),
    solid(X0, Y, -6.15, 9.92, Y + 0.87, -5.55),
  ],
  build(r) {
    neon(r, "TRUST NOBODY", [14.6, Y + 2.6, -11.97], "+z", 0.6, [1, 0.1, 0.55]);
    desk(r);
    interrogation(r);
    officeChair(r, [16.8, Y, -6.05], 0.25, r.m.leather);
    // The visitor's chair: wood, no cushion, one leg short.
    chair(r, [17.88, Y, -3.92], Math.PI + 0.15, r.m.oak, r.m.darkSteel);
    gate(r);
    keys(r);
    shredder(r);
    cabinets(r);
    blinds(r);
    bed(r);
    // The cactus on its stool.
    r.slab(r.m.oak, [10.1, Y + 0.5, -11.8], [10.5, Y + 0.55, -11.4], 0.012);
    for (const x of [10.14, 10.46])
      for (const z of [-11.76, -11.44])
        r.slab(r.m.darkSteel, [x - 0.012, Y, z - 0.012], [x + 0.012, Y + 0.5, z + 0.012], 0.003);
    confiscated(r);
    mat(r);
    cableTray(r, [9.4, Y + 3.3, -9.6], [19.9, Y + 3.3, -9.6], Y + 3.7, 7);
    duct(
      r,
      [
        [9.3, Y + 3.3, -4],
        [20, Y + 3.3, -4],
      ],
      0.16,
      Y + 3.7,
    );
    cactus(r, [10.3, Y + 0.55, -11.6]);
    plant(r, [19.5, Y, -11.5], 1.1, 61, r.m.concreteDark);
    const warm: Rgb = [1, 0.9, 0.76];
    for (const [x, z, k] of [
      [11.7, -10.5, 0.2],
      [17.1, -10.5, 0.3],
      [11.7, -5.7, 0.15],
      [14.1, -5.7, 0.35],
      [17.1, -8.7, 0.2],
    ] as const)
      panel(r, [x, Y + 3.7, z], { tint: warm, strength: k * 1.5, range: 7 });
    shine(
      r,
      [19.3, Y + 1.9, -4.35],
      { tint: [0.4, 0.7, 1], strength: 0.12, duty: Duty.always, range: 3, outer: 1.4 },
      [-1, -0.3, 0],
    );
    return [cctv(r)];
  },
};
