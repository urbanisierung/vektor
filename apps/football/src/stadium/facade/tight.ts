/** An old ground of brick: pilasters, windows in rows, stone bands, a corbelled cornice, painted sheet above, fire stairs behind. */
import { arch, type V3 } from "@vektor/shell/shape";
import { concrete, glow, lamps, line, sheet, steel, type Stuff } from "../kit";
import {
  band,
  BASE,
  bays,
  BLACK,
  box,
  groundFloor,
  ledge,
  level,
  LIT,
  PANE,
  GLASS,
  panel,
  type Place,
  placeAt,
  type Side,
  wash,
  WHITE,
  type Yard,
  SOOT,
} from "./yard";

const STONE = concrete([0.62, 0.57, 0.47]);

export function tight(yard: Yard, sides: readonly Side[]): void {
  sides.forEach((side, i) => {
    long(yard, side, i % 2 === 0);
    ends(yard, side);
  });
}

/** Arched windows or square ones of steel, by the colour of the club's brick. */
const arched = (yard: Yard): boolean => (yard.home.wall.baseColor[1] ?? 0) > 0.27;

function window(
  yard: Yard,
  place: Place,
  x: number,
  y: number,
  w: number,
  h: number,
  lit: boolean,
): void {
  const { lean, home } = yard;
  const round = arched(yard);
  const glass = yard.on(place, lit ? PANE : GLASS);
  const stone = yard.on(place, STONE);
  if (round) {
    const shape = arch(x, y, w, y + h - w / 2, y + h, lean ? 2 : 4);
    glass.face(shape.map(([a, b]): V3 => [a, b, 0.05]));
    if (!lean)
      yard.on(place, STONE).bars(
        arch(x, y, w + 0.22, y + h - w / 2, y + h + 0.11, 3)
          .slice(1, -1)
          .map(([a, b]): V3 => [a, b, 0.08]),
        0.16,
        0.2,
      );
  } else {
    panel(glass, x - w / 2, x + w / 2, y, y + h, 0.05);
    panel(stone, x - w / 2 - 0.15, x + w / 2 + 0.15, y + h, y + h + 0.3, 0.09);
  }
  box(stone, x, y - 0.14, 0.11, w + 0.3, 0.14, 0.22);
  if (lean) return;
  const bars = yard.on(place, line(home.steel));
  for (const k of round ? [0] : [-0.25, 0, 0.25])
    bars.line(
      [
        [x + k * w, y, 0.08],
        [x + k * w, y + h - (round ? 0.05 : 0), 0.08],
      ],
      0.028,
    );
  for (const k of [0.33, 0.66])
    bars.line(
      [
        [x - w / 2, y + h * k, 0.08],
        [x + w / 2, y + h * k, 0.08],
      ],
      0.022,
      0.6,
    );
}

/** A long side of one stand; `main` sides get gables. */
function long(yard: Yard, side: Side, main: boolean): void {
  const { home, lean } = yard;
  const { front, back, top } = side;
  const list = bays(side, lean ? 10.5 : 6.8);
  const upper = BASE + Math.max(1, Math.round((top * 0.74 - BASE) / 4.4)) * 4.4;
  const floors = Math.round((upper - BASE) / 4.4);
  const paintwork = sheet(home.steel);
  const brickwork = home.wall;

  groundFloor(
    yard,
    side,
    brickwork,
    BASE,
    list.flatMap((place, i) => (i % 3 === 1 ? [{ place, wide: 2.8 }] : [])),
  );
  band(yard, side, brickwork, [back, upper], [back, BASE]);
  ledge(yard, side, STONE, back, 0.32, BASE - 0.1, 0.35);
  for (let k = 1; k < floors; k++) ledge(yard, side, STONE, back, 0.18, BASE + k * 4.4 - 0.1, 0.2);
  // Painted sheet above, its own cornice under it.
  band(
    yard,
    side,
    wash(paintwork, home, 0.1),
    [back + 0.15, top - 0.5],
    [back + 0.15, upper + 0.6],
  );
  band(yard, side, paintwork, [back, upper + 0.6], [back + 0.15, upper + 0.6]);
  ledge(yard, side, STONE, back, 0.55, upper + 0.2, 0.4);
  ledge(yard, side, brickwork, back, 0.3, upper - 0.25, 0.45);

  list.forEach((place, i) => {
    const h = place.width / 2;
    const pier = yard.on(place, wash(brickwork, home, 0.12));
    box(pier, -h, 0, 0.2, 0.62, upper - 0.2, 0.4);
    const trim = yard.on(place, STONE);
    box(trim, -h, 0, 0.25, 0.78, 0.7, 0.5);
    if (!lean) box(trim, -h, upper - 0.75, 0.25, 0.76, 0.2, 0.5);
    for (let k = 0; k < floors; k++) {
      const y = BASE + k * 4.4 + 0.95;
      const lit = (i * 7 + k * 3) % 5 === 0;
      const w = Math.min(arched(yard) ? 1.7 : 3.2, place.width - 1.8);
      if (arched(yard) && !lean) {
        window(yard, place, -w * 0.62, y, w * 0.85, 2.6, lit);
        window(yard, place, w * 0.62, y, w * 0.85, 2.6, lit && k % 2 === 0);
      } else window(yard, place, 0, y, w, 2.5, lit);
    }
    // Small windows in the sheet, ribs between.
    if (top - upper > 3 && !lean) {
      const y = upper + 1.4;
      panel(yard.on(place, (i + 2) % 4 === 0 ? PANE : GLASS), -h + 0.8, h - 0.8, y, y + 1, 0.18);
      const ribs = yard.on(place, steel(home.accent));
      box(ribs, -h, upper + 0.6, 0.2, 0.18, top - upper - 1.1, 0.12);
      for (let x = -h + 1.6; x < h - 1; x += 1) box(ribs, x, y, 0.21, 0.07, 1, 0.04);
    }
    if (lean) return;
    const corbels = yard.on(place, STONE);
    for (let x = -h + 0.9; x < h - 0.5; x += 1.1) {
      panel(corbels, x - 0.16, x + 0.16, upper - 0.55, upper - 0.25, 0.46);
      level(corbels, x - 0.16, x + 0.16, upper - 0.55, 0, 0.46, false);
    }
    if (i % 4 === 2) drain(yard, place, -h + 0.55, upper);
    if (i % 3 !== 1) hatch(yard, place);
    if (i % 3 === 1) entrance(yard, place);
    else if (i % 3 === 0) lamp(yard, place, 3.7);
  });
  box(yard.on(placeAt(front, front.length - 0.05, back), brickwork), 0, 0, 0.2, 0.62, upper, 0.4);
  if (main) {
    const k = Math.floor(list.length / 2);
    for (const i of [1, k, list.length - 2]) gable(yard, list[i]!, top, i === k ? 2.6 : 1.8);
  } else for (const i of [1, list.length - 2]) fireStairs(yard, list[i]!, floors);
}

/** A barred window of the ground floor, a poster case beside it. */
function hatch(yard: Yard, place: Place): void {
  panel(yard.on(place, STONE), -1.45, 0.45, 2.85, 3.1, 0.07);
  panel(yard.on(place, PANE), -1.3, 0.3, 1.35, 2.85, 0.03);
  box(yard.on(place, STONE), -0.5, 1.2, 0.09, 1.9, 0.15, 0.18);
  const bars = yard.on(place, line(SOOT));
  for (let x = -1.1; x < 0.3; x += 0.28)
    bars.line(
      [
        [x, 1.35, 0.09],
        [x, 2.85, 0.09],
      ],
      0.022,
      0.28,
    );
  box(yard.on(place, BLACK), 1.35, 1.15, 0.05, 1.05, 1.5, 0.08);
  panel(yard.on(place, glow(yard.home.seats[0], [0.5, 0.45, 0.35])), 0.93, 1.77, 1.25, 2.55, 0.1);
}

function drain(yard: Yard, place: Place, x: number, to: number): void {
  const pipe = yard.on(place, line(yard.home.steel));
  pipe.line(
    [
      [x, to, 0.55],
      [x, to - 0.8, 0.2],
      [x, 0.45, 0.2],
      [x, 0.15, 0.55],
    ],
    0.09,
    0,
    5,
  );
  for (let y = 2; y < to; y += 3)
    pipe.line(
      [
        [x - 0.16, y, 0.2],
        [x + 0.16, y, 0.2],
      ],
      0.04,
      3,
    );
  const head = yard.on(place, BLACK);
  box(head, x, to, 0.55, 0.36, 0.36, 0.3);
}

/** A small canopy over the turnstile door, in the club's colour. */
function entrance(yard: Yard, place: Place): void {
  const { home } = yard;
  const top = yard.on(place, sheet(home.accent));
  top.face([
    [-1.9, 3.75, 1.35],
    [1.9, 3.75, 1.35],
    [1.9, 4.3, 0.1],
    [-1.9, 4.3, 0.1],
  ]);
  const under = yard.on(place, BLACK);
  under.face([
    [1.9, 3.73, 1.35],
    [-1.9, 3.73, 1.35],
    [-1.9, 4.28, 0.1],
    [1.9, 4.28, 0.1],
  ]);
  const stays = yard.on(place, line(home.steel));
  for (const x of [-1.8, 1.8])
    stays.line(
      [
        [x, 2.9, 0.1],
        [x, 3.73, 1.3],
      ],
      0.045,
    );
  panel(yard.on(place, LIT), -0.3, 0.3, 3.45, 3.55, 0.36);
}

function lamp(yard: Yard, place: Place, y: number): void {
  yard.on(place, line(yard.home.steel)).line(
    [
      [0, y - 0.3, 0.05],
      [0, y + 0.2, 0.45],
      [0, y + 0.05, 0.75],
    ],
    0.035,
  );
  yard.on(place, glow([0.5, 0.45, 0.35], [6, 4, 1.8])).lathe(
    [0, y - 0.25, 0.75],
    [
      [0, 0.1],
      [0.22, 0.19],
      [0.3, 0.03],
    ],
    6,
  );
  if (!yard.lean) yard.on(place, lamps([8, 5.5, 2.5])).lamp([0, y - 0.22, 0.75], 0.07);
}

/** A gable of brick over the coping, with a round window and a stone coping. */
function gable(yard: Yard, place: Place, top: number, rise: number): void {
  const w = place.width / 2 + 1.6;
  const foot = top - 2.6;
  const corners: V3[] = [
    [-w, foot, 0.42],
    [w, foot, 0.42],
    [w, top, 0.42],
    [0, top + rise, 0.42],
    [-w, top, 0.42],
  ];
  const wall = yard.on(place, wash(yard.home.wall, yard.home, 0.18));
  wall.face(corners);
  wall.face(corners.toReversed().map(([x, y]): V3 => [x, y, 0.1]));
  yard
    .on(place, STONE)
    .bars(
      [corners[0]!, corners[4]!, corners[3]!, corners[2]!, corners[1]!, corners[0]!],
      0.22,
      0.3,
    );
  const round = (r: number, z: number): V3[] =>
    Array.from({ length: 10 }, (_, i): V3 => {
      const a = (i / 10) * Math.PI * 2;
      return [Math.cos(a) * r, top - 0.45 + Math.sin(a) * r, z];
    });
  yard.on(place, WHITE).face(round(1.05, 0.46));
  yard.on(place, PANE).face(round(0.85, 0.49));
  const hands = yard.on(place, BLACK);
  hands.bar([0, top - 0.45, 0.52], [0, top + 0.25, 0.52], 0.07, 0.03);
  hands.bar([0, top - 0.45, 0.52], [0.45, top - 0.45, 0.52], 0.09, 0.03);
}

/** A stair of steel that switches back, a landing at every floor. */
function fireStairs(yard: Yard, place: Place, floors: number): void {
  const iron = yard.on(place, steel([0.05, 0.055, 0.06]));
  const rails = yard.on(place, line(SOOT));
  const [w, z] = [2.1, 1.05];
  for (let k = 0; k < floors; k++) {
    const y = BASE + k * 4.4;
    const way = k % 2 === 0 ? 1 : -1;
    box(iron, w * way, y, z, 1.4, 0.1, 1.4);
    iron.bar([-w * way, y - 4.4, z], [w * way, y, z], 1, 0.12);
    rails.line(
      [
        [-w * way, y - 3.3, z + 0.55],
        [w * way, y + 1.1, z + 0.55],
      ],
      0.035,
    );
    rails.line(
      [
        [(w + 0.7) * way, y, z + 0.65],
        [(w + 0.7) * way, y + 1.1, z + 0.65],
        [(w - 0.7) * way, y + 1.1, z + 0.65],
        [(w - 0.7) * way, y, z + 0.65],
      ],
      0.03,
    );
    if (yard.lean) continue;
    for (let i = 1; i < 8; i++) {
      const [x, h] = [-w * way + (2 * w * way * i) / 8, y - 4.4 + (4.4 * i) / 8];
      rails.line(
        [
          [x, h, z + 0.55],
          [x, h + 1.1, z + 0.55],
        ],
        0.02,
        0.6,
      );
    }
  }
  for (const x of [-w - 0.7, w + 0.7])
    iron.bar([x, 0, z + 0.65], [x, BASE + (floors - 1) * 4.4, z + 0.65], 0.14);
}

/** The open ends of a stand, over the rows' profile: pilasters, windows and a stone coping that steps up with the rake. */
function ends(yard: Yard, side: Side): void {
  const { front, back, stand } = side;
  for (const [s, turn] of [
    [0, 1],
    [front.length, -1],
  ] as const) {
    const a = placeAt(front, s, 0).at;
    const b = placeAt(front, s, back).at;
    // x runs from the back of the stand towards the pitch or the other way, z out of the end wall.
    const along: V3 = [(b[0] - a[0]) / back, 0, (b[2] - a[2]) / back];
    const out = turn > 0 ? Math.atan2(along[2], -along[0]) : Math.atan2(-along[2], along[0]);
    const place: Place = { at: [a[0], 0, a[2]], yaw: out, s, width: 0 };
    // Which way the depth runs in the place's own x.
    const way = Math.sign(Math.cos(out) * along[0] - Math.sin(out) * along[2]);
    const height = (d: number): number => {
      const tier = stand.tiers.findLast((t) => t.d <= d) ?? stand.tiers[0]!;
      return tier.y[Math.max(0, Math.min(tier.y.length - 1, Math.floor((d - tier.d) / 0.8)))]! + 1;
    };
    // The strip between the last row and the outer wall.
    const cast = yard.on(place, yard.home.wall);
    panel(
      cast,
      Math.min(way * (back - 0.45), way * back),
      Math.max(way * (back - 0.45), way * back),
      0,
      side.top,
      0,
    );
    for (let d = 8; d < back - 1; d += 7.2) {
      const high = height(d - 0.3);
      const pier: Stuff = wash(yard.home.wall, yard.home, 0.1);
      box(yard.on(place, pier), way * d, 0, 0.18, 0.6, high - 0.4, 0.36);
      box(yard.on(place, STONE), way * d, high - 0.4, 0.2, 0.8, 0.25, 0.44);
      const rows = d + 5 < back ? Math.ceil((height(d + 0.5) - BASE - 3.6) / 4.4) : 0;
      for (let k = 0; k < rows; k++)
        window(
          yard,
          place,
          way * (d + 3.6),
          BASE + k * 4.4 + 0.95,
          1.7,
          2.4,
          (k + Math.floor(d)) % 4 === 0,
        );
    }
    ledgeOn(yard, place, way, back);
  }
}
function ledgeOn(yard: Yard, place: Place, way: number, back: number): void {
  const [x0, x1] = [Math.min(way * 7, way * back), Math.max(way * 7, way * back)];
  const stone = yard.on(place, STONE);
  box(stone, (x0 + x1) / 2, BASE - 0.1, 0.16, x1 - x0, 0.32, 0.32);
  const iron = yard.on(place, glow([0.3, 0.3, 0.32], [0.6, 0.5, 0.35]));
  panel(iron, way * (back - 6) - 0.9, way * (back - 6) + 0.9, 0.1, 2.6, 0.04);
  box(yard.on(place, steel(yard.home.accent)), way * (back - 6), 2.65, 0.14, 2.2, 0.2, 0.28);
}
