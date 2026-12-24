/** A skin of glass set back behind slim white fins or a net of steel, the floors seen through it, halls two storeys high at the entrances. */
import { rect, type V3 } from "@vektor/shell/shape";
import { CANOPY_MASTS } from "../ground";
import { curtain, glow, line, paint, steel, type Stuff } from "../kit";
import { lengths, point } from "../stands";
import {
  band,
  BASE,
  BLACK,
  bays,
  box,
  CAST,
  CLEAR,
  groundFloor,
  ledge,
  level,
  LIT,
  METAL,
  PANE,
  panel,
  type Place,
  placeAt,
  type Side,
  wash,
  WHITE,
  type Yard,
  IRON,
} from "./yard";

const HALL = 8.6;
const SET = 1.1;
const FLOOR = 4.1;

export function canopy(yard: Yard, sides: readonly Side[]): void {
  for (const side of sides) one(yard, side);
}

/** The glass wall with its storeys and panes. */
function glass(yard: Yard, side: Side, stuff: Stuff, d: number, from: number, to: number): void {
  const { front } = side;
  const all = lengths(front, 0, front.length, yard.lean);
  const [across, up] = stuff.windows!;
  const [w, h] = stuff.repeat!;
  const high = Math.max(1, Math.round((to - from) / (h / up))) / up;
  const shape = yard.of(stuff);
  let u = 0;
  for (let i = 1; i < all.length; i++) {
    const [a, b] = [point(front, all[i]!, d, from), point(front, all[i - 1]!, d, from)];
    const wide =
      Math.max(1, Math.round((Math.hypot(b[0] - a[0], b[2] - a[2]) / w) * across)) / across;
    shape.face(
      [a, b, [b[0], to, b[2]], [a[0], to, a[2]]],
      [
        [u, high],
        [u + wide, high],
        [u + wide, 0],
        [u, 0],
      ],
    );
    u += wide;
  }
}

function one(yard: Yard, side: Side): void {
  const { home, lean } = yard;
  const { back, top, front } = side;
  const skin = curtain(home.wall.baseColor);
  const net = (home.wall.baseColor[0] ?? 1) < 0.75;
  const list = bays(side, lean ? 14 : 7);
  const d = back - SET;
  groundFloor(
    yard,
    side,
    CAST,
    BASE,
    list.flatMap((place, i) => (i % 3 === 1 ? [{ place, wide: 4.4 }] : [])),
  );
  ledge(yard, side, WHITE, back, 0.5, BASE - 0.4, 0.4);
  glass(yard, side, skin, d, BASE, top - 0.5);
  band(yard, side, CAST, [d, BASE], [back, BASE]);
  band(yard, side, CAST, [back, top - 0.5], [d, top - 0.5]);
  const floors = Math.floor((top - BASE - 2) / FLOOR);
  for (let k = 1; k <= floors; k++) {
    const y = BASE + k * FLOOR;
    ledge(yard, side, WHITE, d, 0.55, y - 0.28, 0.28);
    // The light of the floor behind, on the ceiling.
    band(
      yard,
      side,
      glow([0.3, 0.3, 0.3], [0.9, 0.8, 0.6]),
      [d + 0.35, y - 0.285],
      [d + 0.05, y - 0.285],
    );
    const inner = yard.of(line(IRON));
    inner.line(
      lengths(front, 0, front.length, lean).map((s) => point(front, s, d + 0.5, y + 1.05)),
      0.03,
    );
  }
  if (net) rhombs(yard, side, top);
  else fins(yard, side, top);
  // A crown of the club's colour that shines at night.
  ledge(yard, side, steel(home.accent), back, 0.6, top - 1.1, 0.35);
  band(
    yard,
    side,
    glow(home.accent, home.night),
    [back + 0.62, top - 0.85],
    [back + 0.62, top - 1],
  );
  // Halls between the masts, which stand at i / 36.
  const n = Math.round(CANOPY_MASTS / (lean ? 6 : 4));
  for (let i = 0; i < n; i++) {
    const k = Math.floor((i * CANOPY_MASTS) / n);
    hall(yard, placeAt(front, ((k + 0.5) / CANOPY_MASTS) * front.length, back));
  }
}

function fins(yard: Yard, side: Side, top: number): void {
  const { front, back } = side;
  const white = wash(steel([0.8, 0.81, 0.8]), yard.home, 0.1);
  const list = bays(side, yard.lean ? 7 : 2.5);
  for (const bay of list) {
    const place = placeAt(front, bay.s, back);
    const shape = yard.on(place, white);
    const foot = BASE - 0.1;
    const mid = (foot + top) / 2;
    const z = 0.75;
    // Slim, a little fuller in the middle.
    for (const [y, v, a, b] of [
      [foot, mid, 0.25, z],
      [mid, top - 0.3, z, 0.25],
    ] as const) {
      for (const s of [-1, 1])
        shape.facing(
          [
            [s * 0.07, y, -0.5],
            [s * 0.07, y, a],
            [s * 0.07, v, b],
            [s * 0.07, v, -0.5],
          ],
          [s, 0, 0],
        );
      shape.face([
        [-0.07, y, a],
        [0.07, y, a],
        [0.07, v, b],
        [-0.07, v, b],
      ]);
    }
  }
}

/** A net of rhombs in steel, from the floor of the halls to the crown. */
function rhombs(yard: Yard, side: Side, top: number): void {
  const { front, back } = side;
  const n = yard.lean ? 60 : 130;
  const rows = 4;
  const [from, to] = [BASE, top - 1.1];
  const shape = yard.of(wash(paint([0.75, 0.76, 0.76], 0.35, 0.5), yard.home, 0.12));
  for (let r = 0; r < rows; r++) {
    const [y, v] = [from + ((to - from) * r) / rows, from + ((to - from) * (r + 1)) / rows];
    for (let i = 0; i < n; i++) {
      const odd = r % 2;
      const s = ((i + odd * 0.5) / n) * front.length;
      for (const way of [-0.5, 0.5])
        shape.bar(
          point(front, s, back + 0.1, y),
          point(front, s + (way * front.length) / n, back + 0.1, v),
          0.16,
          0.16,
        );
    }
  }
}

/** A portal two storeys high with revolving doors, and a canopy of cloth on two masts before it. */
function hall(yard: Yard, place: Place): void {
  const { home, lean } = yard;
  const w = 5.5;
  const frame = yard.on(place, wash(WHITE, home, 0.25));
  for (const x of [-w, w]) box(frame, x, 0, 0.55, 0.7, HALL, 2.3);
  box(frame, 0, HALL, 0.55, w * 2 + 0.7, 0.8, 2.3);
  // Lit inside: ceiling, floors of a stair, the glass before it.
  panel(yard.on(place, LIT), -w, w, 3.6, HALL - 0.3, 0.14);
  panel(yard.on(place, paint([0.05, 0.05, 0.055], 0.3)), -w, w, 0, 3.6, 0.14);
  const inside = yard.on(place, BLACK);
  box(inside, 0, 5.9, 0.35, w * 2 - 0.7, 0.2, 0.3);
  inside.bar([-w + 0.6, 3.6, 0.3], [-0.6, 6, 0.3], 0.3, 0.25);
  const mullions = yard.on(place, METAL);
  for (let x = -w + 1.1; x < w; x += 1.1) box(mullions, x, 3.6, 0.45, 0.07, HALL - 3.6, 0.1);
  box(mullions, 0, 3.55, 0.6, w * 2 - 0.7, 0.18, 0.4);
  // Revolving doors: a drum of glass with its four wings.
  for (const x of lean ? [0] : [-2.7, 0, 2.7]) {
    const drum = yard.on(place, CLEAR);
    drum.lathe(
      [x, 0, 1],
      [
        [0.05, 1.05],
        [2.75, 1.05],
      ],
      10,
      [-0.2, Math.PI + 0.2],
    );
    const cap = yard.on(place, METAL);
    cap.walls(rect(x, 1, 2.3, 1.6), { from: 2.75, to: 3.1, bottom: true });
    const wings = yard.on(place, PANE);
    for (const a of [0.5, 0.5 + Math.PI / 2]) {
      const [c, s] = [Math.cos(a), Math.sin(a)];
      cap.bar([x - c, 2.6, 1 - s], [x + c, 2.6, 1 + s], 0.06);
      cap.bar([x - c, 0.2, 1 - s], [x + c, 0.2, 1 + s], 0.06);
      wings.bar([x, 1.3, 1], [x, 1.45, 1], 0.1);
    }
    box(cap, x, 0, 1, 0.08, 2.75, 0.08);
  }
  // The canopy: a saddle of cloth between its corners.
  const cloth: Stuff = {
    baseColor: home.roof,
    roughness: 0.6,
    lit: true,
    atNight: true,
    emissive: [0.5, 0.52, 0.55],
  };
  const n = lean ? 3 : 7;
  const sheetOf = (up: number): V3[][] =>
    Array.from({ length: n }, (_row, r) =>
      Array.from({ length: n }, (_column, i): V3 => {
        const [u, v] = [(i / (n - 1)) * 2 - 1, r / (n - 1)];
        const y = 5.4 - 0.9 * v + 1.3 * u * u * v - 0.7 * (1 - u * u) * Math.sin(v * Math.PI) + up;
        return [u * (w - 0.6 + v * 0.8), y, 1.7 + v * (3.4 - 0.9 * (1 - u * u))];
      }),
    );
  yard.on(place, cloth).grid(sheetOf(0.02).toReversed());
  yard.on(place, cloth).grid(sheetOf(0));
  const poles = yard.on(place, steel([0.8, 0.81, 0.8]));
  const cables = yard.on(place, line(IRON));
  for (const s of [-1, 1]) {
    poles.bar([s * (w + 0.3), 0, 4.9], [s * (w + 0.6), 7.4, 5.4], 0.2);
    cables.line(
      [
        [s * (w + 0.6), 7.4, 5.4],
        [s * (w + 0.2), 5.8, 5.1],
      ],
      0.04,
    );
    cables.line(
      [
        [s * (w + 0.6), 7.4, 5.4],
        [s * w, HALL, 1.7],
      ],
      0.035,
    );
  }
  level(
    yard.on(place, glow([0.6, 0.6, 0.6], [2.5, 2.3, 2])),
    -w + 0.4,
    w - 0.4,
    HALL - 0.01,
    0.6,
    1.4,
    false,
  );
  panel(yard.on(place, glow(home.accent, home.night)), -2.2, 2.2, HALL + 0.15, HALL + 0.65, 1.72);
}
