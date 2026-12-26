/** A stand-in for the car, true to size: 5.1 m long, 1.9 m wide, wheels 0.71 m tall. Its own axes: x right, y up, -z ahead. */
import { Mesher, type V3 } from "@vektor/shell";

/** Half the track and the distance from the centre of mass, front and rear: `FORMULA` in crates/racing/src/sheet.rs. */
export const WHEELS: readonly V3[] = [
  [-0.8, 0.06, -1.84],
  [0.8, 0.06, -1.84],
  [-0.77, 0.06, 1.56],
  [0.77, 0.06, 1.56],
];
export const RADIUS = 0.355;
/** The ground below the centre of mass at rest. */
export const GROUND = -0.295;

const blunt = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.6;
/** Rounded cross sections from nose to tail: z, half width, bottom, top. */
const hull = (
  m: Mesher,
  sections: readonly (readonly [number, number, number, number, number?])[],
) =>
  m.grid(
    sections.map(([z, w, low, high, x = 0]) =>
      Array.from({ length: 17 }, (_, i): V3 => {
        const a = (i / 16) * Math.PI * 2;
        return [
          x + w * blunt(Math.sin(a)),
          (low + high) / 2 + ((high - low) / 2) * blunt(-Math.cos(a)),
          z,
        ];
      }),
    ),
  );
const ring = (m: Mesher, profile: readonly (readonly [number, number])[], n = 28): void =>
  m.grid(
    profile.map(([x, r]) =>
      Array.from({ length: n + 1 }, (_, i): V3 => {
        const a = (i / n) * Math.PI * 2;
        return [x, r * Math.cos(a), r * Math.sin(a)];
      }),
    ),
  );

export function bodyShape(): { paint: Mesher; dark: Mesher } {
  const [paint, dark] = [new Mesher(), new Mesher()];
  hull(paint, [
    [-2.62, 0.02, -0.12, -0.1],
    [-2.55, 0.1, -0.17, -0.03],
    [-1.9, 0.19, -0.18, 0.14],
    [-1.2, 0.27, -0.2, 0.3],
    [-0.55, 0.33, -0.22, 0.36],
    [-0.1, 0.36, -0.22, 0.36],
    [0.35, 0.34, -0.22, 0.42],
    [0.55, 0.25, -0.22, 0.66],
    [1.0, 0.2, -0.22, 0.6],
    [1.7, 0.13, -0.2, 0.34],
    [2.2, 0.06, -0.12, 0.1],
  ]);
  for (const s of [-1, 1])
    hull(paint, [
      [-0.35, 0.02, 0, 0.02, s * 0.5],
      [-0.3, 0.24, -0.02, 0.28, s * 0.46],
      [0.3, 0.26, -0.2, 0.28, s * 0.46],
      [1.0, 0.18, -0.2, 0.16, s * 0.34],
      [1.6, 0.04, -0.2, -0.05, s * 0.2],
    ]);
  dark.box([0, -0.25, 0], [0.78, 0.02, 1.75], 0.01);
  // Front wing, rear wing, end plates.
  for (const [z, y, chord] of [
    [-2.5, -0.2, 0.16],
    [-2.3, -0.15, 0.1],
  ] as const)
    dark.box([0, y, z], [0.9, 0.012, chord], 0.005);
  for (const s of [-1, 1]) {
    paint.box([s * 0.91, -0.14, -2.4], [0.012, 0.11, 0.26], 0.005);
    paint.box([s * 0.5, 0.42, 2.18], [0.012, 0.24, 0.26], 0.005);
    dark.pipe(
      [
        [s * 0.22, 0.02, -1.75],
        [s * 0.7, 0.05, -1.84],
      ],
      0.022,
    );
    dark.pipe(
      [
        [s * 0.15, 0.05, 1.45],
        [s * 0.66, 0.06, 1.56],
      ],
      0.03,
    );
  }
  dark.box([0, 0.12, 2.1], [0.04, 0.26, 0.09], 0.005);
  dark.box([0, 0.5, 2.05], [0.49, 0.015, 0.13], 0.006);
  // The halo.
  dark.pipe(
    [
      [0, 0.3, -0.75],
      [0, 0.52, -0.62],
      [0.2, 0.55, -0.4],
      [0.27, 0.55, 0],
      [0.24, 0.5, 0.4],
    ],
    0.025,
  );
  dark.pipe(
    [
      [0, 0.52, -0.62],
      [-0.2, 0.55, -0.4],
      [-0.27, 0.55, 0],
      [-0.24, 0.5, 0.4],
    ],
    0.025,
  );
  return { paint, dark };
}

/** The wing that opens, about its rear edge: added on its own. */
export function flapShape(): Mesher {
  const m = new Mesher();
  m.box([0, 0, -0.07], [0.49, 0.01, 0.07], 0.005);
  return m;
}

/** Turns about its x. */
export function wheelShape(): { tyre: Mesher; rim: Mesher } {
  const [tyre, rim] = [new Mesher(), new Mesher()];
  ring(tyre, [
    [-0.15, 0.24],
    [-0.165, 0.31],
    [-0.14, RADIUS],
    [0.14, RADIUS],
    [0.165, 0.31],
    [0.15, 0.24],
  ]);
  ring(rim, [
    [-0.14, 0.001],
    [-0.13, 0.24],
    [0.13, 0.24],
    [0.14, 0.001],
  ]);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    rim.box([0, 0.14 * Math.cos(a), 0.14 * Math.sin(a)], [0.155, 0.03, 0.03]);
  }
  return { tyre, rim };
}
