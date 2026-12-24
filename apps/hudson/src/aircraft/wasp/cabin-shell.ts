/** The cabin from within: lining cut to the same windows as the skin, floor, bulkhead, post, doors. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { type Build, frame, label, plate, rect, screw, turned } from "../cockpit/panel";
import { contour, eased, normalOf } from "../kite/kit";
import { beyond, steps } from "../shape";
import type { Materials } from "./cabin-materials";
import { cabin, FLOOR, noWindows, roofAt, sideAt, WINDOWS } from "./shape";

/** Metres from the skin to the lining, as the outside's. */
const LINING = 0.024;
/** The floor starts behind the windows under the feet. */
export const SILL = -1.05;
export const BACK = 0.68;

/** A place on a side wall, `inset` in from the skin; `side` -1 left, 1 right. */
export const wall = (side: number, y: number, z: number, inset = 0): V3 => [
  side * (sideAt(z, y) - LINING - inset),
  y,
  z,
];

function lining(build: Build, m: Materials): void {
  const zs = eased(-2, BACK, 52).map((z, i) => (z - 2 + ((BACK + 2) * i) / 52) / 2);
  const keep = noWindows.map((w) => beyond(w, -0.008));
  const part = (material: MaterialId, low: number, high: number): void => {
    build.skin(material).patch(cabin, [...zs.slice(0, -1), BACK], steps(0, 1, 112), {
      offset: -LINING,
      inward: true,
      keep: [
        ...keep,
        ([, y, z]) => Math.max(y - (FLOOR - 0.012), SILL - z),
        (p) => p[1] - low,
        (p) => high - p[1],
      ],
    });
  };
  part(m.vinyl, -2, -0.2);
  part(m.lining, -0.2, 2);
  // A gold welt where the two meet, along the doors.
  for (const side of [-1, 1])
    build.mesh(m.gold).pipe(
      steps(-1.22, BACK, 30).map((z) => wall(side, -0.2, z, 0.002)),
      0.0035,
      6,
    );
}

/** Half the floor's width. */
const half = (z: number): number => sideAt(z, FLOOR) - LINING + 0.004;

function floor(build: Build, m: Materials): void {
  build
    .skin(m.carpet)
    .patch((s, z) => [s * half(z), FLOOR, z], steps(-1, 1, 8), steps(BACK, SILL, 20));
  // The sill: a metal lip over the footwell.
  const w = half(SILL);
  build.mesh(m.metal).pipe(
    [
      [-w, FLOOR - 0.006, SILL],
      [w, FLOOR - 0.006, SILL],
    ],
    0.013,
    10,
  );
  for (let i = -6; i <= 6; i++)
    screw(
      build.mesh(m.steel),
      build.mesh(m.black),
      frame([0, FLOOR + 0.007, SILL], [1, 0, 0], [0, 0, -1]),
      i * 0.1,
      0,
      i * 1.7,
      0.005,
    );
  // Heel plates with their ribs, one before each front seat.
  for (const side of [-1, 1]) {
    const x = side * 0.33;
    build.mesh(m.steel).box([x, FLOOR + 0.003, -0.93], [0.17, 0.003, 0.09], 0.002);
    for (let i = -5; i <= 5; i++)
      build.mesh(m.metal).box([x + i * 0.029, FLOOR + 0.008, -0.93], [0.006, 0.0025, 0.075], 0.002);
  }
}

function bulkhead(build: Build, m: Materials): void {
  build
    .skin(m.vinyl)
    .patch(
      (s, y) => [s * Math.max(0.02, sideAt(BACK, y) - LINING), y, BACK],
      steps(-1, 1, 10),
      steps(FLOOR, roofAt(BACK) - LINING, 12),
      { inward: true },
    );
  // Quilted seams and a baggage placard.
  for (const x of [-0.36, -0.12, 0.12, 0.36])
    build.mesh(m.hide).pipe(
      [
        [x, FLOOR, BACK - 0.002],
        [x, 0.55, BACK - 0.002],
      ],
      0.005,
      5,
    );
  const at = frame([0, 0.62, BACK - 0.004], [-1, 0, 0], [0, 1, 0]);
  plate(build.mesh(m.card), at, rect(0, 0, 0.24, 0.045), 0.001, 0.002);
  label(build.mesh(m.black), at, "NO STOWAGE ABOVE", 0, 0, 0.015, 0.0022);
}

/** Not on glass, not on the post, not out of sight under the floor. */
const seen = (p: V3): boolean =>
  noWindows.every((w) => w(p) > 0.02) && Math.abs(p[0]) > 0.07 && (p[1] > FLOOR || p[2] < SILL);

/** A moulded bead with its screws along the frames, a little in from each pane's seal. */
function mouldings(build: Build, m: Materials): void {
  const ss = steps(-2, BACK, 90);
  const ts = steps(0, 1, 120);
  const net = { ss, ts, points: ss.map((z) => ts.map((t) => cabin(z, t))) };
  const openings = [WINDOWS.screen, WINDOWS.front, WINDOWS.chin];
  for (const cut of openings) {
    for (const path of contour(net, beyond(cut, 0.034))) {
      let run: V3[] = [];
      let since = 0;
      const flush = (): void => {
        if (run.length > 2) build.mesh(m.bezel).pipe(run, 0.0075, 6);
        run = [];
      };
      for (const [z, t] of path) {
        const q = cabin(z, t);
        if (!seen(q)) {
          flush();
          continue;
        }
        const n = normalOf(cabin, z, t, 1e-3, 1e-4);
        const at = (by: number): V3 => [q[0] - n[0] * by, q[1] - n[1] * by, q[2] - n[2] * by];
        const p = at(LINING + 0.001);
        const last = run.at(-1);
        const far = last ? Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]) : 0;
        if (last && far < 0.04) continue;
        run.push(p);
        since += far;
        if (since < 0.14) continue;
        since = 0;
        build.mesh(m.metal).pipe([at(LINING + 0.004), at(LINING + 0.01)], 0.0055, 7);
      }
      flush();
    }
  }
}

const underRoof = (z: number): V3 => [0, roofAt(z) - 0.03, z];

/** The bubble's middle frame from within: an anodised strip with its screws. */
function post(build: Build, m: Materials): void {
  const way = steps(-1.66, -0.54, 24).map(underRoof);
  build.mesh(m.bezel).pipe(way, 0.019, 10);
  for (const z of steps(-1.55, -0.62, 6)) {
    const [, y] = underRoof(z);
    turned(
      build.mesh(m.metal),
      frame([0, y - 0.018, z], [1, 0, 0], [0, 0, 1]),
      0,
      0,
      [
        [0, 0.0055],
        [0.002, 0.0042],
        [0.003, 0],
      ],
      8,
    );
  }
}

/** Armrest, lever, pocket and vent of each front door, and the frames between the windows. */
function doors(build: Build, m: Materials): void {
  for (const side of [-1, 1]) {
    build
      .mesh(m.leather)
      .pipe(
        [
          wall(side, -0.25, -0.95),
          wall(side, -0.235, -0.87, 0.04),
          wall(side, -0.235, -0.42, 0.045),
          wall(side, -0.25, -0.34),
        ],
        0.024,
        10,
      );
    build
      .mesh(m.stitch)
      .pipe([wall(side, -0.213, -0.85, 0.04), wall(side, -0.213, -0.44, 0.045)], 0.0016, 4);
    // The lever in its dish, painted red where one pulls.
    const dish = wall(side, -0.14, -0.36, 0.004);
    build.mesh(m.black).box(dish, [0.006, 0.028, 0.06], 0.004);
    build
      .mesh(m.metal)
      .pipe(
        [
          wall(side, -0.14, -0.4, 0.008),
          wall(side, -0.14, -0.39, 0.035),
          wall(side, -0.145, -0.31, 0.037),
        ],
        0.0085,
        8,
      );
    build
      .mesh(m.red)
      .pipe([wall(side, -0.142, -0.35, 0.037), wall(side, -0.145, -0.305, 0.037)], 0.0105, 8);
    const pocket = (z: number, t: number): V3 =>
      wall(side, -0.44 + t * 0.13, z, 0.004 + 0.03 * t * Math.sin(((z + 0.9) / 0.6) * Math.PI));
    build
      .skin(m.hide)
      .patch(pocket, steps(side > 0 ? -0.9 : -0.3, side > 0 ? -0.3 : -0.9, 14), steps(0, 1, 4));
    build.mesh(m.leatherPale).pipe(
      steps(-0.9, -0.3, 14).map((z) => pocket(z, 1)),
      0.0055,
      6,
    );
    // The post between the doors.
    build.mesh(m.vinyl).pipe(
      steps(-0.2, 0.74, 10).map((y) => wall(side, y, -0.2, 0.008)),
      0.022,
      10,
    );
    // Round vents at the post.
    for (const [y, z] of [
      [-0.13, -0.18],
      [0.62, -0.21],
    ] as const) {
      const [x] = wall(side, y, z, 0.03);
      const f = frame([x, y, z], [0, 0, side], [0, 1, 0]);
      turned(build.mesh(m.metal), f, 0, 0, [
        [-0.012, 0.03],
        [0.006, 0.027],
        [0.008, 0.02],
        [-0.002, 0.018],
      ]);
      turned(build.mesh(m.black), f, 0, 0, [
        [-0.004, 0.019],
        [-0.003, 0],
      ]);
      for (const b of [-0.008, 0, 0.008])
        plate(build.mesh(m.bezel), f, rect(0, b, 0.034, 0.0035), 0.003, 0.003);
    }
  }
}

export function buildShell(build: Build, m: Materials): void {
  lining(build, m);
  floor(build, m);
  bulkhead(build, m);
  post(build, m);
  mouldings(build, m);
  doors(build, m);
}
