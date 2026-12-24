/** The burners' floor: kilns, hurdles, cordwood, and what a generation of work left lying. */
import type { Valley } from "@vektor/longshadow-wasm";
import { add, scale, unit, type V3 } from "@vektor/shell";
import type { Piece } from "../kit";
import type { Luck } from "../kit/props-wood";
import type { Stock } from "../kit/stock";
import { bend, compass, flake, noise, patch, steps, TAU, tube } from "./shapes";
import type { Of } from "./tree";

/** Height and radius of a kiln's mound: two tiers that one can get up, rounded off. */
const MOUND: readonly (readonly [y: number, r: number])[] = [
  [-0.25, 2.95],
  [0.1, 2.72],
  [0.7, 2.56],
  [1.15, 2.33],
  [1.42, 2.0],
  [1.62, 1.6],
  [2.05, 1.46],
  [2.45, 1.22],
  [2.64, 0.85],
  [2.68, 0.34],
];
const GAP = 268;
const moundUv = (az: number, v: number): [number, number] => [(az / 360) * 16, v * 0.4];

/** Wood smouldering under turf and earth; in the first one a hole with the glow behind it. */
export function kiln(of: Of, { style }: Piece, luck: Luck): void {
  const gap = style >> 4 === 1;
  const turn = luck() * 9;
  const rows = steps(0, MOUND.length - 1, 27);
  const at =
    (lift: number) =>
    (az: number, v: number): V3 => {
      const i = Math.max(0, Math.min(MOUND.length - 2, Math.floor(v)));
      const [[y0, r0], [y1, r1]] = [MOUND[i]!, MOUND[i + 1]!];
      const t = v - i;
      const lumps = 1 + 0.025 * noise(az, v * 2 + turn) + 0.018 * noise(az * 4, v * 7);
      return compass(az, (r0 + (r1 - r0) * t) * lumps + lift, y0 + (y1 - y0) * t + lift * 0.3);
    };
  const hole = (az: number, v: number): number =>
    gap
      ? Math.min(
          17 - Math.abs(az - GAP) + 6 * noise(az * 8, v * 5),
          (3.4 + 0.7 * noise(az * 5, v) - v) * 12,
        )
      : -1;
  const turf = (az: number, v: number): number =>
    noise(az * 2 + 70, v * 1.3 + turn) + 0.3 * noise(az * 9, v * 6) + (v - 4) * 0.06 - 0.38;
  const around = steps(0, 360, 72);
  patch(of("earth"), at(0), around, rows, moundUv, (az, v) => Math.min(-turf(az, v), -hole(az, v)));
  patch(of("moss"), at(0.035), around, rows, moundUv, (az, v) =>
    Math.min(turf(az, v), -hole(az, v)),
  );
  // The vent, black inside a lip of baked clay.
  const lip = of("earth");
  lip.lathe(
    [0, 2.6, 0],
    [
      [0, 0.5],
      [0.2, 0.42],
      [0.22, 0.3],
      [0.05, 0.26],
    ],
    14,
    1,
  );
  lip.lathe(
    [0, 2.64, 0],
    [
      [0.02, 0.28],
      [0.03, 0],
    ],
    14,
    1,
  );
  const iron = of("iron");
  iron.lathe(
    [0, 2.675, 0],
    [
      [0, 0.27],
      [0.012, 0],
    ],
    14,
    0.5,
  );
  // Charred cracks that run down from the vent.
  for (let i = 0; i < 11; i++) {
    let az = i * 33 + 20 * luck();
    const to = 2.5 + 4 * luck();
    const path = steps(8.4, to, 7).map((v): V3 => {
      az += (luck() - 0.5) * 13;
      return at(0.038)(az, v);
    });
    if (gap && Math.abs((az % 360) - GAP) < 25) continue;
    tube(iron, path, (t) => 0.035 * (1 - t) + 0.006, 3);
  }
  if (gap) {
    patch(of("ember"), at(-0.3), steps(GAP - 24, GAP + 24, 8), steps(0, 3.8, 6), moundUv);
    for (let i = 0; i < 11; i++) {
      const az = GAP - 17 + luck() * 34;
      tube(
        of("timber"),
        [
          compass(az, 2.55, 0.05 + luck() * 0.7),
          compass(az + 24 * (luck() - 0.5), 2.2, luck() * 1.2),
        ],
        () => 0.07 + 0.04 * luck(),
        5,
      );
      tube(
        iron,
        [compass(az, 2.5, 0.1 + luck() * 0.8), compass(az + 9, 2.25, 0.3 + luck() * 0.8)],
        () => 0.05,
        4,
      );
    }
  }
  // Sods half lifted, earth under and turf on top.
  for (let i = 0; i < 9; i++) {
    const az = i * 41 + 25 * luck();
    if (gap && Math.abs((az % 360) - GAP) < 30) continue;
    const v = 2 + luck() * 4.5;
    const root = at(0.02)(az, v);
    const out = compass(az, 1);
    const along = compass(az + 90, 0.28 + 0.12 * luck());
    const lift = 0.12 + 0.2 * luck();
    const tip = add(root, [out[0] * 0.3, -0.34 + lift, out[2] * 0.3]);
    for (const [name, up] of [
      ["earth", 0],
      ["moss", 0.07],
    ] as const) {
      const points = [
        add(root, scale(along, -1)),
        add(tip, scale(along, -0.8)),
        add(tip, scale(along, 0.8)),
        add(root, along),
      ].map((p) => add(p, [out[0] * up * 0.5, up, out[2] * up * 0.5]));
      of(name).face(
        points,
        points.map((p) => [p[0] + p[2], p[1]] as const),
      );
    }
  }
  // Billets at the foot, and the long poker.
  for (let i = 0; i < 30; i++) {
    const az = (i / 30) * 360 + luck() * 6;
    if (gap && Math.abs(az - GAP) < 22) continue;
    if (luck() < 0.35) continue;
    billet(of, compass(az, 2.5, 0.1), compass(az + 5 * (luck() - 0.5), 3.05, 0.09), 0.085);
  }
  tube(
    iron,
    [
      [2.9, 0.02, 0.6],
      [2.35, 1.55, 0.2],
    ],
    () => 0.025,
    5,
  );
}

/** A split log: bark round it, pale wood on the sawn ends. */
function billet(of: Of, a: V3, b: V3, r: number): void {
  const bark = of("timber");
  tube(bark, [a, b], () => r, 7);
  const along = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  const side = unit([-along[2], 0, along[0]]);
  const up: V3 = [0, 1, 0];
  for (const [end, way] of [
    [a, -1],
    [b, 1],
  ] as const) {
    const middle = add(end, scale(along, 0.008 * way));
    const ring = Array.from({ length: 7 }, (_, i): V3 => {
      const c = (i / 7) * TAU * way;
      return add(
        middle,
        add(scale(side, -Math.cos(c) * r * 0.86), scale(up, Math.sin(c) * r * 0.86)),
      );
    });
    of("planks").face(
      ring,
      ring.map((p) => [p[0] * 0.4 + p[2] * 0.4, p[1] * 0.4] as const),
    );
  }
}

/** Cordwood: rows between two stakes, their round ends to the front. */
export function cordwood(of: Of, { size: [w, h, d] }: Piece, luck: Luck): void {
  const r = 0.125;
  const rows = Math.round(h / (r * 1.8));
  for (let row = 0; row < rows; row++) {
    const many = Math.floor((w - 0.12) / (r * 2.05)) - (row % 2);
    for (let i = 0; i < many; i++) {
      const x = (i - (many - 1) / 2) * r * 2.05 + (luck() - 0.5) * 0.03;
      const y = r + row * r * 1.78;
      billet(
        of,
        [x, y, -d / 2 + 0.12 * luck()],
        [x + (luck() - 0.5) * 0.03, y, d / 2 - 0.12 * luck()],
        r * (0.8 + 0.28 * luck()),
      );
    }
  }
  for (const x of [-w / 2, w / 2])
    for (const z of [-d / 4, d / 4])
      tube(
        of("timber"),
        [
          [x, -0.1, z],
          [x * 1.02, h + 0.2 * luck(), z],
        ],
        () => 0.05,
        6,
      );
}

/** A hurdle against the wind: split boards between two posts. */
export function fence(of: Of, { size: [w, h] }: Piece, luck: Luck): void {
  const [boards, timber] = [of("planks"), of("timber")];
  for (let x = -w / 2 + 0.1; x < w / 2 - 0.05; x += 0.17) {
    const top = h * (0.85 + 0.2 * luck());
    boards.beam(
      [x, 0, (luck() - 0.5) * 0.04],
      [x + (luck() - 0.5) * 0.08, top, 0],
      0.14,
      0.035,
      1.6,
      0.008,
      [0, 0, 1],
    );
  }
  for (const x of [-w / 2, w / 2])
    timber.box([x, h / 2 - 0.05, -0.08], [0.11, h + 0.1, 0.11], 1.2, 0.02);
  for (const y of [h * 0.25, h * 0.75]) timber.box([0, y, -0.07], [w, 0.09, 0.05], 1.2);
}

/** Height of the land under (x, z). */
export function heightOf({ side, spacing, heights }: Valley): (x: number, z: number) => number {
  const half = ((side - 1) * spacing) / 2;
  return (x, z) => {
    const [u, v] = [(x + half) / spacing, (z + half) / spacing];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const at = (a: number, b: number): number => heights[(j + b) * side + i + a]!;
    const [s, t] = [u - i, v - j];
    return (
      at(0, 0) * (1 - s) * (1 - t) +
      at(1, 0) * s * (1 - t) +
      at(0, 1) * (1 - s) * t +
      at(1, 1) * s * t
    );
  };
}

type Spot = readonly [x: number, z: number, r: number];

/** Leaves, chips and the ruts of the sledges. `stock` takes world points around the site's origin. */
export function litter(
  stock: (material: string) => Stock,
  height: (x: number, z: number) => number,
  {
    beds,
    yards,
    ways,
  }: { beds: Spot[]; yards: Spot[]; ways: (readonly (readonly [x: number, z: number])[])[] },
  luck: Luck,
): void {
  const onGround = (x: number, z: number, up: number): V3 => [x, height(x, z) + up, z];
  const scatter = (name: string, [x, z, r]: Spot, many: number, size: number, bias: number) => {
    const out = stock(name);
    for (let i = 0; i < many; i++) {
      const far = r * luck() ** bias;
      const a = luck() * TAU;
      const [px, pz] = [x + Math.cos(a) * far, z + Math.sin(a) * far];
      const b = luck() * TAU;
      const s = size * (0.6 + 0.8 * luck());
      const up = 0.02 + 0.04 * luck();
      flake(
        out,
        onGround(px + Math.cos(b) * s, pz + Math.sin(b) * s, up),
        onGround(px + Math.cos(b + 2.4) * s * 0.7, pz + Math.sin(b + 2.4) * s * 0.7, up + 0.03),
        onGround(px + Math.cos(b + 3.9) * s * 0.7, pz + Math.sin(b + 3.9) * s * 0.7, up),
        unit([(luck() - 0.5) * 0.7, 1, (luck() - 0.5) * 0.7]),
        [0, 1, 0],
      );
    }
  };
  for (const bed of beds) scatter("litter", bed, Math.round(bed[2] * bed[2] * 16), 0.075, 0.55);
  for (const yard of yards) {
    scatter("beechPale", yard, Math.round(yard[2] * 45), 0.06, 0.8);
    scatter("earth", yard, Math.round(yard[2] * 25), 0.22, 0.7);
  }
  // Two ruts side by side, trodden to the earth.
  for (const way of ways) {
    for (const side of [-0.55, 0.55]) {
      const path: V3[] = [];
      for (let k = 1; k < way.length; k++) {
        const [[ax, az], [bx, bz]] = [way[k - 1]!, way[k]!];
        const long = Math.hypot(bx - ax, bz - az);
        const [nx, nz] = [-(bz - az) / long, (bx - ax) / long];
        for (let s = 0; s < long; s += 1) {
          const t = s / long;
          const wind = Math.sin((s + k * 7) * 0.45) * 0.25 + side;
          path.push([ax + (bx - ax) * t + nx * wind, 0, az + (bz - az) * t + nz * wind]);
        }
      }
      const width = (i: number): number => 0.27 + 0.11 * Math.sin(i * 1.7 + side * 5);
      patch(
        stock("earth"),
        (i, e) => {
          const k = Math.min(path.length - 2, Math.max(0, Math.floor(i)));
          const [a, b] = [path[k]!, path[k + 1]!];
          const t = i - k;
          const long = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
          const x = a[0] + (b[0] - a[0]) * t + ((b[2] - a[2]) / long) * e * width(i);
          const z = a[2] + (b[2] - a[2]) * t - ((b[0] - a[0]) / long) * e * width(i);
          return onGround(x, z, 0.018 - 0.014 * e * e);
        },
        steps(0, path.length - 1.01, path.length - 1),
        [1, 0, -1],
        (i, e) => [i, e * 0.2],
      );
    }
  }
}

/**
 * Smoke that was rising when the light stopped: many thin ragged sheets, each seen from one side only, wider and
 * torn at the top. The thing's middle is 9.3 m above the ground, the kiln's vent 2.7 m.
 */
export function plume(stock: Stock, luck: Luck): void {
  const puffs = 80;
  for (let i = 0; i < puffs; i++) {
    const t = i / (puffs - 1);
    const size = 0.2 + 1.05 * t ** 0.9 * (0.7 + 0.5 * luck());
    const sway = 0.2 + 1.2 * t * t;
    const middle: V3 = [
      Math.sin(t * 6.5) * t * 0.7 + (luck() - 0.5) * sway,
      -6.55 + t * 12.4 + (luck() - 0.5) * 0.7 * t,
      Math.cos(t * 5) * t * 0.5 + (luck() - 0.5) * sway,
    ];
    const torn = 0.05 + 0.13 * t;
    for (let face = 0; face < 5; face++) {
      const az = face * 72 + luck() * 40;
      const right = compass(az + 90, 1);
      const off = compass(az, size * 0.25 * luck());
      const corners = 14;
      const spin = luck() * TAU;
      const ring = Array.from({ length: corners }, (_, k): V3 => {
        const a = spin + (k / corners) * TAU;
        const r = size * (1 + torn * (luck() * 2 - 1));
        return add(add(middle, off), [
          right[0] * Math.cos(a) * r,
          Math.sin(a) * r * 0.85,
          right[2] * Math.cos(a) * r,
        ]);
      });
      stock.face(
        ring,
        ring.map(() => [0, 0] as const),
      );
    }
  }
}

/** A young beech's or a bramble's few leaves close to the ground: ferns, as fans of leaflets. */
export function ferns(of: Of, centre: V3, many: number, luck: Luck): void {
  for (let i = 0; i < many; i++) {
    const az = luck() * 360;
    // Not in the doorway.
    if (az > 70 && az < 112) continue;
    const at = add(centre, compass(az, 4.8 + luck() * 6.5, 0));
    const leaf = of(i % 3 ? "beechLeafDeep" : "moss");
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 360 + luck() * 30;
      const path = bend([0, 0, 0], compass(a, 0.55 + 0.3 * luck(), 0.16), 4, -0.22, luck).map((p) =>
        add(at, p),
      );
      for (let s = 1; s < path.length; s++) {
        const p = path[s]!;
        const w = 0.16 * (1 - s / path.length) + 0.03;
        for (const side of [-1, 1]) {
          const tip = add(p, compass(a + side * 68, w, -0.03));
          flake(leaf, path[s - 1]!, p, tip, [0, 1, 0], [0, 1, 0]);
        }
      }
    }
  }
}
