/** Who crosses at red: a tall dark cab, a white delivery van with its box, a town bus. As large as the sim's, without any marks. */
import { VEHICLES_HALF } from "@vektor/greenwave-wasm";
import type { V3 } from "@vektor/shell";
import { hull, type Look, look, lamps, panes, type Vehicles, wheels } from "../../../cars/traffic";

type Side = readonly (readonly [number, number])[];
/** A pane across the car: from the lower edge to the upper one, each z and y, half as wide as told. */
function across(
  l: Look,
  [az, ay]: readonly [number, number],
  [bz, by]: readonly [number, number],
  low: number,
  high: number,
): void {
  const out = Math.sign(az);
  const at = (x: number, y: number, z: number): V3 => [x, y + 0.008, z + out * 0.008];
  l.glass.face(
    [at(-low, ay, az), at(low, ay, az), at(high, by, bz), at(-high, by, bz)],
    [0, 0.6, out],
  );
}

function cab(): Look {
  const l = look();
  const [half, , long] = VEHICLES_HALF[0];
  const body: Side = [
    [-long, 0.3],
    [-long, 0.78],
    [-long + 0.12, 0.92],
    [-1.35, 1.05],
    [-0.72, 1.6],
    [-0.4, 1.68],
    [1.7, 1.68],
    [2.15, 1.55],
    [long - 0.05, 0.95],
    [long, 0.75],
    [long, 0.3],
  ];
  hull(l.paint, body, half, 0.95, 0.22);
  panes(
    l.glass,
    [
      [-1.12, 1.06],
      [-0.66, 1.54],
      [0.62, 1.58],
      [0.62, 1.04],
    ],
    half,
    0.95,
    0.22,
  );
  panes(
    l.glass,
    [
      [0.72, 1.04],
      [0.72, 1.58],
      [1.72, 1.56],
      [1.95, 1.06],
    ],
    half,
    0.95,
    0.22,
  );
  across(l, [-1.3, 1.08], [-0.76, 1.56], 0.78, 0.66);
  across(l, [2.31, 1.1], [2.17, 1.5], 0.74, 0.66);
  l.dark.box([0, 0.36, -long - 0.02], [half - 0.12, 0.1, 0.05], 0.03);
  l.dark.box([0, 0.36, long + 0.02], [half - 0.12, 0.1, 0.05], 0.03);
  // The lamp on the roof, and the one behind the windscreen that says: free.
  l.sign.box([0, 1.75, -0.1], [0.2, 0.07, 0.09], 0.03);
  l.red.box([-0.42, 1.12, -1.2], [0.14, 0.05, 0.02], 0.01);
  lamps(l, half, long, 0.7, 0.98);
  wheels(l, half, [-1.45, 1.45], 0.34);
  return l;
}
function van(): Look {
  const l = look();
  const [half, , long] = VEHICLES_HALF[1];
  // The cab in front, the box behind it.
  hull(
    l.paint,
    [
      [-long, 0.35],
      [-long, 1.05],
      [-long + 0.3, 1.85],
      [-long + 0.55, 1.98],
      [-1.25, 1.98],
      [-1.25, 0.35],
    ],
    half - 0.06,
    1.1,
    0.06,
  );
  l.paint.box([0, 1.5, 0.85], [half, 0.92, long - 0.88], 0.05);
  l.dark.box([0, 0.48, 0.8], [half - 0.12, 0.1, long - 0.9], 0.03);
  panes(
    l.glass,
    [
      [-long + 0.12, 1.12],
      [-long + 0.36, 1.78],
      [-1.6, 1.78],
      [-1.6, 1.12],
    ],
    half - 0.06,
    1.1,
    0.06,
  );
  across(l, [-long + 0.03, 1.12], [-long + 0.3, 1.82], half - 0.18, half - 0.26);
  l.dark.box([0, 0.42, -long - 0.02], [half - 0.1, 0.12, 0.05], 0.03);
  lamps(l, half, long, 0.72, 0.62);
  wheels(l, half, [-1.95, 1.65], 0.36);
  return l;
}
function bus(): Look {
  const l = look();
  const [half, , long] = VEHICLES_HALF[2];
  l.paint.box([0, 1.66, 0], [half, 1.34, long], 0.14);
  for (const side of [-1, 1])
    for (let z = -long + 0.5, i = 0; z < long - 1.2; z += 1.62, i++) {
      const x = side * (half + 0.007);
      // The doors are on the left, seen from the seat.
      const low = side < 0 && (i === 0 || i === 3) ? 0.5 : 1.3;
      l.sign.face(
        [
          [x, low, z],
          [x, 2.35, z],
          [x, 2.35, z + 1.48],
          [x, low, z + 1.48],
        ],
        [side, 0, 0],
      );
    }
  l.glass.box([0, 1.7, -long], [half - 0.1, 0.68, 0.014]);
  l.sign.box([0, 2.66, -long - 0.004], [half - 0.3, 0.17, 0.014]);
  l.sign.box([0, 2.6, long + 0.004], [half - 0.5, 0.13, 0.014]);
  l.dark.box([0, 0.4, 0], [half - 0.04, 0.16, long - 0.05], 0.03);
  lamps(l, half, long, 0.72, 1.0);
  wheels(l, half, [-3.6, 2.9], 0.48);
  return l;
}
export const traffic = (): Vehicles => ({
  looks: [cab(), van(), bus()],
  paints: [
    [0.012, 0.015, 0.05],
    [0.62, 0.62, 0.6],
    [0.1, 0.36, 0.2],
  ],
});
