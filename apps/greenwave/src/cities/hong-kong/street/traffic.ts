/** Who crosses at red: the red cab with its silver roof, the cream light bus, a double-decker bus. As large as the sim's, without any marks. */
import { VEHICLES_HALF } from "@vektor/greenwave-wasm";
import type { V3 } from "@vektor/shell";
import { hull, type Look, look, lamps, panes, type Vehicles, wheels } from "../../../cars/traffic";

type P2 = readonly [number, number];
/** A pane across the car: from the lower edge to the upper one, each z and y. */
function across(l: Look, [az, ay]: P2, [bz, by]: P2, low: number, high: number): void {
  const out = Math.sign(az);
  const at = (x: number, y: number, z: number): V3 => [x, y + 0.006, z + out * 0.008];
  l.glass.face(
    [at(-low, ay, az), at(low, ay, az), at(high, by, bz), at(-high, by, bz)],
    [0, 0.5, out],
  );
}
/** A flat window on a side, a hair over the skin. */
function side(
  m: Look["sign"],
  x: number,
  from: number,
  to: number,
  low: number,
  high: number,
): void {
  const out = Math.sign(x);
  m.face(
    [
      [x, low, from],
      [x, high, from],
      [x, high, to],
      [x, low, to],
    ],
    [out, 0, 0],
  );
}

/** A boxy saloon of the nineties. */
function cab(): Look {
  const l = look();
  const [half, , long] = VEHICLES_HALF[0];
  hull(
    l.paint,
    [
      [-long, 0.3],
      [-long, 0.84],
      [-long + 0.08, 0.9],
      [-1.15, 0.98],
      [1.5, 1.0],
      [long - 0.04, 0.96],
      [long, 0.88],
      [long, 0.3],
    ],
    half,
    0.85,
    0.08,
  );
  hull(
    l.paint,
    [
      [-1.15, 0.97],
      [-0.72, 1.48],
      [1.12, 1.48],
      [1.5, 0.99],
    ],
    half - 0.06,
    0.97,
    0.24,
  );
  // The silver roof.
  l.white.box([0, 1.505, 0.2], [half - 0.17, 0.035, 0.95], 0.03);
  for (const [from, to] of [
    [
      [-0.98, 1.05],
      [-0.66, 1.43],
    ],
    [
      [0.2, 1.05],
      [0.2, 1.43],
    ],
  ] as const)
    panes(
      l.glass,
      [
        from,
        to,
        [to[0] + (from[0] < 0 ? 0.74 : 0.86), 1.43],
        [from[0] + (from[0] < 0 ? 1.1 : 1.12), 1.05],
      ],
      half - 0.06,
      0.97,
      0.24,
    );
  across(l, [-1.13, 1.02], [-0.75, 1.47], 0.78, 0.68);
  across(l, [1.48, 1.04], [1.15, 1.47], 0.76, 0.68);
  // Chrome: bumpers, grille, a strip along the doors.
  l.white.box([0, 0.42, -long - 0.02], [half - 0.04, 0.07, 0.05], 0.03);
  l.white.box([0, 0.42, long + 0.02], [half - 0.04, 0.07, 0.05], 0.03);
  l.white.box([0, 0.68, -long - 0.012], [0.38, 0.09, 0.012]);
  for (const x of [-1, 1]) l.white.box([x * (half + 0.004), 0.66, 0.1], [0.006, 0.018, 1.7]);
  // The lit sign on the roof, and the number plate.
  l.sign.box([0, 1.66, 0.05], [0.3, 0.085, 0.11], 0.03);
  l.dark.box([0, 1.56, 0.05], [0.24, 0.02, 0.07]);
  lamps(l, half, long, 0.7, 0.76);
  wheels(l, half, [-1.45, 1.45], 0.33);
  return l;
}
/** Sixteen seats: a cream box with a short sloping nose and a red rim round its roof. */
function lightBus(): Look {
  const l = look();
  const [half, , long] = VEHICLES_HALF[1];
  hull(
    l.paint,
    [
      [-long, 0.38],
      [-long, 1.15],
      [-long + 0.45, 2.25],
      [-long + 0.85, 2.46],
      [long - 0.25, 2.46],
      [long, 2.25],
      [long, 0.38],
    ],
    half,
    1.2,
    0.07,
  );
  for (const x of [-1, 1]) {
    for (let z = -long + 1.35, i = 0; i < 5; z += 0.86, i++)
      panes(
        l.glass,
        [
          [z, 1.28],
          [z, 2.02],
          [z + 0.76, 2.02],
          [z + 0.76, 1.28],
        ],
        half,
        1.2,
        0.07,
      );
    l.red.box([x * (half - 0.07), 2.34, 0.2], [0.012, 0.03, long - 0.75]);
    l.dark.box([x * (half + 0.004), 0.95, 0], [0.006, 0.025, long - 0.06]);
  }
  // The door, on the left as one sits.
  side(l.dark, -half - 0.006, -long + 0.55, -long + 1.25, 0.45, 1.24);
  across(l, [-long - 0.004, 1.22], [-long + 0.41, 2.18], half - 0.14, half - 0.24);
  l.glass.box([0, 1.7, long + 0.005], [half - 0.22, 0.34, 0.008]);
  l.red.box([0, 2.36, long - 0.1], [half - 0.3, 0.025, 0.012]);
  l.sign.box([0, 2.36, -long + 0.6], [0.45, 0.07, 0.04], 0.02);
  l.dark.box([0, 0.42, -long - 0.02], [half - 0.06, 0.1, 0.05], 0.03);
  l.dark.box([0, 0.42, long + 0.02], [half - 0.06, 0.1, 0.05], 0.03);
  lamps(l, half, long, 0.72, 0.9);
  wheels(l, half, [-1.95, 1.7], 0.36);
  return l;
}
/** Red, 4.4 m high: two rows of lit windows and a lit, blank board. */
function doubleDecker(): Look {
  const l = look();
  const [half, , long] = VEHICLES_HALF[2];
  l.paint.box([0, 2.34, 0], [half, 2.0, long], 0.18);
  // Silver roof, and a silver band between the decks.
  l.white.box([0, 4.355, 0], [half - 0.16, 0.035, long - 0.2], 0.03);
  for (const x of [-1, 1]) {
    l.white.box([x * (half + 0.004), 2.52, 0], [0.006, 0.09, long - 0.18]);
    const skin = x * (half + 0.008);
    const bar = x * (half + 0.014);
    for (let z = -long + 0.35, i = 0; i < 8; z += 1.45, i++) {
      side(l.sign, skin, z, z + 1.22, 3.14, 3.86);
      // The doors are on the left.
      const door = x < 0 && (i === 0 || i === 4);
      if (door) side(l.sign, skin, z + 0.1, z + 1.15, 0.5, 2.2);
      else if (i < 7) side(l.sign, skin, z, z + 1.22, 1.46, 2.2);
      // Frames, and those who ride.
      for (const [low, high] of [
        [1.46, 2.2],
        [3.14, 3.86],
      ] as const) {
        if (low < 3 && i === 7) continue;
        side(l.dark, bar, z + 0.59, z + 0.63, low, high);
        side(l.dark, bar, z, z + 1.22, high - 0.24, high - 0.2);
        if ((i + (low > 3 ? 1 : 0)) % 3 && !door) {
          side(l.dark, bar, z + 0.16, z + 0.48, low, low + 0.16);
          side(l.dark, bar, z + 0.25, z + 0.4, low + 0.16, low + 0.36);
        }
      }
    }
  }
  l.glass.box([0, 1.7, -long - 0.004], [half - 0.12, 0.68, 0.012]);
  l.dark.box([0, 1.7, -long - 0.02], [0.025, 0.68, 0.008]);
  l.sign.box([0, 3.5, -long - 0.004], [half - 0.16, 0.36, 0.012]);
  for (const x of [-0.55, 0, 0.55]) l.dark.box([x, 3.5, -long - 0.02], [0.03, 0.36, 0.008]);
  l.sign.box([0, 2.78, -long - 0.008], [half - 0.45, 0.14, 0.012]);
  l.sign.box([0, 3.5, long + 0.004], [half - 0.3, 0.34, 0.012]);
  for (const x of [-0.45, 0.45]) l.dark.box([x, 3.5, long + 0.02], [0.03, 0.34, 0.008]);
  l.glass.box([0, 1.85, long + 0.004], [half - 0.4, 0.3, 0.012]);
  l.dark.box([0, 0.42, 0], [half - 0.02, 0.14, long - 0.04], 0.03);
  lamps(l, half, long, 0.75, 1.0);
  wheels(l, half, [-3.7, 3.0], 0.5);
  return l;
}
export const traffic = (): Vehicles => ({
  looks: [cab(), lightBus(), doubleDecker()],
  paints: [
    [0.42, 0.008, 0.012],
    [0.66, 0.55, 0.32],
    [0.3, 0.015, 0.02],
  ],
});
