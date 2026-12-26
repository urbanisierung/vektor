/** What all four outsides share: places along the back of a stand, flat parts in them, the ground floor and its gates. */
import type { Rgb } from "@vektor/engine";
import { rect, type Shape, type V3 } from "@vektor/shell/shape";
import { type Front, spot, stretch } from "../front";
import { crown, type Ground, type Stand } from "../ground";
import type { Home } from "../homes";
import { concrete, floodlit, glow, type Kit, line, paint, steel, type Stuff } from "../kit";
import { along, lengths, strip } from "../stands";

export const BASE = 4.6;
export const CAST = concrete([0.4, 0.39, 0.37]);
export const DARK = paint([0.03, 0.032, 0.035], 0.7);
export const IRON: Rgb = [0.5, 0.52, 0.55];
export const SOOT: Rgb = [0.04, 0.042, 0.048];
export const BLACK = paint([0.012, 0.012, 0.014], 0.5);
export const METAL = paint([0.45, 0.46, 0.48], 0.4, 0.8);
export const WHITE = paint([0.72, 0.72, 0.7], 0.5);
/** A lit room or ceiling, and a lit window that only glimmers by day. */
export const LIT = glow([0.5, 0.46, 0.4], [1.3, 1, 0.62]);
export const PANE = glow([0.05, 0.065, 0.08], [1.1, 0.78, 0.4]);
export const GLASS = paint([0.035, 0.05, 0.07], 0.08, 0.3);
export const CLEAR: Stuff = { baseColor: [0.55, 0.65, 0.72], roughness: 0.08, opacity: 0.24 };

export const times = (colour: Rgb, by: number): Rgb => [
  colour[0] * by,
  colour[1] * by,
  colour[2] * by,
];
/** Washed from below in the club's light at night. */
export const wash = (stuff: Stuff, home: Home, by = 0.3): Stuff =>
  floodlit(stuff, times(home.night, by));

/** A place on the back of a stand: x runs along it, y up, z out into the open. */
export interface Place {
  at: V3;
  yaw: number;
  /** Along the front, and the metres of the bay it stands for. */
  s: number;
  width: number;
}

const P = { x: 0, z: 0, nx: 0, nz: 0 };
export function placeAt(front: Front, s: number, d: number, width = 0): Place {
  spot(front, s, d, P);
  return { at: [P.x, 0, P.z], yaw: Math.atan2(P.nx, P.nz), s, width };
}

export class Yard {
  private readonly used = new Set<Shape>();
  constructor(
    readonly kit: Kit,
    readonly ground: Ground,
    readonly home: Home,
  ) {}
  get lean(): boolean {
    return this.kit.lean;
  }
  /** In world coordinates. */
  of(stuff: Stuff): Shape {
    const shape = this.kit.of(stuff);
    this.used.add(shape);
    return shape.place();
  }
  /** In the coordinates of a place. */
  on(place: Place, stuff: Stuff): Shape {
    return this.of(stuff).place(place.at, place.yaw);
  }
  /** Leaves every shape unturned for who builds after. */
  done(): void {
    for (const shape of this.used) shape.place();
  }
}

/** One side of the stands as the outside sees it. */
export interface Side {
  stand: Stand;
  front: Front;
  /** Depth of the outer wall, its top. */
  back: number;
  top: number;
}
export function sideOfStand(stand: Stand): Side {
  const { d, y } = crown(stand);
  return { stand, front: stand.front, back: d + 0.4, top: y + 1.6 };
}

/** Bays along the back, `wide` metres each or so: their middles, and the width of each. */
export function bays({ front, back }: Side, wide: number, count?: number): Place[] {
  const total = stretch(front, 0, front.length, back);
  const n = count ?? Math.max(2, Math.round(total / wide));
  return Array.from({ length: n }, (_, i) => {
    const s = ((i + 0.5) / n) * front.length;
    const width = stretch(front, (i / n) * front.length, ((i + 1) / n) * front.length, back);
    return placeAt(front, s, back, width);
  });
}

/** A strip all along a side. */
export function band(
  yard: Yard,
  side: Side,
  stuff: Stuff,
  from: readonly [number, number],
  to: readonly [number, number],
): void {
  const all = lengths(side.front, 0, side.front.length, yard.lean);
  strip(yard.of(stuff), side.front, all, from, to);
}
/** A ledge: its face, top and underside, from the wall at depth `d` out to `d + out`. */
export function ledge(
  yard: Yard,
  side: Side,
  stuff: Stuff,
  d: number,
  out: number,
  y: number,
  high: number,
): void {
  band(yard, side, stuff, [d + out, y + high], [d + out, y]);
  band(yard, side, stuff, [d, y + high], [d + out, y + high]);
  band(yard, side, stuff, [d + out, y], [d, y]);
}

/** A rectangle facing out of the wall. */
export function panel(
  shape: Shape,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z: number,
): void {
  shape.face([
    [x0, y0, z],
    [x1, y0, z],
    [x1, y1, z],
    [x0, y1, z],
  ]);
}
export function box(
  shape: Shape,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
): void {
  shape.walls(rect(x, z, w, d), { from: y, to: y + h });
}
/** A flat rectangle that faces up, or down. */
export function level(
  shape: Shape,
  x0: number,
  x1: number,
  y: number,
  z0: number,
  z1: number,
  up = true,
): void {
  const points: V3[] = [
    [x0, y, z1],
    [x1, y, z1],
    [x1, y, z0],
    [x0, y, z0],
  ];
  shape.face(up ? points : points.toReversed());
}
/** A wall that runs from the face inwards or outwards, seen towards +x or -x. */
export function cheek(
  shape: Shape,
  x: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  towards: 1 | -1,
): void {
  shape.facing(
    [
      [x, y0, z1],
      [x, y0, z0],
      [x, y1, z0],
      [x, y1, z1],
    ],
    [towards, 0, 0],
  );
}

/** A passage into the ground: frame, turnstiles with their bars, a lit strip under the ceiling and the plate with the number. */
export function gate(yard: Yard, place: Place, wide: number, high: number, colour: Rgb): void {
  const { home, lean } = yard;
  const h = wide / 2;
  const deep = -2.2;
  const frame = yard.on(place, steel(colour));
  for (const x of [-h - 0.12, h + 0.12]) box(frame, x, 0, 0.1, 0.24, high, 0.36);
  box(frame, 0, high, 0.12, wide + 0.6, 0.28, 0.42);
  const inside = yard.on(place, DARK);
  for (const s of [-1, 1] as const) cheek(inside, s * h, 0, high, deep, 0, -s as 1 | -1);
  panel(inside, -h, h, 0, high, deep);
  level(yard.on(place, CAST), -h, h, high, deep, 0, false);
  level(yard.on(place, LIT), -h * 0.8, h * 0.8, high - 0.01, -1.5, -0.9, false);
  panel(yard.on(place, PANE), -h * 0.7, h * 0.7, 0.05, high * 0.72, deep + 0.03);
  panel(yard.on(place, WHITE), -h, h, high * 0.76, high * 0.84, deep + 0.02);
  level(yard.on(place, CAST), -h, h, 0.012, deep, 0.6);
  // The plate with the gate's number would be painted here.
  const plate = yard.on(place, glow(home.accent, times(home.accent, 1.2)));
  panel(plate, -0.55, 0.55, high + 0.42, high + 0.92, 0.33);
  box(yard.on(place, WHITE), 0, high + 0.38, 0.27, 1.22, 0.58, 0.1);
  if (lean) {
    const bars = yard.on(place, METAL);
    for (let x = -h + 0.5; x < h; x += 1) box(bars, x, 0, -0.5, 0.12, 1.1, 0.5);
    return;
  }
  const steelwork = yard.on(place, METAL);
  const thin = yard.on(place, line(IRON));
  const lanes = Math.max(2, Math.floor(wide / 0.9));
  for (let i = 0; i <= lanes; i++) {
    const x = -h + (wide * i) / lanes;
    box(steelwork, x, 0, -0.55, 0.14, 1.05, 0.55);
    if (i === lanes) break;
    for (const y of [0.55, 0.85])
      thin.line(
        [
          [x + 0.07, y, -0.55],
          [x + wide / lanes - 0.2, y, -0.45],
        ],
        0.028,
      );
  }
  // A grid above, up to the lintel.
  for (let x = -h + 0.2; x < h; x += 0.3)
    thin.line(
      [
        [x, 2.35, -0.55],
        [x, high, -0.55],
      ],
      0.016,
      0.3,
    );
  thin.line(
    [
      [-h, 2.35, -0.55],
      [h, 2.35, -0.55],
    ],
    0.045,
  );
}

/**
 * The wall of the ground floor at `back`, with a gate or nothing in each place; plinth, kerb and drain before it. `high` is the top of the
 * floor, `openings` the gates' places and widths.
 */
export function groundFloor(
  yard: Yard,
  side: Side,
  wall: Stuff,
  high: number,
  openings: readonly { place: Place; wide: number; colour?: Rgb }[],
): void {
  const { front, back } = side;
  const clear = Math.min(3.4, high - 1);
  const span = (from: number, to: number): void => {
    if (to - from < 0.05) return;
    const list = lengths(front, from, to, yard.lean);
    // Asked for anew each time: a gate before may have turned the same stuff.
    const face = yard.of(wall);
    const plinth = yard.of(concrete([0.2, 0.195, 0.19]));
    strip(face, front, list, [back, clear], [back, 0]);
    strip(plinth, front, list, [back + 0.12, 0.55], [back + 0.12, 0]);
    strip(plinth, front, list, [back, 0.55], [back + 0.12, 0.55]);
  };
  let from = 0;
  for (const { place, wide, colour } of openings) {
    const half = along(front, place.s, back, wide / 2);
    span(from, place.s - half);
    from = place.s + half;
    gate(yard, place, wide, clear, colour ?? yard.home.accent);
  }
  span(from, front.length);
  band(yard, side, wall, [back, high], [back, clear]);
  // Kerb and the grating of the drain.
  band(yard, side, concrete([0.5, 0.49, 0.47]), [back + 5.9, 0.14], [back + 5.9, 0]);
  band(yard, side, concrete([0.5, 0.49, 0.47]), [back + 5.6, 0.14], [back + 5.9, 0.14]);
  band(yard, side, BLACK, [back + 5.25, 0.006], [back + 5.5, 0.006]);
}
