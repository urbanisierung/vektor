/** What people left in the courtyard: paint, signs, drains, pipes, leaves. Too thin or too high up to touch. */
import { Flat, glyphs, Mesher, textWidth, type V3 } from "@vektor/shell";
import { type Buckets, hash } from "./sheets";

/** A wall by the axis it looks along: `plane` where it stands, `side` where its front is. */
interface Wall {
  axis: 0 | 2;
  plane: number;
  side: 1 | -1;
}

// Walls named by where in the courtyard they stand; `north` looks south.
const north = (plane: number): Wall => ({ axis: 2, plane, side: 1 });
const south = (plane: number): Wall => ({ axis: 2, plane, side: -1 });
const west = (plane: number): Wall => ({ axis: 0, plane, side: 1 });
const east = (plane: number): Wall => ({ axis: 0, plane, side: -1 });

/** `s` runs to the right as one reads, `d` away from the wall. */
const spot = (w: Wall, u: number, y: number, s: number, d: number): V3 =>
  w.axis === 0
    ? [w.plane + w.side * d, y, u - w.side * s]
    : [u + w.side * s, y, w.plane + w.side * d];
const extent = (w: Wall, s: number, h: number, d: number): V3 =>
  w.axis === 0 ? [d, h, s] : [s, h, d];
const front = (w: Wall): V3 => (w.axis === 0 ? [w.side, 0, 0] : [0, 0, w.side]);

/** Text on a wall, centred on `u`, standing on `y`. */
function write(m: Mesher, w: Wall, text: string, u: number, y: number, size: number, d = 0.004) {
  const half = textWidth(text, size) / 2;
  for (const poly of glyphs(text, size))
    m.face(
      poly.map(([x, h]) => spot(w, u, y + h, x - half, d)),
      front(w),
    );
}

/** A stripe on level ground, worn into pieces of uneven length. */
function stripe(m: Mesher, from: V3, to: V3, width: number): void {
  const along = Math.abs(to[0] - from[0]) > Math.abs(to[2] - from[2]) ? 0 : 2;
  const y = from[1] + 0.004;
  const end = to[along];
  for (let a = from[along], i = 0; a < end; i++) {
    const r = (k: number): number => hash(from[0], from[2], i, k);
    const b = Math.min(end, a + 0.25 + 1.6 * r(1));
    const c = from[2 - along]!;
    const p = (t: number, s: number): V3 => (along === 0 ? [t, y, c + s] : [c + s, y, t]);
    const h = width / 2;
    // Ragged ends, and the odd bite out of a side.
    const [e, f, g] = [0.05 * r(2), 0.05 * r(3), r(4) < 0.3 ? h * r(5) : 0];
    m.face([p(a + e, -h + g), p(b - f, -h + g), p(b, h), p(a, h)], [0, 1, 0]);
    a = b + (r(6) < 0.35 ? 0.03 + 0.18 * r(7) : 0.006);
  }
}

/** A channel with a grating, flush with the ground. */
function drain(dark: Mesher, bars: Mesher, x: number, z0: number, z1: number): void {
  dark.face(
    [
      [x - 0.1, 0.002, z0],
      [x + 0.1, 0.002, z0],
      [x + 0.1, 0.002, z1],
      [x - 0.1, 0.002, z1],
    ],
    [0, 1, 0],
  );
  for (const s of [-0.105, 0.105])
    bars.box([x + s, 0.002, (z0 + z1) / 2], [0.01, 0.005, (z1 - z0) / 2]);
  for (let z = z0 + 0.02; z < z1; z += 0.04) bars.box([x, 0.001, z], [0.1, 0.005, 0.009]);
}

function manhole(dark: Mesher, metal: Mesher, x: number, z: number): void {
  const disc = (r: number, y: number): V3[] =>
    Array.from({ length: 28 }, (_, k) => {
      const a = (k / 28) * 2 * Math.PI;
      return [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
    });
  dark.face(disc(0.36, 0.002), [0, 1, 0]);
  metal.face(disc(0.33, 0.004), [0, 1, 0]);
  for (let i = -4; i <= 4; i++)
    for (let k = -4; k <= 4; k++)
      if (i * i + k * k < 18)
        metal.box([x + i * 0.065, 0.005, z + k * 0.065], [0.022, 0.003, 0.009], 0, (i + k) % 2);
}

/** A cable that hangs between two points. */
function cable(m: Mesher, a: V3, b: V3, sag: number, radius: number): void {
  const path = Array.from({ length: 17 }, (_, i): V3 => {
    const t = i / 16;
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t),
      a[2] + (b[2] - a[2]) * t,
    ];
  });
  m.pipe(path, radius, 6);
}

/** Posts with three rails along the top of a wall. */
function railing(m: Mesher, from: V3, to: V3): void {
  const length = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const n = Math.round(length / 1.8);
  const at = (t: number, y: number): V3 => [
    from[0] + (to[0] - from[0]) * t,
    from[1] + y,
    from[2] + (to[2] - from[2]) * t,
  ];
  for (let i = 0; i <= n; i++) m.pipe([at(i / n, 0), at(i / n, 1.08)], 0.021, 7);
  for (const y of [0.4, 0.75, 1.08]) m.pipe([at(0, y), at(1, y)], y > 1 ? 0.024 : 0.013, 7);
}

/** A floodlight on a bracket, switched off in the daytime. */
function flood(dark: Mesher, zinc: Mesher, w: Wall, u: number, y: number): void {
  dark.box(spot(w, u, y, 0, 0.05), extent(w, 0.07, 0.07, 0.05), 0.008);
  dark.pipe([spot(w, u, y, 0, 0.06), spot(w, u, y, 0, 0.42)], 0.02, 8);
  dark.box(spot(w, u, y - 0.12, 0, 0.48), extent(w, 0.24, 0.13, 0.08), 0.02);
  zinc.box(spot(w, u, y - 0.12, 0, 0.57), extent(w, 0.21, 0.1, 0.012), 0.004);
}

/** Dry leaves where the wind drops them: thick by the wall, few further out. */
function drift(
  buckets: Buckets,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  y: number,
  n: number,
) {
  for (let i = 0; i < n; i++) {
    const r = (k: number): number => hash(x0, z0, i, k);
    const x = x0 + (x1 - x0) * r(1) ** 2.2;
    const z = z0 + (z1 - z0) * r(2) ** 1.3;
    const size = 0.022 + 0.03 * r(3);
    const [c, s] = [Math.cos(r(4) * 7) * size, Math.sin(r(4) * 7) * size];
    const lift = 0.004 + 0.018 * r(5);
    const ring: V3[] = [
      [x - c * 1.4, y + 0.004, z - s * 1.4],
      [x + s * 0.7, y + lift, z - c * 0.7],
      [x + c * 1.4, y + 0.006, z + s * 1.4],
      [x - s * 0.7, y + lift * r(6), z + c * 0.7],
    ];
    const tilt = (r(7) - 0.5) * 0.7;
    const l = Math.hypot(tilt, 1);
    const normal: V3 = [tilt / l, 1 / l, 0];
    buckets(`litter${r(8) < 0.6 ? 0 : 1}`).quad(
      ring,
      [normal, normal, normal, normal],
      ring.map(() => [0, 0] as const),
      [0, 1, 0],
    );
  }
}

/** Grass and moss in the joint at the foot of a wall. */
function weeds(buckets: Buckets, from: V3, to: V3, out: V3, n: number): void {
  for (let i = 0; i < n; i++) {
    const r = (k: number): number => hash(from[0], from[2], i, k, 3);
    const t = r(1);
    const thick = Math.max(0, Math.sin(t * 19 + from[0]) + 0.35);
    if (thick === 0) continue;
    const base = [0, 1, 2].map((k) => from[k]! + (to[k]! - from[k]!) * t + out[k]! * 0.05 * r(2));
    const high = (0.04 + 0.13 * r(3)) * thick;
    const lean = [out[0] * r(4) + out[2] * (r(5) - 0.5), 0, out[2] * r(4) - out[0] * (r(5) - 0.5)];
    const [ax, az] = [Math.cos(r(6) * 6) * 0.006, Math.sin(r(6) * 6) * 0.006];
    const p = (h: number, w: number): V3 => [
      base[0]! + lean[0]! * high * h * h + ax * w,
      base[1]! + high * h,
      base[2]! + lean[2]! * high * h * h + az * w,
    ];
    const blade: V3[] = [p(0, -1), p(0, 1), p(1, 0.2), p(1, -0.2)];
    const up: V3 = [out[0] * 0.6, 0.8, out[2] * 0.6];
    for (const way of [1, -1])
      buckets(`leaves${r(7) < 0.5 ? 0 : 1}`).quad(
        blade,
        [up, up, up, up],
        blade.map(() => [0, 0] as const),
        [-az * way, 0, ax * way],
      );
  }
}

export function layDetails(buckets: Buckets): void {
  const flat = [0, 1, 2, 3, 4].map(() => new Flat()) as [Flat, Flat, Flat, Flat, Flat];
  const [white, yellow, black, plate, grate] = flat;
  const [zinc, dark] = [new Mesher(), new Mesher()];

  // Stencilled long ago, by the architect's order: letters as tall as a person.
  write(black, west(-20), "BLOCK 7", -5.5, 10.9, 1.7);
  write(black, east(19), "C", 21.5, 9.2, 2.6);
  write(white, south(17), "B", -15.4, 0.75, 1.5);
  write(white, south(17), "A", 16.6, 0.75, 1.5);
  write(black, south(6.6), "4", -10.3, 3.1, 2.1);
  write(black, north(7.1), "4", -10.3, 3.1, 2.1);
  write(white, east(-3.5), "2", -10.2, 0.6, 1.3);
  write(white, west(3.5), "2", -6.7, 0.6, 1.3);
  write(white, east(-3.5), "3", 10.2, 0.6, 1.3);
  write(white, west(3.5), "3", 6.9, 0.6, 1.3);

  // Enamel plates by the doors.
  const sign = (w: Wall, u: number, text: string): void => {
    const half = textWidth(text, 0.16) / 2 + 0.07;
    plate.box(spot(w, u, 1.75, 0, 0.006), extent(w, half, 0.15, 0.006), 0.002);
    write(white, w, text, u, 1.67, 0.16, 0.014);
  };
  [-14, -2, 10, 18].forEach((x, i) => sign(north(-24), x + 1.05, `N${i + 1}`));
  [-12, 14.4].forEach((z, i) => sign(west(-21), z - 1.05, `W${i + 1}`));
  [-9, 4, 15].forEach((z, i) => sign(east(19.5), z + 1.05, `E${i + 1}`));

  // Safety stripes behind the edges of terraces and balconies.
  stripe(yellow, [-16.6, 3, 17.3], [-14.2, 3, 17.3], 0.1);
  stripe(yellow, [-9.8, 3, 17.3], [10.8, 3, 17.3], 0.1);
  stripe(yellow, [15.2, 3, 17.3], [23.8, 3, 17.3], 0.1);
  stripe(yellow, [-23.8, 3, -17.3], [-1.4, 3, -17.3], 0.1);
  stripe(yellow, [12.2, 3, -17.3], [23.8, 3, -17.3], 0.1);
  stripe(yellow, [-17.3, 3, -16.8], [-17.3, 3, -15.6], 0.1);
  stripe(yellow, [-17.3, 3, -7.1], [-17.3, 3, -4.2], 0.1);
  stripe(yellow, [-17.3, 3, 5.2], [-17.3, 3, 16.8], 0.1);
  stripe(yellow, [17.3, 3, -16.8], [17.3, 3, -4.1], 0.1);
  stripe(yellow, [17.3, 3, -0.9], [17.3, 3, 16.8], 0.1);
  stripe(yellow, [-23.8, 6.5, -20.3], [9.8, 6.5, -20.3], 0.1);
  stripe(yellow, [17.3, 6.5, 3.2], [17.3, 6.5, 8.2], 0.1);

  for (const x of [-7.4, 9.6]) drain(black, grate, x, -15.5, 14.5);
  for (const [x, z] of [
    [-10.6, 2.1],
    [12.7, -4.6],
    [0.4, -13.8],
  ] as const)
    manhole(black, grate, x, z);

  // Services under the terraces, above head height.
  for (const [z, r] of [
    [-19.3, 0.045],
    [-19.45, 0.03],
    [-19.55, 0.03],
  ] as const) {
    zinc.pipe(
      [
        [-23.9, 2.42, z],
        [23.9, 2.42, z],
      ],
      r,
      10,
    );
  }
  for (let x = -22; x < 23; x += 2) dark.box([x, 2.455, -19.42], [0.02, 0.045, 0.2], 0.003);
  for (const z of [
    [-16.9, -4.1],
    [5.1, 16.9],
  ] as const) {
    for (const x of [-20.6, -20.45]) {
      zinc.pipe(
        [
          [x, 2.43, z[0]],
          [x, 2.43, z[1]],
        ],
        0.028,
        8,
      );
    }
  }
  for (const x of [19.1, 19.25])
    zinc.pipe(
      [
        [x, 2.43, -16.9],
        [x, 2.43, 16.9],
      ],
      0.032,
      8,
    );
  // Boxes and the conduits that rise from them.
  const box = (w: Wall, u: number, y: number, top: number): void => {
    zinc.box(spot(w, u, y, 0, 0.022), extent(w, 0.13, 0.17, 0.022), 0.006);
    dark.box(spot(w, u, y, 0.09, 0.046), extent(w, 0.012, 0.02, 0.004), 0.001);
    for (const s of [-0.06, 0.02])
      zinc.pipe([spot(w, u, y + 0.17, s, 0.02), spot(w, u, top, s, 0.02)], 0.012, 7);
  };
  box(north(-24), -9.5, 1.4, 2.5);
  box(north(-24), 14, 1.4, 2.5);
  box(west(-21), -7.2, 1.4, 2.5);
  box(east(19.5), 0.4, 1.4, 2.5);
  box(south(17), 9.7, 1.3, 3);
  box(east(24), -4.6, 4.3, 13.9);
  box(west(-24), 4.4, 4.3, 9.6);

  // Overhead: cables, floodlights, railings and what stands on roofs.
  cable(dark, [-24, 13.2, 5.4], [24, 13.4, 3.2], 0.9, 0.014);
  cable(dark, [-24, 13.1, 5.6], [24, 13.3, 3.5], 1.15, 0.01);
  cable(dark, [-10, 13.6, 24], [-4, 13.4, -24], 0.8, 0.012);
  for (const z of [-19.2, 1.5]) flood(dark, zinc, east(24), z, 13);
  for (const x of [-21, 1.8, 17.5]) flood(dark, zinc, south(24), x, 13.2);
  for (const x of [-9, 10.5]) flood(dark, zinc, north(-24), x, 13.2);
  railing(zinc, [-24.4, 14, 24.4], [24.4, 14, 24.4]);
  railing(zinc, [-24.4, 14, -24.4], [-24.4, 14, 24.4]);
  railing(zinc, [24.4, 14, -24.4], [24.4, 14, 24.4]);
  railing(zinc, [-24.4, 14, -24.4], [24.4, 14, -24.4]);
  for (const [x, z] of [
    [-22.6, -10.5],
    [-22.4, -5],
  ] as const) {
    zinc.box([x, 14.55, z], [0.75, 0.45, 0.55], 0.03);
    for (let i = 0; i < 9; i++) dark.box([x + 0.755, 14.3 + i * 0.06, z], [0.01, 0.015, 0.48], 0);
  }

  drift(buckets, -16.9, -13.5, 16.9, 9, 0, 260);
  drift(buckets, 16.8, 13, 16.9, 10, 0, 220);
  drift(buckets, 23.9, 20, 18.9, 13.4, 3, 200);
  drift(buckets, -23.9, -20.5, -4.2, -13, 3, 200);
  drift(buckets, -3.6, -6.5, -6, -11, 0, 140);
  drift(buckets, 3.6, 7, 6, 11, 0, 140);
  drift(buckets, -23.9, -10, 19.9, 17.6, 3, 160);

  weeds(buckets, [-10, 0, 17], [2.5, 0, 17], [0, 0, -1], 700);
  weeds(buckets, [15, 0, 17], [19, 0, 17], [0, 0, -1], 260);
  weeds(buckets, [-3.5, 0, 6], [-3.5, 0, 11], [-1, 0, 0], 300);
  weeds(buckets, [3.5, 0, -11], [3.5, 0, -6], [1, 0, 0], 300);
  weeds(buckets, [-21, 0, -16], [-21, 0, -4], [1, 0, 0], 400);
  weeds(buckets, [24, 3, -17], [24, 3, 17], [-1, 0, 0], 900);

  buckets("white").add(white.build());
  buckets("yellow").add(yellow.build());
  buckets("black").add(black.build());
  buckets("plate").add(plate.build());
  buckets("grate").add(grate.build());
  buckets("zinc").add(zinc.build(35));
  buckets("frame").add(dark.build(35));
}
