/** Furniture and services that several places share. Everything is real size, bevelled, and stands on `at`. */
import type { MaterialId } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import { local, type RoomKit } from "./kit";
import { Quick } from "./mesher";
import { random } from "./outside";

type Path = readonly V3[];

/** Puts boxes and pipes of one piece of furniture: u right, y up, out towards who looks at its front (`yaw` turns +Z there). */
export function piece(r: RoomKit, at: V3, yaw: number) {
  const p = (u: number, y: number, out: number): V3 => local(at, yaw, u, y, out);
  return {
    p,
    /** Middle and half extents. */
    box(
      material: MaterialId,
      [u, y, out]: V3,
      half: V3,
      bevel = 0.005,
      turn = 0,
      shadow = true,
    ): void {
      r.mesh(material, shadow).box(p(u, y, out), half, bevel, yaw + turn);
    },
    pipe(material: MaterialId, path: Path, radius: number, segments = 8): void {
      r.mesh(material).pipe(
        path.map((q) => p(...q)),
        radius,
        segments,
      );
    },
    /** Profile of height and radius around a vertical axis through u, out. */
    lathe(
      material: MaterialId,
      [u, y, out]: V3,
      profile: readonly (readonly [number, number])[],
      segments = 24,
    ): void {
      r.mesh(material).lathe(profile, segments, p(u, y, out), "y");
    },
  };
}

/** A table: `size` is width, height, depth. Round steel legs, a top with an edge. */
export function table(
  r: RoomKit,
  at: V3,
  yaw: number,
  [w, h, d]: V3,
  top = r.m.oak,
  legs = r.m.paintBlack,
): void {
  const f = piece(r, at, yaw);
  f.box(top, [0, h - 0.015, 0], [w / 2, 0.015, d / 2], 0.004);
  f.box(legs, [0, h - 0.055, d / 2 - 0.09], [w / 2 - 0.09, 0.022, 0.012]);
  f.box(legs, [0, h - 0.055, -d / 2 + 0.09], [w / 2 - 0.09, 0.022, 0.012]);
  for (const s of [-1, 1]) {
    f.box(legs, [s * (w / 2 - 0.09), h - 0.055, 0], [0.012, 0.022, d / 2 - 0.09]);
    for (const e of [-1, 1])
      f.box(
        legs,
        [s * (w / 2 - 0.09), (h - 0.03) / 2, e * (d / 2 - 0.09)],
        [0.02, (h - 0.03) / 2, 0.02],
      );
  }
}

/** The points on the edge of a grid, once around. */
const edge = (rows: V3[][]): V3[] => [
  ...rows[0]!,
  ...rows.slice(1, -1).map((row) => row.at(-1)!),
  ...rows.at(-1)!.toReversed(),
  ...rows
    .slice(1, -1)
    .toReversed()
    .map((row) => row[0]!),
];

/** A moulded sheet along a line of half width, height and depth. Its sides curl up around who sits in it. */
function moulded(
  m: Mesher,
  place: (u: number, y: number, out: number) => V3,
  line: Path,
  curl: number,
  thick: number,
): void {
  const face: V3[][] = [];
  const back: V3[][] = [];
  line.forEach(([half, y, out], i) => {
    const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
    const n = Math.hypot(b[1] - a[1], b[2] - a[2]);
    // Straight up from the sheet.
    const [ny, nout] = [(a[2] - b[2]) / n, (b[1] - a[1]) / n];
    const bend = curl * Math.sin((Math.PI * (i + 0.6)) / line.length);
    const row = (lift: number): V3[] =>
      Array.from({ length: 11 }, (_, k) => {
        const u = k / 5 - 1;
        const d = bend * Math.abs(u) ** 3 + lift * (1 - 0.6 * Math.abs(u) ** 6);
        return place(u * half, y + ny * d, out + nout * d);
      });
    face.push(row(thick / 2));
    back.push(row(-thick / 2));
  });
  m.grid(face);
  m.grid(back.toReversed());
  // The rim closes both skins.
  m.grid([edge(back), edge(face)], true);
}

/** The shell of a chair from its front lip to the top. */
const SEAT: Path = [
  [0.15, 0.425, 0.225],
  [0.195, 0.44, 0.19],
  [0.215, 0.443, 0.1],
  [0.222, 0.436, 0],
  [0.222, 0.438, -0.09],
  [0.22, 0.462, -0.155],
  [0.216, 0.52, -0.195],
  [0.21, 0.6, -0.22],
  [0.202, 0.69, -0.243],
  [0.185, 0.77, -0.263],
  [0.15, 0.815, -0.274],
  [0.09, 0.83, -0.278],
];
/** The back of an office chair. It leans a little. */
const BACK: Path = [
  [0.13, 0.545, -0.262],
  [0.19, 0.56, -0.258],
  [0.216, 0.61, -0.25],
  [0.226, 0.69, -0.246],
  [0.226, 0.78, -0.254],
  [0.22, 0.87, -0.268],
  [0.208, 0.96, -0.288],
  [0.185, 1.03, -0.305],
  [0.14, 1.065, -0.314],
];

/** Swivel chair with five castors, mesh back and arms. Faces +out. */
export function officeChair(r: RoomKit, at: V3, yaw: number, seat = r.m.fabricGrey): void {
  const f = piece(r, at, yaw);
  const { plasticBlack, rubber, chrome } = r.m;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    f.pipe(
      plasticBlack,
      [
        [0, 0.1, 0],
        [c * 0.16, 0.1, s * 0.16],
        [c * 0.31, 0.07, s * 0.31],
      ],
      0.02,
      6,
    );
    f.box(rubber, [c * 0.31, 0.03, s * 0.31], [0.024, 0.03, 0.024], 0.012, a);
  }
  f.pipe(
    chrome,
    [
      [0, 0.08, 0],
      [0, 0.42, 0],
    ],
    0.025,
    12,
  );
  f.box(plasticBlack, [0, 0.42, 0], [0.12, 0.02, 0.14], 0.01);
  f.box(seat, [0, 0.475, 0.02], [0.245, 0.04, 0.235], 0.035);
  f.pipe(
    plasticBlack,
    [
      [0, 0.42, -0.14],
      [0, 0.46, -0.27],
      [0, 0.72, -0.3],
    ],
    0.022,
    8,
  );
  moulded(r.mesh(seat), f.p, BACK, 0.05, 0.042);
  for (const s of [-1, 1]) {
    f.pipe(
      plasticBlack,
      [
        [s * 0.2, 0.44, 0],
        [s * 0.28, 0.46, 0],
        [s * 0.285, 0.67, 0],
      ],
      0.014,
      8,
    );
    f.box(plasticBlack, [s * 0.285, 0.68, 0.03], [0.035, 0.013, 0.12], 0.01);
  }
}

/** Shell chair on four thin legs, for meetings and eating. */
export function chair(
  r: RoomKit,
  at: V3,
  yaw: number,
  shell = r.m.plasticWhite,
  legs = r.m.oak,
): void {
  const f = piece(r, at, yaw);
  for (const s of [-1, 1])
    for (const e of [-1, 1])
      f.pipe(
        legs,
        [
          [s * 0.21, 0, e * 0.21],
          [s * 0.14, 0.43, e * 0.13],
        ],
        0.013,
        8,
      );
  moulded(r.mesh(shell), f.p, SEAT, 0.055, 0.009);
}

/** Two or more seats with cushions; `w` metres wide, 0.85 deep. */
export function sofa(r: RoomKit, at: V3, yaw: number, w: number, fabric = r.m.fabricGrey): void {
  const f = piece(r, at, yaw);
  const n = Math.max(1, Math.round((w - 0.36) / 0.75));
  const each = (w - 0.36) / n;
  for (const s of [-1, 1])
    for (const e of [-0.34, 0.34])
      f.pipe(
        r.m.oak,
        [
          [s * (w / 2 - 0.12), 0, e],
          [s * (w / 2 - 0.14), 0.14, e],
        ],
        0.02,
        8,
      );
  f.box(fabric, [0, 0.22, 0], [w / 2, 0.08, 0.42], 0.03);
  f.box(fabric, [0, 0.5, -0.33], [w / 2, 0.3, 0.1], 0.05);
  for (const s of [-1, 1]) f.box(fabric, [s * (w / 2 - 0.09), 0.42, 0], [0.09, 0.2, 0.42], 0.05);
  for (let i = 0; i < n; i++) {
    const u = -w / 2 + 0.18 + (i + 0.5) * each;
    f.box(fabric, [u, 0.37, 0.07], [each / 2 - 0.006, 0.075, 0.34], 0.04);
    f.box(fabric, [u, 0.6, -0.17], [each / 2 - 0.012, 0.19, 0.08], 0.06);
  }
}

/** Open shelves with sides, `n` boards. Front to +out, back at out = 0. */
export function shelves(
  r: RoomKit,
  at: V3,
  yaw: number,
  [w, h, d]: V3,
  n: number,
  wood = r.m.oak,
): void {
  const f = piece(r, at, yaw);
  for (const s of [-1, 1])
    f.box(wood, [s * (w / 2 - 0.01), h / 2, d / 2], [0.01, h / 2, d / 2], 0.002);
  for (let i = 0; i < n; i++)
    f.box(
      wood,
      [0, 0.05 + (i * (h - 0.07)) / (n - 1), d / 2],
      [w / 2 - 0.02, 0.01, d / 2 - 0.004],
      0.002,
    );
  f.box(wood, [0, h / 2, 0.004], [w / 2 - 0.02, h / 2 - 0.02, 0.004], 0);
}

/** A row of doors: lockers, cupboards, cabinets. `n` doors side by side, `rows` above each other. */
export function lockers(
  r: RoomKit,
  at: V3,
  yaw: number,
  [w, h, d]: V3,
  n: number,
  rows: number,
  body = r.m.paintGrey,
  doors = body,
): void {
  const f = piece(r, at, yaw);
  f.box(body, [0, h / 2 + 0.03, d / 2 - 0.01], [w / 2, h / 2 - 0.03, d / 2 - 0.01], 0.003);
  f.box(r.m.plasticBlack, [0, 0.03, d / 2 - 0.03], [w / 2 - 0.02, 0.03, d / 2 - 0.03], 0);
  const [dw, dh] = [w / n, (h - 0.07) / rows];
  for (let i = 0; i < n; i++)
    for (let k = 0; k < rows; k++) {
      const u = -w / 2 + (i + 0.5) * dw;
      const y = 0.065 + (k + 0.5) * dh;
      f.box(doors, [u, y, d - 0.008], [dw / 2 - 0.004, dh / 2 - 0.004, 0.009], 0.003);
      f.box(
        r.m.steel,
        [u + dw / 2 - 0.045, y, d + 0.012],
        [0.006, Math.min(0.06, dh / 4), 0.006],
        0.003,
      );
    }
}

/** A plant with long arching leaves in a pot. `kind` changes its habit. */
export function plant(r: RoomKit, at: V3, height: number, seed: number, pot = r.m.ceramic): void {
  const rand = random(seed);
  const f = piece(r, at, rand() * 6);
  const R = Math.min(0.2, height * 0.16);
  const h = R * 1.7;
  f.lathe(
    pot,
    [0, 0, 0],
    [
      [0, 0.001],
      [0, R * 0.72],
      [h, R],
      [h + 0.012, R],
      [h + 0.012, R * 0.9],
      [h - 0.04, R * 0.88],
    ],
    28,
  );
  f.lathe(
    r.m.soil,
    [0, 0, 0],
    [
      [h - 0.03, R * 0.89],
      [h - 0.02, 0.001],
    ],
    20,
  );
  const leaf = r.mesh(r.m.leaf);
  const n = Math.round(16 + height * 16);
  for (let i = 0; i < n; i++) {
    const a = i * 2.399 + rand() * 0.4;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const start = h + (height - h) * 0.55 * (i / n) * (height > 0.8 ? 1 : 0.2);
    const reach = (0.28 + 0.5 * rand()) * Math.max(0.3, height * 0.45);
    const rise = (height - start) * (0.55 + 0.45 * rand());
    const wide = 0.025 + 0.03 * rand() + height * 0.012;
    const rows: V3[][] = [];
    for (let k = 0; k <= 7; k++) {
      const t = k / 7;
      const out = reach * t;
      const y = start + rise * (1 - (1 - t) * (1 - t)) - rise * 0.75 * t * t * t;
      const w = wide * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) + 0.001;
      const fold = w * 0.35;
      rows.push([
        f.p(c * out - s * w, y + fold, s * out + c * w),
        f.p(c * out, y, s * out),
        f.p(c * out + s * w, y + fold, s * out - c * w),
      ]);
    }
    leaf.grid(rows);
    leaf.grid(rows.map((row) => row.toReversed()));
  }
  if (height > 0.8)
    f.pipe(
      r.m.walnut,
      [
        [0, h - 0.03, 0],
        [0.015, h + (height - h) * 0.3, 0.01],
        [0, h + (height - h) * 0.6, 0],
      ],
      0.018,
      8,
    );
}

/** A round air duct with joints, hangers and outlets, along a path under the ceiling at `top`. */
export function duct(r: RoomKit, path: Path, radius: number, top: number): void {
  const m = r.mesh(r.m.duct);
  m.pipe(path, radius, 20);
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const at = (t: number): V3 => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ];
    const n = Math.max(1, Math.floor(l / 1.5));
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const c = at(t);
      m.pipe([at(t - 0.012 / l), at(t + 0.012 / l)], radius + 0.008, 20);
      r.mesh(r.m.steel, false).pipe(
        [
          [c[0], c[1] + radius, c[2]],
          [c[0], top, c[2]],
        ],
        0.004,
        5,
      );
    }
  }
}

/** A cable tray on hangers with a bundle of cables that somebody will tidy next week. Along x or z. */
export function cableTray(r: RoomKit, from: V3, to: V3, top: number, seed = 1, width = 0.3): void {
  const alongX = Math.abs(to[0] - from[0]) > Math.abs(to[2] - from[2]);
  const l = alongX ? to[0] - from[0] : to[2] - from[2];
  const put = (t: number, y: number, across: number): V3 =>
    alongX
      ? [from[0] + t * l, from[1] + y, from[2] + across]
      : [from[0] + across, from[1] + y, from[2] + t * l];
  const steel = r.mesh(r.m.duct);
  const half = (long: number, y: number, across: number): V3 =>
    alongX ? [long, y, across] : [across, y, long];
  const L = Math.abs(l);
  for (const s of [-1, 1]) steel.box(put(0.5, 0.03, (s * width) / 2), half(L / 2, 0.03, 0.002), 0);
  for (let d = 0.1; d < L; d += 0.3)
    steel.box(put(d / L, 0.004, 0), half(0.014, 0.003, width / 2), 0);
  for (let d = 0.5; d < L; d += 1.8)
    for (const s of [-1, 1]) {
      const p = put(d / L, 0.02, s * (width / 2 + 0.012));
      steel.pipe([p, [p[0], top, p[2]]], 0.004, 5);
    }
  const rand = random(seed);
  const colours = [
    r.m.cableBlack,
    r.m.cableBlue,
    r.m.cableYellow,
    r.m.cableBlack,
    r.m.cableOrange,
    r.m.cableBlue,
  ];
  for (let c = 0; c < 9; c++) {
    const own = (rand() - 0.5) * (width - 0.06);
    const n = Math.max(3, Math.round(L / 0.7));
    const lift = 0.014 + rand() * 0.05;
    r.mesh(colours[c % colours.length]!, false).pipe(
      Array.from({ length: n + 1 }, (_, i) =>
        put(i / n, lift + rand() * 0.012, own + (rand() - 0.5) * 0.06),
      ),
      0.005 + rand() * 0.005,
      6,
    );
  }
}

/** Sprinklers on a red pipe under the ceiling, a head every three metres. */
export function sprinklers(r: RoomKit, from: V3, to: V3): void {
  const red = r.mesh(r.m.paintRed, false);
  red.pipe([from, to], 0.017, 8);
  const l = Math.hypot(to[0] - from[0], to[2] - from[2]);
  for (let d = 1; d < l; d += 3) {
    const t = d / l;
    const p: V3 = [from[0] + (to[0] - from[0]) * t, from[1], from[2] + (to[2] - from[2]) * t];
    red.pipe([p, [p[0], p[1] - 0.05, p[2]]], 0.012, 8);
    r.mesh(r.m.brass, false).lathe(
      [
        [-0.085, 0.001],
        [-0.085, 0.02],
        [-0.08, 0.02],
        [-0.075, 0.006],
        [-0.05, 0.009],
        [-0.045, 0.001],
      ],
      10,
      p,
      "y",
    );
  }
}

/** Air outlet let into the ceiling: `at` is the middle of its face. */
export function vent(r: RoomKit, at: V3, half = 0.29): void {
  r.mesh(r.m.paintWhite, false).box([at[0], at[1] - 0.006, at[2]], [half, 0.006, half], 0.003);
  for (let i = 0; i < 7; i++)
    r.mesh(r.m.plasticBlack, false).box(
      [at[0], at[1] - 0.013, at[2] - half * 0.78 + i * half * 0.26],
      [half * 0.82, 0.001, 0.009],
    );
}

/** A flat screen on a wall or stand: `at` is its middle, its face glows a little so that it reads as on. */
export function monitor(r: RoomKit, at: V3, yaw: number, w: number, glow: V3 | null = null): void {
  const f = piece(r, at, yaw);
  const h = w * 0.5625;
  f.box(r.m.plasticBlack, [0, 0, 0], [w / 2 + 0.008, h / 2 + 0.008, 0.014], 0.004);
  if (glow) r.glow(glow).box(f.p(0, 0, 0.0145), [w / 2, h / 2, 0.001], 0, yaw);
  else f.box(r.m.screen, [0, 0, 0.0145], [w / 2, h / 2, 0.001], 0);
}

/**
 * Meshes built around the origin and drawn `count` times at matrices of their own. Change `matrices`
 * (column-major, identity at first), then call `write`.
 */
export function movable(
  r: RoomKit,
  parts: readonly (readonly [ReturnType<RoomKit["mesh"]>, MaterialId])[],
  count = 1,
): { matrices: Float32Array<ArrayBuffer>; write(): void } {
  const { engine } = r.kit;
  const matrices = new Float32Array(count * 16);
  for (let i = 0; i < count; i++) for (let k = 0; k < 4; k++) matrices[i * 16 + k * 5] = 1;
  const transforms = engine.createTransforms(count);
  const instances = Uint32Array.from({ length: count }, (_, i) => i);
  for (const [mesher, material] of parts)
    engine.addBatch({
      mesh: engine.addMesh(mesher.build(40)),
      material,
      transforms,
      instances,
      castsShadow: false,
      room: r.room,
    });
  transforms.write(matrices);
  return { matrices, write: () => transforms.write(matrices) };
}

/** A red fire extinguisher hung on the wall: `at` on the floor at the wall, `yaw` as for `piece`. */
export function extinguisher(r: RoomKit, at: V3, yaw: number): void {
  const f = piece(r, at, yaw);
  const { paintRed, paintBlack, plasticBlack, chrome, paintWhite } = r.m;
  f.box(paintBlack, [0, 0.95, 0.008], [0.04, 0.09, 0.008], 0.003);
  f.lathe(
    paintRed,
    [0, 0, 0.095],
    [
      [0.62, 0.001],
      [0.625, 0.07],
      [0.65, 0.078],
      [1.06, 0.078],
      [1.11, 0.062],
      [1.14, 0.022],
    ],
    18,
  );
  f.lathe(
    chrome,
    [0, 0, 0.095],
    [
      [1.14, 0.022],
      [1.19, 0.022],
      [1.19, 0.001],
    ],
    10,
  );
  f.box(plasticBlack, [0.03, 1.215, 0.095], [0.055, 0.009, 0.012], 0.004);
  f.pipe(
    plasticBlack,
    [
      [-0.02, 1.17, 0.095],
      [-0.11, 1.12, 0.12],
      [-0.105, 0.82, 0.13],
    ],
    0.013,
    8,
  );
  f.box(paintWhite, [0, 0.86, 0.174], [0.045, 0.07, 0.002], 0);
  f.box(paintRed, [0, 1.42, 0.004], [0.08, 0.08, 0.004], 0.002);
  f.box(paintWhite, [0, 1.42, 0.0095], [0.022, 0.048, 0.001], 0);
}

/** A thing that moves: built around the origin, placed by writing `matrix` and calling `write`. */
export function mover(r: RoomKit, material: MaterialId, build: (m: Mesher) => void) {
  const m = new Quick();
  build(m);
  const matrix = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const transforms = r.kit.engine.createTransforms(1);
  transforms.write(matrix);
  r.kit.engine.addBatch({
    mesh: r.kit.engine.addMesh(m.build()),
    material,
    transforms,
    instances: new Uint32Array([0]),
    castsShadow: false,
    room: r.room,
  });
  return { matrix, write: () => transforms.write(matrix) };
}

/** Passes everything on to another mesher, turned about an axis; `drop` leaves faces out. */
export class Tipped extends Mesher {
  constructor(
    private readonly to: Mesher,
    private readonly turn: (p: V3) => V3,
    private readonly drop: (p: V3) => boolean,
  ) {
    super();
  }
  override tri(a: V3, b: V3, c: V3): void {
    if (!this.drop(a)) this.to.tri(this.turn(a), this.turn(b), this.turn(c));
  }
  override face(points: readonly V3[], out: V3): void {
    if (this.drop(points[0]!)) return;
    const [o, q] = [this.turn([0, 0, 0]), this.turn(out)];
    this.to.face(points.map(this.turn), [q[0] - o[0], q[1] - o[1], q[2] - o[2]]);
  }
  override grid(rows: readonly (readonly V3[])[], closed = false): void {
    this.to.grid(
      rows.map((row) => row.map(this.turn)),
      closed,
    );
  }
}

/**
 * `r`, but what is drawn with it leans or lies: turned by `angle` about the line through `pivot` along the
 * unit vector `axis`. `drop` leaves parts out, by material and a point before turning.
 */
export function tipped(
  r: RoomKit,
  pivot: V3,
  [x, y, z]: V3,
  angle: number,
  drop: (material: MaterialId, p: V3) => boolean = () => false,
): RoomKit {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const turn = (p: V3): V3 => {
    const [a, b, d] = [p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2]];
    const along = (x * a + y * b + z * d) * (1 - c);
    return [
      pivot[0] + a * c + (y * d - z * b) * s + x * along,
      pivot[1] + b * c + (z * a - x * d) * s + y * along,
      pivot[2] + d * c + (x * b - y * a) * s + z * along,
    ];
  };
  const mesh: RoomKit["mesh"] = (material, shadow, group) =>
    new Tipped(r.mesh(material, shadow, group), turn, (p) => drop(material, p));
  return Object.assign(Object.create(r) as RoomKit, { mesh });
}

/**
 * The lift that is being fixed: a steel portal on a south wall, `at` on the floor at the wall face.
 * The leaves stand `gap` metres apart before a dark shaft.
 */
export function liftPortal(r: RoomKit, at: V3, gap: number): void {
  const f = piece(r, at, Math.PI);
  const { steel, darkSteel, screen, plasticBlack, chrome, brass } = r.m;
  for (const s of [-1, 1]) {
    f.box(steel, [s * 0.67, 1.13, 0.075], [0.07, 1.13, 0.075], 0.012);
    f.box(darkSteel, [s * 0.603, 1.1, 0.06], [0.006, 1.1, 0.055], 0.001);
    const half = (1.2 - gap) / 4;
    f.box(steel, [s * (gap / 2 + half), 1.1, 0.09], [half - 0.001, 1.096, 0.012], 0.003);
    f.box(darkSteel, [s * (gap / 2 + 0.014), 1.1, 0.104], [0.008, 1.09, 0.003], 0, 0, false);
  }
  f.box(steel, [0, 2.33, 0.075], [0.74, 0.125, 0.075], 0.012);
  f.box(darkSteel, [0, 0.006, 0.085], [0.6, 0.006, 0.085], 0.001);
  if (gap > 0) f.box(screen, [0, 1.1, 0.012], [0.59, 1.1, 0.006], 0);
  // The indicator: two digits that stick between floors.
  f.box(plasticBlack, [0, 2.34, 0.156], [0.17, 0.075, 0.006], 0.003);
  const dim = r.glow([0.55, 0.16, 0.01]);
  const off = r.mesh(r.kit.shared({ baseColor: [0.06, 0.02, 0.01], roughness: 0.4 }), false);
  for (const [n, u] of [-0.065, 0.065].entries())
    for (const [i, [du, dy, flat]] of (
      [
        [0, 0.044, 1],
        [0, 0, 1],
        [0, -0.044, 1],
        [-0.024, 0.022, 0],
        [0.024, 0.022, 0],
        [-0.024, -0.022, 0],
        [0.024, -0.022, 0],
      ] as const
    ).entries())
      ((i * 3 + n) % 4 < 2 ? dim : off).box(
        f.p(u + du, 2.34 + dy, 0.1635),
        flat ? [0.018, 0.0035, 0.001] : [0.0035, 0.018, 0.001],
        0,
        Math.PI,
      );
  // Call buttons on the right jamb.
  f.box(chrome, [0.67, 1.12, 0.153], [0.04, 0.09, 0.004], 0.002);
  for (const y of [1.15, 1.09]) f.box(brass, [0.67, y, 0.16], [0.017, 0.017, 0.004], 0.004);
}
