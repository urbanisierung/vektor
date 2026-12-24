/** The pilot in the left seat, seen from outside through the glass. */
import { Mesher, type V3 } from "@vektor/shell";
import type { Joint } from "../rig";
import { steps } from "../shape";
import { eased, type Kit, loft, revolve, rod } from "./kit";
import { EYE } from "./shape";

const X = EYE[0];
/** The head's middle. */
const HEAD: V3 = [X, EYE[1] - 0.012, EYE[2] + 0.085];

const bulge = (s: number, rows: readonly (readonly number[])[]): number[] => {
  let i = 0;
  while (i < rows.length - 2 && s > rows[i + 1]![0]!) i++;
  const [a, b] = [rows[i]!, rows[i + 1]!];
  const t = (s - a[0]!) / (b[0]! - a[0]!);
  return a.slice(1).map((v, k) => v + (b[k + 1]! - v) * t);
};

export function buildPilot(kit: Kit): Joint {
  const neck: V3 = [X, HEAD[1] - 0.11, HEAD[2] + 0.015];
  const head = kit.joint(neck, [0, 1, 0]);
  const on = (paint: Parameters<Kit["skin"]>[0], joint: Joint = head) =>
    kit.skin(paint, joint, "outside");
  const [hx, hy, hz] = HEAD;
  // Head: from chin to crown. Height, half width, half depth, forward.
  const skull = [
    [-0.118, 0.022, 0.02, -0.055],
    [-0.1, 0.044, 0.05, -0.035],
    [-0.065, 0.062, 0.075, -0.015],
    [-0.02, 0.074, 0.093, -0.002],
    [0.03, 0.078, 0.098, 0.004],
    [0.07, 0.07, 0.088, 0.006],
    [0.098, 0.048, 0.062, 0.008],
    [0.11, 0.006, 0.008, 0.008],
  ];
  const headAt = (grow: number) => (y: number) => {
    const [w, d, f] = bulge(y, skull) as [number, number, number];
    return {
      at: [hx, hy + y, hz + f] as V3,
      u: [1, 0, 0] as V3,
      v: [0, 0, 1] as V3,
      a: w * grow,
      b: d * grow,
      square: 2.2,
    };
  };
  loft(
    on("skinTone"),
    headAt(1),
    skull.map((r) => r[0]!),
    24,
  );
  // Hair behind and at the sides, under the cap.
  loft(on("hair"), headAt(1.05), steps(-0.05, 0.105, 10), 24, [
    (p) => Math.max(p[2] - hz - 0.012, p[1] - hy - 0.055),
  ]);
  // Cap with its brim.
  loft(on("cap"), headAt(1.1), steps(0.045, 0.11, 6), 24);
  loft(
    on("cap"),
    (s) => ({
      at: [hx, hy + 0.05 - 0.012 * s, hz - 0.085 - 0.07 * s],
      u: [1, 0, 0],
      v: [0, 1, 0],
      a: 0.062 * Math.sqrt(1 - 0.7 * s * s),
      b: 0.005,
    }),
    steps(0, 1, 4),
    16,
  );
  // Nose, ears, mouth, sunglasses.
  rod(
    on("skinTone"),
    [hx, hy + 0.012, hz - 0.088],
    [hx, hy - 0.028, hz - 0.11],
    (s) => 0.006 + 0.008 * s,
    (s) => 0.006 + 0.006 * s,
    [1, 0, 0],
    8,
  );
  rod(
    on("lips"),
    [hx - 0.022, hy - 0.057, hz - 0.088],
    [hx + 0.022, hy - 0.057, hz - 0.088],
    0.004,
    0.005,
    [0, 1, 0],
    8,
  );
  const glass = new Mesher();
  for (const side of [-1, 1]) {
    glass.box(
      [hx + side * 0.033, hy + 0.012, hz - 0.098],
      [0.026, 0.017, 0.003],
      0.008,
      side * -0.22,
    );
    glass.pipe(
      [
        [hx + side * 0.058, hy + 0.022, hz - 0.092],
        [hx + side * 0.082, hy + 0.02, hz - 0.01],
      ],
      0.003,
      5,
    );
  }
  glass.pipe(
    [
      [hx - 0.01, hy + 0.022, hz - 0.102],
      [hx + 0.01, hy + 0.022, hz - 0.102],
    ],
    0.0025,
    5,
  );
  on("shades").add(glass, 30);
  // Headset: cups, band over the cap, boom microphone.
  const band = new Mesher();
  for (const side of [-1, 1])
    revolve(
      on("headset"),
      [
        [0, 0.038],
        [0.018, 0.046],
        [0.04, 0.038],
        [0.048, 0],
      ],
      [hx + side * 0.07, hy - 0.005, hz + 0.01],
      [side, 0, 0],
      16,
    );
  band.pipe(
    steps(-1.25, 1.25, 14).map((a): V3 => [
      hx + Math.sin(a) * 0.104,
      hy + Math.cos(a) * 0.13,
      hz + 0.012,
    ]),
    0.011,
    8,
  );
  band.pipe(
    [
      [hx - 0.1, hy - 0.02, hz],
      [hx - 0.085, hy - 0.06, hz - 0.075],
      [hx - 0.02, hy - 0.062, hz - 0.11],
    ],
    0.004,
    5,
  );
  band.box([hx - 0.015, hy - 0.062, hz - 0.11], [0.014, 0.009, 0.009], 0.004);
  on("headset").add(band, 40);

  // The body stays with the seat.
  const body = (paint: Parameters<Kit["skin"]>[0]) => on(paint, kit.root);
  rod(
    body("skinTone"),
    [hx, hy - 0.16, hz + 0.02],
    [hx, hy - 0.07, hz + 0.005],
    0.045,
    0.048,
    [1, 0, 0],
    12,
  );
  const torso = [
    [-0.36, 0.14, 0.1, 0.11],
    [-0.15, 0.135, 0.095, 0.11],
    [0.02, 0.17, 0.11, 0.1],
    [0.12, 0.195, 0.1, 0.09],
    [0.17, 0.16, 0.075, 0.09],
    [0.205, 0.07, 0.055, 0.085],
  ];
  loft(
    body("shirt"),
    (y) => {
      const [w, d, z] = bulge(y, torso) as [number, number, number];
      return { at: [X, y + 0.11, EYE[2] + z], u: [1, 0, 0], v: [0, 0, 1], a: w, b: d, square: 2.6 };
    },
    eased(-0.36, 0.205, 14),
    24,
  );
  for (const side of [-1, 1]) {
    const shoulder: V3 = [X + side * 0.18, 0.23, EYE[2] + 0.09];
    const elbow: V3 = [X + side * 0.24, 0.02, EYE[2] - 0.07];
    const hand: V3 = [X + side * 0.14, 0.09, -0.43];
    rod(
      body("shirt"),
      shoulder,
      elbow,
      (s) => 0.06 - 0.018 * s,
      (s) => 0.06 - 0.018 * s,
      [0, 1, 0],
      12,
      2,
    );
    rod(body("shirt"), elbow, [X + side * 0.19, 0.055, -0.19], 0.038, 0.038, [0, 1, 0], 12);
    rod(
      body("skinTone"),
      [X + side * 0.19, 0.055, -0.19],
      hand,
      (s) => 0.032 - 0.012 * s,
      (s) => 0.032 - 0.012 * s,
      [0, 1, 0],
      10,
    );
    rod(
      body("skinTone"),
      hand,
      [hand[0] - side * 0.01, hand[1], hand[2] - 0.07],
      0.035,
      0.022,
      [1, 0, 0],
      10,
    );
    // Legs.
    rod(
      body("trousers"),
      [X + side * 0.09, -0.27, EYE[2] + 0.1],
      [X + side * 0.12, -0.2, -0.33],
      0.07,
      0.07,
      [1, 0, 0],
      12,
    );
    rod(
      body("trousers"),
      [X + side * 0.12, -0.2, -0.33],
      [X + side * 0.13, -0.5, -0.56],
      0.055,
      0.055,
      [1, 0, 0],
      12,
    );
  }
  // Shoulder harness.
  const strap = new Mesher();
  strap.pipe(
    [
      [X - 0.1, 0.335, EYE[2] + 0.04],
      [X - 0.02, 0.15, EYE[2] - 0.035],
      [X + 0.11, -0.12, EYE[2] - 0.005],
    ],
    0.017,
    6,
  );
  body("matt").add(strap, 30);
  return head;
}
