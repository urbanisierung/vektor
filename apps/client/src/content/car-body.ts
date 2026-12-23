import {
  ARCH,
  AXLE,
  bottom,
  CABIN,
  cabinBase,
  cabinSide,
  CREASES,
  edge,
  endZ,
  lean,
  NOSE,
  roof,
  side,
  SILL,
  smooth,
  STEP,
  TAIL,
  top,
  WHEEL_Y,
} from "./car-shape";
import { glyphs } from "./glyphs";
import { cross, dot, Mesher, sub, type V3 } from "./mesh";

/** One mesher per material. All in car space. */
export interface CarParts {
  paint: Mesher;
  glass: Mesher;
  /** Satin black plastic: liners, grilles, seals, wing stands. */
  trim: Mesher;
  metal: Mesher;
  interior: Mesher;
  /** Only in cars somebody drives. */
  driver: Mesher;
  /** High-gloss black: lamp panels, helmet visor. */
  gloss: Mesher;
  /** Clear covers over the lamps. */
  lens: Mesher;
  /** Red plastic of the brake lights when they are off. */
  brakeLens: Mesher;
  /** Reflector housings behind the lamps. */
  lampHousing: Mesher;
  headLens: Mesher;
  tailGlow: Mesher;
  brake: Mesher;
  reverse: Mesher;
  indicator: Mesher;
  plate: Mesher;
  flame: Mesher;
}

type P2 = readonly [number, number];
const range = (a: number, b: number, n: number): number[] =>
  Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

/** Adds both sides of the car: `make` draws the +X half. */
function both(m: Mesher, make: (half: Mesher) => void): void {
  const half = new Mesher();
  make(half);
  m.append(half);
  m.append(half, undefined, true);
}

/** Grid whose faces look along `out`; every point goes through `lean`. */
function skin(
  m: Mesher,
  rows: V3[][],
  out: V3,
  keep?: (row: number, column: number) => boolean,
): void {
  const p = rows.map((row) => row.map(lean));
  for (let r = 1; r < p.length; r++) {
    for (let i = 1; i < (p[r]?.length ?? 0); i++) {
      if (keep && !keep(r - 1, i - 1)) continue;
      const [a, b, c, d] = [p[r - 1]?.[i - 1], p[r - 1]?.[i], p[r]?.[i], p[r]?.[i - 1]] as [
        V3,
        V3,
        V3,
        V3,
      ];
      const n = cross(sub(c, a), sub(d, b));
      if (dot(n, out) >= 0) {
        m.tri(a, b, c);
        m.tri(a, c, d);
      } else {
        m.tri(a, c, b);
        m.tri(a, d, c);
      }
    }
  }
}

/** Patch lying on the nose or tail; `outline(u, v)` gives x and y. */
function onEnd(
  m: Mesher,
  dir: -1 | 1,
  lift: number,
  nu: number,
  nv: number,
  at: (u: number, v: number) => P2,
): void {
  const rows = range(0, 1, nv).map((v) =>
    range(0, 1, nu).map((u): V3 => {
      const [x, y] = at(u, v);
      return [x, y, endZ(x, y, dir) + dir * lift];
    }),
  );
  skin(m, rows, [0, 0, dir]);
}

/** Ribbon along a path on the flank, `path` in (z, y). */
function onSide(m: Mesher, path: readonly P2[], width: number, lift = 0.002): void {
  const rows = path.map(([z, y], i): V3[] => {
    const [a, b] = [path[i - 1] ?? path[i], path[i + 1] ?? path[i]] as [P2, P2];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [nz, ny] = [(-(b[1] - a[1]) / l) * width * 0.5, ((b[0] - a[0]) / l) * width * 0.5];
    return [-1, 1].map((s): V3 => [side(y + s * ny, z + s * nz) + lift, y + s * ny, z + s * nz]);
  });
  skin(m, rows, [1, 0, 0]);
}

/** Ribbon on bonnet or boot, `path` in (x, z). */
function onTop(m: Mesher, path: readonly P2[], width: number, lift = 0.002): void {
  const rows = path.map(([x, z], i): V3[] => {
    const [a, b] = [path[i - 1] ?? path[i], path[i + 1] ?? path[i]] as [P2, P2];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [nx, nz] = [(-(b[1] - a[1]) / l) * width * 0.5, ((b[0] - a[0]) / l) * width * 0.5];
    return [-1, 1].map((s): V3 => [x + s * nx, top(x + s * nx, z + s * nz) + lift, z + s * nz]);
  });
  skin(m, rows, [0, 1, 0]);
}

const dense = (path: readonly P2[], step = 0.05): P2[] => {
  const out: P2[] = path[0] ? [path[0]] : [];
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]] as [P2, P2];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 1; k <= n; k++)
      out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
};

const SIDE_ROWS = 15;
/** Rows of the flank from 0 to 1, with a pair on each pressed line so that it stays sharp. */
function sideRows(z: number, low: number, shoulder: number): number[] {
  const [b, a] = CREASES.map((line, i) => {
    const exact = (line.y(z) - low) / (shoulder - low);
    const free = i === 0 ? 0.45 : 0.8;
    const t = free + (exact - free) * Math.min(1, line.on(z) * 5);
    return Math.max(0.1 + 0.4 * i, Math.min(0.6 + 0.35 * i, t));
  }) as [number, number];
  // Over the wheels little height is left: the pair must not swallow its neighbours.
  const step = Math.min(0.09, STEP / (shoulder - low));
  return [...range(0, b - step, 6), ...range(b, a - step, 5), ...range(a, 1, 2)];
}
const CORNER = 4;
const TOP_COLUMNS = 10;

function shell(parts: CarParts): void {
  const zs = new Set<number>();
  for (const z of range(-1.7, 1.9, 40)) zs.add(z);
  for (let i = 0; i <= 11; i++) {
    const t = Math.sin((i / 11) * Math.PI * 0.5);
    zs.add(-1.72 - 0.48 * t);
    zs.add(1.94 + 0.26 * t);
  }
  for (const c of [-AXLE, AXLE]) {
    for (let i = 0; i <= 18; i++) zs.add(c + ARCH * Math.cos((i / 18) * Math.PI));
    zs.add(c - ARCH - 0.002);
    zs.add(c + ARCH + 0.002);
  }
  const all = [...zs].toSorted((a, b) => a - b);
  const list = all.filter((z, i) => {
    const near = Math.abs(Math.abs(z) - AXLE);
    const exact = near <= ARCH + 0.003;
    return i === 0 || exact || z - (all[i - 1] ?? 0) > 0.004;
  });

  both(parts.paint, (m) => {
    const rows = list.map((z): V3[] => {
      const low = edge(z);
      const x0 = side(0.1, z);
      const shoulder = Math.max(low + 0.02, top(x0, z) - 0.075);
      const points = sideRows(z, low, shoulder).map((t): V3 => {
        const y = low + (shoulder - low) * t;
        return [side(y, z), y, z];
      });
      const xs = side(shoulder, z);
      const xi = Math.max(0.1, xs - 0.1);
      const [corner, end]: [P2, P2] = [
        [xs - 0.012, top(xs, z)],
        [xi, top(xi, z)],
      ];
      for (let i = 1; i <= CORNER; i++) {
        const t = i / CORNER;
        const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
        points.push([
          a * xs + b * corner[0] + c * end[0],
          a * shoulder + b * corner[1] + c * end[1],
          z,
        ]);
      }
      for (let i = 1; i <= TOP_COLUMNS; i++) {
        const x = xi * (1 - i / TOP_COLUMNS);
        points.push([x, top(x, z), z]);
      }
      return points;
    });
    const inCabin = (r: number, c: number): boolean => {
      const z = list[r] ?? 0;
      const x = Math.abs(rows[r]?.[c]?.[0] ?? 0);
      return (
        c > SIDE_ROWS + CORNER &&
        z > CABIN[0] + 0.12 &&
        z < CABIN[1] - 0.3 &&
        x < cabinBase(z) - 0.06
      );
    };
    skinSection(m, rows, (r, c) => !inCabin(r, c));
    // End caps: rounded-off sections close on themselves.
    for (const [row, dir] of [
      [rows[0], -1],
      [rows[rows.length - 1], 1],
    ] as const) {
      if (!row) continue;
      const b = row[0] as V3;
      for (let i = 1; i < row.length; i++) {
        const [p, q] = [row[i - 1] as V3, row[i] as V3];
        m.face(
          [p, q, [0, q[1], q[2]], [0, p[1], p[2]]].map((v) => lean(v as V3)),
          [0, 0, dir],
        );
      }
      m.face([lean(b), lean([0, b[1], b[2]]), lean([0, b[1], b[2] - dir * 0.02])], [0, -1, 0]);
    }
  });

  both(parts.trim, (m) => {
    // Rolled lip and liner of each arch, then the floor.
    for (const c of [-AXLE, AXLE]) {
      const arc = range(0, Math.PI, 20).map((a) => c + ARCH * Math.cos(a));
      const rows = arc.map((z): V3[] => {
        const y = edge(z);
        const x = side(y, z);
        return [
          [x, y, z],
          [x - 0.02, y + 0.006, z],
          [0.5, y + 0.01, z],
        ];
      });
      for (let r = 1; r < rows.length; r++) {
        for (let i = 1; i < 3; i++) {
          const [a, b, d, e] = [
            rows[r - 1]?.[i - 1],
            rows[r - 1]?.[i],
            rows[r]?.[i],
            rows[r]?.[i - 1],
          ] as [V3, V3, V3, V3];
          m.face([a, b, d, e].map(lean), [0, WHEEL_Y - 0.1 - a[1], c - a[2]]);
        }
      }
      for (const [z, s] of [
        [c - ARCH, 1],
        [c + ARCH, -1],
      ] as const) {
        m.face(
          [
            [side(WHEEL_Y, z), WHEEL_Y, z],
            [0.5, WHEEL_Y, z],
            [0.5, SILL, z],
            [side(SILL, z), SILL, z],
          ],
          [0, 0, s],
        );
      }
      m.face(
        [
          [0.5, SILL, c - ARCH],
          [0.5, SILL, c + ARCH],
          [0.5, 0.08, c + ARCH],
          [0.5, 0.08, c - ARCH],
        ],
        [1, 0, 0],
      );
    }
    const under = list.map((z): V3[] => {
      const y = bottom(z);
      const inWheel = Math.abs(Math.abs(z) - AXLE) <= ARCH;
      return [
        [0, y, z],
        [inWheel ? 0.5 : side(y, z), y, z],
      ];
    });
    skin(m, under, [0, -1, 0]);
  });
}

/** Like `skin`, with the outward direction taken from the section itself. */
function skinSection(m: Mesher, rows: V3[][], keep: (r: number, c: number) => boolean): void {
  const p = rows.map((row) => row.map(lean));
  for (let r = 1; r < p.length; r++) {
    for (let i = 1; i < (p[r]?.length ?? 0); i++) {
      if (!keep(r - 1, i - 1)) continue;
      const [a, b, c, d] = [p[r - 1]?.[i - 1], p[r - 1]?.[i], p[r]?.[i], p[r]?.[i - 1]] as [
        V3,
        V3,
        V3,
        V3,
      ];
      m.tri(a, b, c);
      m.tri(a, c, d);
    }
  }
}

function cabin(parts: CarParts): void {
  const cuts = [-0.78, -0.12, -0.02, 0.06, 0.3, 0.36, 0.86, 0.98, 1.6];
  const zs = [...new Set([...range(CABIN[0], CABIN[1], 34), ...cuts])]
    .toSorted((a, b) => a - b)
    .filter(
      (z, i, l) =>
        cuts.includes(z) ||
        i === 0 ||
        (!cuts.some((c) => Math.abs(c - z) < 0.02) && z - (l[i - 1] ?? 0) > 0.01),
    );
  const S = 5;
  const C = 5;
  const T = 9;
  const paint = new Mesher();
  const glass = new Mesher();
  const seal = new Mesher();
  const rows = zs.map((z): V3[] => {
    const h = roof(z);
    const base = Math.min(h - 0.004, top(cabinBase(z), z) - 0.02);
    const r = Math.min(0.075, (h - base) * 0.55);
    const points = [0, 0.1, 0.4, 0.7, 0.93, 1].map((t): V3 => {
      const y = base + (h - r - base) * t;
      return [cabinSide(y, z), y, z];
    });
    const xs = cabinSide(h - r, z);
    const crown = (x: number): number => h - 0.03 * (x / 0.6) ** 2;
    const xi = xs - r * 1.25;
    const cx = cabinSide(h, z);
    for (let i = 1; i <= C; i++) {
      const t = i / C;
      const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
      points.push([a * xs + b * cx + c * xi, a * (h - r) + b * crown(cx) + c * crown(xi), z]);
    }
    for (let i = 1; i <= T; i++) {
      const x = xi * (1 - i / T);
      points.push([x, crown(x), z]);
    }
    // Screens curve back towards the pillars.
    const bow = 0.17 * smoothBow(z);
    return points.map(([x, y, pz]): V3 => [x, y, pz + bow * (x / 0.7) ** 2]);
  });
  for (let r = 1; r < rows.length; r++) {
    const z0 = zs[r - 1] ?? 0;
    const z1 = zs[r] ?? 0;
    const within = (a: number, b: number): boolean => z0 >= a - 1e-6 && z1 <= b + 1e-6;
    for (let i = 1; i < (rows[0]?.length ?? 0); i++) {
      const [a, b, c, d] = [
        rows[r - 1]?.[i - 1],
        rows[r - 1]?.[i],
        rows[r]?.[i],
        rows[r]?.[i - 1],
      ] as [V3, V3, V3, V3];
      const col = i - 1;
      const onSideGlass = col >= 1 && col < S - 1;
      const onScreen = col >= S + C;
      let target = paint;
      if (onSideGlass && (within(-0.6, 0.3) || within(0.36, 1.2))) target = glass;
      else if (onScreen && (within(-0.86, -0.02) || within(0.98, 1.6))) target = glass;
      else if (col < S && within(-0.6, 1.2)) target = seal;
      else if (onScreen && (within(-0.02, 0.06) || within(0.86, 0.98))) target = seal;
      target.tri(a, b, c);
      target.tri(a, c, d);
    }
  }
  for (const [from, to] of [
    [paint, parts.paint],
    [glass, parts.glass],
    [seal, parts.trim],
  ] as const) {
    to.append(from);
    to.append(from, undefined, true);
  }

  const m = parts.interior;
  m.box([0, -0.36, 0.3], [0.72, 0.03, 1.1]);
  for (const s of [-1, 1]) {
    m.box([s * 0.74, -0.08, 0.3], [0.03, 0.27, 1.1]);
    m.box([s * 0.36, -0.2, 0.3], [0.23, 0.08, 0.25], 0.04);
    seatBack(m, s * 0.36);
  }
  m.box([0, 0.08, -0.52], [0.7, 0.12, 0.2], 0.05);
  m.box([0, -0.18, 0.1], [0.09, 0.14, 0.6], 0.03);
  m.box([0, -0.05, 1.3], [0.7, 0.25, 0.03]);
  const ring = range(0, Math.PI * 2, 20).map((a): V3 => [
    -0.36 + 0.165 * Math.cos(a),
    0.16 + 0.155 * Math.sin(a),
    -0.2 - 0.06 * Math.sin(a),
  ]);
  m.pipe(ring, 0.014, 6);
  m.pipe(
    [
      [-0.36, 0.16, -0.2],
      [-0.36, 0.1, -0.4],
    ],
    0.03,
    8,
  );
  // Half cage behind the seats.
  parts.metal.pipe(
    [
      [-0.6, -0.3, 0.62],
      [-0.58, 0.28, 0.6],
      [-0.42, 0.45, 0.56],
      [0.42, 0.45, 0.56],
      [0.58, 0.28, 0.6],
      [0.6, -0.3, 0.62],
    ],
    0.02,
    8,
  );
  parts.metal.pipe(
    [
      [-0.58, 0.2, 0.6],
      [0.58, -0.2, 0.62],
    ],
    0.016,
    8,
  );
}

/** Helmet, shoulders and arms on the wheel. Seen through tinted glass, so shape is enough. */
function driver(parts: CarParts): void {
  const [x, z] = [-0.36, 0.4];
  const helmet = (m: Mesher, grow: number, from: number, to: number, open: boolean): void => {
    const rows = range(from, to, 9).map((t): V3[] =>
      range(open ? -0.95 : -Math.PI, open ? 0.95 : Math.PI, 18).map((a): V3 => {
        const r = Math.sin(t) * (0.128 + grow);
        // Longer than wide, with the chin forward.
        return [
          x + r * Math.sin(a) * 0.92,
          0.315 + Math.cos(t) * (0.14 + grow),
          z - r * Math.cos(a) * 1.08 - 0.02 * Math.max(0, -Math.cos(t)),
        ];
      }),
    );
    m.grid(rows);
  };
  helmet(parts.driver, 0, 0.02, 2.5, false);
  helmet(parts.gloss, 0.004, 1.12, 1.78, true);
  const chest: V3[][] = [
    [-0.16, 0.17, 0.12],
    [0.0, 0.19, 0.13],
    [0.1, 0.21, 0.11],
    [0.165, 0.14, 0.08],
    [0.2, 0.055, 0.055],
  ].map(([y = 0, w = 0, d = 0]) =>
    range(0, Math.PI * 2, 14)
      .slice(0, 14)
      .map((a): V3 => [x + w * Math.cos(a), y, z + 0.03 + d * Math.sin(a)]),
  );
  parts.driver.grid(chest, true);
  for (const s of [-1, 1]) {
    parts.driver.pipe(
      [
        [x + s * 0.19, 0.1, z + 0.02],
        [x + s * 0.235, -0.03, z - 0.2],
        [x + s * 0.15, 0.17, -0.17],
      ],
      0.042,
      7,
    );
  }
}

const smoothBow = (z: number): number => {
  const front = Math.max(0, Math.min(1, (0.1 - z) / 0.5));
  const back = Math.max(0, Math.min(1, (z - 0.8) / 0.5));
  return front * front * (3 - 2 * front) - 0.8 * back * back * (3 - 2 * back);
};

const recline = (y: number): number => 0.5 + (y + 0.15) * 0.25;

function seatBack(m: Mesher, x: number): void {
  const rows = [
    [-0.18, 0.22],
    [0.0, 0.25],
    [0.2, 0.25],
    [0.3, 0.17],
    [0.42, 0.13],
    [0.45, 0.09],
  ] as const;
  for (let i = 1; i < rows.length; i++) {
    const [[y0, w0], [y1, w1]] = [rows[i - 1], rows[i]] as [P2, P2];
    for (const [dz, dir] of [
      [0, -1],
      [0.1, 1],
    ] as const) {
      m.face(
        [
          [x - w0, y0, recline(y0) + dz],
          [x + w0, y0, recline(y0) + dz],
          [x + w1, y1, recline(y1) + dz],
          [x - w1, y1, recline(y1) + dz],
        ],
        [0, 0, dir],
      );
    }
    for (const s of [-1, 1]) {
      m.face(
        [
          [x + s * w0, y0, recline(y0)],
          [x + s * w1, y1, recline(y1)],
          [x + s * w1, y1, recline(y1) + 0.1],
          [x + s * w0, y0, recline(y0) + 0.1],
        ],
        [s, 0.1, 0],
      );
    }
  }
}

/**
 * Lamp unit standing on the nose: a tube with a bright lip, a bowl `depth` deep and the glowing
 * projector at its bottom. `at` is the centre of the foot.
 */
function roundLamp(
  ring: Mesher,
  glow: Mesher,
  at: V3,
  dir: -1 | 1,
  r: number,
  depth: number,
): void {
  const n = 20;
  const circle = (radius: number, z: number): V3[] =>
    range(0, Math.PI * 2, n)
      .slice(0, n)
      .map((a): V3 => [
        at[0] + radius * Math.cos(a),
        at[1] + radius * Math.sin(a),
        at[2] + dir * z,
      ]);
  const core = r * 0.5;
  // Outside wall, lip, then the bowl; the last step is the collar around the projector.
  const profile = [
    [r, 0],
    [r, depth],
    [r * 0.93, depth + 0.002],
    [r * 0.86, depth * 0.72],
    [r * 0.72, depth * 0.36],
    [core * 1.12, depth * 0.2],
    [core * 1.1, depth * 0.55],
    [core, depth * 0.55],
  ] as const;
  const rows = profile.map(([radius, z]) => circle(radius, z));
  for (let i = 1; i < rows.length; i++) {
    const [[r0, z0], [r1, z1]] = [profile[i - 1], profile[i]] as [P2, P2];
    for (let k = 0; k < n; k++) {
      const [p, q] = [rows[i - 1], rows[i]] as [V3[], V3[]];
      const j = (k + 1) % n;
      const angle = ((k + 0.5) / n) * Math.PI * 2;
      // Left of the profile's direction is outside.
      const [radial, axial] = [z1 - z0, r0 - r1];
      ring.face([p[k], p[j], q[j], q[k]] as V3[], [
        radial * Math.cos(angle),
        radial * Math.sin(angle),
        dir * axial,
      ]);
    }
  }
  glow.face(circle(core, depth * 0.5), [0, 0, dir]);
}

/** Clear cover `lift` in front of the nose or tail, with a dark rim down to the skin. */
function cover(parts: CarParts, dir: -1 | 1, lift: number, at: (u: number, v: number) => P2): void {
  onEnd(parts.lens, dir, lift, 12, 3, at);
  const outline = [
    ...range(0, 1, 16).map((u) => at(u, 0)),
    ...range(0, 1, 5).map((v) => at(1, v)),
    ...range(1, 0, 16).map((u) => at(u, 1)),
    ...range(1, 0, 5).map((v) => at(0, v)),
  ];
  const middle = at(0.5, 0.5);
  const put = ([x, y]: P2, z: number): V3 => lean([x, y, endZ(x, y, dir) + dir * z]);
  for (let i = 1; i < outline.length; i++) {
    const [a, b] = [outline[i - 1], outline[i]] as [P2, P2];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-5) continue;
    const out: V3 = [a[0] + b[0] - 2 * middle[0], 4 * (a[1] + b[1] - 2 * middle[1]), 0];
    parts.gloss.face([put(a, 0), put(b, 0), put(b, lift + 0.001), put(a, lift + 0.001)], out);
  }
}

const down = (p: V3): V3 => [p[0], p[1] - 0.014, p[2]];

/** Opening of a bumper: from `x0` to `x1` (each at the bottom and at the top) and in height. */
interface Opening {
  x0: P2;
  x1: P2;
}

/**
 * Bumper skin standing proud of the nose or tail, as [height, lift] from bottom to top. The openings
 * share one band of heights and go down to the skin. `rise` lifts the lines towards the corners.
 */
function bumper(
  parts: CarParts,
  dir: -1 | 1,
  profile: readonly P2[],
  band: P2,
  openings: readonly Opening[],
  rise: number,
): void {
  const WALL = 0.007;
  const DEEP = 0.004;
  const [y0, y1] = band;
  const liftAt = (y: number): number => {
    const i = Math.max(
      1,
      profile.findIndex(([h]) => h >= y - 1e-9),
    );
    const [a, b] = [profile[i - 1], profile[i]] as [P2, P2];
    return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]);
  };
  const ys = [
    ...profile.map(([y]) => y).filter((y) => y < y0),
    y0,
    y0 + WALL,
    ...range(y0 + WALL, y1 - WALL, 3).slice(1, -1),
    y1 - WALL,
    y1,
    ...profile.map(([y]) => y).filter((y) => y > y1),
  ];
  const inBand = (y: number): boolean => y > y0 + 1e-6 && y < y1 - 1e-6;
  both(parts.paint, (paint) => {
    const wall = new Mesher();
    const deep = new Mesher();
    const rows = ys.map((y) => {
      const v = Math.max(0, Math.min(1, (y - y0) / (y1 - y0)));
      const row: { at: V3; open: boolean }[] = [];
      let from = 0;
      const put = (x: number, open: boolean): void => {
        const h = y + rise * x * x;
        const lift = open && inBand(y) ? DEEP : liftAt(y) * smooth(0.8, 0.69, x) + 0.001;
        row.push({ at: [x, h, endZ(x, h, dir) + dir * lift], open });
      };
      openings.forEach(({ x0, x1 }, i) => {
        const [a, b] = [x0[0] + (x0[1] - x0[0]) * v, x1[0] + (x1[1] - x1[0]) * v];
        if (a > 0) {
          for (const x of range(from, a, i === 0 ? 8 : 4))
            if (x > from || from === 0) put(x, false);
          put(a + WALL, true);
        } else put(0, true);
        for (const x of range(a > 0 ? a + WALL : 0, b - WALL, 6).slice(1)) put(x, true);
        put(b, false);
        from = b;
      });
      for (const x of range(from, 0.8, 6).slice(1)) put(x, false);
      return row;
    });
    const isOpen = (r: number, c: number): boolean =>
      inBand(ys[r] ?? 0) && rows[r]?.[c]?.open === true;
    const corners = (r: number, c: number): number =>
      [0, 1, 2, 3].filter((k) => isOpen(r + (k & 1), c + (k >> 1))).length;
    const grid = rows.map((row) => row.map(({ at }) => at));
    const only =
      (test: (open: number) => boolean) =>
      (r: number, c: number): boolean =>
        test(corners(r, c));
    skin(
      paint,
      grid,
      [0, 0, dir],
      only((n) => n === 0),
    );
    skin(
      wall,
      grid,
      [0, 0, dir],
      only((n) => n > 0 && n < 4),
    );
    skin(
      deep,
      grid,
      [0, 0, dir],
      only((n) => n === 4),
    );
    for (const [from, to] of [
      [wall, parts.gloss],
      [deep, parts.trim],
    ] as const) {
      to.append(from);
      to.append(from, undefined, true);
    }
  });
}

/** Rod across the nose at height y, following it `lift` in front. */
function rod(m: Mesher, x0: number, x1: number, y: number, lift: number, r: number): void {
  const n = Math.max(3, Math.ceil(Math.abs(x1 - x0) / 0.1));
  m.pipe(
    range(x0, x1, n).map((x): V3 => {
      const h = y + FRONT_RISE * x * x;
      return lean([x, h, endZ(x, h, -1) - lift]);
    }),
    r,
    4,
  );
}
const FRONT_RISE = 0.05;

/** Small blade on the corner of the front bumper, rising to the back. */
function canard(m: Mesher, y: number, reach: number): void {
  const rows = range(0, 1, 7).map((t): V3[] => {
    const z = -2.0 + 0.24 * t;
    const h = y + 0.05 * t * t;
    const x = side(h, z);
    const out = x + reach * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.75));
    return [
      [x - 0.015, h, z],
      [out, h + 0.008, z],
      [out, h + 0.002, z],
      [x - 0.015, h - 0.006, z],
    ];
  });
  for (let i = 1; i < rows.length; i++) {
    const [a, b] = [rows[i - 1], rows[i]] as [V3[], V3[]];
    for (const [k, out] of [
      [0, [0, 1, 0]],
      [1, [1, 0, 0]],
      [2, [0, -1, 0]],
    ] as const) {
      m.face(
        [a[k], a[k + 1], b[k + 1], b[k]].map((p) => lean(p as V3)),
        out,
      );
    }
  }
  m.face((rows[0] ?? []).map(lean), [0, 0, -1]);
  m.face((rows[rows.length - 1] ?? []).map(lean), [0, 0, 1]);
}

function nose(parts: CarParts): void {
  // Full-width black band holding twin round lamps each side.
  onEnd(parts.gloss, -1, 0.003, 44, 5, (u, v) => {
    const x = (u * 2 - 1) * 0.76;
    const y0 = -0.155 + 0.03 * Math.abs(u * 2 - 1);
    const y1 = -0.04 + 0.045 * Math.abs(u * 2 - 1);
    return [x, y0 + (y1 - y0) * v];
  });
  for (const s of [-1, 1]) {
    for (const [x, y, r] of [
      [0.592, -0.073, 0.048],
      [0.475, -0.083, 0.048],
    ] as const) {
      // Half sunk into the skin, which falls away towards the corner.
      const z = (endZ(x - r, y, -1) + endZ(x, y, -1)) / 2;
      roundLamp(parts.lampHousing, parts.headLens, lean([s * x, y, z - 0.004]), -1, r, 0.03);
    }
    cover(parts, -1, 0.042, (u, v) => {
      const x = 0.405 + 0.335 * u;
      const y0 = -0.153 + 0.028 * u;
      return [s * x, y0 + (-0.026 + 0.022 * u - y0) * v];
    });
    // Daylight blade under the lamps, indicator at the corner.
    onEnd(parts.headLens, -1, 0.03, 10, 1, (u, v) => [
      s * (0.42 + 0.3 * u),
      -0.14 + 0.022 * u + 0.008 * v,
    ]);
    onEnd(parts.indicator, -1, 0.006, 3, 2, (u, v) => [
      s * (0.695 + 0.035 * u),
      -0.1 + 0.06 * v + 0.01 * u,
    ]);
    // Brake duct: a light blade at its outer edge and two vanes.
    onEnd(parts.headLens, -1, 0.032, 1, 6, (u, v) => {
      const x = 0.7 - 0.012 * v + 0.007 * u;
      return [s * x, -0.352 + FRONT_RISE * x * x + 0.1 * v];
    });
    for (const y of [-0.325, -0.285]) rod(parts.gloss, s * 0.5, s * 0.69, y, 0.02, 0.005);
  }
  // Bumper: chin, wide mouth with a duct on each side, and a ledge under the lamps.
  bumper(
    parts,
    -1,
    [
      [-0.398, 0.006],
      [-0.392, 0.036],
      [-0.376, 0.046],
      [-0.212, 0.052],
      [-0.194, 0.05],
      [-0.187, 0.042],
      [-0.179, 0.016],
      [-0.166, 0.003],
    ],
    [-0.368, -0.228],
    [
      { x0: [0, 0], x1: [0.42, 0.37] },
      { x0: [0.49, 0.455], x1: [0.725, 0.705] },
    ],
    FRONT_RISE,
  );
  for (let i = 0; i < 4; i++) {
    const w = 0.41 - 0.012 * i;
    rod(parts.metal, -w, w, -0.345 + i * 0.031, 0.026, 0.0045);
  }
  for (const x of [-0.27, -0.135, 0, 0.135, 0.27]) {
    const at = (y: number): V3 => lean([x, y, endZ(x, y, -1) - 0.018]);
    parts.trim.pipe([at(-0.366), at(-0.23)], 0.005, 3);
  }
  // Upper grille between the lamps, with the badge.
  for (const y of [-0.125, -0.103, -0.081]) {
    for (const s of [-1, 1]) rod(parts.metal, s * 0.07, s * 0.37, y, 0.007, 0.0032);
  }
  const badge = lean([0, -0.103, endZ(0, -0.103, -1) - 0.008]);
  for (const s of [-1, 1]) {
    parts.metal.prism(
      [
        [0, -0.022],
        [s * 0.012, -0.022],
        [s * 0.034, 0.022],
        [s * 0.021, 0.022],
      ],
      badge,
      [1, 0, 0],
      [0, 1, 0],
      0.004,
    );
  }
  both(parts.trim, (m) => {
    canard(m, -0.31, 0.05);
    canard(m, -0.235, 0.036);
  });
  // Splitter.
  const outline: V3[] = range(-1, 1, 30).map((t): V3 => {
    const x = t * 0.8;
    return [x, bottom(-1.9) - 0.005, Math.max(NOSE - 0.09, -2.29 + 0.38 * Math.abs(t) ** 4)];
  });
  const tail = outline.map(([x, y]): V3 => [x, y, -1.78]);
  for (let i = 1; i < outline.length; i++) {
    const [a, b, c, d] = [outline[i - 1], outline[i], tail[i], tail[i - 1]] as [V3, V3, V3, V3];
    parts.trim.face([a, b, c, d], [0, 1, 0]);
    parts.trim.face([a, b, c, d].map(down), [0, -1, 0]);
    parts.trim.face([a, b, down(b), down(a)], [a[0] * 0.3, 0, -1]);
  }
  plate(parts, -1, -0.2, 0.056);
}

function plate(parts: CarParts, dir: -1 | 1, y: number, lift: number): void {
  const z = lean([0, y, dir * 2.2])[2] + dir * lift;
  parts.plate.box([0, y, z], [0.23, 0.052, 0.006], 0.004);
  const text = glyphs("VK 9-26", 0.062);
  const xs = text.flat().map((p) => p[0]);
  const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
  for (const poly of text) {
    parts.trim.face(
      poly.map(([x, h]): V3 => [dir * (x - mid), y - 0.03 + h, z + dir * 0.0075]),
      [0, 0, dir],
    );
  }
}

function rear(parts: CarParts): void {
  // Black panel, a thin light bar across it and a brake block on each side.
  onEnd(parts.gloss, 1, 0.003, 40, 5, (u, v) => [(u * 2 - 1) * 0.8, 0.045 + 0.15 * v]);
  onEnd(parts.tailGlow, 1, 0.008, 40, 1, (u, v) => [(u * 2 - 1) * 0.785, 0.166 + 0.013 * v]);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = 0.4 + i * 0.093;
      onEnd(parts.brake, 1, 0.008, 3, 3, (u, v) => [
        s * (x + 0.078 * u + 0.012 * v),
        0.078 + 0.066 * v,
      ]);
      onEnd(parts.brakeLens, 1, 0.006, 3, 3, (u, v) => [
        s * (x + 0.078 * u + 0.012 * v),
        0.078 + 0.066 * v,
      ]);
      onEnd(parts.tailGlow, 1, 0.0065, 3, 1, (u, v) => [s * (x + 0.078 * u), 0.066 + 0.007 * v]);
    }
    onEnd(parts.reverse, 1, 0.008, 3, 2, (u, v) => [s * (0.29 + 0.07 * u), 0.085 + 0.045 * v]);
    onEnd(parts.indicator, 1, 0.0075, 2, 3, (u, v) => [s * (0.772 + 0.02 * u), 0.075 + 0.07 * v]);
    // Exhaust.
    const x = s * 0.5;
    const profile = [
      [1.95, 0.036],
      [2.2, 0.05],
      [2.2, 0.043],
      [2.02, 0.036],
      [2.02, 0],
    ] as const;
    const pipe = new Mesher();
    pipe.lathe(
      profile.map(([a, r]) => [a, r] as const),
      24,
      [0, 0, 0],
      "x",
    );
    parts.metal.append(turnToZ(pipe, [x, -0.315, 0]));
    const fire = new Mesher();
    fire.lathe(
      [
        [2.05, 0],
        [2.12, 0.035],
        [2.24, 0.04],
        [2.4, 0.024],
        [2.62, 0],
      ],
      12,
      [0, 0, 0],
      "x",
    );
    parts.flame.append(turnToZ(fire, [x, -0.315, 0]));
  }
  // Bumper with a recess for the plate, and reflectors at its corners.
  bumper(
    parts,
    1,
    [
      [-0.236, 0.004],
      [-0.23, 0.024],
      [-0.215, 0.03],
      [0.012, 0.032],
      [0.022, 0.027],
      [0.032, 0.003],
    ],
    [-0.128, 0.006],
    [{ x0: [0, 0], x1: [0.3, 0.275] }],
    0,
  );
  for (const s of [-1, 1]) {
    onEnd(parts.brakeLens, 1, 0.034, 6, 1, (u, v) => [s * (0.5 + 0.17 * u), -0.196 + 0.016 * v]);
  }
  // Diffuser with fins.
  onEnd(parts.trim, 1, 0.004, 30, 4, (u, v) => [(u * 2 - 1) * (0.7 - 0.06 * v), -0.375 + 0.14 * v]);
  for (const x of [-0.36, -0.18, 0, 0.18, 0.36]) {
    parts.trim.prism(
      [
        [1.75, -0.45],
        [2.17, -0.44],
        [2.17, -0.25],
        [2.05, -0.25],
      ],
      [x, 0, 0],
      [0, 0, 1],
      [0, 1, 0],
      0.006,
    );
  }
  // Wing: two swept stands and a thin aerofoil.
  for (const s of [-1, 1]) {
    parts.trim.prism(
      [
        [1.82, 0.3],
        [2.0, 0.3],
        [2.13, 0.5],
        [2.02, 0.5],
      ],
      [s * 0.5, 0, 0],
      [0, 0, 1],
      [0, 1, 0],
      0.009,
    );
    parts.trim.prism(
      [
        [1.93, 0.44],
        [2.22, 0.46],
        [2.22, 0.55],
        [2.0, 0.53],
      ],
      [s * 0.795, 0, 0],
      [0, 0, 1],
      [0, 1, 0],
      0.006,
    );
  }
  const foil = [
    [1.96, 0.497],
    [1.99, 0.511],
    [2.07, 0.52],
    [2.19, 0.531],
    [2.193, 0.526],
    [2.08, 0.505],
    [1.99, 0.491],
  ] as const;
  const ends = [-0.79, 0.79].map((x) => foil.map(([z, y]): V3 => [x, y, z]));
  const wing = new Mesher();
  wing.grid(ends, true);
  parts.paint.append(wing);
  plate(parts, 1, -0.06, 0.012);
}

/** Moves a lathe around X onto the Z axis. */
function turnToZ(m: Mesher, at: V3): Mesher {
  const out = new Mesher();
  out.append(m, { at, yaw: -Math.PI / 2 });
  return out;
}

function details(parts: CarParts): void {
  both(parts.trim, (m) => {
    // Door, sill and bumper shut lines, bonnet and boot gaps.
    const shut = 0.009;
    onSide(
      m,
      dense(
        [
          [-0.52, 0.17],
          [-0.6, 0.0],
          [-0.57, -0.28],
          [-0.52, -0.33],
          [0.42, -0.33],
          [0.5, -0.25],
          [0.56, 0.0],
          [0.5, 0.18],
        ],
        0.025,
      ),
      shut,
    );
    onSide(
      m,
      dense([
        [-1.8, -0.18],
        [-1.77, 0.05],
      ]),
      shut,
    );
    onSide(
      m,
      dense([
        [1.8, -0.2],
        [1.84, 0.02],
        [1.9, 0.18],
      ]),
      shut,
    );
    onSide(
      m,
      dense([
        [-0.89, -0.13],
        [-0.7, -0.115],
      ]),
      0.045,
      0.003,
    );
    onSide(
      m,
      dense([
        [-0.88, -0.19],
        [-0.7, -0.175],
      ]),
      0.018,
      0.003,
    );
    onSide(
      m,
      dense([
        [0.34, 0.075],
        [0.47, 0.08],
      ]),
      0.022,
      0.004,
    );
    onTop(
      m,
      dense([
        [0.0, -1.93],
        [0.42, -1.9],
        [0.6, -1.8],
        [0.635, -1.3],
        [0.665, -0.8],
      ]),
      shut,
    );
    onTop(
      m,
      dense([
        [0.6, 1.72],
        [0.66, 1.98],
      ]),
      shut,
    );
    // Fuel flap.
    onSide(
      m,
      range(0, Math.PI * 2, 18).map((a): P2 => [
        0.93 + 0.062 * Math.cos(a),
        0.035 + 0.062 * Math.sin(a),
      ]),
      0.005,
    );
    // Bonnet louvres.
    for (let i = 0; i < 5; i++) {
      const z = -1.28 + i * 0.05;
      onTop(
        m,
        dense([
          [0.17, z + 0.02],
          [0.33, z],
        ]),
        0.02,
        0.003,
      );
    }
    // Side skirt: a blade under the door with a ledge that catches light.
    const skirt = range(-0.95, 0.95, 14).map((z): V3[] => {
      const x = side(-0.33, z) + 0.004;
      const out = 0.03 + 0.022 * ((z + 0.95) / 1.9);
      return [
        [x - 0.02, -0.33, z],
        [x + 0.006, -0.345, z],
        [x + out, -0.408, z],
        [x + out + 0.004, -0.455, z],
        [x + out - 0.012, -0.472, z],
        [x - 0.12, -0.476, z],
      ];
    });
    for (let i = 1; i < skirt.length; i++) {
      for (let k = 1; k < 6; k++) {
        const [a, b, c, d] = [
          skirt[i - 1]?.[k - 1],
          skirt[i - 1]?.[k],
          skirt[i]?.[k],
          skirt[i]?.[k - 1],
        ] as [V3, V3, V3, V3];
        m.face([a, b, c, d], [b[1] < a[1] - 0.002 ? 1 : 0, b[1] < -0.46 ? -1 : 0.3, 0]);
      }
    }
    for (const [row, dir] of [
      [skirt[0], -1],
      [skirt[skirt.length - 1], 1],
    ] as const) {
      if (row) m.face(row, [0, 0, dir]);
    }
    m.box([0.79, 0.265, -0.4], [0.05, 0.012, 0.018], 0.004);
  });
  both(parts.paint, (m) => {
    // Mirror pod.
    const pod = new Mesher();
    pod.lathe(
      [
        [-0.1, 0],
        [-0.098, 0.025],
        [-0.07, 0.048],
        [0, 0.058],
        [0.07, 0.054],
        [0.105, 0.036],
        [0.112, 0],
      ],
      18,
      [0, 0, 0],
      "x",
    );
    m.append(pod, { at: [0.905, 0.3, -0.4], yaw: 0.12 });
  });
  both(parts.metal, (m) => {
    m.box([0.9, 0.3, -0.343], [0.075, 0.036, 0.004], 0.003, 0.12);
  });
  // Wipers.
  parts.trim.pipe(
    [
      [0.05, 0.262, -0.77],
      [0.5, 0.3, -0.6],
    ],
    0.006,
    5,
  );
  parts.trim.pipe(
    [
      [-0.5, 0.262, -0.7],
      [-0.02, 0.3, -0.66],
    ],
    0.006,
    5,
  );
}

export function carBody(): CarParts {
  const parts: CarParts = {
    paint: new Mesher(),
    glass: new Mesher(),
    trim: new Mesher(),
    metal: new Mesher(),
    interior: new Mesher(),
    driver: new Mesher(),
    gloss: new Mesher(),
    lens: new Mesher(),
    brakeLens: new Mesher(),
    lampHousing: new Mesher(),
    headLens: new Mesher(),
    tailGlow: new Mesher(),
    brake: new Mesher(),
    reverse: new Mesher(),
    indicator: new Mesher(),
    plate: new Mesher(),
    flame: new Mesher(),
  };
  shell(parts);
  cabin(parts);
  driver(parts);
  nose(parts);
  rear(parts);
  details(parts);
  return parts;
}

export const HEAD: V3 = lean([0.56, -0.077, endZ(0.56, -0.077, -1) - 0.03]);
export const REAR_Z = TAIL + 0.05;
