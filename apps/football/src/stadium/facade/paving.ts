/** The paving between the wall and the city: barriers, kiosks, flags, lamp posts, bikes, bins, benches, bollards, planters, vans. */
import type { Rgb } from "@vektor/engine";
import type { V3 } from "@vektor/shell/shape";
import { glow, lamps, line, paint, sheet, steel } from "../kit";
import {
  bays,
  BLACK,
  box,
  CAST,
  GLASS,
  LIT,
  METAL,
  PANE,
  panel,
  type Place,
  placeAt,
  type Side,
  times,
  WHITE,
  type Yard,
  IRON,
  SOOT,
} from "./yard";

/** Room on the ground: short of the city and the water, clear of masts and the legs of screens. */
function free({ ground }: Yard, { at }: Place): boolean {
  const [x, , z] = at;
  if (Math.hypot(x, z) > 134) return false;
  if (ground.kind === "harbour" && x > 93) return false;
  if (ground.kind === "tight" && Math.abs(Math.abs(x) - 74) < 6 && Math.abs(Math.abs(z) - 55.5) < 6)
    return false;
  return !ground.screens.some(({ at: [u, , w] }) => Math.hypot(x - u, z - w) < 8);
}

export function paving(yard: Yard, sides: readonly Side[]): void {
  for (const side of sides) {
    const { front, back } = side;
    const list = bays(side, 7);
    list.forEach((bay, i) => {
      const at = (out: number): Place => placeAt(front, bay.s, back + out);
      const put = (out: number, what: (place: Place) => void): void => {
        const place = at(out);
        if (free(yard, place)) what(place);
      };
      if (i % 8 === 5) put(13.5, (p) => post(yard, p));
      if (i % 9 === 2) put(15, (p) => flag(yard, p, i));
      if (yard.lean) return;
      if (i % 8 === 1) put(13.5, (p) => post(yard, p));
      if (i % 9 === 6) put(15, (p) => flag(yard, p, i));
      for (const x of [-2.2, 0, 2.2]) put(6.4, (p) => bollard(yard, p, x));
      if (i % 3 === 1) put(8, (p) => barriers(yard, p));
      if (i % 11 === 4) put(11.5, (p) => kiosk(yard, p, i));
      if (i % 7 === 3) put(11, (p) => bikes(yard, p));
      if (i % 4 === 2) put(4.4, (p) => bin(yard, p));
      if (i % 6 === 0) put(10, (p) => bench(yard, p));
      if (i % 10 === 8) put(16, (p) => planter(yard, p));
      if (i % 23 === 9) put(17, (p) => van(yard, p, i));
    });
  }
}

function post(yard: Yard, p: Place): void {
  yard.on(p, steel([0.1, 0.11, 0.12])).bar([0, 0, 0], [0, 6.2, 0], 0.16);
  const head = yard.on(p, glow([0.7, 0.68, 0.6], [8, 6.4, 4]));
  box(head, 0, 6.15, -0.35, 0.3, 0.16, 0.8);
  yard.on(p, lamps([10, 8, 5])).lamp([0, 6.1, -0.5], 0.14);
}

/** A flag on its pole, in the wave of a light wind. */
function flag(yard: Yard, p: Place, i: number): void {
  const { home, lean } = yard;
  yard.on(p, line(IRON)).line(
    [
      [0, 0, 0],
      [0, 10, 0],
    ],
    0.07,
    0,
    lean ? 3 : 5,
  );
  const colours: readonly Rgb[] = [home.accent, home.seats[0], home.seats[1]];
  const n = lean ? 3 : 6;
  for (let band = 0; band < 2; band++) {
    const colour = colours[(i + band) % 3]!;
    const shape = yard.on(p, paint(colour, 0.8));
    const at = (k: number, y: number): V3 => {
      const t = k / n;
      return [t * 2.4, y - t * t * 0.45, Math.sin(t * 8 + i) * 0.22 * t];
    };
    const [hi, lo] = [9.9 - band * 0.75, 9.15 - band * 0.75];
    for (let k = 0; k < n; k++) {
      const corners = [at(k, lo), at(k + 1, lo), at(k + 1, hi), at(k, hi)];
      shape.face(corners);
      shape.face(corners.toReversed());
    }
  }
}

function bollard(yard: Yard, p: Place, x: number): void {
  yard.on(p, paint([0.06, 0.06, 0.065], 0.4, 0.5)).lathe(
    [x, 0, 0],
    [
      [0, 0.11],
      [0.85, 0.1],
      [0.98, 0],
    ],
    6,
  );
}

/** Two rows of crowd barriers that lead to the gate. */
function barriers(yard: Yard, p: Place): void {
  const iron = yard.on(p, line(IRON));
  for (const x of [-1.5, 1.5])
    for (const z of [-1.2, 1.2]) {
      iron.line(
        [
          [x, 0, z - 1.05],
          [x, 1.1, z - 1.05],
          [x, 1.1, z + 1.05],
          [x, 0, z + 1.05],
        ],
        0.03,
      );
      iron.line(
        [
          [x, 0.25, z - 1.05],
          [x, 0.25, z + 1.05],
        ],
        0.025,
      );
      for (const k of [-0.6, -0.2, 0.2, 0.6])
        iron.line(
          [
            [x, 0.25, z + k],
            [x, 1.1, z + k],
          ],
          0.014,
          0.4,
        );
    }
}

function kiosk(yard: Yard, p: Place, i: number): void {
  const { home } = yard;
  box(yard.on(p, steel(home.seats[0])), 0, 0, 0, 3.2, 2.8, 2.2);
  box(yard.on(p, sheet(home.accent)), 0, 2.8, 0.25, 3.8, 0.22, 3);
  const hatch = yard.on(p, LIT);
  panel(hatch, -1.2, 1.2, 1.15, 2.2, 1.12);
  box(yard.on(p, METAL), 0, 1.05, 1.25, 2.6, 0.1, 0.35);
  const posts = yard.on(p, BLACK);
  for (const x of [-0.4, 0.4]) box(posts, x, 1.15, 1.13, 0.06, 1.05, 0.04);
  const sign = yard.on(p, glow(home.accent, times(home.accent, 1.3)));
  box(sign, i % 2 === 0 ? 0 : 0.6, 3.02, 0.6, 1.8, 0.55, 0.14);
}

function bikes(yard: Yard, p: Place): void {
  const hoops = yard.on(p, line(IRON));
  const tyre = yard.on(p, line(SOOT));
  for (let i = 0; i < 5; i++) {
    const x = -2 + i;
    hoops.line(
      [
        [x, 0, -0.35],
        [x, 0.8, -0.35],
        [x, 0.8, 0.35],
        [x, 0, 0.35],
      ],
      0.028,
    );
    if (i % 2 === 1) continue;
    const u = x + 0.18;
    for (const z of [-0.55, 0.55])
      tyre.line(
        Array.from({ length: 9 }, (_, k): V3 => {
          const a = (k / 8) * Math.PI * 2;
          return [u, 0.34 + Math.sin(a) * 0.32, z + Math.cos(a) * 0.32];
        }),
        0.025,
      );
    yard.on(p, line(yard.home.accent)).line(
      [
        [u, 0.34, -0.55],
        [u, 0.75, -0.2],
        [u, 0.34, 0.05],
        [u, 0.75, 0.4],
        [u, 0.34, 0.55],
        [u, 0.34, -0.55],
      ],
      0.022,
    );
    tyre.line(
      [
        [u, 0.75, -0.2],
        [u, 0.88, -0.25],
      ],
      0.05,
    );
  }
}

function bin(yard: Yard, p: Place): void {
  yard.on(p, steel([0.09, 0.12, 0.1])).lathe(
    [0, 0, 0],
    [
      [0, 0.28],
      [0.9, 0.32],
    ],
    8,
  );
  yard.on(p, METAL).lathe(
    [0, 0.9, 0],
    [
      [0, 0.35],
      [0.12, 0.3],
      [0.2, 0],
    ],
    8,
  );
}

function bench(yard: Yard, p: Place): void {
  const wood = yard.on(p, sheet([0.42, 0.25, 0.13]));
  box(wood, 0, 0.42, 0, 2, 0.08, 0.5);
  box(wood, 0, 0.62, -0.28, 2, 0.3, 0.06);
  const legs = yard.on(p, BLACK);
  for (const x of [-0.8, 0.8]) box(legs, x, 0, -0.05, 0.08, 0.42, 0.5);
}

function planter(yard: Yard, p: Place): void {
  box(yard.on(p, CAST), 0, 0, 0, 2.4, 0.55, 0.9);
  const leaves = yard.on(p, paint([0.035, 0.1, 0.025], 0.95));
  for (const [x, r] of [
    [-0.75, 0.42],
    [0, 0.55],
    [0.75, 0.38],
  ] as const)
    leaves.lathe(
      [x, 0.5, 0],
      [
        [0, r * 0.7],
        [r * 0.55, r],
        [r * 1.2, r * 0.6],
        [r * 1.55, 0],
      ],
      7,
    );
}

function van(yard: Yard, p: Place, i: number): void {
  const body = yard.on(p, paint(i % 2 === 0 ? [0.68, 0.68, 0.66] : yard.home.accent, 0.35, 0.3));
  box(body, -0.6, 0.55, 0, 3.6, 1.85, 2);
  box(body, 1.85, 0.55, 0, 1.3, 0.75, 1.96);
  // The cab's slanted front.
  const cab: V3[] = [
    [1.2, 1.3, 0.98],
    [2.5, 1.3, 0.98],
    [2.05, 2.25, 0.98],
    [1.2, 2.25, 0.98],
  ];
  body.face(cab);
  body.face(cab.toReversed().map(([x, y]): V3 => [x, y, -0.98]));
  level(body, 1.2, 2.05, 2.25);
  yard.on(p, GLASS).face([
    [2.5, 1.32, 0.95],
    [2.5, 1.32, -0.95],
    [2.06, 2.24, -0.95],
    [2.06, 2.24, 0.95],
  ]);
  panel(yard.on(p, PANE), 1.35, 2, 1.45, 2.05, 0.99);
  const tyres = yard.on(p, BLACK);
  for (const x of [-1.7, 1.7])
    for (const z of [-0.95, 0.95])
      tyres.pipe(
        [
          [x, 0.36, z - 0.14],
          [x, 0.36, z + 0.14],
        ],
        0.36,
        8,
      );
  panel(yard.on(p, WHITE), -2.1, 0.9, 1.35, 1.75, 1.01);
}
function level(shape: ReturnType<Yard["on"]>, x0: number, x1: number, y: number): void {
  shape.face([
    [x0, y, 0.98],
    [x1, y, 0.98],
    [x1, y, -0.98],
    [x0, y, -0.98],
  ]);
}
