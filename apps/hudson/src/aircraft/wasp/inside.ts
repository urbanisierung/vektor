/** What is seen of the cabin through the glass: floor, seats, the panel on its pedestal, the pilot. */
import { add, Mesher, type V3 } from "@vektor/shell";
import type { Joint } from "../rig";
import { steps, type Surface } from "../shape";
import { eased, loft, revolve, rod } from "../kite/kit";
import type { Kit } from "./kit";
import type { PlainPaint } from "./materials";
import { EYE, FLOOR, PANEL, SEATS, sideAt } from "./shape";

const CYCLIC: V3 = [EYE[0], FLOOR + 0.02, -0.98];
const COLLECTIVE: V3 = [0.06, -0.32, -0.45];

const floor: Surface = (z, u) => [u * (sideAt(z, FLOOR) - 0.016), FLOOR, z];
const wall: Surface = (y, u) => [u * (sideAt(0.68, y) - 0.016), y, 0.68];

function room(kit: Kit): void {
  const on = (paint: PlainPaint) => kit.skin(paint, kit.root, "outside");
  on("lining").patch(floor, steps(-1.05, 0.75, 14), steps(1, -1, 6));
  // The bulkhead behind the rear seats, and the shelf over it.
  on("lining").patch(wall, steps(FLOOR, 0.72, 10), steps(1, -1, 8));
  // A mat of ribs under the front seats' feet.
  const ribs = new Mesher();
  for (const side of [-1, 1])
    for (let i = -3; i <= 3; i++)
      ribs.box([side * 0.31 + i * 0.045, FLOOR + 0.006, -0.92], [0.011, 0.005, 0.12], 0.003);
  on("rubber").add(ribs, 30);
  // The tunnel between the seats.
  const tunnel = new Mesher();
  tunnel.box([0, FLOOR + 0.07, -0.55], [0.07, 0.075, 0.5], 0.03);
  on("lining").add(tunnel, 40);

  for (const [x, , z] of SEATS) {
    const back = z + 0.25;
    const cushion = new Mesher();
    cushion.box([x, -0.265, back - 0.22], [0.2, 0.045, 0.2], 0.03);
    on("seat").add(cushion, 50);
    const frame = new Mesher();
    frame.box([x, FLOOR + 0.085, back - 0.2], [0.18, 0.085, 0.16], 0.015);
    on("matt").add(frame, 30);
    loft(
      on("seat"),
      (s) => ({
        at: [x, -0.25 + 0.55 * s, back + 0.1 * s],
        u: [1, 0, 0],
        v: [0, 0, 1],
        a: 0.2 - 0.07 * s * s * s,
        b: s > 0.97 ? 0.02 : 0.045,
        square: 4,
      }),
      [0, 0.1, 0.35, 0.6, 0.85, 0.97, 1],
      20,
    );
    const rest = new Mesher();
    rest.box([x, 0.38, back + 0.11], [0.09, 0.06, 0.035], 0.025);
    on("seat").add(rest, 50);
  }
}

function panel(kit: Kit): void {
  const on = (paint: PlainPaint) => kit.skin(paint, kit.root, "outside");
  const { bottom, top, half, shield } = PANEL;
  const face = new Mesher();
  face.prism(
    [
      [bottom[1], bottom[0]],
      [top[1], top[0]],
      [top[1] - 0.09, top[0]],
      [bottom[1] - 0.06, bottom[0]],
    ],
    [0, 0, 0],
    [0, 0, 1],
    [0, 1, 0],
    half,
  );
  on("matt").add(face, 30);
  const hood = new Mesher();
  hood.box(
    [0, shield.y - 0.012, (shield.front + shield.back) / 2],
    [half + 0.025, 0.012, (shield.back - shield.front) / 2],
    0.008,
  );
  hood.box(
    [0, (FLOOR + bottom[0]) / 2, bottom[1] - 0.07],
    [0.07, (bottom[0] - FLOOR) / 2, 0.06],
    0.02,
  );
  on("lining").add(hood, 30);
  // Dials: a bezel, a face and a needle each.
  const lean = (top[1] - bottom[1]) / (top[0] - bottom[0]);
  const out: V3 = [0, -lean, 1];
  const at = (x: number, y: number, by: number): V3 => [
    x,
    y,
    bottom[1] + (y - bottom[0]) * lean + by,
  ];
  const needles = new Mesher();
  for (const [x, y, r] of [
    [-0.14, 0.085, 0.047],
    [0, 0.085, 0.047],
    [0.14, 0.085, 0.047],
    [-0.085, -0.035, 0.038],
    [0.085, -0.035, 0.038],
  ] as const) {
    revolve(
      on("chrome"),
      [
        [0, r + 0.007],
        [0.008, r + 0.005],
        [0.006, r],
      ],
      at(x, y, 0),
      out,
      14,
    );
    revolve(
      on("dark"),
      [
        [0.003, r],
        [0.0035, 0],
      ],
      at(x, y, 0),
      out,
      14,
    );
    needles.pipe([at(x, y, 0.006), at(x + r * 0.55, y + r * 0.5, 0.006)], 0.0025, 4);
  }
  on("placard").add(needles, 30);
}

export interface Controls {
  cyclic: Joint;
  collective: Joint;
  head: Joint;
}

/** The pilot in the right seat, his hands on the stick and the lever. */
function pilot(kit: Kit): Controls {
  const [X, ey, ez] = EYE;
  const head: V3 = [X, ey - 0.012, ez + 0.085];
  const neck = kit.joint([X, head[1] - 0.11, head[2] + 0.015], [0, 1, 0]);
  const cyclic = kit.joint(CYCLIC, [1, 0, 0]);
  const collective = kit.joint(COLLECTIVE, [1, 0, 0]);
  const on = (paint: PlainPaint, joint: Joint = kit.root) => kit.skin(paint, joint, "outside");
  const [hx, hy, hz] = head;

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
  ] as const;
  const headAt = (grow: number) => (y: number) => {
    let i = 0;
    while (i < skull.length - 2 && y > skull[i + 1]![0]) i++;
    const [a, b] = [skull[i]!, skull[i + 1]!];
    const k = (y - a[0]) / (b[0] - a[0]);
    const mix = (c: 1 | 2 | 3): number => a[c] + (b[c] - a[c]) * k;
    return {
      at: [hx, hy + y, hz + mix(3)] as V3,
      u: [1, 0, 0] as V3,
      v: [0, 0, 1] as V3,
      a: mix(1) * grow,
      b: mix(2) * grow,
      square: 2.2,
    };
  };
  loft(
    on("skinTone", neck),
    headAt(1),
    skull.map((r) => r[0]),
    24,
  );
  loft(on("hair", neck), headAt(1.06), steps(-0.05, 0.105, 10), 24, [
    (p) => Math.max(p[2] - hz - 0.012, p[1] - hy - 0.055),
  ]);
  loft(on("hair", neck), headAt(1.07), steps(0.05, 0.11, 6), 24);
  rod(
    on("skinTone", neck),
    [hx, hy + 0.012, hz - 0.088],
    [hx, hy - 0.028, hz - 0.11],
    (s) => 0.006 + 0.008 * s,
    (s) => 0.006 + 0.006 * s,
    [1, 0, 0],
    8,
  );
  rod(
    on("lips", neck),
    [hx - 0.022, hy - 0.057, hz - 0.088],
    [hx + 0.022, hy - 0.057, hz - 0.088],
    0.004,
    0.005,
    [0, 1, 0],
    8,
  );
  const shades = new Mesher();
  const headset = new Mesher();
  for (const side of [-1, 1]) {
    shades.box(
      [hx + side * 0.033, hy + 0.012, hz - 0.098],
      [0.026, 0.017, 0.003],
      0.008,
      side * -0.22,
    );
    shades.pipe(
      [
        [hx + side * 0.058, hy + 0.022, hz - 0.092],
        [hx + side * 0.082, hy + 0.02, hz - 0.01],
      ],
      0.003,
      5,
    );
    revolve(
      on("headset", neck),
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
  }
  shades.pipe(
    [
      [hx - 0.01, hy + 0.022, hz - 0.102],
      [hx + 0.01, hy + 0.022, hz - 0.102],
    ],
    0.0025,
    5,
  );
  on("shades", neck).add(shades, 30);
  headset.pipe(
    steps(-1.25, 1.25, 14).map((a): V3 => [
      hx + Math.sin(a) * 0.1,
      hy + Math.cos(a) * 0.126,
      hz + 0.012,
    ]),
    0.011,
    8,
  );
  // The microphone's boom, on the side of the collective.
  headset.pipe(
    [
      [hx - 0.1, hy - 0.02, hz],
      [hx - 0.085, hy - 0.06, hz - 0.075],
      [hx - 0.02, hy - 0.062, hz - 0.11],
    ],
    0.004,
    5,
  );
  headset.box([hx - 0.015, hy - 0.062, hz - 0.11], [0.014, 0.009, 0.009], 0.004);
  on("headset", neck).add(headset, 40);

  // The body, against the seat.
  rod(
    on("skinTone"),
    [hx, hy - 0.16, hz + 0.02],
    [hx, hy - 0.07, hz + 0.005],
    0.045,
    0.048,
    [1, 0, 0],
    12,
  );
  const torso = [
    [-0.58, 0.13, 0.1, 0.13],
    [-0.47, 0.135, 0.095, 0.14],
    [-0.34, 0.17, 0.11, 0.13],
    [-0.26, 0.19, 0.1, 0.115],
    [-0.215, 0.155, 0.075, 0.11],
    [-0.175, 0.07, 0.055, 0.105],
  ] as const;
  loft(
    on("shirt"),
    (y) => {
      let i = 0;
      while (i < torso.length - 2 && y > torso[i + 1]![0]) i++;
      const [a, b] = [torso[i]!, torso[i + 1]!];
      const k = (y - a[0]) / (b[0] - a[0]);
      const mix = (c: 1 | 2 | 3): number => a[c] + (b[c] - a[c]) * k;
      return {
        at: [X, ey + y, ez + mix(3)],
        u: [1, 0, 0],
        v: [0, 0, 1],
        a: mix(1),
        b: mix(2),
        square: 2.6,
      };
    },
    eased(-0.58, -0.175, 12),
    24,
  );
  for (const side of [-1, 1]) {
    const shoulder: V3 = [X + side * 0.17, ey - 0.26, ez + 0.11];
    const elbow: V3 = side > 0 ? [X + 0.21, -0.14, ez + 0.01] : [X - 0.23, -0.15, ez + 0.08];
    const hand: V3 = side > 0 ? [X + 0.012, -0.11, -0.945] : [COLLECTIVE[0], -0.17, -0.82];
    const joint = side > 0 ? cyclic : collective;
    rod(
      on("shirt"),
      shoulder,
      elbow,
      (s) => 0.058 - 0.018 * s,
      (s) => 0.058 - 0.018 * s,
      [0, 1, 0],
      12,
      2,
    );
    const wrist: V3 = add(hand, side > 0 ? [0.05, 0, 0.055] : [0.03, 0.01, 0.07]);
    rod(
      on("shirt", joint),
      elbow,
      wrist,
      (s) => 0.041 - 0.012 * s,
      (s) => 0.041 - 0.012 * s,
      [0, 1, 0],
      12,
    );
    rod(on("skinTone", joint), wrist, hand, 0.028, 0.02, [0, 1, 0], 10);
    // The fist around the grip.
    loft(
      on("skinTone", joint),
      (s) => ({
        at: add(hand, [0, -0.035 + 0.07 * s, 0]),
        u: [1, 0, 0],
        v: [0, 0, 1],
        a: 0.028 * Math.sqrt(1 - (2 * s - 1) ** 4) + 0.008,
        b: 0.03 * Math.sqrt(1 - (2 * s - 1) ** 4) + 0.008,
      }),
      [0, 0.15, 0.5, 0.85, 1],
      14,
    );
    // Legs.
    const hip: V3 = [X + side * 0.09, -0.19, ez + 0.14];
    const knee: V3 = [X + side * 0.14, -0.13, ez - 0.27];
    const foot: V3 = [X + side * 0.13, FLOOR + 0.06, -1.34];
    rod(on("trousers"), hip, knee, 0.075, 0.07, [1, 0, 0], 12);
    rod(on("trousers"), knee, foot, 0.052, 0.052, [1, 0, 0], 12);
    const shoe = new Mesher();
    shoe.box([X + side * 0.13, FLOOR + 0.045, -1.39], [0.048, 0.04, 0.1], 0.025);
    on("matt").add(shoe, 40);
  }
  const strap = new Mesher();
  for (const side of [-1, 1])
    strap.pipe(
      [
        [X + side * 0.09, ey - 0.185, ez + 0.13],
        [X + side * 0.05, ey - 0.31, ez + 0.012],
        [X, ey - 0.54, ez + 0.035],
      ],
      0.016,
      5,
    );
  on("matt").add(strap, 30);

  // The stick between the knees, and the lever at the seat's side.
  const stick = new Mesher();
  stick.pipe([CYCLIC, [X, -0.3, -0.99], [X, -0.14, -0.95]], 0.012, 8);
  on("steel", cyclic).add(stick, 40);
  rod(on("headset", cyclic), [X, -0.15, -0.952], [X, -0.06, -0.93], 0.02, 0.02, [0, 0, 1], 12);
  const lever = new Mesher();
  lever.pipe([COLLECTIVE, [COLLECTIVE[0], -0.18, -0.76]], 0.016, 8);
  on("steel", collective).add(lever, 40);
  rod(
    on("headset", collective),
    [COLLECTIVE[0], -0.19, -0.74],
    [COLLECTIVE[0], -0.15, -0.87],
    0.022,
    0.022,
    [0, 1, 0],
    12,
  );
  return { cyclic, collective, head: neck };
}

export function buildInside(kit: Kit): Controls {
  room(kit);
  panel(kit);
  return pilot(kit);
}
