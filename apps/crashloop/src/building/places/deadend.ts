/** The corridor to Legacy. Facilities stopped replacing bulbs here and started storing chairs. */
import type { Rgb } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { chair, piece } from "../furnish";
import type { RoomKit } from "../kit";
import { Duty } from "../kit";
import { shine } from "../lamps";
import { random } from "../outside";
import { type Design, type Part, solid } from "./design";

const [X0, X1, Z0, TOP] = [20.3, 22.3, -22.2, 3.7];
/** Bare bulbs along the corridor: x, z, and whether they still burn. */
const BULBS = [
  [20.8, -4.2, true],
  [21.8, -7.3, false],
  [20.8, -10.4, true],
  [21.8, -13.5, false],
  [20.8, -16.6, false],
  [21.8, -19.6, true],
] as const;
const PLASTIC = { baseColor: [0.75, 0.82, 0.7] as Rgb, roughness: 0.25, opacity: 0.4 };

function bulbs(r: RoomKit): Part {
  const { cableBlack, plasticBlack, glass } = r.m;
  const lamps = BULBS.map(([x, z, on], i) => {
    const y = 2.75 + (i % 3) * 0.07;
    r.mesh(cableBlack, false).pipe(
      [
        [x, TOP, z],
        [x + 0.01, (TOP + y) / 2, z + 0.015],
        [x, y + 0.11, z],
      ],
      0.005,
      5,
    );
    r.mesh(plasticBlack, false).box([x, y + 0.085, z], [0.025, 0.035, 0.025], 0.008);
    if (!on) {
      r.mesh(glass, false).box([x, y, z], [0.04, 0.052, 0.04], 0.034);
      return undefined;
    }
    const group = r.kit.group(Duty.always);
    r.glow([9, 5.4, 2], undefined, group).box([x, y, z], [0.04, 0.052, 0.04], 0.034);
    return r.kit.lamp(
      {
        kind: 1,
        position: [x, y - 0.08, z],
        direction: [0, -1, 0],
        color: [4.2, 2.7, 1.3],
        range: 6,
        outer: 1.5,
        inner: 0.4,
      },
      group,
    );
  });
  const sick = lamps[5]!;
  let step = -1;
  return {
    update(_, time) {
      const now = Math.floor(time * 12);
      if (now === step) return;
      step = now;
      r.kit.dim(sick, now % 29 < 4 ? 0.15 : 1);
    },
  };
}

/** Chairs stacked for a party that was cancelled, one stack leaning. */
function stacks(r: RoomKit): void {
  const colours = [r.m.plasticWhite, r.m.fabricOrange, r.m.plasticGrey, r.m.paintBlue];
  for (const [s, [z, n]] of (
    [
      [-8.4, 6],
      [-9.05, 4],
      [-9.7, 7],
    ] as const
  ).entries())
    for (let i = 0; i < n; i++)
      chair(
        r,
        [20.6 + i * 0.006, i * 0.11, z + i * 0.012 * (s === 2 ? 1 : 0)],
        Math.PI / 2,
        colours[s]!,
        r.m.steel,
      );
  // One did not make it onto a stack.
  chair(r, [20.75, 0, -10.6], 2.3, colours[3]!, r.m.steel);
}

/** A yellow sign over a floor that was last wet years ago. */
function wetFloor(r: RoomKit): void {
  const { paintYellow, plasticBlack } = r.m;
  const at: V3 = [20.75, 0, -13.3];
  for (const s of [-1, 1]) {
    r.mesh(paintYellow).prism(
      [
        [-0.16, 0],
        [0.16, 0],
        [0.1, 0.62],
        [-0.1, 0.62],
      ],
      [at[0], 0.008, at[2] + s * 0.1],
      [1, 0, 0],
      [0, 0.987, -s * 0.16],
      0.008,
    );
    // Somebody slipping, as far as a few boxes can.
    const z = (y: number): number => at[2] + s * (0.1 - y * 0.162 + 0.011);
    const bit = (u: number, y: number, hw: number, hh: number): void =>
      r.mesh(plasticBlack, false).box([at[0] + u, y, z(y)], [hw, hh, 0.001], 0);
    bit(0.02, 0.43, 0.018, 0.018);
    bit(0, 0.36, 0.045, 0.012);
    bit(-0.02, 0.31, 0.014, 0.04);
    bit(0.025, 0.27, 0.045, 0.01);
    bit(0, 0.2, 0.08, 0.005);
  }
  r.slab(
    paintYellow,
    [at[0] - 0.11, 0.615, at[2] - 0.02],
    [at[0] + 0.11, 0.65, at[2] + 0.02],
    0.008,
  );
}

/** Two posts with red and white tape in front of a heap that should not be asked about. */
function barrier(r: RoomKit): void {
  const { paintRed, paintWhite, paintBlack, darkSteel, cardboard, plasticGrey, paintBeige, oak } =
    r.m;
  const ends = [-15.55, -14.35] as const;
  for (const z of ends) {
    r.slab(paintBlack, [20.85, 0, z - 0.11], [21.07, 0.035, z + 0.11], 0.012);
    r.mesh(darkSteel).pipe(
      [
        [20.96, 0.03, z],
        [20.96, 0.98, z],
      ],
      0.02,
      10,
    );
  }
  for (const y of [0.92, 0.62])
    for (let i = 0; i < 12; i++) {
      const z = (k: number): number => ends[0] + (k / 12) * (ends[1] - ends[0]);
      const h = (k: number): number => y - Math.sin((k / 12) * Math.PI) * (y > 0.8 ? 0.05 : 0.13);
      r.mesh(i % 2 ? paintWhite : paintRed, false).grid(
        (
          [
            [
              [20.96, h(i) - 0.035, z(i)],
              [20.96, h(i + 1) - 0.035, z(i + 1)],
            ],
            [
              [20.96, h(i) + 0.035, z(i)],
              [20.96, h(i + 1) + 0.035, z(i + 1)],
            ],
          ] as V3[][]
        ).toReversed(),
      );
    }
  r.slab(cardboard, [20.32, 0, -15.45], [20.82, 0.42, -14.9], 0.015);
  r.slab(cardboard, [20.34, 0.42, -15.35], [20.74, 0.72, -14.98], 0.012);
  r.slab(plasticGrey, [20.32, 0, -14.88], [20.75, 0.3, -14.45], 0.03);
  r.slab(paintBeige, [20.36, 0.3, -14.82], [20.7, 0.62, -14.5], 0.05);
  r.mesh(oak).pipe(
    [
      [20.7, 0.02, -15.6],
      [20.33, 1.6, -15.65],
    ],
    0.016,
    8,
  );
  r.slab(cardboard, [20.6, 0, -15.72], [20.84, 0.08, -15.52], 0.02);
}

/** Clear strips in a steel frame at the way into Legacy, grubby and never quite still. */
function curtain(r: RoomKit): void {
  const { darkSteel, chrome, paintYellow, plasticBlack } = r.m;
  const x = X1 - 0.02;
  for (const z of [-20.66, -19.34]) {
    r.slab(darkSteel, [x - 0.07, 0, z - 0.06], [x + 0.02, 2.46, z + 0.06], 0.008);
    for (let y = 0.1; y < 0.7; y += 0.2)
      r.slab(
        y % 0.4 < 0.2 ? paintYellow : plasticBlack,
        [x - 0.076, y, z - 0.062],
        [x - 0.07, y + 0.2, z + 0.062],
        0,
        false,
      );
  }
  r.slab(darkSteel, [x - 0.09, 2.4, -20.72], [x + 0.02, 2.56, -19.28], 0.012);
  r.slab(chrome, [x - 0.1, 2.43, -20.62], [x - 0.09, 2.47, -19.38], 0.004);
  const rand = random(5);
  for (let i = 0; i < 9; i++) {
    const z = -20.54 + i * 0.135;
    const lean = (rand() - 0.5) * 0.07 + (i === 3 ? -0.06 : i === 4 ? 0.07 : 0);
    const at = x - 0.03 - (i % 2) * 0.012;
    const strip = [1, 2, 3].map((k): V3[] => {
      const t = (k - 1) / 2;
      return [
        [at - lean * t, 2.4 - 1.18 * (k - 1), z - 0.075 + lean * t],
        [at - lean * t, 2.4 - 1.18 * (k - 1), z + 0.075 + lean * t],
      ];
    });
    r.mesh(r.kit.shared(PLASTIC), false).grid(strip);
    r.mesh(r.kit.shared(PLASTIC), false).grid(strip.map((row) => row.toReversed()));
  }
}

/** Seams, a lifted corner and the patch somebody cut from another floor. */
function lino(r: RoomKit): void {
  const { rubber, lino: old, fabricGreen, darkSteel } = r.m;
  for (const z of [-5.1, -9.2, -12.3, -17.8])
    r.slab(rubber, [X0, 0.001, z], [X1, 0.002, z + 0.008], 0, false);
  r.slab(fabricGreen, [21.2, 0.001, -11.9], [21.9, 0.004, -11.2], 0, false);
  r.slab(darkSteel, [21.21, 0.004, -11.89], [21.89, 0.005, -11.87], 0, false);
  r.mesh(old).face(
    [
      [21.3, 0.004, -5.1],
      [21.62, 0.004, -5.1],
      [21.5, 0.07, -5.33],
    ],
    [0, 1, 0],
  );
}

/** Institutional green to shoulder height, two doors that were bricked up in all but looks, a radiator. */
function walls(r: RoomKit): void {
  const { tilesGreen, darkSteel, paintGrey, paintBeige, brass, copper, paintWhite } = r.m;
  const sides = [
    [X0, 1, [[-22.2, -2.3]]],
    [
      X1,
      -1,
      [
        [-19.28, -2.3],
        [-22.2, -20.72],
      ],
    ],
  ] as const;
  for (const [x, d, spans] of sides)
    for (const [z0, z1] of spans) {
      const slab = (y0: number, y1: number, out: number, m = tilesGreen): void =>
        r.slab(
          m,
          [Math.min(x, x + d * out), y0, z0],
          [Math.max(x, x + d * out), y1, z1],
          0.003,
          false,
        );
      slab(0.1, 1.32, 0.008);
      slab(1.32, 1.37, 0.022, darkSteel);
      slab(0, 0.1, 0.018, darkSteel);
    }
  // Doors nobody has a key for.
  for (const [x, z, yaw] of [
    [X0, -6.6, Math.PI / 2],
    [X1, -13.8, -Math.PI / 2],
  ] as const) {
    const f = piece(r, [x, 0, z], yaw);
    for (const u of [-0.52, 0.52]) f.box(darkSteel, [u, 1.08, 0.03], [0.05, 1.08, 0.03], 0.006);
    f.box(darkSteel, [0, 2.2, 0.03], [0.57, 0.04, 0.03], 0.006);
    f.box(paintGrey, [0, 1.07, 0.028], [0.47, 1.06, 0.012], 0.004);
    for (const y of [0.55, 1.55]) f.box(paintGrey, [0, y, 0.042], [0.34, 0.33, 0.004], 0.003);
    f.box(brass, [0.36, 1.05, 0.06], [0.014, 0.055, 0.018], 0.008);
    f.box(paintWhite, [0, 1.95, 0.045], [0.14, 0.05, 0.003], 0.002);
  }
  const f = piece(r, [X1, 0, -4.6], -Math.PI / 2);
  for (let i = 0; i < 12; i++)
    f.box(paintBeige, [-0.55 + i * 0.1, 0.5, 0.07], [0.035, 0.32, 0.045], 0.02);
  for (const y of [0.24, 0.76])
    f.pipe(
      paintBeige,
      [
        [-0.62, y, 0.07],
        [0.62, y, 0.07],
      ],
      0.022,
      8,
    );
  f.pipe(
    copper,
    [
      [0.62, 0.24, 0.07],
      [0.7, 0.24, 0.04],
      [0.7, 0, 0.04],
    ],
    0.014,
    8,
  );
  // Pipes that go where the money went.
  for (const [y, radius] of [
    [2.55, 0.035],
    [2.68, 0.022],
  ] as const) {
    r.mesh(y > 2.6 ? copper : paintGrey).pipe(
      [
        [X0 + 0.06, y, -2.3],
        [X0 + 0.06, y, Z0],
      ],
      radius,
      10,
    );
    for (let z = -3.4; z > Z0; z -= 2.6)
      r.slab(
        darkSteel,
        [X0, y - 0.015, z - 0.015],
        [X0 + 0.06, y + 0.015, z + 0.015],
        0.002,
        false,
      );
  }
  // A noticeboard from a time of notices.
  const b = piece(r, [X0, 0, -11.9], Math.PI / 2);
  b.box(r.m.oak, [0, 1.75, 0.012], [0.45, 0.32, 0.012], 0.004);
  b.box(r.m.cardboard, [0, 1.75, 0.025], [0.41, 0.28, 0.002], 0);
}

export const deadend: Design = {
  solids: [
    solid(X0, 0, -10.9, 20.98, 1.5, -8.1),
    solid(20.55, 0, -13.45, 20.95, 0.65, -13.15),
    solid(X0, 0, -15.72, 21.07, 1.0, -14.25),
    solid(21.75, 0, -6.85, X1, 0.74, -5.95),
  ],
  build(r) {
    walls(r);
    stacks(r);
    wetFloor(r);
    barrier(r);
    curtain(r);
    lino(r);
    // A school desk that nobody has claimed.
    const f = piece(r, [22.03, 0, -6.4], -Math.PI / 2);
    f.box(r.m.oak, [0, 0.72, 0], [0.44, 0.02, 0.26], 0.008);
    for (const u of [-0.38, 0.38])
      for (const out of [-0.2, 0.2])
        f.box(r.m.paintGreen, [u, 0.35, out], [0.018, 0.35, 0.018], 0.006);
    // A fuse box at the far end.
    r.slab(r.m.paintGrey, [20.7, 1.2, Z0], [21.2, 1.9, Z0 + 0.1], 0.012);
    r.mesh(r.m.cableBlack).pipe(
      [
        [20.8, 1.9, Z0 + 0.03],
        [20.8, 3.0, Z0 + 0.03],
        [20.45, 3.1, Z0 + 0.03],
        [20.33, 3.1, -18],
        [20.33, 3.0, -9],
      ],
      0.016,
      6,
    );
    // The one that still works by the door from the spine.
    shine(
      r,
      [21.3, 2.6, -21],
      { tint: [1, 0.5, 0.2], strength: 0.05, duty: Duty.always, range: 3, outer: 1.4 },
      [0.4, -0.9, 0],
    );
    return [bulbs(r)];
  },
};
