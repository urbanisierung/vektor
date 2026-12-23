/** The control room: a wall of screens and two curved rows of consoles that look at it. */
import type { V3 } from "@vektor/shell";
import { cableTray, lockers, monitor, officeChair, piece, plant, table, vent } from "../furnish";
import type { RoomKit } from "../kit";
import { downlight, shine } from "../lamps";
import { dashboard, globe } from "./dashboards";
import { type Design, solid } from "./design";

const Y = 4;
/** The curves turn around this point at the screen wall. */
const [CX, CZ] = [-29.5, 8.1];
const STEP = 0.18;
/** The raised floor of the second row: inner and outer radius, half angle. */
const [IN, OUT, HALF] = [5.9, 8.1, 0.62];
const BLUE: V3 = [0.12, 0.45, 2.4];

const arc = (radius: number, angle: number): [number, number] => [
  CX + radius * Math.cos(angle),
  CZ + radius * Math.sin(angle),
];
/** The yaw of what stands on a curve and faces away from its centre. */
const outwards = (angle: number): number => Math.PI / 2 - angle;

interface Desk {
  radius: number;
  angle: number;
  width: number;
  floor: number;
}
const DESKS: readonly Desk[] = [
  ...[-0.52, -0.26, 0, 0.26, 0.52].map((angle) => ({ radius: 4.3, angle, width: 1.09, floor: Y })),
  ...[-0.51, -0.34, -0.17, 0, 0.17, 0.34, 0.51].map((angle) => ({
    radius: 6.7,
    angle,
    width: 1.11,
    floor: Y + STEP,
  })),
];
/** Chairs: radius, angle, how far turned, floor. */
const CHAIRS: readonly (readonly [number, number, number, number])[] = [
  [5.05, -0.46, 0.2, Y],
  [5.0, 0.2, -0.5, Y],
  [5.1, 0.47, 0.1, Y],
  [7.45, -0.42, -0.3, Y + STEP],
  [7.5, -0.2, 0.8, Y + STEP],
  [7.45, 0.36, 0, Y + STEP],
];
const GLOBE: V3 = [-18.3, Y, 5.8];
const CAPTAIN = { radius: 7.6, angle: 0.02 };
const BOXES = Array.from({ length: 8 }, (_, i) => -HALF + ((i + 0.5) * HALF) / 4);

function screenWall(r: RoomKit): void {
  const { m } = r;
  const posts = [3.5, 4.45, 6.3, 8.1, 9.9, 11.75, 12.7];
  for (const z of posts)
    r.slab(m.darkSteel, [-29.7, Y, z - 0.03], [-29.58, Y + 3.02, z + 0.03], 0.006);
  for (const y of [0.05, 1.07, 2.06, 3.04])
    r.slab(m.darkSteel, [-29.66, Y + y - 0.025, 3.47], [-29.55, Y + y + 0.025, 12.73], 0.005);
  const dim: readonly V3[] = [
    [0.03, 0.14, 0.3],
    [0.02, 0.2, 0.14],
    [0.05, 0.09, 0.26],
    [0.03, 0.17, 0.22],
    [0.1, 0.06, 0.02],
  ];
  let shown = 0;
  [5.4, 7.2, 9.0, 10.8].forEach((z, i) =>
    [0.58, 1.57, 2.56].forEach((y, k) => {
      // One has given up.
      const colour = dim[(i * 2 + k * 3) % dim.length]!;
      const glow: V3 | null =
        i === 3 && k === 0 ? null : [colour[0] * 0.09, colour[1] * 0.09, colour[2] * 0.09];
      monitor(r, [CX, Y + y, z], Math.PI / 2, 1.72, glow);
      if (glow) dashboard(r, [CX, Y + y, z], Math.PI / 2, 1.72, shown++);
    }),
  );
  for (const z of [3.98, 12.22]) {
    r.slab(m.plasticBlack, [-29.55, Y + 0.12, z - 0.39], [-29.5, Y + 3.0, z + 0.39], 0.006);
    for (let i = 0; i < 14; i++)
      r.glow(i === 4 ? [0.8, 0.08, 0.03] : [0.02, 0.22, 0.11]).box(
        [-29.498, Y + 0.35 + i * 0.185, z],
        [0.001, 0.035, 0.3],
      );
  }
  // What reaches the room from all these screens.
  for (const z of [6.3, 9.9])
    shine(
      r,
      [-28.9, Y + 2.9, z],
      { tint: [0.4, 0.7, 1], strength: 0.8, range: 8 },
      [0.85, -0.52, 0],
    );
}

function platform(r: RoomKit): void {
  const { m } = r;
  const n = 24;
  for (let i = 0; i < n; i++) {
    const [a, b] = [-HALF + (i / n) * HALF * 2, -HALF + ((i + 1) / n) * HALF * 2];
    const at = (radius: number, angle: number, y: number): V3 => {
      const [x, z] = arc(radius, angle);
      return [x, Y + y, z];
    };
    r.mesh(m.carpetBlue).face(
      [at(IN, a, STEP), at(OUT, a, STEP), at(OUT, b, STEP), at(IN, b, STEP)],
      [0, 1, 0],
    );
    for (const [radius, s] of [
      [IN, -1],
      [OUT, 1],
    ] as const) {
      const out: V3 = [s * Math.cos(a), 0, s * Math.sin(a)];
      r.mesh(m.darkSteel).face(
        [at(radius, a, 0), at(radius, b, 0), at(radius, b, STEP), at(radius, a, STEP)],
        out,
      );
      r.glow(BLUE).pipe(
        [at(radius + s * 0.008, a, STEP - 0.03), at(radius + s * 0.008, b, STEP - 0.03)],
        0.006,
        5,
      );
    }
  }
  for (const a of [-HALF, HALF]) {
    const [p, q] = [arc(IN, a), arc(OUT, a)];
    r.mesh(m.darkSteel).face(
      [
        [p[0], Y, p[1]],
        [q[0], Y, q[1]],
        [q[0], Y + STEP, q[1]],
        [p[0], Y + STEP, p[1]],
      ],
      [0, 0, Math.sign(a)],
    );
  }
}

function consoleDesk(r: RoomKit, { radius, angle, width, floor }: Desk, i: number): void {
  const { m } = r;
  const [x, z] = arc(radius, angle);
  const yaw = outwards(angle);
  const f = piece(r, [x, floor, z], yaw);
  const h = width / 2;
  f.box(m.darkSteel, [0, 0.73, 0], [h, 0.02, 0.4], 0.008);
  // A leather pad where the elbows go.
  f.box(m.leather, [0, 0.752, 0.2], [h - 0.1, 0.003, 0.14], 0.002);
  f.box(m.rubber, [0, 0.735, 0.4], [h - 0.01, 0.022, 0.022], 0.02);
  f.box(m.darkSteel, [0, 0.4, -0.34], [h - 0.02, 0.31, 0.016], 0.004);
  f.box(m.perforated, [0, 0.4, -0.358], [h - 0.12, 0.22, 0.002], 0);
  for (const s of [-1, 1])
    f.box(m.darkSteel, [s * (h - 0.03), 0.355, 0], [0.022, 0.355, 0.36], 0.006);
  r.glow(BLUE).box(f.p(0, 0.7, -0.3), [h - 0.06, 0.006, 0.012], 0, yaw);
  f.box(m.darkSteel, [0, 0.85, -0.29], [0.02, 0.1, 0.02], 0.004);
  f.box(m.darkSteel, [0, 0.88, -0.27], [0.32, 0.012, 0.012], 0.003);
  const glows: readonly V3[] = [
    [0.02, 0.08, 0.18],
    [0.015, 0.12, 0.07],
    [0.035, 0.05, 0.15],
  ];
  const at = (u: number): V3 => f.p(u, 0.98, -0.24);
  for (const [k, s] of [-1, 1].entries()) {
    const [mid, turned] = [at(s * 0.25), yaw - s * 0.16];
    // One of them is off, and has been since the move.
    const on = i !== 5 || k === 0;
    const [red, green, blue] = glows[(i + k) % 3]!;
    monitor(r, mid, turned, 0.46, on ? [red * 0.3, green * 0.3, blue * 0.3] : null);
    if (on) dashboard(r, mid, turned, 0.46, i * 2 + k * 5);
  }
}

function deskLamp(r: RoomKit, { radius, angle, floor }: Desk, u: number): void {
  const [x, z] = arc(radius, angle);
  const f = piece(r, [x, floor + 0.75, z], outwards(angle));
  const group = r.kit.group();
  f.lathe(
    r.m.brass,
    [u, 0, -0.02],
    [
      [0, 0.001],
      [0, 0.07],
      [0.018, 0.06],
      [0.022, 0.001],
    ],
    16,
  );
  f.pipe(
    r.m.brass,
    [
      [u, 0.015, -0.02],
      [u, 0.26, -0.1],
      [u - 0.08, 0.34, 0.04],
    ],
    0.008,
    8,
  );
  f.lathe(
    r.m.paintGreen,
    [u - 0.08, 0.3, 0.05],
    [
      [0, 0.065],
      [0.04, 0.05],
      [0.065, 0.001],
    ],
    16,
  );
  r.glow([4, 2.8, 1.5], undefined, group).box(
    f.p(u - 0.08, 0.305, 0.05),
    [0.035, 0.006, 0.035],
    0.005,
  );
  shine(r, f.p(u - 0.08, 0.29, 0.05), { group, tint: [1, 0.72, 0.42], strength: 0.16, range: 2.4 });
}

function captainsChair(r: RoomKit): void {
  const { m } = r;
  const [x, z] = arc(CAPTAIN.radius, CAPTAIN.angle);
  const yaw = outwards(CAPTAIN.angle) + Math.PI + 0.25;
  const at: V3 = [x, Y + STEP, z];
  officeChair(r, at, yaw, m.leather);
  const f = piece(r, at, yaw);
  f.box(m.leather, [0, 1.19, -0.34], [0.15, 0.09, 0.05], 0.04);
  for (const s of [-1, 1]) {
    f.box(m.leather, [s * 0.3, 0.72, 0.02], [0.06, 0.035, 0.18], 0.028);
    f.box(m.brass, [s * 0.3, 0.705, 0.205], [0.035, 0.018, 0.012], 0.006);
    f.box(m.leather, [s * 0.235, 0.86, -0.255], [0.04, 0.22, 0.05], 0.03);
  }
}

/** The empty incident board. Its cork is just behind the plane where things are pinned, z 13.7. */
function board(r: RoomKit): void {
  const { m } = r;
  r.slab(m.walnut, [-26.8, Y, 13.73], [-23.2, Y + 2.45, 14], 0.012);
  r.slab(m.cardboard, [-26.55, Y + 0.85, 13.702], [-23.45, Y + 2.25, 13.73], 0.002);
  for (const y of [0.82, 2.28])
    r.slab(m.brass, [-26.6, Y + y - 0.03, 13.68], [-23.4, Y + y + 0.03, 13.73], 0.012);
  for (const x of [-26.58, -23.42])
    r.slab(m.brass, [x - 0.03, Y + 0.852, 13.682], [x + 0.03, Y + 2.248, 13.728], 0.012);
  for (const x of [-25.85, -24.15]) {
    const group = r.kit.group();
    r.mesh(m.brass).pipe(
      [
        [x, Y + 2.4, 13.73],
        [x, Y + 2.56, 13.62],
        [x, Y + 2.54, 13.42],
      ],
      0.012,
      8,
    );
    r.mesh(m.brass).pipe(
      [
        [x - 0.35, Y + 2.54, 13.42],
        [x + 0.35, Y + 2.54, 13.42],
      ],
      0.035,
      12,
    );
    r.glow([5, 3.8, 2.4], undefined, group).box([x, Y + 2.502, 13.43], [0.32, 0.004, 0.016]);
    shine(
      r,
      [x, Y + 2.48, 13.4],
      { group, tint: [1, 0.8, 0.55], strength: 0.22, range: 2.8 },
      [0, -0.93, 0.36],
    );
  }
}

function build(r: RoomKit): void {
  const { m } = r;
  screenWall(r);
  platform(r);
  DESKS.forEach((d, i) => consoleDesk(r, d, i));
  deskLamp(r, DESKS[0]!, 0.3);
  deskLamp(r, DESKS[6]!, -0.2);
  deskLamp(r, DESKS[10]!, 0.3);
  CHAIRS.forEach(([radius, angle, turn, floor]) => {
    const [x, z] = arc(radius, angle);
    officeChair(r, [x, floor, z], outwards(angle) + Math.PI + turn);
  });
  captainsChair(r);
  board(r);

  lockers(r, [-19, Y, 2.3], 0, [3, 1.9, 0.45], 5, 1, m.paintBlack);
  for (let i = 0; i < 5; i++)
    r.glow(i === 1 ? [3, 1.4, 0.05] : [0.1, 2, 0.5]).box(
      [-20.3 + i * 0.6, Y + 1.72, 2.755],
      [0.012, 0.006, 0.002],
    );
  table(r, [-12.5, Y, 12.55], 0, [1.2, 0.75, 0.7], m.walnut);
  plant(r, [-9, Y, 2.95], 1.3, 41);

  // Baffles under the ceiling, one hanging askew.
  for (let i = 0; i < 17; i++) {
    const x = -28.4 + i * 1.2;
    const drop = i === 11 ? 0.06 : 0;
    r.slab(
      m.fabricBlue,
      [x - 0.025, Y + 3.48 - drop, 2.9],
      [x + 0.025, Y + 3.698 - drop, 13.5],
      0.01,
    );
  }
  for (const at of [
    [-25.8, 4],
    [-19.8, 4],
    [-13.8, 4],
    [-16.2, 12.4],
  ] as const)
    downlight(r, [at[0], Y + 3.7, at[1]], { tint: [0.82, 0.92, 1], strength: 2.6, range: 8 });
  cableTray(r, [-29.4, Y + 3.1, 2.6], [-16, Y + 3.1, 2.6], Y + 3.7, 6);
  vent(r, [-19.2, Y + 3.7, 12.6]);
}

export const noc: Design = {
  solids: [
    solid(-29.7, Y, 3.47, -29.4, Y + 3.05, 12.73),
    ...BOXES.map((angle) => {
      const [x, z] = arc((IN + OUT) / 2, angle);
      const [w, d] = [(OUT * HALF) / 8, (OUT - IN) / 2];
      return { ...solid(x - w, Y, z - d, x + w, Y + STEP, z + d), yaw: outwards(angle) };
    }),
    ...DESKS.map(({ radius, angle, width, floor }) => {
      const [x, z] = arc(radius, angle);
      const box = solid(x - width / 2, floor, z - 0.4, x + width / 2, floor + 0.75, z + 0.4);
      return { ...box, yaw: outwards(angle) };
    }),
    ...[...CHAIRS, [CAPTAIN.radius, CAPTAIN.angle, 0, Y + STEP] as const].map(
      ([radius, angle, , floor]) => {
        const [x, z] = arc(radius, angle);
        return solid(x - 0.22, floor, z - 0.22, x + 0.22, floor + 0.9, z + 0.22);
      },
    ),
    solid(GLOBE[0] - 0.75, Y, GLOBE[2] - 0.75, GLOBE[0] + 0.75, Y + 2.4, GLOBE[2] + 0.75),
    solid(-26.8, Y, 13.7, -23.2, Y + 2.45, 14),
    solid(-20.5, Y, 2.3, -17.5, Y + 1.9, 2.75),
    solid(-13.1, Y, 12.2, -11.9, Y + 0.75, 12.9),
    solid(-9.2, Y, 2.75, -8.8, Y + 1.0, 3.15),
  ],
  build(r) {
    build(r);
    return [globe(r, GLOBE)];
  },
};
