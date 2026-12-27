/** Who crosses at red: a black cab, a white van, a red bus with two decks. As large as `VEHICLES_HALF`, only the bus is higher. No marks, no names. */
import { VEHICLES_HALF } from "@vektor/greenwave-wasm";
import { type Look, hull, lamps, look, panes, type Vehicles, wheels } from "../../cars/traffic";

type P2 = readonly [number, number];
/** A pane across the front or the back, between two points (z, y) of the side view. */
function screen(l: Look, a: P2, b: P2, low: number, high: number): void {
  const out = Math.sign(a[0]);
  l.glass.face(
    [
      [-low, a[1], a[0] + out * 0.012],
      [low, a[1], a[0] + out * 0.012],
      [high, b[1], b[0] + out * 0.012],
      [-high, b[1], b[0] + out * 0.012],
    ],
    [0, 0.5, out],
  );
}

function cab(): Look {
  const l = look();
  const [half, , long] = VEHICLES_HALF[0];
  // Tall and round, an upright grille, room for a hat.
  hull(
    l.paint,
    [
      [-long, 0.28],
      [-long, 0.86],
      [-long + 0.12, 0.98],
      [-1.12, 1.1],
      [-0.62, 1.68],
      [-0.3, 1.8],
      [1.2, 1.82],
      [1.75, 1.7],
      [2.1, 1.12],
      [long - 0.05, 1.02],
      [long, 0.8],
      [long, 0.28],
    ],
    half,
    1.05,
    0.2,
  );
  panes(
    l.glass,
    [
      [-0.92, 1.14],
      [-0.5, 1.64],
      [0.32, 1.66],
      [0.32, 1.14],
    ],
    half,
    1.05,
    0.2,
  );
  panes(
    l.glass,
    [
      [0.42, 1.14],
      [0.42, 1.66],
      [1.3, 1.66],
      [1.72, 1.18],
    ],
    half,
    1.05,
    0.2,
  );
  screen(l, [-1.08, 1.15], [-0.66, 1.64], 0.78, 0.7);
  screen(l, [2.08, 1.17], [1.8, 1.62], 0.74, 0.68);
  l.white.box([0, 0.7, -long - 0.02], [0.34, 0.17, 0.03], 0.02);
  for (let i = -3; i <= 3; i++) l.dark.box([i * 0.09, 0.7, -long - 0.05], [0.018, 0.14, 0.01]);
  l.dark.box([0, 0.36, -long - 0.03], [half - 0.08, 0.09, 0.06], 0.03);
  l.dark.box([0, 0.36, long + 0.03], [half - 0.08, 0.09, 0.06], 0.03);
  // The amber sign over the windscreen.
  l.sign.box([0, 1.88, -0.28], [0.32, 0.07, 0.07], 0.03);
  lamps(l, half, long, 0.72, 0.86);
  wheels(l, half, [-1.5, 1.42], 0.34);
  return l;
}
function van(): Look {
  const l = look();
  const [half, , long] = VEHICLES_HALF[1];
  hull(
    l.paint,
    [
      [-long, 0.35],
      [-long, 0.95],
      [-long + 0.75, 1.2],
      [-long + 1.35, 2.25],
      [-long + 1.8, 2.4],
      [long, 2.4],
      [long, 0.35],
    ],
    half,
    1.2,
    0.05,
  );
  panes(
    l.glass,
    [
      [-long + 0.95, 1.25],
      [-long + 1.42, 2.1],
      [-long + 2.2, 2.1],
      [-long + 2.2, 1.25],
    ],
    half,
    1.2,
    0.05,
  );
  screen(l, [-long + 0.77, 1.27], [-long + 1.3, 2.2], 0.88, 0.84);
  for (const z of [-long, long])
    l.dark.box([0, 0.42, z + Math.sign(z) * 0.02], [half - 0.1, 0.12, 0.05], 0.03);
  lamps(l, half, long, 0.8, 1.1);
  wheels(l, half, [-1.85, 1.75], 0.37);
  return l;
}
/** The roof of the bus. */
const TOP = 4.35;
function bus(): Look {
  const l = look();
  const [half, , long] = VEHICLES_HALF[2];
  hull(
    l.paint,
    [
      [-long, 0.34],
      [-long, 1.0],
      [-long + 0.06, 2.4],
      [-long + 0.2, 3.7],
      [-long + 0.55, TOP - 0.06],
      [-long + 0.9, TOP],
      [long - 0.5, TOP],
      [long - 0.1, TOP - 0.2],
      [long, 3.6],
      [long, 0.34],
    ],
    half,
    TOP - 0.35,
    0.4,
  );
  // Two rows of lit windows, pillars between them; the doors are on the left.
  for (const side of [-1, 1])
    for (const [low, high] of [
      [1.3, 2.12],
      [2.95, 3.72],
    ] as const)
      for (let i = 0; i < 8; i++) {
        const z = -long + 0.35 + i * 1.46;
        const door = side < 0 && low < 2 && (i === 0 || i === 4);
        l.sign.face(
          [
            [side * (half + 0.006), door ? 0.5 : low, z],
            [side * (half + 0.006), high, z],
            [side * (half + 0.006), high, z + 1.34],
            [side * (half + 0.006), door ? 0.5 : low, z + 1.34],
          ],
          [side, 0, 0],
        );
      }
  screen(l, [-long + 0.02, 1.25], [-long + 0.055, 2.3], half - 0.1, half - 0.12);
  screen(l, [-long + 0.12, 2.95], [-long + 0.2, 3.68], half - 0.08, half - 0.12);
  screen(l, [long, 2.95], [long, 3.55], half - 0.16, half - 0.18);
  // Where it goes: a lit field without words.
  l.dark.box([0, 2.62, -long + 0.06], [half - 0.16, 0.22, 0.03], 0.01);
  for (let i = 0; i < 9; i++)
    if (i !== 2 && i !== 6)
      l.sign.box([-0.72 + i * 0.18, 2.62, -long + 0.025], [0.06, 0.1, 0.008], 0.004);
  l.dark.box([0, 0.4, 0], [half - 0.04, 0.14, long - 0.05], 0.03);
  l.white.box([0, 2.62, 0.2], [half + 0.008, 0.025, long - 0.35]);
  lamps(l, half, long, 0.78, 1.1);
  wheels(l, half, [-3.6, 2.9], 0.5);
  return l;
}

export const traffic = (): Vehicles => ({
  looks: [cab(), van(), bus()],
  paints: [
    [0.008, 0.008, 0.01],
    [0.6, 0.6, 0.58],
    [0.42, 0.012, 0.012],
  ],
});
