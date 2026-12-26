/** A bowl: raking ribs, between them open concourses one above the other with stairs, and panels of the club's wall under the top. */
import type { V3 } from "@vektor/shell/shape";
import { concrete, glow, line, paint, steel } from "../kit";
import { rail } from "../stands";
import {
  band,
  BASE,
  bays,
  BLACK,
  box,
  CAST,
  cheek,
  DARK,
  groundFloor,
  LIT,
  METAL,
  PANE,
  panel,
  type Place,
  placeAt,
  type Side,
  times,
  wash,
  type Yard,
  IRON,
} from "./yard";

/** How deep a concourse is, and how thick its floors. */
const DEEP = 2.6;
const SLAB = 0.45;

export function bowl(yard: Yard, sides: readonly Side[]): void {
  for (const side of sides) one(yard, side);
}

function one(yard: Yard, side: Side): void {
  const { home, lean } = yard;
  const { front, back, top } = side;
  // The masts of the ring stand at (i + 0.5) / 60: ribs and bays go between them.
  const n = lean ? 30 : 60;
  const list = bays(side, 0, n);
  const upper = top - Math.max(5.5, top * 0.2);
  const floors = Math.max(1, Math.round((upper - BASE) / 4.6));
  const storey = (upper - BASE) / floors;

  groundFloor(
    yard,
    side,
    CAST,
    BASE,
    list.flatMap((place, i) => (i % 2 === 0 ? [{ place, wide: 4.2 }] : [])),
  );
  const slab = wash(CAST, home, 0.06);
  const edge = steel(home.accent);
  for (let k = 0; k <= floors; k++) {
    const y = BASE + k * storey;
    band(yard, side, slab, [back + 0.45, y], [back + 0.45, y - SLAB]);
    band(yard, side, CAST, [back - DEEP, y], [back + 0.45, y]);
    band(yard, side, CAST, [back + 0.45, y - SLAB], [back - DEEP, y - SLAB]);
    band(yard, side, edge, [back + 0.47, y - 0.12], [back + 0.47, y - 0.24]);
    if (k === floors) break;
    const roof = y + storey - SLAB;
    band(yard, side, paint([0.055, 0.052, 0.05], 0.9), [back - DEEP, roof], [back - DEEP, y]);
    band(
      yard,
      side,
      concrete([0.42, 0.4, 0.37]),
      [back - DEEP + 0.02, y + 1.2],
      [back - DEEP + 0.02, y],
    );
    band(yard, side, edge, [back - DEEP + 0.03, y + 1.38], [back - DEEP + 0.03, y + 1.2]);
    // A row of lamps under the ceiling, and the balustrade.
    band(yard, side, LIT, [back - 1.2, roof - 0.02], [back - 1.55, roof - 0.02]);
    const rails = yard.of(line(home.steel));
    rail(rails, front, 0, front.length, back + 0.32, y, 1.1, 2.2, lean);
    band(
      yard,
      side,
      paint([0.2, 0.21, 0.22], 0.35, 0.6),
      [back + 0.32, y + 0.62],
      [back + 0.32, y + 0.12],
    );
    list.forEach((place, i) => {
      const stair = i % 6 === 3;
      if (stair) stairs(yard, place, y, storey, k);
      else concourse(yard, place, y, roof - y, i + k * 3);
    });
  }
  ribs(yard, side, n, upper);
  topStorey(yard, side, list, upper);
}

/** Cross wall, doors, a lit kiosk with its counter. */
function concourse(yard: Yard, place: Place, y: number, high: number, kind: number): void {
  const { home, lean } = yard;
  const h = place.width / 2;
  const z = -DEEP + 0.05;
  const walls = yard.on(place, CAST);
  cheek(walls, -h + 0.32, y, y + high, -DEEP, -0.4, 1);
  if (lean) {
    panel(yard.on(place, PANE), -h * 0.55, h * 0.2, y + 0.9, y + 2.4, z);
    return;
  }
  cheek(walls, -h + 0.34, y, y + high, -DEEP, -0.4, -1);
  if (kind % 3 === 0) {
    // A kiosk: a lit hatch, the board over it, a counter and somebody's crates.
    panel(yard.on(place, LIT), -1.7, 1.7, y + 1.05, y + 2.3, z);
    const board = yard.on(place, glow(home.accent, times(home.accent, 1)));
    panel(board, -1.9, 1.9, y + 2.45, y + 3.05, z + 0.02);
    box(yard.on(place, steel(home.seats[0])), 0, y, z + 0.3, 3.6, 1.05, 0.5);
    const posts = yard.on(place, BLACK);
    for (const x of [-0.57, 0.57]) box(posts, x, y + 1.05, z + 0.05, 0.09, 1.25, 0.06);
  } else {
    for (const x of kind % 3 === 1 ? [-2.2, 2.2] : [0]) {
      panel(yard.on(place, paint([0.09, 0.12, 0.17], 0.45, 0.3)), x - 0.8, x + 0.8, y, y + 2.3, z);
      panel(yard.on(place, PANE), x - 0.55, x - 0.1, y + 1.3, y + 1.95, z + 0.02);
      panel(yard.on(place, PANE), x + 0.1, x + 0.55, y + 1.3, y + 1.95, z + 0.02);
      panel(
        yard.on(place, glow([0.05, 0.3, 0.1], [0.2, 1.5, 0.4])),
        x - 0.3,
        x + 0.3,
        y + 2.45,
        y + 2.7,
        z + 0.02,
      );
    }
    if (kind % 4 === 0) box(yard.on(place, METAL), 1.6, y, -1.4, 0.5, 1, 0.5);
  }
}

/** Two flights and a landing, turned every storey. */
function stairs(yard: Yard, place: Place, y: number, storey: number, k: number): void {
  const { lean } = yard;
  const h = Math.min(3.6, place.width / 2 - 0.8);
  const way = k % 2 === 0 ? 1 : -1;
  const [a, b]: V3[] = [
    [-h * way, y, -0.6],
    [h * way, y + storey - SLAB, -0.6],
  ];
  const slope = yard.on(place, CAST);
  slope.bar([a![0], a![1] - 0.1, -1], [b![0], b![1] - 0.1, -1], 1.4, 0.3, true);
  const rails = yard.on(place, line(IRON));
  rails.line(
    [
      [a![0], a![1] + 1.1, -0.3],
      [b![0], b![1] + 1.1, -0.3],
    ],
    0.04,
  );
  if (lean) return;
  const steps = 14;
  const nose = yard.on(place, paint([0.55, 0.45, 0.1], 0.7));
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const x = a![0] + (b![0] - a![0]) * t;
    const at = y + (storey - SLAB) * t;
    box(nose, x, at + 0.05, -1, 0.3, 0.06, 1.35);
    if (i % 3 === 0)
      rails.line(
        [
          [x, at, -0.3],
          [x, at + 1.1, -0.3],
        ],
        0.025,
        1.2,
      );
  }
  box(yard.on(place, CAST), h * way + 0.4 * way, y - 0.02, -1.3, 0.9, storey - SLAB, 0.2);
}

/** How far a rib stands out, from the foot `t` = 0 to its head. */
const reach = (t: number): number => 0.55 + 2.45 * (1 - t) ** 2;

/** Ribs of concrete that lean with the bowl, broad at the foot, washed in the club's light. */
function ribs(yard: Yard, side: Side, n: number, upper: number): void {
  const { home, lean } = yard;
  const { front, back, top } = side;
  const steps = lean ? 3 : 9;
  // From bright at the foot to dim at the head, in steps too small to be seen as edges.
  const washes = [0.42, 0.27, 0.15, 0.06].map((by) => wash(CAST, home, by));
  const fin = steel(home.steel);
  for (let i = 0; i < n; i++) {
    const place = placeAt(front, (i / n) * front.length, back);
    const w = 0.34;
    for (let k = 0; k < steps; k++) {
      const [t, u] = [k / steps, (k + 1) / steps];
      const [y, v] = [t * upper, u * upper];
      const [z, q] = [reach(t), reach(u)];
      const shape = yard.on(
        place,
        washes[Math.min(washes.length - 1, Math.floor((k * 6) / steps))]!,
      );
      shape.face([
        [-w, y, z],
        [w, y, z],
        [w, v, q],
        [-w, v, q],
      ]);
      for (const s of [-1, 1])
        shape.facing(
          [
            [s * w, y, z],
            [s * w, y, -0.1],
            [s * w, v, -0.1],
            [s * w, v, q],
          ],
          [s, 0, 0],
        );
    }
    // Over the last floor the rib goes on as a slim blade to the coping.
    box(yard.on(place, fin), 0, upper, 0.45, 0.22, top - upper - 0.5, 0.5);
  }
}

/** Panels of the club's wall with dark joints, a perforated screen in every third bay. */
function topStorey(yard: Yard, side: Side, list: readonly Place[], upper: number): void {
  const { home, lean } = yard;
  const { back, top } = side;
  const [y0, y1] = [upper + 0.35, top - 0.75];
  band(yard, side, DARK, [back, top - 0.5], [back, upper]);
  list.forEach((place, i) => {
    const h = place.width / 2 - 0.45;
    if (i % 3 === 1 && !lean) {
      const blades = yard.on(place, steel(home.accent));
      for (let x = -h + 0.2; x < h; x += 0.62) box(blades, x, y0, 0.12, 0.12, y1 - y0, 0.24);
      panel(yard.on(place, PANE), -h, h, y0 + 0.5, y1 - 0.5, 0.03);
      return;
    }
    const wall = yard.on(place, wash(home.wall, home, 0.08));
    const each = lean ? 2 * h : (2 * h) / 3;
    for (let x = -h; x < h - 0.1; x += each) panel(wall, x + 0.05, x + each - 0.05, y0, y1, 0.14);
  });
  band(
    yard,
    side,
    glow(home.accent, home.night),
    [back + 0.3, upper + 0.24],
    [back + 0.3, upper + 0.04],
  );
}
