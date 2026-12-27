/** Who crosses at red in Paris: a black taxi with its white sign, a white delivery van, a green and white bus. */
import { VEHICLES_HALF } from "@vektor/greenwave-wasm";
import { hull, lamps, type Look, look, panes, type Vehicles, wheels } from "../../cars/traffic";

function taxi(): Look {
  const l = look();
  const [half, , long] = VEHICLES_HALF[0];
  hull(
    l.paint,
    [
      [-long, 0.3],
      [-long, 0.7],
      [-long + 0.2, 0.84],
      [-1.2, 0.98],
      [-0.4, 1.44],
      [0.95, 1.48],
      [2.1, 1.08],
      [long, 1.0],
      [long, 0.3],
    ],
    half,
    0.92,
    0.36,
  );
  panes(
    l.glass,
    [
      [-0.95, 1.02],
      [-0.36, 1.38],
      [0.9, 1.41],
      [1.75, 1.07],
    ],
    half,
    0.92,
    0.36,
  );
  for (const [a, b] of [
    [
      [-1.14, 1.015],
      [-0.44, 1.42],
    ],
    [
      [2.05, 1.1],
      [1, 1.465],
    ],
  ] as const) {
    const out = Math.sign(a[0]);
    l.glass.face(
      [
        [-0.74, a[1] + 0.012, a[0] + out * 0.006],
        [0.74, a[1] + 0.012, a[0] + out * 0.006],
        [0.62, b[1] + 0.006, b[0] + out * 0.006],
        [-0.62, b[1] + 0.006, b[0] + out * 0.006],
      ],
      [0, 1, out],
    );
  }
  for (const end of [-1, 1])
    l.dark.box([0, 0.36, end * (long + 0.02)], [half - 0.12, 0.1, 0.05], 0.03);
  l.sign.box([0, 1.58, 0.05], [0.3, 0.1, 0.09], 0.05);
  lamps(l, half, long, 0.68, 0.84);
  wheels(l, half, [-1.5, 1.45], 0.35);
  return l;
}

function van(): Look {
  const l = look();
  const [half, , long] = VEHICLES_HALF[1];
  // A short bonnet and a steep pane, as European vans have them.
  hull(
    l.paint,
    [
      [-long, 0.35],
      [-long, 0.85],
      [-long + 0.55, 1.15],
      [-long + 1.45, 2.3],
      [-long + 1.9, 2.4],
      [long, 2.36],
      [long, 0.35],
    ],
    half,
    1.1,
    0.07,
  );
  panes(
    l.glass,
    [
      [-long + 0.85, 1.22],
      [-long + 1.5, 2.08],
      [-long + 2.05, 2.08],
      [-long + 2.05, 1.22],
    ],
    half,
    1.1,
    0.07,
  );
  l.glass.face(
    [
      [-0.9, 1.22, -long + 0.59],
      [0.9, 1.22, -long + 0.59],
      [0.84, 2.24, -long + 1.38],
      [-0.84, 2.24, -long + 1.38],
    ],
    [0, 0.6, -1],
  );
  for (const side of [-1, 1]) l.dark.box([side * (half + 0.01), 0.75, 0.6], [0.02, 0.07, 2], 0.01);
  for (const end of [-1, 1])
    l.dark.box([0, 0.45, end * (long + 0.02)], [half - 0.08, 0.14, 0.05], 0.04);
  lamps(l, half, long, 0.82, 1.2);
  wheels(l, half, [-1.95, 1.75], 0.36);
  return l;
}

function bus(): Look {
  const l = look();
  const [half, , long] = VEHICLES_HALF[2];
  l.paint.box([0, 1.72, 0], [half, 1.38, long], 0.18);
  // Its white upper half; the big panes run down low.
  l.white.box([0, 2.78, 0], [half + 0.008, 0.26, long - 0.1], 0.1);
  for (const side of [-1, 1])
    for (let i = 0; i < 8; i++) {
      const z = -long + 0.3 + i * 1.45;
      const x = side * (half + 0.012);
      l.sign.face(
        [
          [x, 1.05, z],
          [x, 2.48, z],
          [x, 2.48, z + 1.38],
          [x, 1.05, z + 1.38],
        ],
        [side, 0, 0],
      );
      if (i % 3 === 1) l.dark.box([x, 1.75, z + 0.7], [0.02, 0.75, 0.04]);
    }
  l.glass.box([0, 1.7, -long], [half - 0.1, 0.8, 0.012]);
  l.sign.box([0, 2.74, -long - 0.004], [half - 0.35, 0.13, 0.012]);
  l.dark.box([0, 0.42, 0], [half - 0.04, 0.16, long - 0.05], 0.03);
  lamps(l, half, long, 0.72, 1.0);
  wheels(l, half, [-3.4, 2.9], 0.48);
  return l;
}

export const parisian = (): Vehicles => ({
  looks: [taxi(), van(), bus()],
  paints: [
    [0.012, 0.013, 0.015],
    [0.62, 0.62, 0.6],
    [0.02, 0.3, 0.22],
  ],
});
