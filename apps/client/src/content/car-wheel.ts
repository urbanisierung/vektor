import { Mesher, type V3 } from "./mesh";

export interface WheelParts {
  tyre: Mesher;
  rim: Mesher;
  disc: Mesher;
  /** Does not turn with the wheel. */
  caliper: Mesher;
}

const R = 0.34;
const W = 0.135;

/** Wheel around X with its face towards +X. Radius and width follow car.rs. */
export function carWheel(): WheelParts {
  const tyre = new Mesher();
  const rim = new Mesher();
  const disc = new Mesher();
  const tread: [number, number][] = [
    [-0.118, 0.238],
    [-0.13, 0.25],
    [-W, 0.285],
    [-0.13, 0.315],
    [-0.112, 0.334],
    [-0.09, 0.3385],
  ];
  // Three grooves around the tread.
  for (const x of [-0.05, 0, 0.05]) {
    tread.push([x - 0.006, R], [x - 0.004, R - 0.008], [x + 0.004, R - 0.008], [x + 0.006, R]);
  }
  tread.push(
    [0.09, 0.3385],
    [0.112, 0.334],
    [0.13, 0.315],
    [W, 0.285],
    [0.13, 0.25],
    [0.118, 0.238],
  );
  tyre.lathe(tread, 40, [0, 0, 0], "x");
  // Raised ring on the sidewall catches the light.
  tyre.lathe(
    [
      [0.1335, 0.292],
      [0.137, 0.294],
      [0.137, 0.299],
      [0.1325, 0.301],
    ],
    44,
    [0, 0, 0],
    "x",
  );

  // Barrel seen from outside, then the stepped lip.
  const lip: [number, number][] = [
    [0.112, 0.24],
    [0.127, 0.246],
    [0.13, 0.242],
    [0.127, 0.232],
    [0.095, 0.224],
    [0.06, 0.216],
    [-0.11, 0.212],
  ];
  rim.lathe(lip, 44, [0, 0, 0], "x");
  rim.lathe(
    [
      [-0.11, 0.24],
      [-0.11, 0.212],
    ].toReversed() as [number, number][],
    44,
    [0, 0, 0],
    "x",
  );
  const spokes = 6;
  for (let i = 0; i < spokes; i++) {
    for (const split of [-1, 1]) {
      const a = (i / spokes) * Math.PI * 2;
      const at = (r: number, t: number, x: number): V3 => {
        // Each pair starts together at the hub and spreads to the rim.
        const angle = a + split * (0.05 + 0.13 * ((r - 0.05) / 0.17));
        const [c, s] = [Math.cos(angle), Math.sin(angle)];
        return [x, c * r - s * t, s * r + c * t];
      };
      const stations = [
        [0.045, 0.02, 0.078],
        [0.1, 0.0145, 0.084],
        [0.16, 0.0135, 0.095],
        [0.205, 0.0155, 0.108],
        [0.23, 0.021, 0.114],
      ] as const;
      const rows = stations.map(([r, w, x]): V3[] => [
        at(r, -w, x - 0.03),
        at(r, w, x - 0.03),
        at(r, w, x - 0.006),
        at(r, w - 0.005, x),
        at(r, 0.005 - w, x),
        at(r, -w, x - 0.006),
      ]);
      rim.grid(rows.toReversed(), true);
    }
    const a = ((i + 0.5) / spokes) * Math.PI * 2;
    const nut: V3 = [0, Math.cos(a) * 0.04, Math.sin(a) * 0.04];
    disc.lathe(
      [
        [0.08, 0.007],
        [0.099, 0.007],
        [0.1, 0],
      ],
      6,
      nut,
      "x",
    );
  }
  rim.lathe(
    [
      [0.05, 0.058],
      [0.082, 0.058],
      [0.087, 0.052],
      [0.087, 0.026],
      [0.096, 0.024],
      [0.098, 0],
    ],
    30,
    [0, 0, 0],
    "x",
  );
  // Ventilated disc and its hat, plus a dark back plate that closes the view through the wheel.
  disc.lathe(
    [
      [0.0, 0.17],
      [0.024, 0.17],
      [0.024, 0.09],
      [0.045, 0.085],
      [0.045, 0],
    ],
    40,
    [0, 0, 0],
    "x",
  );
  disc.lathe(
    [
      [-0.112, 0.213],
      [-0.105, 0.21],
      [-0.105, 0],
    ],
    32,
    [0, 0, 0],
    "x",
  );
  return { tyre, rim, disc, caliper: caliper() };
}

/** Six-piston caliper on the trailing side of the disc, with a rib that catches the light. */
function caliper(): Mesher {
  const m = new Mesher();
  // Section in (axial, radius); it bridges the edge of the disc.
  const section = [
    [-0.03, 0.112],
    [-0.03, 0.188],
    [-0.018, 0.2],
    [0.044, 0.2],
    [0.058, 0.186],
    [0.06, 0.158],
    [0.056, 0.152],
    [0.056, 0.144],
    [0.06, 0.138],
    [0.056, 0.114],
    [0.036, 0.11],
  ] as const;
  const n = 10;
  const rows = Array.from({ length: n + 1 }, (_, i): V3[] => {
    const t = (i / n) * 2 - 1;
    const angle = t * 0.62;
    // The ends are a little slimmer than the middle.
    const slim = 1 - 0.18 * t ** 6;
    return section.map(([x, r]): V3 => {
      const radius = 0.155 + (r - 0.155) * slim;
      return [x, radius * Math.sin(angle), radius * Math.cos(angle)];
    });
  });
  m.grid(rows, true);
  for (const [row, s] of [
    [rows[0], -1],
    [rows[n], 1],
  ] as const) {
    if (!row) continue;
    const centre: V3 = [
      0.015,
      row.reduce((sum, p) => sum + p[1], 0) / row.length,
      row.reduce((sum, p) => sum + p[2], 0) / row.length,
    ];
    row.forEach((p, i) => {
      m.face([centre, p, row[(i + 1) % row.length] as V3], [0, s, 0]);
    });
  }
  return m;
}
