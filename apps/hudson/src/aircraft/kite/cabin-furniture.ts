/** Seats, belts, door hardware and what thirty years of owners have left lying about. */
import type { Mesher, V3 } from "@vektor/shell";
import { type Build, frame, label, plate, rect, turned } from "../cockpit/panel";
import { beyond, type Cut, steps, type Surface, within } from "../shape";
import type { Materials } from "./cabin-materials";
import { ceiling, FLOOR, wall } from "./cabin-shell";

const sgn = (v: number, e: number): number => Math.sign(v) * Math.abs(v) ** e;

/** A stuffed cushion: a rounded box, leaning by `tilt` about x (top towards the tail), a little full in front. */
function cushion(at: V3, half: V3, tilt: number) {
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
  /** Local place into the aircraft's. */
  const put = (x: number, y: number, z: number): V3 => [
    at[0] + x,
    at[1] + y * c - z * s,
    at[2] + y * s + z * c,
  ];
  const surface: Surface = (turn, up) => {
    const ring = sgn(Math.cos(up), 0.4);
    return put(
      half[0] * ring * sgn(Math.sin(turn), 0.4),
      half[1] * sgn(Math.sin(up), 0.4),
      half[2] * ring * sgn(Math.cos(turn), 0.4),
    );
  };
  return { put, surface };
}
function stuffed(
  build: Build,
  material: Materials["seat"],
  c: ReturnType<typeof cushion>,
  fine = 24,
  wear?: { m: Materials; at: Cut },
): void {
  const around = steps(-Math.PI, Math.PI, wear ? Math.round(fine * 1.1) : fine);
  // A whole count, or the net stops short of the pole and leaves the cushion open.
  const over = steps(-Math.PI / 2, Math.PI / 2, Math.round(fine * (wear ? 0.36 : 0.3)));
  const part = (paint: Materials["seat"], keep: Cut[]): void => {
    build.skin(paint).patch(c.surface, around, over, { keep });
  };
  if (!wear) return part(material, []);
  // Two steps of paler leather with ragged borders read as rubbing.
  const deep = beyond(wear.at, 0.014);
  part(material, [within(wear.at)]);
  part(wear.m.seatScuffed, [wear.at, within(deep)]);
  part(wear.m.seatRubbed, [deep]);
}

/** Worn within `reach` of the line from `a` to `b`, metres, ragged. */
const rubbed =
  (a: V3, b: V3, reach: number): Cut =>
  ([x, y, z]) => {
    const [ex, ey, ez] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const along =
      ((x - a[0]) * ex + (y - a[1]) * ey + (z - a[2]) * ez) / (ex * ex + ey * ey + ez * ez);
    const t = Math.min(1, Math.max(0, along));
    const from = Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t, z - a[2] - ez * t);
    const ragged =
      0.55 * Math.sin(x * 93 + z * 41) * Math.sin(z * 87 - y * 59) +
      0.45 * Math.sin(x * 171 + y * 67) * Math.sin(z * 149 + x * 53);
    return reach * (1 + 0.55 * ragged) - from;
  };

/** A back with bolsters, its piping and seams towards -z. */
function back(build: Build, m: Materials, x: number, y: number, z: number, w: number): void {
  const c = cushion([x, y, z], [w, 0.29, 0.05], 0.2);
  stuffed(build, m.seat, c);
  for (const side of [-1, 1]) {
    const bolster = cushion(c.put(side * (w - 0.035), -0.02, -0.035), [0.038, 0.24, 0.035], 0.2);
    // The shoulders and, on the side one climbs in from, the whole edge.
    const out = side === Math.sign(x);
    stuffed(build, m.seat, bolster, 11, {
      m,
      at: rubbed(
        bolster.put(0, out ? -0.16 : 0.08, -0.035),
        bolster.put(0, 0.19, -0.035),
        out ? 0.038 : 0.024,
      ),
    });
    build.mesh(m.stitch).pipe(
      [-0.26, -0.1, 0.1, 0.25].map((h) => c.put(side * w * 0.42, h, -0.052)),
      0.0013,
      4,
    );
  }
  // Piping around the face.
  const piping: V3[] = [
    [-1, -0.9],
    [-1, 0.82],
    [-0.82, 0.97],
    [0.82, 0.97],
    [1, 0.82],
    [1, -0.9],
  ].map(([a, b]) => c.put(a! * (w - 0.008), b! * 0.29, -0.043));
  build.mesh(m.seatWorn).pipe(piping, 0.0065, 6);
}

function frontSeat(build: Build, m: Materials, x: number): void {
  const base = cushion([x, -0.31, 0.11], [0.205, 0.065, 0.225], 0.04);
  // The front edge, where legs slide over it.
  stuffed(build, m.seat, base, 24, {
    m,
    at: rubbed(base.put(-0.15, 0.06, -0.21), base.put(0.15, 0.06, -0.21), 0.05),
  });
  for (const side of [-1, 1]) {
    const bolster = cushion(base.put(side * 0.165, 0.045, 0), [0.042, 0.035, 0.22], 0.04);
    stuffed(build, m.seat, bolster, 11, {
      m,
      at: rubbed(
        bolster.put(side * 0.02, 0.03, -0.2),
        bolster.put(side * 0.02, 0.03, side === Math.sign(x) ? 0.12 : -0.1),
        0.034,
      ),
    });
    build.mesh(m.stitch).pipe(
      [-0.2, 0, 0.2].map((z) => base.put(side * 0.085, 0.067, z)),
      0.0013,
      4,
    );
    // Rails and legs.
    build.mesh(m.metal).pipe(
      [
        [x + side * 0.17, FLOOR + 0.015, -0.14],
        [x + side * 0.17, FLOOR + 0.015, 0.52],
      ],
      0.012,
      8,
    );
    for (const z of [-0.06, 0.3])
      build.mesh(m.metal).pipe(
        [
          [x + side * 0.17, FLOOR, z],
          [x + side * 0.16, -0.36, z + 0.03],
        ],
        0.011,
        8,
      );
  }
  build
    .mesh(m.hide)
    .pipe(
      [base.put(-0.19, 0.052, -0.214), base.put(0, 0.058, -0.222), base.put(0.19, 0.052, -0.214)],
      0.006,
      6,
    );
  back(build, m, x, -0.01, 0.4, 0.2);
}

/** A flat webbing strap along a path, `across` half its width. */
function strap(mesh: Mesher, path: readonly V3[], across: V3): void {
  const edge = (p: V3, k: number, lift: number): V3 => [
    p[0] + across[0] * k,
    p[1] + across[1] * k + lift,
    p[2] + across[2] * k,
  ];
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    mesh.face([edge(a, -1, 0), edge(a, 1, 0), edge(b, 1, 0), edge(b, -1, 0)], [0, 1, -0.6]);
    mesh.face(
      [edge(a, -1, -0.002), edge(a, 1, -0.002), edge(b, 1, -0.002), edge(b, -1, -0.002)],
      [0, -1, 0.6],
    );
  }
}

function belts(build: Build, m: Materials, x: number): void {
  const webbing = build.mesh(m.strap);
  // The lap belt, undone: one half on the cushion, one over its side.
  strap(
    webbing,
    [
      [x - 0.2, -0.33, 0.27],
      [x - 0.17, -0.232, 0.22],
      [x - 0.08, -0.236, 0.12],
      [x - 0.035, -0.238, 0.14],
    ],
    [0.008, 0, 0.022],
  );
  strap(
    webbing,
    [
      [x + 0.2, -0.33, 0.27],
      [x + 0.17, -0.232, 0.22],
      [x + 0.1, -0.235, 0.1],
      [x + 0.12, -0.238, -0.02],
    ],
    [0.022, 0, 0.006],
  );
  for (const [bx, bz] of [
    [x - 0.035, 0.145],
    [x + 0.122, -0.03],
  ] as const) {
    build.mesh(m.bezel).box([bx, -0.231, bz], [0.028, 0.006, 0.022], 0.003);
    build.mesh(m.black).box([bx, -0.224, bz], [0.014, 0.002, 0.01], 0.001);
  }
}

function doors(build: Build, m: Materials): void {
  for (const side of [-1, 1]) {
    const at = (y: number, z: number, out: number): V3 => wall(side, y, z, 0.028 + out);
    // Armrest.
    build
      .mesh(m.vinyl)
      .pipe(
        [at(-0.005, -0.42, 0), at(0.0, -0.34, 0.045), at(0.0, 0.14, 0.05), at(-0.005, 0.22, 0)],
        0.026,
        10,
      );
    build.mesh(m.stitch).pipe([at(0.024, -0.33, 0.045), at(0.025, 0.14, 0.05)], 0.0018, 4);
    // The handle in its cup.
    const cup = at(0.075, -0.45, 0);
    build.mesh(m.black).box([cup[0] - side * 0.003, cup[1], cup[2]], [0.006, 0.026, 0.055], 0.004);
    build
      .mesh(m.gloss)
      .pipe([at(0.075, -0.49, 0.006), at(0.075, -0.48, 0.026), at(0.077, -0.4, 0.028)], 0.0085, 8);
    // Map pocket with a stretched edge.
    build
      .skin(m.seatDark)
      .patch(
        (z, t) =>
          at(-0.3 + t * 0.19, z, 0.004 + 0.035 * t * Math.sin(((z + 0.38) / 0.56) * Math.PI)),
        steps(side < 0 ? -0.38 : 0.18, side < 0 ? 0.18 : -0.38, 14),
        steps(0, 1, 5),
      );
    build.mesh(m.hide).pipe(
      steps(-0.38, 0.18, 12).map((z) =>
        at(-0.11, z, 0.004 + 0.035 * Math.sin(((z + 0.38) / 0.56) * Math.PI)),
      ),
      0.0065,
      6,
    );
    // Window latch and the door's post.
    build
      .mesh(m.gloss)
      .pipe([at(0.14, -0.06, 0), at(0.14, -0.06, 0.02), at(0.135, 0.02, 0.022)], 0.006, 7);
    build
      .mesh(m.trim)
      .pipe([at(0.14, 0.68, 0.008), at(0.45, 0.68, 0.014), at(0.72, 0.67, 0.012)], 0.024, 10);
    // Fresh air from the wing root.
    const roof = frame([side * 0.36, 0.755, -0.33], [1, 0, 0], [0, 0.3, 1]);
    turned(build.mesh(m.trim), roof, 0, 0, [
      [-0.02, 0.04],
      [0.02, 0.034],
      [0.028, 0.024],
    ]);
    turned(build.mesh(m.black), roof, 0, 0, [
      [0.018, 0.026],
      [0.032, 0.018],
      [0.036, 0],
    ]);
    // Sun visor, turned up out of the way.
    build.mesh(m.smoked).box([side * 0.2, 0.775, -0.42], [0.13, 0.004, 0.05], 0.003);
    build.mesh(m.metal).pipe(
      [
        [side * 0.34, 0.79, -0.37],
        [side * 0.3, 0.785, -0.39],
        [side * 0.07, 0.785, -0.39],
      ],
      0.004,
      6,
    );
  }
}

function headset(build: Build, m: Materials): void {
  // On a hook at the right door's post.
  const [hx, hy, hz] = wall(1, 0.5, 0.66, 0.06);
  build
    .mesh(m.metal)
    .pipe([wall(1, 0.52, 0.66, 0.02), [hx, hy + 0.015, hz], [hx - 0.012, hy + 0.03, hz]], 0.005, 7);
  const band: V3[] = steps(0, Math.PI, 12).map((t) => [
    hx,
    hy - 0.075 + Math.sin(t) * 0.09,
    hz + Math.cos(t) * 0.075,
  ]);
  build.mesh(m.metal).pipe(band, 0.0055, 8);
  build.mesh(m.hide).pipe(band.slice(3, 10), 0.014, 10);
  for (const side of [-1, 1]) {
    const at: V3 = [hx, hy - 0.11, hz + side * 0.075];
    build.mesh(m.gloss).lathe(
      [
        [-0.022, 0],
        [-0.022, 0.034],
        [-0.012, 0.046],
        [0.008, 0.046],
        [0.012, 0.04],
      ],
      18,
      at,
      "x",
    );
    build.mesh(m.hide).lathe(
      [
        [0.008, 0.044],
        [0.016, 0.048],
        [0.026, 0.042],
        [0.027, 0.026],
        [0.016, 0.022],
      ],
      18,
      [at[0] - 0.034, at[1], at[2]],
      "x",
    );
  }
  // Boom microphone and lead.
  build.mesh(m.black).pipe(
    [
      [hx, hy - 0.13, hz - 0.075],
      [hx - 0.04, hy - 0.17, hz - 0.06],
      [hx - 0.06, hy - 0.17, hz - 0.01],
    ],
    0.0035,
    6,
  );
  build.mesh(m.hide).box([hx - 0.062, hy - 0.17, hz], [0.011, 0.011, 0.016], 0.008);
  build.mesh(m.black).pipe(
    steps(0, 1, 30).map((t): V3 => [
      hx - 0.005 + Math.sin(t * 40) * 0.009,
      hy - 0.15 - t * 0.33,
      hz + 0.075 - t * 0.14 + Math.cos(t * 40) * 0.009,
    ]),
    0.0028,
    5,
  );
}

function sunglasses(build: Build, m: Materials): void {
  const f = frame([0.27, 0.351, -0.71], [1, 0, -0.35], [0.1, 0.55, -0.83]);
  const gold = build.mesh(m.brass);
  for (const side of [-1, 1]) {
    const lens: [number, number][] = steps(0, Math.PI * 2, 16)
      .slice(0, -1)
      .map((t) => [
        side * 0.036 + Math.cos(t) * 0.028,
        sgn(Math.sin(t), 0.8) * 0.022 - (Math.sin(t) < 0 ? 0.002 : 0),
      ]);
    plate(build.mesh(m.gloss), f, lens, 0, 0.002);
    gold.pipe(
      [...lens, lens[0]!].map(([a, b]) => f.at(a, b, 0)),
      0.0016,
      5,
    );
    // The arms, folded out on the leather.
    gold.pipe(
      [
        f.at(side * 0.064, 0.008),
        [f.at(side * 0.068, 0)[0], 0.33, -0.66],
        [f.at(side * 0.05, 0)[0], 0.327, -0.6],
      ],
      0.0018,
      5,
    );
  }
  gold.pipe([f.at(-0.01, 0.012), f.at(0, 0.018), f.at(0.01, 0.012)], 0.0016, 5);
}

function coffee(build: Build, m: Materials): void {
  const at: V3 = [0.205, -0.17, -0.565];
  const part = (material: Materials["card"], profile: [number, number][]): void =>
    build.mesh(material).lathe(profile, 24, at, "y");
  part(m.card, [
    [0, 0],
    [0, 0.028],
    [0.105, 0.037],
    [0.108, 0.039],
  ]);
  part(m.kraft, [
    [0.032, 0.0322],
    [0.034, 0.0335],
    [0.078, 0.0362],
    [0.08, 0.0352],
  ]);
  part(m.black, [
    [0.105, 0.0395],
    [0.114, 0.038],
    [0.117, 0.032],
    [0.121, 0.028],
    [0.121, 0],
  ]);
  build.mesh(m.black).box([at[0], at[1] + 0.122, at[2] + 0.018], [0.007, 0.0015, 0.004], 0.001);
  // Its holder under the panel.
  const ring: V3[] = steps(0, Math.PI * 2, 20).map((t) => [
    at[0] + Math.cos(t) * 0.037,
    at[1] + 0.028,
    at[2] + Math.sin(t) * 0.037,
  ]);
  build.mesh(m.metal).pipe(ring, 0.0042, 6);
  build.mesh(m.metal).pipe(
    [
      [at[0], at[1] + 0.028, at[2] - 0.037],
      [at[0], at[1] + 0.035, -0.645],
    ],
    0.006,
    6,
  );
  build.mesh(m.metal).pipe(
    [
      [at[0] - 0.037, at[1] + 0.028, at[2]],
      [at[0] - 0.02, at[1] - 0.002, at[2]],
      [at[0] + 0.02, at[1] - 0.002, at[2]],
      [at[0] + 0.037, at[1] + 0.028, at[2]],
    ],
    0.0035,
    5,
  );
}

/** How far the outer folds of the chart stand up. */
const folded = (u: number): number =>
  u < 0.34 ? (0.34 - u) * 0.09 : u > 0.67 ? (u - 0.67) * 0.035 : 0;

function chart(build: Build, m: Materials): void {
  // Folded in three, lying askew on the right seat.
  const [c, s] = [Math.cos(0.42), Math.sin(0.42)];
  const at = (u: number, v: number, lift: number): V3 => {
    const x = (u - 0.5) * 0.3;
    const z = (v - 0.5) * 0.19;
    return [0.25 + x * c - z * s, -0.228 + lift, -0.015 + x * s + z * c];
  };
  build
    .skin(m.chart)
    .patch(
      (v, u) => at(u, v, folded(u) + v * 0.006),
      steps(0, 1, 4),
      [0, 0.17, 0.34, 0.5, 0.67, 0.84, 1],
      { uv: (v, u) => [u, v] },
    );
}

function pencil(build: Build, m: Materials): void {
  // On its string, lying on the shield.
  const y = 0.329;
  build.mesh(m.yellow).pipe(
    [
      [0.36, y, -0.63],
      [0.46, y, -0.69],
    ],
    0.0038,
    6,
  );
  build.mesh(m.kraft).pipe(
    [
      [0.46, y, -0.69],
      [0.471, y - 0.0005, -0.6966],
    ],
    0.0028,
    6,
  );
  build.mesh(m.black).pipe(
    [
      [0.471, y - 0.0005, -0.6966],
      [0.475, y - 0.001, -0.699],
    ],
    0.001,
    5,
  );
  build.mesh(m.red).pipe(
    [
      [0.352, y, -0.6252],
      [0.36, y, -0.63],
    ],
    0.0045,
    6,
  );
  build.mesh(m.card).pipe(
    [
      [0.352, y, -0.625],
      [0.33, y - 0.001, -0.6],
      [0.37, y - 0.002, -0.58],
      [0.42, y - 0.002, -0.6],
      [0.44, y - 0.003, -0.575],
      [0.43, y - 0.016, -0.562],
    ],
    0.0009,
    4,
  );
}

export function buildFurniture(build: Build, m: Materials): void {
  frontSeat(build, m, -0.27);
  frontSeat(build, m, 0.27);
  belts(build, m, -0.27);
  belts(build, m, 0.27);
  // Shoulder straps from the roof, hooked back on the pillar.
  for (const side of [-1, 1])
    strap(
      build.mesh(m.strap),
      [
        wall(side, 0.66, 0.82, 0.06),
        wall(side, 0.45, 0.68, 0.075),
        wall(side, 0.2, 0.6, 0.085),
        [side * 0.45, -0.1, 0.46],
        [side * 0.47, -0.32, 0.3],
      ],
      [0, 0, 0.024],
    );

  stuffed(build, m.seat, cushion([0, -0.32, 1.14], [0.46, 0.07, 0.22], 0.04));
  for (const x of [-0.232, 0.232]) back(build, m, x, -0.02, 1.43, 0.228);
  build.mesh(m.clothDark).box([0, -0.47, 1.18], [0.46, 0.09, 0.2], 0.02);
  // The parcel shelf, with a folded blanket.
  build.mesh(m.carpet).box([0, 0.19, 1.95], [0.39, 0.012, 0.32], 0.006);
  stuffed(build, m.strap, cushion([-0.12, 0.235, 1.86], [0.17, 0.035, 0.12], 0));
  belts(build, m, 0);

  doors(build, m);
  headset(build, m);
  sunglasses(build, m);
  coffee(build, m);
  chart(build, m);
  pencil(build, m);

  // Extinguisher under the right seat's nose, and the roof lamp.
  build.mesh(m.red).pipe(
    [
      [0.12, -0.49, -0.19],
      [0.36, -0.49, -0.19],
    ],
    0.042,
    16,
  );
  build.mesh(m.black).pipe(
    [
      [0.36, -0.49, -0.19],
      [0.41, -0.49, -0.19],
    ],
    0.016,
    10,
  );
  const roof = ceiling(-0.2);
  const lamp = frame([0, roof - 0.022, -0.22], [1, 0, 0], [0, 0, 1]);
  turned(build.mesh(m.trim), lamp, 0, 0, [
    [-0.02, 0.06],
    [0.008, 0.052],
    [0.014, 0.038],
  ]);
  turned(build.mesh(m.card), lamp, 0, 0, [
    [0.012, 0.038],
    [0.024, 0.026],
    [0.028, 0],
  ]);
  // A luggage placard on the back wall.
  const rear = frame([0, 0.02, 2.29], [-1, 0, 0], [0, 1, 0]);
  plate(build.mesh(m.card), rear, rect(0, 0, 0.26, 0.05), 0.002, 0.002);
  label(build.mesh(m.black), rear, "BAGGAGE 54 KG MAX", 0, 0, 0.016, 0.0028);
}
