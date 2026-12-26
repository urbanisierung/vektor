/**
 * What people hold and use, made by code, worn. The right hand grips the origin; a handle runs along Y with its
 * business end towards +Y. Texture coordinates are already divided by the layer's metres.
 */
import type { MeshData, Rgb } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import { bump, clamp, curve, mix, Mould, noise, type P3, ramp, type Skinned } from "@vektor/people";
import { CLOTHES } from "./surfaces";

export interface PropPart {
  mesh: MeshData;
  layer: string;
  color: Rgb;
  metallic?: number;
  emissive?: Rgb;
  opacity?: number;
}
export interface Prop {
  parts: PropPart[];
}
export type PropName =
  | "lamp"
  | "striker"
  | "parasolClosed"
  | "stake"
  | "satchel"
  | "coil"
  | "spade"
  | "pick"
  | "crook"
  | "broom"
  | "shears"
  | "book"
  | "pencil"
  | "mug"
  | "sack"
  | "basket"
  | "spyglass"
  | "oar"
  | "rake"
  | "fork"
  | "rod"
  | "tray"
  | "rolls"
  | "sheet"
  | "cat"
  | "frog"
  | "candle"
  | "crate"
  | "yard";

type Look = Omit<PropPart, "mesh">;
const look = (layer: string, color: Rgb, metallic = 0): Look => ({ layer, color, metallic });
const ASH = look("handle", [0.42, 0.27, 0.14]);
const WALNUT = look("handle", [0.19, 0.095, 0.045]);
const LEATHER = look("leather", [0.14, 0.062, 0.028]);
const DARK_LEATHER = look("leather", [0.055, 0.03, 0.018]);
const BRASS = look("brass", [0.66, 0.46, 0.2], 1);
const BRONZE = look("brass", [0.4, 0.23, 0.11], 1);
const IRON = look("brass", [0.24, 0.17, 0.125], 1);
const TIN = look("brass", [0.5, 0.52, 0.53], 1);
const CANVAS = look("linen", [0.58, 0.47, 0.28]);
const OCHRE = look("linen", [0.46, 0.25, 0.065]);
const HEMP = look("linen", [0.42, 0.3, 0.14]);
const THREAD = look("linen", [0.55, 0.45, 0.28]);
const PAPER = look("linen", [0.82, 0.76, 0.6]);

const { PI, cos, sin } = Math;
const TAU = PI * 2;

/** One mesher for each look. */
function make(build: (part: (look: Look) => Mesher) => void, crease = 40): () => Prop {
  return () => {
    const made = new Map<Look, Mesher>();
    build((l) => {
      let m = made.get(l);
      if (!m) made.set(l, (m = new Mesher()));
      return m;
    });
    return { parts: [...made].map(([l, m]) => ({ ...l, mesh: finish(m, l.layer, crease) })) };
  };
}

function finish(m: Mesher, layer: string, crease: number): MeshData {
  const mesh = m.build(crease);
  const metres = CLOTHES.layers[layer] ?? 1;
  for (let i = 0; i < mesh.vertices.length; i += 8) {
    mesh.vertices[i + 6]! /= metres;
    mesh.vertices[i + 7]! /= metres;
  }
  return mesh;
}

/** Surface over 0..1 squared, facing cross(d/du, d/dv). */
function grid(
  m: Mesher,
  nu: number,
  nv: number,
  at: (u: number, v: number) => V3,
  closed = false,
): void {
  m.grid(
    Array.from({ length: nv + 1 }, (_row, j) =>
      Array.from({ length: closed ? nu : nu + 1 }, (_, i) => at(i / nu, j / nv)),
    ),
    closed,
  );
}

/** Two skins `thick` apart along `n`, closed round the edges; `at` faces away from `n`'s side when flipped. */
function slab(m: Mesher, nu: number, nv: number, at: (u: number, v: number) => V3, n: V3): void {
  const top = (u: number, v: number): V3 => at(u, v);
  const under = (u: number, v: number): V3 => {
    const p = at(u, v);
    return [p[0] - n[0], p[1] - n[1], p[2] - n[2]];
  };
  grid(m, nu, nv, top);
  grid(m, nu, nv, (u, v) => under(1 - u, v));
  grid(m, nu, 1, (u, v) => (v ? top(u, 0) : under(u, 0)));
  grid(m, nu, 1, (u, v) => (v ? under(u, 1) : top(u, 1)));
  grid(m, 1, nv, (u, v) => (u ? top(0, v) : under(0, v)));
  grid(m, 1, nv, (u, v) => (u ? under(1, v) : top(1, v)));
}

const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/**
 * Tube along a path with radii that change: `radius(t, angle)` gives one or two half widths, the first across
 * `side`. Ends are capped.
 */
function tube(
  m: Mesher,
  path: readonly V3[],
  radius: (t: number, a: number) => number | readonly [number, number],
  sides = 8,
  side: V3 = [1, 0, 0],
  loop = false,
): void {
  const n = path.length;
  let across = side;
  const rows = path.map((p, i) => {
    const before = path[loop ? (i + n - 1) % n : Math.max(0, i - 1)]!;
    const after = path[loop ? (i + 1) % n : Math.min(n - 1, i + 1)]!;
    const t = unit(minus(after, before));
    const d = across[0] * t[0] + across[1] * t[1] + across[2] * t[2];
    across = unit([across[0] - t[0] * d, across[1] - t[1] * d, across[2] - t[2] * d]);
    const up = cross(t, across);
    return Array.from({ length: sides }, (_, k): V3 => {
      const a = (k / sides) * TAU;
      const r = radius(i / (n - 1), a);
      const [rx, ry] = typeof r === "number" ? [r, r] : r;
      const [c, s] = [cos(a) * rx, sin(a) * ry];
      return [
        p[0] + across[0] * c + up[0] * s,
        p[1] + across[1] * c + up[1] * s,
        p[2] + across[2] * c + up[2] * s,
      ];
    });
  });
  if (loop) rows.push(rows[0]!);
  m.grid(rows, true);
  if (loop) return;
  m.face(rows[0]!, minus(path[0]!, path[1]!));
  m.face(rows[n - 1]!, minus(path[n - 1]!, path[n - 2]!));
}

const along = (n: number, at: (t: number) => V3): V3[] =>
  Array.from({ length: n + 1 }, (_, i) => at(i / n));
const upright = (y0: number, y1: number, n = 1): V3[] => along(n, (t) => [0, mix(y0, y1, t), 0]);

/** A ring of wire around `at`, lying in the plane of `u` and `v`. */
function ring(m: Mesher, at: V3, u: V3, v: V3, R: V3 | number, r: number, n = 16, sides = 5): void {
  const [a, b] = typeof R === "number" ? [R, R] : R;
  const path = Array.from({ length: n }, (_, i): V3 => {
    const [c, s] = [cos((i / n) * TAU) * a, sin((i / n) * TAU) * b];
    return [at[0] + u[0] * c + v[0] * s, at[1] + u[1] * c + v[1] * s, at[2] + u[2] * c + v[2] * s];
  });
  tube(m, path, () => r, sides, unit(cross(u, v)), true);
}
const X: V3 = [1, 0, 0];
const Y: V3 = [0, 1, 0];
const Z: V3 = [0, 0, 1];
const flat = (m: Mesher, y: number, r: number, n = 14): void =>
  ring(m, [0, y, 0], Z, X, r, 0.0025, n, 4);

const lamp = make((part) => {
  const brass = part(BRASS);
  // Carrying ring; its top is where the hand is.
  ring(brass, [0, -0.031, 0], X, Y, 0.031, 0.0035, 20, 6);
  // Vented cap: a knob, a hat, a row of slots held by little posts, a collar.
  brass.lathe(
    [
      [-0.076, 0.028],
      [-0.072, 0.024],
      [-0.069, 0.01],
      [-0.063, 0.008],
      [-0.06, 0],
    ],
    14,
    [0, 0, 0],
    "y",
  );
  brass.lathe(
    [
      [-0.084, 0],
      [-0.086, 0.045],
      [-0.083, 0.047],
      [-0.076, 0.028],
      [-0.075, 0],
    ],
    18,
    [0, 0, 0],
    "y",
  );
  part(DARK_LEATHER).lathe(
    [
      [-0.096, 0.02],
      [-0.084, 0.02],
    ],
    10,
    [0, 0, 0],
    "y",
  );
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * TAU;
    tube(
      brass,
      [
        [sin(a) * 0.028, -0.097, cos(a) * 0.028],
        [sin(a) * 0.028, -0.084, cos(a) * 0.028],
      ],
      () => 0.004,
      4,
    );
  }
  brass.lathe(
    [
      [-0.108, 0],
      [-0.108, 0.03],
      [-0.104, 0.037],
      [-0.098, 0.035],
      [-0.096, 0],
    ],
    18,
    [0, 0, 0],
    "y",
  );
  // Four wires that guard the glass, and the hoops that hold them.
  for (let k = 0; k < 4; k++) {
    const a = ((k + 0.5) / 4) * TAU;
    const path = along(8, (t): V3 => {
      const r = 0.035 + 0.019 * sin(PI * t) + 0.007 * (1 - t);
      return [sin(a) * r, mix(-0.188, -0.102, t), cos(a) * r];
    });
    tube(brass, path, () => 0.0022, 4);
  }
  flat(brass, -0.132, 0.053, 24);
  // Burner, and the tank with its foot.
  brass.lathe(
    [
      [-0.192, 0.036],
      [-0.184, 0.034],
      [-0.18, 0.02],
      [-0.168, 0.014],
      [-0.165, 0.008],
      [-0.166, 0],
    ],
    16,
    [0, 0, 0],
    "y",
  );
  brass.lathe(
    [
      [-0.234, 0],
      [-0.234, 0.05],
      [-0.236, 0.054],
      [-0.231, 0.056],
      [-0.226, 0.05],
      [-0.22, 0.053],
      [-0.205, 0.054],
      [-0.196, 0.046],
      [-0.192, 0.038],
      [-0.19, 0],
    ],
    22,
    [0, 0, 0],
    "y",
  );
  // Filler cap and wick knob.
  brass.lathe(
    [
      [-0.196, 0.008],
      [-0.187, 0.009],
      [-0.186, 0],
    ],
    8,
    [-0.032, 0, 0.022],
    "y",
  );
  brass.pipe(
    [
      [0.02, -0.181, 0],
      [0.058, -0.181, 0],
    ],
    0.0022,
    6,
  );
  brass.lathe(
    [
      [0.056, 0],
      [0.056, 0.01],
      [0.059, 0.0115],
      [0.062, 0.01],
      [0.062, 0],
    ],
    12,
    [0, -0.181, 0],
    "x",
  );
  const glass = part({ layer: "", color: [0.75, 0.82, 0.8], opacity: 0.25 });
  glass.lathe(
    [
      [-0.18, 0.026],
      [-0.166, 0.036],
      [-0.15, 0.04],
      [-0.132, 0.034],
      [-0.115, 0.025],
      [-0.106, 0.026],
    ],
    18,
    [0, 0, 0],
    "y",
  );
  const flame = part({ layer: "", color: [1, 0.55, 0.18], emissive: [14, 7, 2.4] });
  flame.lathe(
    [
      [-0.166, 0],
      [-0.162, 0.0055],
      [-0.156, 0.0068],
      [-0.149, 0.0048],
      [-0.141, 0.002],
      [-0.135, 0],
    ],
    10,
    [0, 0, 0],
    "y",
  );
});

/** An ash handle: oval, slightly bent, swelling at its end. */
const BEND = (y: number): number => 0.012 * sin(clamp((y + 0.13) / 0.72) * PI);

const strikerHalf = (y: number): [number, number] => {
  const swell = 1 + 0.3 * bump(y + 0.125, 0.025) - 0.1 * bump(y - 0.2, 0.12);
  return [0.015 * swell, 0.02 * swell];
};

const strikerShaft = (y0: number, y1: number, n: number): V3[] =>
  along(n, (t) => {
    const y = mix(y0, y1, t);
    return [BEND(y), y, 0];
  });

/** What slides out of the parasol's handle to plant it. */
const stake = make((part) => {
  tube(
    part(BRASS),
    along(6, (t): V3 => [0, mix(-0.62, 0.02, t), 0]),
    (t) => (t < 0.05 ? [0.002, 0.002] : [0.009, 0.009]),
    8,
  );
});

const striker = make((part) => {
  tube(part(ASH), strikerShaft(-0.13, 0.626, 12), (t) => strikerHalf(mix(-0.13, 0.626, t)), 9);
  // The wrap: one strap wound round, each turn lapping over the last.
  const wrap = part(LEATHER);
  grid(
    wrap,
    10,
    24,
    (u, v) => {
      const y = mix(-0.09, 0.085, v);
      const a = u * TAU;
      const turn = (v * 9 + u) % 1;
      const [rx, rz] = strikerHalf(y);
      const out = 0.0014 + 0.0016 * turn;
      return [BEND(y) - cos(a) * (rx + out), y, sin(a) * (rz + out)];
    },
    true,
  );
  for (const y of [-0.09, 0.085])
    ring(part(DARK_LEATHER), [BEND(y), y, 0], Z, X, [0.022, 0.018, 0], 0.003, 14, 4);
  // Head: a stubby bronze cylinder, domed and worn on one face.
  const head = part(BRONZE);
  head.lathe(
    [
      [-0.066, 0],
      [-0.064, 0.024],
      [-0.064, 0.038],
      [-0.07, 0.043],
      [-0.07, 0.046],
      [-0.058, 0.046],
      [-0.052, 0.04],
      [-0.022, 0.037],
      [-0.018, 0.041],
      [0.018, 0.041],
      [0.022, 0.037],
      [0.048, 0.041],
      [0.052, 0.045],
      [0.062, 0.044],
      [0.07, 0.036],
      [0.078, 0.022],
      [0.081, 0],
    ],
    18,
    [0, 0.585, 0],
    "x",
  );
  ring(part(LEATHER), [-0.069, 0.585, 0], Z, Y, 0.031, 0.008, 18, 5);
  ring(head, [0, 0.543, 0], Z, X, [0.022, 0.018, 0], 0.0045, 14, 5);
  const iron = part(IRON);
  iron.box([0, 0.628, 0], [0.004, 0.012, 0.017], 0.002);
  iron.box([0, 0.626, 0], [0.012, 0.01, 0.0025], 0.001);
}, 45);

/** Turned grip and ferrule, shared by both parasols. */
function parasolEnds(part: (l: Look) => Mesher): void {
  part(WALNUT).lathe(
    [
      [-0.12, 0],
      [-0.118, 0.016],
      [-0.108, 0.026],
      [-0.092, 0.027],
      [-0.078, 0.02],
      [-0.07, 0.015],
      [-0.064, 0.019],
      [-0.056, 0.017],
      [-0.05, 0.0135],
    ],
    14,
    [0, 0, 0],
    "y",
  );
  const brass = part(BRASS);
  brass.lathe(
    [
      [-0.052, 0.0155],
      [-0.03, 0.0155],
      [-0.028, 0.013],
    ],
    12,
    [0, 0, 0],
    "y",
  );
  brass.lathe(
    [
      [0.855, 0.014],
      [0.87, 0.019],
      [0.885, 0.012],
      [0.9, 0.0085],
      [0.93, 0],
    ],
    10,
    [0, 0, 0],
    "y",
  );
}

const parasolClosed = make((part) => {
  parasolEnds(part);
  part(ASH).pipe(upright(-0.052, 0.86), 0.013, 10);
  const R = curve([
    [0.13, 0.016],
    [0.2, 0.032],
    [0.42, 0.044],
    [0.64, 0.038],
    [0.8, 0.022],
    [0.86, 0.016],
  ]);
  // Rolled cloth: seven folds wound round, each swelling to an edge that laps the next tuck.
  const roll = (u: number, y: number): V3 => {
    const a = u * TAU + y * 4.5;
    const f = (((u * 7) % 1) + 1) % 1;
    const r = R(y, 1) * (0.82 + 0.3 * f ** 0.5) * (1 + 0.05 * noise(u * 7, y * 14, 5, 7));
    return [sin(a) * r, y, cos(a) * r];
  };
  grid(part(CANVAS), 35, 16, (u, v) => roll(u, mix(0.175, 0.86, v)), true);
  grid(part(OCHRE), 35, 2, (u, v) => roll(u, mix(0.135, 0.175, v)), true);
  const brass = part(BRASS);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    brass.pipe(
      [
        [sin(a) * 0.015, 0.16, cos(a) * 0.015],
        [sin(a) * 0.02, 0.118, cos(a) * 0.02],
      ],
      0.0026,
      4,
    );
  }
  // The strap and its end.
  const strap = part(LEATHER);
  grid(
    strap,
    20,
    1,
    (u, v) => {
      const r = R(0.54, 1) * 1.14;
      return [sin(u * TAU) * r, 0.53 + v * 0.022, cos(u * TAU) * r];
    },
    true,
  );
  tube(
    strap,
    [
      [0, 0.545, 0.05],
      [0.012, 0.51, 0.058],
      [0.02, 0.45, 0.056],
    ],
    () => [0.009, 0.0022],
    6,
  );
  brass.lathe(
    [
      [0.053, 0.006],
      [0.059, 0.004],
      [0.06, 0],
    ],
    8,
    [0, 0.541, 0],
    "x",
  );
  brass.box([0, 0.541, 0.052], [0.006, 0.006, 0.004], 0.002);
});

const satchelHalf = (v: number): [number, number] => {
  const round = Math.min(1, Math.sqrt(Math.max(0.02, 1 - (1 - ramp(0, 0.16, v)) ** 2)));
  return [0.128 * (0.93 + 0.07 * round), 0.033 * round * (1 + 0.12 * bump(v - 0.3, 0.3))];
};

const satchelBody = (u: number, v: number): V3 => {
  const a = u * TAU;
  const [x, z] = satchelHalf(v);
  const [s, c] = [sin(a), cos(a)];
  const sag = 1 + 0.02 * noise(u * 9, v * 4, 7, 9);
  return [
    x * Math.sign(s) * Math.abs(s) ** 0.3,
    mix(-0.32, -0.135, v),
    z * Math.sign(c) * Math.abs(c) ** 0.45 * sag,
  ];
};

// Satchel: 26 wide, 20 high, 8 deep, under a strap that meets at the origin.
const satchel = make((part) => {
  const skin = part(LEATHER);
  grid(skin, 28, 7, satchelBody, true);
  skin.face(
    Array.from({ length: 28 }, (_, i) => satchelBody(i / 28, 0)),
    [0, -1, 0],
  );
  skin.face(
    Array.from({ length: 28 }, (_, i) => satchelBody(i / 28, 1)),
    [0, 1, 0],
  );
  // Flap: from the back, over the top, two thirds down the front.
  const path = curve([
    [0, -0.19, 0.036],
    [0.22, -0.137, 0.039],
    [0.32, -0.122, 0.026],
    [0.42, -0.12, -0.02],
    [0.5, -0.13, -0.036],
    [0.62, -0.16, -0.04],
    [1, -0.255, -0.04],
  ]);
  const flap = (u: number, v: number): V3 => {
    const x = 2 * u - 1;
    const corner = 0.03 * Math.abs(x) ** 6;
    const t = v * (1 - corner * 3);
    return [x * 0.133, path(t, 1) + 0.002 * noise(u * 6, v * 8, 9) - 0.004 * x ** 4, path(t, 2)];
  };
  // From its front it faces -Z.
  grid(skin, 10, 13, flap);
  grid(skin, 10, 13, (u, v) => {
    const [x, y, z] = flap(1 - u, v);
    return [
      x,
      y - 0.004 * (1 - ramp(0.55, 0.8, v)),
      z + 0.004 * ramp(0.55, 0.8, v) * (v > 0.5 ? 1 : -1),
    ];
  });
  tube(
    part(DARK_LEATHER),
    along(12, (t) => flap(t, 1)),
    () => 0.0032,
    5,
    Y,
  );
  const thread = part(THREAD);
  const stitch = (a: V3, b: V3): void => thread.pipe([a, b], 0.0009, 3);
  for (let i = 0; i < 16; i++) {
    const [a, b] = [
      flap(0.045 + (i / 16) * 0.91, 0.945),
      flap(0.045 + ((i + 0.6) / 16) * 0.91, 0.945),
    ];
    stitch([a[0], a[1], a[2] - 0.001], [b[0], b[1], b[2] - 0.001]);
  }
  for (const u of [0.035, 0.965])
    for (let i = 0; i < 9; i++) {
      const [a, b] = [flap(u, 0.6 + i * 0.038), flap(u, 0.6 + i * 0.038 + 0.022)];
      stitch([a[0], a[1], a[2] - 0.001], [b[0], b[1], b[2] - 0.001]);
    }
  // Buckle on its tongue.
  const tongue = part(DARK_LEATHER);
  tongue.box([0, -0.247, -0.042], [0.013, 0.04, 0.0022], 0.001);
  tongue.box([0, -0.296, -0.037], [0.011, 0.016, 0.003], 0.001);
  const brass = part(BRASS);
  ring(brass, [0, -0.272, -0.045], X, Y, [0.02, 0.017, 0], 0.0033, 12, 5);
  brass.pipe(
    [
      [0, -0.256, -0.046],
      [0, -0.285, -0.048],
    ],
    0.0022,
    5,
  );
  // Strap and its two brass rings.
  for (const s of [-1, 1]) {
    ring(brass, [s * 0.127, -0.138, 0], Y, Z, 0.013, 0.0027, 10, 5);
    const strap = along(8, (t): V3 => [s * 0.127 * (1 - t ** 1.5), mix(-0.128, -0.003, t), 0]);
    tube(skin, strap, () => [0.0032, 0.015], 6, X);
  }
});

/** Three strands laid round each other. */
const rope = (r: number, twists: number) => (t: number, a: number) =>
  r * (0.86 + 0.22 * cos(3 * a - t * twists * TAU));

const coil = make((part) => {
  const hemp = part(HEMP);
  for (let k = 0; k < 5; k++) {
    const path = Array.from({ length: 22 }, (_, i): V3 => {
      const a = (i / 22) * TAU;
      const R = 0.088 + 0.006 * noise((i / 22) * 5, k * 3, 11, 5) - (k % 2) * 0.008;
      const z = (k - 2) * 0.008 + 0.006 * noise((i / 22) * 7, k, 13, 7);
      return [sin(a) * R * (1 - 0.08 * bump(cos(a) - 1, 0.5)), -0.092 + cos(a) * R, z];
    });
    tube(hemp, path, rope(0.0082, 9), 6, Z, true);
  }
  // Whipped together at the top, and the free end.
  for (let k = 0; k < 4; k++)
    ring(hemp, [(k - 1.5) * 0.009, -0.01, 0], Y, Z, [0.02, 0.027, 0], 0.0045, 12, 5);
  tube(
    hemp,
    [
      [0.02, -0.012, 0.022],
      [0.035, -0.06, 0.032],
      [0.03, -0.12, 0.028],
      [0.04, -0.18, 0.03],
    ],
    rope(0.0065, 4),
    6,
  );
}, 60);

/** A straight round handle that is not quite straight. */
function stick(m: Mesher, y0: number, y1: number, r0: number, r1: number, bend = 0.006): void {
  const path = along(12, (t): V3 => [bend * sin(t * PI), mix(y0, y1, t), 0]);
  tube(m, path, (t) => mix(r0, r1, t) * (1 + 0.04 * noise(t * 14, 0, 17)), 9);
}

const spadeBlade = (u: number, v: number): V3 => {
  const x = 2 * u - 1;
  const w = 0.088 * (1 - 0.08 * v) * (1 - ramp(0.72, 1.05, v) * 0.5);
  const y = 0.72 + 0.25 * v - 0.035 * x * x * v ** 3;
  return [-x * w, y, -0.004 + 0.022 * x * x - 0.012 * v + 0.012 * bump(x, 0.22) * (1 - v)];
};

const spade = make((part) => {
  stick(part(ASH), -0.075, 0.68, 0.018, 0.019);
  // T grip.
  tube(
    part(ASH),
    along(6, (t): V3 => [mix(-0.065, 0.065, t), -0.09, 0]),
    (t) => 0.015 + 0.003 * sin(PI * t),
    8,
    Y,
  );
  const iron = part(IRON);
  iron.lathe(
    [
      [0.6, 0.02],
      [0.62, 0.024],
      [0.72, 0.022],
      [0.75, 0.012],
      [0.76, 0],
    ],
    12,
    [0, 0, 0],
    "y",
  );
  // Dished blade with a rounded point and a turned step.
  slab(iron, 12, 10, spadeBlade, [0, 0, 0.0035]);
  tube(
    iron,
    along(8, (t) => spadeBlade(t, 0)),
    () => 0.0055,
    6,
    Y,
  );
  ring(part(LEATHER), [0.001, 0.02, 0], Z, X, 0.019, 0.004, 12, 5);
});

const pick = make((part) => {
  stick(part(ASH), -0.12, 0.73, 0.017, 0.022);
  const iron = part(IRON);
  iron.box([0.001, 0.73, 0], [0.032, 0.032, 0.027], 0.008);
  // A point on one side, a chisel on the other, both drooping.
  for (const s of [-1, 1]) {
    const path = along(10, (t): V3 => [s * (0.028 + 0.22 * t), 0.742 - 0.075 * t * t, 0]);
    tube(
      iron,
      path,
      (t) =>
        s > 0
          ? [0.017 * (1 - 0.9 * t), 0.02 * (1 - 0.9 * t)]
          : [0.016 - 0.013 * t, 0.018 + 0.008 * t * t],
      4,
      Z,
    );
  }
  iron.box([0, 0.768, 0], [0.012, 0.01, 0.004], 0.001);
}, 35);

const crook = make((part) => {
  const R = 0.085;
  const path = [
    ...along(20, (t): V3 => [
      0.012 * noise(t * 5, 0, 19),
      mix(-1.0, 0.58, t),
      0.008 * noise(t * 4, 3, 19),
    ]),
    ...along(14, (t): V3 => {
      const a = t * PI * 1.35;
      const r = R * (1 - 0.35 * t);
      return [R - cos(a) * r, 0.6 + sin(a) * r * 1.3, 0];
    }),
  ];
  tube(
    part(WALNUT),
    path,
    (t) => 0.017 * (1 - 0.45 * ramp(0.65, 1, t)) * (1 + 0.14 * noise(t * 40, 1, 23)),
    9,
    Z,
  );
  const wrap = part(LEATHER);
  grid(
    wrap,
    10,
    20,
    (u, v) => {
      const y = mix(-0.08, 0.08, v);
      const r = 0.019 + 0.0022 * ((v * 8 + u) % 1);
      const t = (y + 1) / 1.58;
      return [
        0.012 * noise(t * 5, 0, 19) - cos(u * TAU) * r,
        y,
        sin(u * TAU) * r + 0.008 * noise(t * 4, 3, 19),
      ];
    },
    true,
  );
  part(IRON).lathe(
    [
      [-1.02, 0],
      [-1.015, 0.012],
      [-0.97, 0.019],
      [-0.96, 0.016],
    ],
    10,
    [0.012 * noise(0, 0, 19), 0, 0],
    "y",
  );
});

const broom = make((part) => {
  stick(part(ASH), -0.3, 0.72, 0.016, 0.016, 0.008);
  const twig = part(look("handle", [0.3, 0.19, 0.085]));
  for (let i = 0; i < 80; i++) {
    const a = i * 2.39996;
    const d = Math.sqrt((i + 0.5) / 80);
    const len = 1.08 + 0.05 * noise(i * 0.7, 0, 29) - 0.05 * d * d;
    const at = (r: number, y: number, j: number): V3 => [
      sin(a) * r + 0.008 * noise(i, y * 20, 31 + j),
      y,
      cos(a) * r * 0.75 + 0.008 * noise(i, y * 20, 33 + j),
    ];
    tube(
      twig,
      [at(0.026 * d, 0.64, 0), at(0.04 * d, 0.8, 1), at(0.135 * d, len, 2)],
      (t) => 0.0042 * (1 - 0.7 * t),
      3,
    );
  }
  const hemp = part(HEMP);
  for (const [y, r] of [
    [0.68, 0.031],
    [0.7, 0.032],
    [0.79, 0.043],
    [0.807, 0.045],
  ] as const)
    ring(hemp, [0, y, 0], Z, X, [r * 0.78, r, 0], 0.0055, 18, 4);
}, 50);

const shears = make((part) => {
  const iron = part(IRON);
  for (const s of [-1, 1]) {
    const z = s * 0.0025;
    // Finger bow, neck, and a blade that crosses to the other side.
    ring(
      iron,
      [s * 0.029, -0.012, z],
      X,
      Y,
      s > 0 ? [0.022, 0.029, 0] : [0.019, 0.022, 0],
      0.0052,
      18,
      6,
    );
    tube(
      iron,
      [
        [s * 0.022, 0.012, z],
        [s * 0.008, 0.045, z],
        [0, 0.07, z],
      ],
      () => [0.0055, 0.0035],
      6,
      X,
    );
    const blade = (u: number, v: number): V3 => {
      const y = mix(0.066, 0.199, v);
      const x = -s * 0.012 * v + (u - 0.5) * 0.02 * (1 - 0.92 * v ** 1.6);
      return [-x, y, z + 0.001 - 0.0018 * Math.abs(u - 0.5)];
    };
    slab(iron, 2, 8, blade, [0, 0, 0.0022]);
  }
  iron.lathe(
    [
      [-0.007, 0],
      [-0.006, 0.006],
      [0.006, 0.006],
      [0.007, 0],
    ],
    12,
    [0, 0.07, 0],
    "y",
  );
  part(BRASS).box([0, 0.07, 0], [0.0045, 0.0045, 0.007], 0.003);
  ring(part(LEATHER), [0.029, -0.012, 0.0025], X, Y, [0.022, 0.029, 0], 0.0064, 18, 6);
});

const bookLift = (x: number): number =>
  0.006 +
  0.012 * Math.sin(Math.min(1, Math.abs(x) / 0.05) * PI * 0.5) -
  0.004 * ramp(0.04, 0.105, Math.abs(x));
const book = make((part) => {
  // Spine along Y through the origin, pages towards +Z.
  for (const s of [-1, 1]) {
    const x = (u: number): number => (s < 0 ? mix(-0.105, -0.001, u) : mix(0.001, 0.105, u));
    slab(part(PAPER), 10, 1, (u, v) => [x(u), mix(0.004, 0.176, v), bookLift(x(u))], [
      0,
      0,
      bookLift(x(0.5)) - 0.003,
    ]);
    slab(
      part(LEATHER),
      6,
      1,
      (u, v) => {
        const px = s < 0 ? mix(-0.111, 0, u) : mix(0, 0.111, u);
        return [px, mix(-0.004, 0.184, v), 0.002 + 0.002 * ramp(0, 0.03, Math.abs(px))];
      },
      [0, 0, 0.0045],
    );
  }
  // Pencil writing and a ribbon.
  const lead = part(look("", [0.08, 0.075, 0.07]));
  for (const s of [-1, 1])
    for (let row = 0; row < 11; row++) {
      let x = s < 0 ? -0.094 : 0.012;
      const end = x + 0.082 - (row % 4 === 3 ? 0.03 : 0);
      for (let w = 0; x < end - 0.008; w++) {
        const wide = 0.007 + 0.01 * Math.abs(noise(w * 1.7, row, 37 + s));
        const y = 0.158 - row * 0.013;
        grid(lead, 4, 1, (u, v) => {
          const px = x + wide * u;
          return [
            px,
            y + 0.0016 * noise(px * 700, row, 41) + (v - 0.5) * 0.0011,
            bookLift(px) + 0.0004,
          ];
        });
        x += wide + 0.004;
      }
    }
  tube(
    part(look("linen", [0.3, 0.05, 0.03])),
    [
      [0.002, 0.172, 0.012],
      [0.01, 0.09, 0.02],
      [0.016, 0.0, 0.017],
      [0.022, -0.03, 0.012],
    ],
    () => [0.004, 0.0008],
    4,
  );
});

const pencil = make((part) => {
  part(look("handle", [0.4, 0.08, 0.04])).lathe(
    [
      [-0.11, 0],
      [-0.11, 0.0045],
      [0.034, 0.0045],
    ],
    6,
    [0, 0, 0],
    "y",
  );
  part(ASH).lathe(
    [
      [0.034, 0.0045],
      [0.052, 0.0016],
    ],
    12,
    [0, 0, 0],
    "y",
  );
  part(look("", [0.06, 0.06, 0.065], 0.6)).lathe(
    [
      [0.052, 0.0016],
      [0.06, 0],
    ],
    12,
    [0, 0, 0],
    "y",
  );
}, 25);

const mug = make((part) => {
  const tin = part(TIN);
  const at: V3 = [-0.066, 0, 0];
  tin.lathe(
    [
      [-0.047, 0],
      [-0.047, 0.036],
      [-0.05, 0.042],
      [-0.044, 0.0425],
      [-0.038, 0.041],
      [0.04, 0.043],
      [0.044, 0.0455],
      [0.047, 0.0435],
      [0.044, 0.041],
      [-0.04, 0.039],
      [-0.041, 0],
    ],
    28,
    at,
    "y",
  );
  const handle = along(10, (t): V3 => {
    const a = mix(0, PI, t);
    return [-0.026 + 0.028 * Math.sin(a) ** 0.7, 0.031 * cos(a), 0];
  });
  tube(tin, handle, () => [0.0025, 0.008], 8, [0, 0, 1]);
  // Cold tea.
  part(look("", [0.07, 0.028, 0.008])).lathe(
    [
      [0.012, 0.0405],
      [0.012, 0],
    ],
    24,
    at,
    "y",
  );
});

const sack = make((part) => {
  const cloth = part(look("linen", [0.56, 0.47, 0.32]));
  // Straight from station to station: a smooth curve would flare at the bottom.
  const STATIONS = [
    [-0.55, 0],
    [-0.548, 0.09],
    [-0.535, 0.145],
    [-0.5, 0.172],
    [-0.43, 0.184],
    [-0.34, 0.183],
    [-0.24, 0.165],
    [-0.15, 0.128],
    [-0.08, 0.083],
    [-0.04, 0.05],
    [-0.012, 0.03],
    [0.008, 0.033],
    [0.05, 0.07],
  ] as const;
  const R = (y: number): number => {
    let k = 0;
    while (k < STATIONS.length - 2 && y > STATIONS[k + 1]![0]) k++;
    const [[a, ra], [b, rb]] = [STATIONS[k]!, STATIONS[k + 1]!];
    return mix(ra, rb, clamp((y - a) / (b - a)));
  };
  grid(
    cloth,
    30,
    22,
    (u, v) => {
      const y = mix(-0.55, 0.05, v);
      const a = u * TAU;
      // Gathers at the neck, slack folds lower down.
      const gather = bump(y + 0.01, 0.1) + 0.8 * ramp(0.01, 0.05, y);
      const r =
        R(y) *
        (1 +
          0.3 * gather * (Math.abs(sin(a * 5 + 2 * noise(u * 6, y * 6, 43, 6))) - 0.5) +
          0.16 * noise(u * 5, y * 9, 45, 5) * ramp(-0.55, -0.45, y));
      const flatten = mix(1, 0.72, ramp(-0.05, -0.3, y));
      return [
        sin(a) * r,
        y + 0.018 * noise(u * 9, 1, 47, 9) * ramp(0.01, 0.05, y),
        cos(a) * r * flatten,
      ];
    },
    true,
  );
  // Inside of the mouth.
  grid(
    cloth,
    30,
    1,
    (u, v) => {
      const r = mix(0.06, 0.02, v);
      return [sin(-u * TAU) * r, mix(0.048, 0.012, v), cos(-u * TAU) * r];
    },
    true,
  );
  for (const y of [-0.012, 0.002]) ring(part(HEMP), [0, y, 0], Z, X, 0.037, 0.005, 20, 5);
  tube(
    part(HEMP),
    [
      [0.02, -0.005, 0.033],
      [0.04, -0.04, 0.07],
      [0.05, -0.11, 0.095],
    ],
    rope(0.0048, 5),
    5,
  );
}, 55);

const basketR = (y: number): number => 0.115 + 0.06 * ramp(-0.34, -0.19, y) ** 0.7;

const basket = make((part) => {
  const osier = [part(look("handle", [0.5, 0.32, 0.13])), part(look("handle", [0.34, 0.2, 0.085]))];
  // Weavers go in front of one stake and behind the next, turn about.
  const rows = 7;
  for (let j = 0; j < rows; j++) {
    const y0 = -0.34 + j * 0.0215;
    const r = (u: number, y: number): number => basketR(y) + 0.0055 * cos(u * 16 * PI + j * PI);
    const out = (u: number, v: number): V3 => {
      const y = y0 + v * 0.0226;
      const q = r(u, y) + 0.0035 * sin(v * PI);
      return [sin(u * TAU) * q, y, cos(u * TAU) * q];
    };
    grid(osier[j % 2]!, 32, 1, out, true);
    grid(
      osier[j % 2]!,
      32,
      1,
      (u, v) => {
        const [x, y, z] = out(1 - u, v);
        return [x * 0.95, y, z * 0.95];
      },
      true,
    );
  }
  const rim = part(look("handle", [0.42, 0.26, 0.11]));
  for (let k = 0; k < 16; k++) {
    const u = ((k + 0.5) / 16) * TAU;
    const post = [-0.338, -0.27, -0.19].map((y): V3 => [
      sin(u) * basketR(y) * 0.975,
      y,
      cos(u) * basketR(y) * 0.975,
    ]);
    tube(rim, post, () => 0.0036, 3, [cos(u), 0, -sin(u)]);
  }
  for (const y of [-0.19, -0.338])
    ring(rim, [0, y, 0], Z, X, basketR(y), y > -0.2 ? 0.0095 : 0.007, 28, 5);
  const base = Array.from({ length: 24 }, (_, i): V3 => [
    sin((i / 24) * TAU) * basketR(-0.34),
    -0.338,
    cos((i / 24) * TAU) * basketR(-0.34),
  ]);
  rim.face(base, [0, -1, 0]);
  rim.face(
    base.map(([x, , z]): V3 => [x, -0.334, z]),
    [0, 1, 0],
  );
  const handle = along(18, (t): V3 => [
    -cos(t * PI) * basketR(-0.19),
    -0.19 + sin(t * PI) ** 0.8 * 0.182,
    0,
  ]);
  tube(rim, handle, (_, a) => 0.0085 + 0.0015 * cos(3 * a), 7, [0, 0, 1]);
}, 50);

const spyglass = make((part) => {
  const brass = part(BRASS);
  const step = (y0: number, y1: number, r: number): void => {
    brass.lathe(
      [
        [y0, 0],
        [y0, r + 0.0022],
        [y0 + 0.007, r + 0.0022],
        [y0 + 0.008, r],
        [y1, r],
      ],
      20,
      [0, 0, 0],
      "y",
    );
  };
  step(-0.21, -0.14, 0.0135);
  step(-0.14, -0.075, 0.017);
  step(-0.075, -0.008, 0.0205);
  brass.lathe(
    [
      [-0.014, 0],
      [-0.014, 0.028],
      [0.0, 0.028],
      [0.002, 0.025],
    ],
    22,
    [0, 0, 0],
    "y",
  );
  brass.lathe(
    [
      [0.19, 0.027],
      [0.194, 0.031],
      [0.236, 0.032],
      [0.24, 0.029],
      [0.236, 0.026],
      [0.224, 0.025],
    ],
    22,
    [0, 0, 0],
    "y",
  );
  brass.lathe(
    [
      [-0.222, 0],
      [-0.222, 0.01],
      [-0.21, 0.012],
    ],
    16,
    [0, 0, 0],
    "y",
  );
  part(LEATHER).lathe(
    [
      [0.0, 0.0255],
      [0.19, 0.0275],
    ],
    22,
    [0, 0, 0],
    "y",
  );
  const thread = part(THREAD);
  for (let i = 0; i < 22; i++)
    thread.pipe(
      [
        [0, 0.008 + i * 0.008, 0.027 + i * 0.00009],
        [0.002, 0.012 + i * 0.008, 0.027 + i * 0.00009],
      ],
      0.0008,
      3,
    );
  part(look("", [0.03, 0.05, 0.07], 0.9)).lathe(
    [
      [0.224, 0.025],
      [0.228, 0],
    ],
    22,
    [0, 0, 0],
    "y",
  );
});

const oarBlade = (u: number, v: number): V3 => {
  const x = 2 * u - 1;
  const w = 0.022 + 0.058 * ramp(0, 0.6, v) - 0.012 * ramp(0.85, 1, v);
  return [
    -x * w,
    1.36 + 0.59 * v - 0.025 * x ** 4 * ramp(0.8, 1, v),
    0.004 + 0.009 * (1 - v) * (1 - x * x) - 0.004 * x * x,
  ];
};

const oar = make((part) => {
  const wood = part(look("handle", [0.36, 0.25, 0.15]));
  // Grip, loom, neck.
  const R = curve([
    [-0.15, 0.015],
    [-0.13, 0.018],
    [0.08, 0.018],
    [0.14, 0.027],
    [0.6, 0.029],
    [1.45, 0.021],
    [1.9, 0.01],
  ]);
  tube(
    wood,
    along(24, (t): V3 => [0, mix(-0.15, 1.88, t), 0]),
    (t) => R(mix(-0.15, 1.88, t), 1),
    10,
  );
  slab(wood, 8, 10, oarBlade, [0, 0, 0.008]);
  const band = part(IRON);
  slab(
    band,
    8,
    2,
    (u, v) => {
      const [x, y, z] = oarBlade(u, mix(0.91, 1, v));
      return [x * 1.015, y + 0.001 * v, z + 0.0015];
    },
    [0, 0, 0.011],
  );
  // Where it wears in the rowlock.
  const sleeve = part(DARK_LEATHER);
  sleeve.lathe(
    [
      [0.42, 0.029],
      [0.424, 0.033],
      [0.6, 0.033],
      [0.604, 0.029],
    ],
    14,
    [0, 0, 0],
    "y",
  );
  for (const y of [0.43, 0.595]) ring(part(HEMP), [0, y, 0], Z, X, 0.034, 0.003, 16, 4);
});

/** An ellipsoid, or with `shape` a lump made from one; `axes` turn it. */
function blob(
  m: Mesher,
  at: V3,
  r: V3,
  nu: number,
  nv: number,
  axes: readonly [V3, V3, V3] = [X, Y, Z],
  shape: (p: V3) => V3 = (p) => p,
): void {
  grid(
    m,
    nu,
    nv,
    (u, v) => {
      const [a, lat] = [u * TAU, (v - 0.5) * PI];
      const [x, y, z] = shape([sin(a) * cos(lat), sin(lat), cos(a) * cos(lat)]);
      return place(at, axes, [x * r[0], y * r[1], z * r[2]]);
    },
    true,
  );
}

const place = (at: V3, [a, b, c]: readonly [V3, V3, V3], p: V3): V3 => [
  at[0] + a[0] * p[0] + b[0] * p[1] + c[0] * p[2],
  at[1] + a[1] * p[0] + b[1] * p[1] + c[1] * p[2],
  at[2] + a[2] * p[0] + b[2] * p[1] + c[2] * p[2],
];

/** A surface seen from both sides. */
function leaf(m: Mesher, nu: number, nv: number, at: (u: number, v: number) => V3): void {
  grid(m, nu, nv, at);
  grid(m, nu, nv, (u, v) => at(1 - u, v));
}

const WEATHERED = look("handle", [0.3, 0.21, 0.12]);

const rake = make((part) => {
  const wood = part(ASH);
  stick(wood, -0.6, 1.1, 0.016, 0.017, 0.008);
  // Head: a squared bar, worn round, and twelve pegs.
  const head = part(WEATHERED);
  tube(
    head,
    along(8, (t): V3 => [mix(-0.3, 0.3, t), 1.1 + 0.004 * noise(t * 5, 0, 61), 0]),
    (t) => (t === 0 || t === 1 ? 0.017 : 0.022 + 0.002 * noise(t * 9, 1, 61)),
    6,
    Y,
  );
  for (let i = 0; i < 12; i++) {
    const x = -0.275 + i * 0.05;
    const lean = 0.006 * noise(i * 1.3, 0, 63);
    tube(
      part(WALNUT),
      [
        [x, 1.1, 0.026],
        [x, 1.1, -0.02],
        [x + lean, 1.095 - 0.004 * noise(i, 2, 63), -0.095 - 0.008 * noise(i, 3, 63)],
      ],
      (t) => 0.0085 - 0.004 * t,
      5,
    );
  }
  // Two bent bows that brace the head.
  for (const s of [-1, 1])
    tube(
      wood,
      along(8, (t): V3 => [s * 0.19 * sin((t * PI) / 2), mix(0.8, 1.095, t ** 1.4), 0]),
      () => 0.0075,
      5,
      Z,
    );
  for (const y of [0.8, 1.06]) ring(part(HEMP), [0, y, 0], Z, X, 0.02, 0.0045, 12, 4);
}, 45);

const STRAW = look("handle", [0.68, 0.5, 0.16]);
const OLD_STRAW = look("handle", [0.48, 0.38, 0.12]);

const hash = (i: number, k: number): number => {
  const h = sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return h - Math.floor(h);
};

const fork = make((part) => {
  const wood = part(ASH);
  stick(wood, -0.55, 0.7, 0.017, 0.019, 0.01);
  // Two tines grown from one fork of the wood.
  for (const s of [-1, 1])
    tube(
      wood,
      along(10, (t): V3 => [
        s * 0.085 * sin((Math.min(1, t * 1.7) * PI) / 2),
        mix(0.66, 1.05, t),
        -0.07 * t * t,
      ]),
      (t) => 0.014 * (1 - 0.7 * t ** 2),
      6,
      Z,
    );
  ring(part(IRON), [0, 0.67, 0], Z, X, 0.022, 0.006, 12, 5);
  // A loose bundle of hay, thin bent blades lying every way but mostly across.
  for (let i = 0; i < 152; i++) {
    const r = (k: number): number => hash(i, k) - 0.5;
    const c: V3 = [r(1) * 0.24, 0.95 + r(2) * 0.13, -0.045 + r(3) * 0.14];
    const d = unit([1, r(4) * 1.1, r(5) * 1.3]);
    const side = unit(cross(d, unit([r(6), r(7), 1])));
    const half = 0.07 + hash(i, 8) * 0.07;
    const droop = 0.03 + hash(i, 9) * 0.07;
    leaf(part(i % 3 ? STRAW : OLD_STRAW), 1, 3, (u, v) => {
      const t = 2 * v - 1;
      const w = (u - 0.5) * 0.008 * (1 - 0.7 * t * t);
      return [
        c[0] + d[0] * half * t + side[0] * w,
        c[1] + d[1] * half * t + side[1] * w - droop * (t * t - 0.35),
        c[2] + d[2] * half * t + side[2] * w,
      ];
    });
  }
}, 45);

/** The rod's length, grip included, and how far of it lies below the hand. */
const ROD = 2.6;
const BUTT = 0.3;
/** Points of the bent rod: it leans forwards more and more towards the tip. */
const ROD_PATH: V3[] = (() => {
  const steps = 26;
  const out: V3[] = [[0, -BUTT, 0]];
  for (let i = 0; i < steps; i++) {
    const a = 1.9 * ((i + 0.5) / steps) ** 3.2;
    const [, y, z] = out[i]!;
    out.push([0, y + (cos(a) * ROD) / steps, z - (sin(a) * ROD) / steps]);
  }
  return out;
})();

const fishingRod = make((part) => {
  tube(part(WALNUT), ROD_PATH, (t) => mix(0.016, 0.0028, t ** 0.7), 7);
  const cork = part(look("leather", [0.3, 0.17, 0.07]));
  cork.lathe(
    [
      [-0.3, 0],
      [-0.298, 0.019],
      [-0.27, 0.022],
      [-0.2, 0.018],
      [-0.08, 0.021],
      [0.07, 0.019],
      [0.1, 0.015],
    ],
    12,
    [0, 0, 0],
    "y",
  );
  // Reel under the grip, and the rings the line runs through.
  const brass = part(BRASS);
  brass.box([0, 0.14, -0.024], [0.005, 0.03, 0.012], 0.002);
  brass.lathe(
    [
      [-0.02, 0],
      [-0.02, 0.035],
      [-0.012, 0.035],
      [-0.01, 0.018],
      [0.01, 0.018],
      [0.012, 0.035],
      [0.02, 0.035],
      [0.02, 0],
    ],
    14,
    [0, 0.14, -0.065],
    "x",
  );
  const eyes: V3[] = [];
  for (const i of [8, 13, 17, 21, 24]) {
    const [, y, z] = ROD_PATH[i]!;
    const [, ny, nz] = ROD_PATH[i + 1]!;
    const d = unit([0, ny - y, nz - z]);
    // Out on the side the fish pulls from.
    const out: V3 = [0, d[2], -d[1]];
    const at: V3 = [0, y + out[1] * 0.018, z + out[2] * 0.018];
    ring(brass, at, X, out, 0.009, 0.0018, 8, 3);
    eyes.push(at);
  }
  const tip = ROD_PATH[ROD_PATH.length - 1]!;
  const line = part(look("", [0.62, 0.62, 0.58]));
  line.pipe([[0, 0.14, -0.083], ...eyes, tip], 0.0009, 3);
  line.pipe([tip, [0, tip[1] - 0.8, tip[2] - 0.012], [0, tip[1] - 1.6, tip[2] - 0.03]], 0.0012, 3);
  for (const y of [0.3, 0.33]) ring(part(THREAD), [0, y, 0], Z, X, 0.0135, 0.002, 10, 3);
}, 50);

const tray = make((part) => {
  // Three planks, a little uneven.
  for (let i = 0; i < 3; i++)
    part(i === 1 ? WEATHERED : ASH).box(
      [0.003 * noise(i, 0, 67), 0, -0.06 - i * 0.12],
      [0.262, 0.008, 0.0585],
      0.003,
    );
  const rim = part(WEATHERED);
  rim.box([0, 0.016, -0.009], [0.262, 0.012, 0.009], 0.004);
  rim.box([0, 0.028, -0.351], [0.262, 0.028, 0.009], 0.004);
  for (const s of [-1, 1]) {
    // Ends with their tops curved, higher towards the back.
    const x = s * 0.266;
    slab(
      part(ASH),
      10,
      1,
      (u, v) => {
        const z = s > 0 ? -u * 0.36 : -(1 - u) * 0.36;
        const top = 0.026 + 0.034 * ramp(0.05, 0.85, -z / 0.36);
        return [x + s * 0.009, mix(-0.01, top, v), z];
      },
      [s * 0.018, 0, 0],
    );
  }
  const nail = part(IRON);
  for (const x of [-0.266, 0.266])
    for (const z of [-0.05, -0.18, -0.31])
      blob(nail, [x * 1.034, 0.008, z], [0.004, 0.004, 0.004], 6, 3);
}, 45);

const CRUST = look("felt", [0.3, 0.13, 0.035]);
const CRUMB = look("felt", [0.62, 0.42, 0.18]);

const rolls = make((part) => {
  for (let i = 0; i < 9; i++) {
    const at: V3 = [
      ((i % 3) - 1) * 0.17 + 0.03 * noise(i * 1.9, 0, 71),
      0.21 + ((i * 4) % 9) * 0.0425,
      -0.18 + (Math.floor(i / 3) - 1) * 0.11 + 0.025 * noise(i * 2.3, 1, 71),
    ];
    // Tumbling: tipped and turned, each its own way.
    const [tip, turn] = [0.9 * sin(i * 2.4), i * 2.1];
    const up: V3 = [sin(tip) * cos(turn), cos(tip), sin(tip) * sin(turn)];
    const right = unit(cross(up, Z));
    const axes = [right, up, cross(right, up)] as const;
    // Flat underneath, domed above, with a cut along the top.
    const shape = ([x, y, z]: V3): V3 => {
      const groove = y > 0 ? 0.24 * bump(x, 0.22) * (1 - ramp(0.55, 0.95, Math.abs(z))) : 0;
      const lumpy = 1 + 0.07 * noise(x * 2 + i, z * 2, 73);
      return [x * lumpy, (y < 0 ? y * 0.55 : y) * (1 - groove), z * lumpy];
    };
    blob(part(CRUST), at, [0.045, 0.034, 0.042], 12, 7, axes, shape);
    leaf(part(CRUMB), 1, 4, (u, v) => {
      const z = mix(-0.6, 0.6, v);
      const x = (u - 0.5) * 0.3 * (1 - (z * z) / 0.5);
      const y = Math.sqrt(Math.max(0, 1 - z * z)) * 0.8;
      return place(at, axes, [x * 0.045, y * 0.034 + 0.0012, z * 0.042]);
    });
  }
}, 55);

const WET = look("linen", [0.5, 0.49, 0.42]);

const sag = (x: number): number => -0.03 * (1 - (x / 0.28) ** 2);

const sheet = make((part) => {
  const cloth = part(WET);
  // Wrung: two folds running round and round each other.
  tube(
    cloth,
    along(30, (t): V3 => {
      const x = mix(-0.28, 0.28, t);
      return [x, sag(x), 0];
    }),
    (t, a) => {
      const fold = Math.abs(cos(a - t * 4.5 * TAU));
      return 0.035 * (0.7 + 0.36 * fold) * (1 + 0.08 * noise(t * 8, 0, 79));
    },
    10,
    Z,
  );
  for (const s of [-1, 1])
    leaf(cloth, 8, 5, (u, v) => {
      const spread = 0.026 + 0.045 * v;
      const w = (s > 0 ? u : 1 - u) * 2 - 1;
      return [
        s * (0.276 + 0.022 * ramp(0, 0.25, v) + 0.012 * v * cos(w * 2 * PI)),
        0.012 - 0.35 * v * (1 - 0.14 * Math.abs(noise(w * 3, s, 83))),
        -w * s * spread + 0.008 * noise(w * 2, v * 3, 85),
      ];
    });
  const water = part({ layer: "", color: [0.7, 0.8, 0.85], opacity: 0.35 });
  for (let i = 0; i < 10; i++) {
    const x = -0.235 + i * 0.052 + 0.012 * noise(i * 1.7, 0, 87);
    const y = sag(x) - 0.14 - ((i * 7) % 10) * 0.04;
    const r = 0.0055 + 0.002 * Math.abs(noise(i, 1, 87));
    // Drawn out to a point above.
    blob(water, [x, y, 0.02 * noise(i * 2.1, 2, 87)], [r, r * 1.6, r], 6, 4, [X, Y, Z], (p) => [
      p[0] * (1 - 0.5 * Math.max(0, p[1])),
      p[1],
      p[2] * (1 - 0.5 * Math.max(0, p[1])),
    ]);
  }
}, 60);

const FUR = look("hair", [0.17, 0.13, 0.095]);
const FUR_DARK = look("hair", [0.075, 0.058, 0.045]);
const FUR_PALE = look("hair", [0.34, 0.29, 0.23]);

const cat = make((part) => {
  const fur = part(FUR);
  // Limp: the middle rests on the arm, chest and haunches slump either side.
  const body = curve([
    [0, 0.045, -0.13],
    [0.25, 0.062, -0.075],
    [0.5, 0.058, 0],
    [0.75, 0.056, 0.075],
    [1, 0.028, 0.135],
  ]);
  const girth = curve([
    [0, 0.026],
    [0.2, 0.052],
    [0.5, 0.05],
    [0.8, 0.058],
    [1, 0.022],
  ]);
  tube(
    fur,
    along(14, (t): V3 => [0, body(t, 1), body(t, 2)]),
    (t) => {
      const r = girth(t, 1);
      return [r * 0.9, r];
    },
    12,
  );
  // Head lolling forwards and down.
  blob(fur, [0, 0.04, -0.162], [0.041, 0.037, 0.038], 12, 8);
  blob(part(FUR_PALE), [0, 0.025, -0.19], [0.022, 0.016, 0.018], 8, 5);
  blob(part(look("skin", [0.3, 0.13, 0.11])), [0, 0.031, -0.208], [0.006, 0.004, 0.004], 6, 3);
  const dark = part(FUR_DARK);
  for (const s of [-1, 1]) {
    // Shut eyes.
    dark.pipe(
      [
        [s * 0.009, 0.049, -0.197],
        [s * 0.018, 0.046, -0.1965],
        [s * 0.027, 0.05, -0.19],
      ],
      0.0017,
      3,
    );
    const base: V3[] = [
      [s * 0.012, 0.068, -0.17],
      [s * 0.038, 0.058, -0.165],
      [s * 0.022, 0.066, -0.148],
    ];
    const top: V3 = [s * 0.038, 0.1, -0.162];
    for (let k = 0; k < 3; k++) {
      const [a, b] = [base[k]!, base[(k + 1) % 3]!];
      dark.face(
        [a, b, top],
        minus([a[0] + b[0], a[1] + b[1], a[2] + b[2]], [s * 0.072, 0.19, -0.483]),
      );
    }
    // Legs hang, each a little differently, ending in a pale paw.
    for (const [z, len, swing] of [
      [-0.085, 0.135, -0.035],
      [0.095, 0.12, 0.035],
    ] as const) {
      const l = len * (1 + 0.08 * s);
      const foot: V3 = [s * 0.038, 0.035 - l, z + swing + s * 0.008];
      tube(
        fur,
        [
          [s * 0.028, 0.055, z],
          [s * 0.044, 0.01, z + swing * 0.15],
          [s * 0.04, 0.04 - l * 0.6, z + swing * 0.7],
          foot,
        ],
        (t) => mix(0.022, 0.01, Math.sqrt(t)),
        7,
      );
      blob(part(FUR_PALE), [foot[0], foot[1] - 0.004, foot[2] - 0.004], [0.012, 0.01, 0.016], 8, 4);
    }
  }
  // Tabby stripes over the back.
  for (const t of [0.34, 0.52, 0.7])
    grid(dark, 8, 1, (u, v) => {
      const s = t + (v - 0.5) * 0.04 * sin(PI * u);
      const a = mix(0.1, 0.9, u) * PI;
      const q = girth(s, 1) * 1.025;
      return [cos(a) * q * 0.9, body(s, 1) + sin(a) * q, body(s, 2)];
    });
  tube(
    fur,
    [
      [0, 0.035, 0.13],
      [0.004, 0.005, 0.175],
      [0.01, -0.055, 0.19],
      [0.016, -0.12, 0.185],
      [0.012, -0.17, 0.165],
      [0.004, -0.195, 0.14],
    ],
    (t) => 0.018 * (1 - 0.3 * t * t),
    7,
  );
}, 60);

const FROG = look("skin", [0.11, 0.16, 0.035]);
const FROG_BELLY = look("skin", [0.36, 0.33, 0.12]);
const FROG_DARK = look("skin", [0.05, 0.065, 0.018]);

const frog = make((part) => {
  const skin = part(FROG);
  // Head towards -Z: the back rises to the shoulders.
  blob(skin, [0, 0.022, 0.004], [0.022, 0.018, 0.032], 14, 9, [
    X,
    unit([0, 1, 0.45]),
    unit([0, -0.45, 1]),
  ]);
  blob(skin, [0, 0.033, -0.023], [0.019, 0.011, 0.018], 12, 7);
  blob(part(FROG_BELLY), [0, 0.021, -0.018], [0.0185, 0.012, 0.021], 10, 6);
  for (const s of [-1, 1]) {
    blob(skin, [s * 0.012, 0.042, -0.022], [0.0075, 0.0075, 0.0075], 8, 5);
    const eye = part(look("", [0.02, 0.015, 0.005]));
    blob(eye, [s * 0.0165, 0.0445, -0.0255], [0.0038, 0.0042, 0.0042], 8, 4);
    // Folded hind leg: thigh forwards, shin back, long foot forwards again.
    tube(
      skin,
      [
        [s * 0.012, 0.018, 0.028],
        [s * 0.032, 0.02, 0.012],
        [s * 0.038, 0.017, -0.001],
      ],
      (t) => 0.0095 - 0.004 * t,
      7,
    );
    tube(
      skin,
      [
        [s * 0.038, 0.017, -0.001],
        [s * 0.034, 0.009, 0.02],
        [s * 0.026, 0.006, 0.036],
      ],
      (t) => 0.006 - 0.0025 * t,
      6,
    );
    const toes = (from: V3, tips: readonly V3[]): void => {
      for (const tip of tips) tube(skin, [from, tip], (t) => 0.0028 - 0.0012 * t, 4, Y);
    };
    toes(
      [s * 0.026, 0.005, 0.036],
      [
        [s * 0.045, 0.002, 0.012],
        [s * 0.049, 0.002, 0.022],
        [s * 0.047, 0.002, 0.034],
      ],
    );
    // Front leg, elbow out.
    tube(
      skin,
      [
        [s * 0.013, 0.022, -0.018],
        [s * 0.026, 0.012, -0.016],
        [s * 0.019, 0.004, -0.031],
      ],
      (t) => 0.0055 - 0.0025 * t,
      6,
    );
    toes(
      [s * 0.019, 0.004, -0.031],
      [
        [s * 0.012, 0.002, -0.044],
        [s * 0.022, 0.002, -0.046],
        [s * 0.031, 0.002, -0.04],
      ],
    );
  }
  const spots = part(FROG_DARK);
  for (const [x, y, z, r] of [
    [0.008, 0.038, 0.004, 0.005],
    [-0.01, 0.034, 0.016, 0.0045],
    [0.004, 0.028, 0.027, 0.0035],
  ] as const)
    blob(spots, [x, y, z], [r, r * 0.5, r * 1.3], 6, 3);
}, 65);

const TALLOW = look("skin", [0.78, 0.66, 0.42]);

const candle = make((part) => {
  const brass = part(BRASS);
  brass.lathe(
    [
      [-0.012, 0],
      [-0.012, 0.038],
      [-0.006, 0.052],
      [0.006, 0.062],
      [0.01, 0.063],
      [0.009, 0.058],
      [-0.001, 0.047],
      [-0.004, 0],
    ],
    20,
    [0, 0, 0],
    "y",
  );
  brass.lathe(
    [
      [-0.005, 0.02],
      [0.014, 0.018],
      [0.014, 0.0145],
    ],
    14,
    [0, 0, 0],
    "y",
  );
  ring(brass, [0.081, 0.006, 0], X, Z, 0.019, 0.0038, 14, 5);
  // The candle, burnt hollow, with what has run down it.
  const wax = part(TALLOW);
  wax.lathe(
    [
      [-0.002, 0.0135],
      [0.05, 0.0128],
      [0.124, 0.0125],
      [0.13, 0.0118],
      [0.131, 0.009],
      [0.125, 0.004],
      [0.124, 0],
    ],
    14,
    [0, 0, 0],
    "y",
  );
  for (const [a, from] of [
    [0.6, 0.075],
    [2.5, 0.098],
    [4.4, 0.045],
  ] as const) {
    const [x, z] = [sin(a) * 0.0128, cos(a) * 0.0128];
    tube(
      wax,
      [
        [x * 0.92, 0.128, z * 0.92],
        [x, mix(from, 0.128, 0.5), z],
        [x * 1.04, from, z * 1.04],
      ],
      (t) => 0.0018 + 0.0018 * t * t,
      5,
    );
  }
  part(look("", [0.02, 0.015, 0.012])).pipe(
    [
      [0, 0.122, 0],
      [0.0005, 0.133, 0],
      [0.003, 0.138, 0],
    ],
    0.0011,
    4,
  );
  part({ layer: "", color: [1, 0.6, 0.2], emissive: [6, 3, 0.9] }).lathe(
    [
      [0.134, 0],
      [0.138, 0.0048],
      [0.144, 0.0058],
      [0.151, 0.0042],
      [0.158, 0.0018],
      [0.165, 0],
    ],
    10,
    [0, 0, 0],
    "y",
  );
}, 45);

const worn = (i: number): number => 0.004 * noise(i * 1.3, 0, 89);

const crate = make((part) => {
  const wood = [part(WEATHERED), part(look("handle", [0.22, 0.17, 0.115]))];
  let n = 0;
  const board = (at: V3, half: V3): void => {
    wood[n % 2]!.box([at[0], at[1], at[2]], half, 0.003);
    n++;
  };
  // Lid planks to sit on: their top is the origin.
  for (const z of [-0.128, 0, 0.128])
    board([worn(z * 50), -0.01, z], [0.25 - Math.abs(worn(z * 90)), 0.01, 0.061]);
  for (const x of [-0.222, 0.222])
    for (const z of [-0.163, 0.163]) board([x, -0.22, z], [0.022, 0.2, 0.021]);
  // Slats with gaps between, long sides and ends.
  for (const [k, y] of [-0.075, -0.215, -0.355].entries()) {
    for (const z of [-0.181, 0.181]) board([worn(n), y + worn(n + 3), z], [0.246, 0.052, 0.008]);
    for (const x of [-0.24, 0.24])
      board([x, y - 0.006 * (k % 2) + worn(n), 0], [0.008, 0.052, 0.17]);
  }
  for (const z of [-0.11, 0, 0.11]) board([0, -0.412, z], [0.236, 0.008, 0.048]);
  const nail = part(IRON);
  for (const x of [-0.222, 0.222])
    for (const y of [-0.075, -0.215, -0.355])
      for (const s of [-1, 1]) blob(nail, [x, y, s * 0.189], [0.006, 0.006, 0.003], 6, 3);
  // Rope handles at the ends.
  for (const s of [-1, 1])
    tube(
      part(HEMP),
      along(8, (t): V3 => [
        s * (0.246 + 0.001 * sin(t * PI)),
        -0.07 - 0.055 * sin(t * PI),
        mix(-0.08, 0.08, t),
      ]),
      () => 0.0085,
      5,
    );
}, 35);

// Deep folds that hang straighter and deeper the lower they fall.
const yardCloth = (u: number, v: number): V3 => {
  const x = mix(-0.4, 0.4, u);
  const phase = u * 6 * TAU + 0.9 * noise(u * 3, v * 1.5, 97);
  const deep = mix(0.022, 0.058, ramp(0, 0.6, v));
  // The top edge sags from each hand, level in the middle.
  const top = 0.02 * (x / 0.4) ** 2;
  const bottom = -0.745 + 0.012 * noise(u * 7, 0, 99);
  return [
    x + 0.012 * sin(phase * 2) * v,
    mix(top, bottom, v),
    deep * sin(phase) + 0.008 * noise(u * 8, v * 4, 101) * v,
  ];
};

const yard = make((part) => {
  slab(part(look("wool", [0.018, 0.085, 0.095])), 40, 7, yardCloth, [0, 0, -0.007]);
}, 65);

export const PROPS: Readonly<Record<PropName, () => Prop>> = {
  lamp,
  striker,
  parasolClosed,
  stake,
  satchel,
  coil,
  spade,
  pick,
  crook,
  broom,
  shears,
  book,
  pencil,
  mug,
  sack,
  basket,
  spyglass,
  oar,
  rake,
  fork,
  rod: fishingRod,
  tray,
  rolls,
  sheet,
  cat,
  frog,
  candle,
  crate,
  yard,
};

// The open parasol: bone 0 is the shaft, 1..8 the ribs, hinged at the top.
const RIBS = 8;
const CROWN = 0.86;
const DROP = 0.3;
const SPAN = 1.0;
/** Angle of rib `i` around the shaft. */
const azimuth = (i: number): number => ((i + 0.5) / RIBS) * TAU;
/** A point of rib `i`, `s` of the way out. */
const rib = (i: number, s: number, lift = 0): V3 => {
  const r = 0.018 + s * (SPAN - 0.018);
  return [sin(azimuth(i)) * r, CROWN - DROP * s * s + lift, cos(azimuth(i)) * r];
};

export function mouldParasol(): {
  rest: Float32Array;
  bones: number;
  parts: (Skinned & { layer: string; color: Rgb; metallic?: number })[];
} {
  const moulds = new Map<Look, Mould>();
  const mould = (l: Look): Mould => {
    let m = moulds.get(l);
    if (!m) moulds.set(l, (m = new Mould(CLOTHES.layers[l.layer])));
    return m;
  };
  const rigid = (bone: number, build: (part: (l: Look) => Mesher) => void): void => {
    for (const p of make(build)().parts) {
      const l = [BRASS, ASH, WALNUT, IRON].find((x) => x.color === p.color)!;
      mould(l).add(p.mesh, bone);
    }
  };
  rigid(0, (part) => {
    parasolEnds(part);
    part(ASH).pipe(upright(-0.052, 0.86), 0.013, 10);
    part(BRASS).lathe(
      [
        [0.5, 0.013],
        [0.505, 0.024],
        [0.55, 0.024],
        [0.556, 0.018],
        [0.58, 0.013],
      ],
      12,
      [0, 0, 0],
      "y",
    );
  });

  const cloth = (i: number, s0: number, s1: number, l: Look, nv: number): void => {
    mould(l).sheet({
      nu: 6,
      nv,
      flip: true,
      thick: 0.004,
      rim: s1 === 1 ? ["v1"] : [],
      at(u, v, out: P3) {
        // Scalloped: the edge is pulled in between the ribs.
        const s = mix(s0, s1, v);
        const belly = sin(PI * u);
        const reach = s * (1 - 0.075 * belly * s ** 5);
        const a = rib(i, reach, 0.006);
        const b = rib((i + 1) % RIBS, reach, 0.006);
        out[0] = mix(a[0], b[0], u);
        out[1] =
          mix(a[1], b[1], u) - belly * (0.05 * s ** 1.5 - 0.004 * noise(u * 5, s * 7 + i, 53));
        out[2] = mix(a[2], b[2], u);
      },
      pull: (u) => [
        [i + 1, 1 - u],
        [((i + 1) % RIBS) + 1, u],
      ],
    });
  };
  const rod = (
    a: V3,
    b: V3,
    r: number,
    l: Look,
    from: number,
    to: number,
    path?: (t: number) => V3,
  ): void => {
    const points = path ? along(10, path) : [a, b];
    const nv = points.length - 1;
    const t = unit(minus(points[nv]!, points[0]!));
    const side = unit(cross(t, Math.abs(t[1]) > 0.9 ? X : Y));
    mould(l).sheet({
      nu: 5,
      nv,
      closed: true,
      at(u, v, out: P3) {
        const j = Math.round(v * nv);
        const p = points[j]!;
        const up = cross(t, side);
        for (let o = 0; o < 3; o++)
          out[o] = p[o]! + (side[o]! * cos(u * TAU) + up[o]! * sin(u * TAU)) * r;
      },
      pull: (_, v) => [[v < 0.5 || from === to ? from : to, 1]],
    });
  };
  for (let i = 0; i < RIBS; i++) {
    cloth(i, 0.02, 0.87, CANVAS, 12);
    cloth(i, 0.87, 1, OCHRE, 3);
    // Seam over the rib, the rib itself, its tip, and the stretcher down to the runner.
    rod(X, Y, 0.0045, THREAD, i + 1, i + 1, (t) => rib(i, mix(0.03, 1, t), 0.008));
    rod(X, Y, 0.0042, BRASS, i + 1, i + 1, (t) => rib(i, mix(0, 1, t), -0.007));
    rod(rib(i, 1, -0.004), rib(i, 1.035, -0.008), 0.006, BRASS, i + 1, i + 1);
    const runner: V3 = [sin(azimuth(i)) * 0.022, 0.53, cos(azimuth(i)) * 0.022];
    rod(runner, rib(i, 0.46, -0.012), 0.0036, IRON, 0, i + 1);
  }

  const rest = new Float32Array((RIBS + 1) * 3);
  for (let i = 1; i <= RIBS; i++) rest[i * 3 + 1] = CROWN;
  return {
    rest,
    bones: RIBS + 1,
    parts: [...moulds].map(([{ layer, color, metallic }, m]) => ({
      ...m.build(),
      layer,
      color,
      metallic,
    })),
  };
}

const AZ_SIN = Array.from({ length: RIBS }, (_, i) => sin(azimuth(i)));
const AZ_COS = Array.from({ length: RIBS }, (_, i) => cos(azimuth(i)));
const local = new Float64Array(16);

/** `open` 1 spread, 0 folded down along the shaft. `from`: the handle in the world. */
export function foldParasol(open: number, matrices: Float32Array, from: Float32Array): void {
  matrices.set(from, 0);
  const fold = (1 - open) * (1.535 - Math.atan(DROP / SPAN));
  const c = cos(fold);
  const s = sin(fold);
  // In the rib's own frame: shorter when folded, and narrow, so that the cloth tucks in.
  const long = mix(0.74, 1, open);
  const wide = mix(0.16, 1, open);
  for (let i = 0; i < RIBS; i++) {
    const [sa, ca] = [AZ_SIN[i]!, AZ_COS[i]!];
    // Axes of the rib: out (sa, 0, ca), up, along the hinge (ca, 0, -sa).
    const ox = c * long; // out -> out
    const oy = -s * long; // out -> up
    const ux = s * long; // up -> out
    const uy = c * long; // up -> up
    local[0] = ox * sa * sa + wide * ca * ca;
    local[1] = oy * sa;
    local[2] = ox * sa * ca - wide * ca * sa;
    local[4] = ux * sa;
    local[5] = uy;
    local[6] = ux * ca;
    local[8] = ox * ca * sa - wide * sa * ca;
    local[9] = oy * ca;
    local[10] = ox * ca * ca + wide * sa * sa;
    // The hinge stays where it is.
    local[12] = -local[4]! * CROWN;
    local[13] = CROWN - local[5]! * CROWN;
    local[14] = -local[6]! * CROWN;
    local[15] = 1;
    const at = (i + 1) * 16;
    for (let col = 0; col < 4; col++)
      for (let row = 0; row < 4; row++) {
        let sum = 0;
        for (let k = 0; k < 4; k++) sum += from[k * 4 + row]! * local[col * 4 + k]!;
        matrices[at + col * 4 + row] = sum;
      }
  }
}
