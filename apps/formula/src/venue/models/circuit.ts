/**
 * What stands beside the road: the screen, the camera towers, the marshal posts with their light panels, the footbridge and the boards.
 */
import { type P2, rect, type Shape, type V3 } from "@vektor/shell/shape";
import { Print, printed } from "../brands";
import {
  CAST,
  DARK,
  GREY,
  type Kit,
  type Model,
  ORANGE,
  PANE,
  paint,
  print,
  RED,
  STEEL,
  glow,
  WHITE,
  WIRE,
} from "../kit";

type Level = 0 | 1 | 2;
/** Near, middle and far; `to` are the metres up to which each is shown. */
const model = (to: readonly number[], build: (kit: Kit, level: Level) => void): Model => ({
  levels: to.map((far, level) => ({ to: far, build: (kit: Kit) => build(kit, level as Level) })),
});

/** An upright face across x that looks along -z. */
function ahead(
  shape: Shape,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z: number,
  uvs?: P2[],
): void {
  shape.face(
    [
      [x1, y0, z],
      [x0, y0, z],
      [x0, y1, z],
      [x1, y1, z],
    ],
    uvs,
  );
}
/** The same, looking along +z. */
function astern(
  shape: Shape,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z: number,
  uvs?: P2[],
): void {
  shape.face(
    [
      [x0, y0, z],
      [x1, y0, z],
      [x1, y1, z],
      [x0, y1, z],
    ],
    uvs,
  );
}

/** The big screen: the picture itself is added on top by whoever shows it. */
export const SCREEN = { width: 9.6, height: 5.4, y: 7.6, z: -0.62 } as const;

/** A lattice leg of four chords with zigzags on its sides. */
function lattice(
  shape: Shape,
  x: number,
  z: number,
  wide: number,
  to: number,
  braced: boolean,
): void {
  const h = wide / 2;
  const corners: P2[] = [
    [x - h, z - h],
    [x + h, z - h],
    [x + h, z + h],
    [x - h, z + h],
  ];
  for (const [a, b] of corners) shape.bar([a, -0.5, b], [a, to, b], 0.09);
  if (!braced) return;
  const storey = 1.2;
  corners.forEach(([a, b], i) => {
    const [c, d] = corners[(i + 1) % 4]!;
    for (let k = 0; k * storey < to - 0.5; k++) {
      const [p, q] = k % 2 ? [a, c] : [c, a];
      const [r, s] = k % 2 ? [b, d] : [d, b];
      shape.bar([p, k * storey, r], [q, Math.min(to, (k + 1) * storey), s], 0.04);
    }
  });
}

function screen(kit: Kit, level: Level): void {
  const { width, height, y } = SCREEN;
  const [w, lo, hi] = [width / 2, y - height / 2, y + height / 2];
  const dark = kit.of(DARK);
  if (level === 2) {
    dark.box([0, y, -0.3], [width + 0.5, height + 0.5, 0.6], false);
    for (const x of [-3.5, 3.5]) ahead(kit.of(STEEL), x - 0.3, x + 0.3, 0, lo - 0.25, 0.7);
    return;
  }
  // The cabinet behind the picture and the frame that stands round it.
  dark.box([0, y, -0.3], [width + 0.5, height + 0.5, 0.6]);
  for (const [a, b] of [
    [hi, hi + 0.25],
    [lo - 0.25, lo],
  ] as const)
    dark.box([0, (a + b) / 2, -0.65], [width + 0.5, b - a, 0.09]);
  for (const x of [-w - 0.125, w + 0.125]) dark.box([x, y, -0.65], [0.25, height, 0.09]);
  const steel = kit.of(STEEL);
  for (const x of [-3.5, 3.5]) lattice(steel, x, 0.7, 0.7, lo - 0.25, level === 0 && !kit.lean);
  // Beams that carry the cabinet, and ballast with outriggers.
  for (const at of [lo + 0.4, hi - 0.6]) steel.bar([-w, at, 0.12], [w, at, 0.12], 0.16, 0.24, true);
  for (const x of [-3.5, 3.5]) {
    steel.bar([x, lo - 0.4, 0.7], [x, hi - 0.6, 0.15], 0.14);
    const cast = kit.of(CAST);
    cast.box([x, 0.05, 2], [1.6, 1.1, 0.9], false);
    steel.bar([x, 0.35, 0.7], [x, 0.35, 2], 0.18);
    if (level === 1) continue;
    const side = Math.sign(x);
    steel.bar([x, 0.3, 0.7], [x + side * 1.7, 0.1, 0.1], 0.14);
    dark.box([x + side * 1.7, 0.02, 0.1], [0.5, 0.14, 0.5]);
    steel.bar([x, 3.2, 1.05], [x, 0.45, 2.3], 0.1);
  }
  steel.bar([-3.5, 0.3, 0.7], [3.5, lo - 0.6, 0.7], 0.07);
  steel.bar([3.5, 0.3, 0.7], [-3.5, lo - 0.6, 0.7], 0.07);
  if (level === 1) return;
  // Three service doors, each with a handle, and fans above them.
  const grey = kit.of(GREY);
  for (const x of [-3.2, 0, 3.2]) {
    astern(grey, x - 0.55, x + 0.55, lo + 0.6, lo + 2.7, 0.012);
    grey.box([x + 0.4, lo + 1.6, 0.04], [0.05, 0.3, 0.04]);
    for (const dx of kit.lean ? [0] : [-0.8, 0.8]) {
      const ring = (r: number, z: number): V3[] =>
        Array.from({ length: 8 }, (_, i): V3 => {
          const a = (i / 8) * Math.PI * 2;
          return [x + dx + Math.cos(a) * r, hi - 1.5 + Math.sin(a) * r, z];
        });
      grey.face(ring(0.48, 0.012));
      dark.face(ring(0.38, 0.024));
      grey.bar([x + dx - 0.38, hi - 1.5, 0.04], [x + dx + 0.38, hi - 1.5, 0.04], 0.04);
      grey.bar([x + dx, hi - 1.88, 0.04], [x + dx, hi - 1.12, 0.04], 0.04);
    }
  }
  if (kit.lean) return;
  const wire = kit.of(WIRE);
  for (const x of [-3.2, 0, 3.2])
    wire.line(
      [
        [x, lo + 0.1, 0.05],
        [x * 0.6 + 0.4, lo - 1.1, 0.4],
        [3.15, lo - 1.6, 0.35],
      ],
      0.025,
    );
  wire.line(
    [
      [3.15, lo - 1.6, 0.35],
      [3.15, 0.1, 0.35],
      [3.5, 0.5, 1.55],
    ],
    0.035,
  );
}

const PLATFORM = 5;
/** A television camera on a scaffold, under a small roof. */
function cameraTower(kit: Kit, level: Level): void {
  const steel = kit.of(STEEL);
  const dark = kit.of(DARK);
  const near = level === 0 && !kit.lean;
  if (level === 2) {
    steel.box([0, 2.25, 1.2], [2.2, 5.5, 2.2], false);
    ahead(dark, -0.3, 0.3, 6, 6.7, 0.2);
    astern(dark, -0.3, 0.3, 6, 6.7, 1.4);
    kit.of(WHITE).flat(rect(0, 1.2, 2.7, 2.7), 7.3);
    return;
  }
  for (const x of [-1.15, 1.15])
    for (const z of [0.06, 2.34]) steel.bar([x, -0.5, z], [x, 7.2, z], 0.07);
  const sides: [P2, P2][] = [
    [
      [-1.15, 0.06],
      [1.15, 0.06],
    ],
    [
      [1.15, 0.06],
      [1.15, 2.34],
    ],
    [
      [1.15, 2.34],
      [-1.15, 2.34],
    ],
    [
      [-1.15, 2.34],
      [-1.15, 0.06],
    ],
  ];
  sides.forEach(([[a, b], [c, d]], i) => {
    for (const h of [PLATFORM + 0.55, PLATFORM + 1.1]) steel.bar([a, h, b], [c, h, d], 0.05);
    if (level === 0) for (const h of [1.7, 3.4]) steel.bar([a, h, b], [c, h, d], 0.05);
    if (!near) return;
    for (let k = 0; k < 2; k++)
      steel.bar(
        [(k + i) % 2 ? a : c, k * 1.7, (k + i) % 2 ? b : d],
        [(k + i) % 2 ? c : a, (k + 1) * 1.7, (k + i) % 2 ? d : b],
        0.035,
      );
  });
  // Deck with its toe board.
  kit.of(GREY).box([0, PLATFORM - 0.06, 1.2], [2.4, 0.12, 2.4]);
  // Banner mesh round the middle.
  const uv = printed(Print.sponsor(2));
  ahead(kit.of(print), -1.12, 1.12, 3.9, 4.8, 0.012, uv);
  astern(kit.of(print), -1.12, 1.12, 3.9, 4.8, 2.388, uv);
  for (const side of [-1, 1]) {
    const x = side * 1.198;
    const [a, b] = side > 0 ? [2.3, 0.1] : [0.1, 2.3];
    kit.of(print).face(
      [
        [x, 3.9, a],
        [x, 3.9, b],
        [x, 4.8, b],
        [x, 4.8, a],
      ],
      uv,
    );
  }
  // Roof that falls to the back.
  const white = kit.of(WHITE);
  const roof: V3[] = [
    [-1.35, 7.3, -0.15],
    [-1.35, 7.18, 2.55],
    [1.35, 7.18, 2.55],
    [1.35, 7.3, -0.15],
  ];
  white.face(roof);
  white.face(roof.map(([x, y, z]): V3 => [x, y - 0.06, z]).toReversed());
  ahead(white, -1.35, 1.35, 7.18, 7.3, -0.15);
  astern(white, -1.35, 1.35, 7.06, 7.18, 2.55);
  // Pedestal, camera, the long lens with its hood, and the rain cover over them.
  steel.bar([0, PLATFORM, 0.8], [0, 6.35, 0.8], 0.14);
  dark.box([0, 6.53, 0.85], [0.34, 0.36, 0.7]);
  dark.bar([0, 6.55, 0.5], [0, 6.55, -0.3], 0.2, 0.2);
  dark.bar([0, 6.55, -0.3], [0, 6.55, -0.55], 0.3, 0.3, true);
  const cover = kit.of(paint([0.05, 0.09, 0.2], 0.7));
  const ridge = 6.97;
  for (const side of [-1, 1]) {
    const eave: [V3, V3] = [
      [side * 0.32, 6.71, 0],
      [side * 0.32, 6.71, 1.3],
    ];
    const top: [V3, V3] = [
      [0, ridge, 0],
      [0, ridge, 1.3],
    ];
    const points = [eave[0], eave[1], top[1], top[0]];
    cover.facing(points, [side, 1, 0]);
    cover.facing(points, [-side, -1, 0]);
  }
  if (level === 1) return;
  dark.box([0.22, 6.73, 1.08], [0.08, 0.14, 0.26]);
  for (const x of [-0.3, 0.3]) steel.bar([0, 6.3, 0.85], [x, 6.4, 1.35], 0.03);
  if (kit.lean) return;
  // Ladder at the back, rails beyond the deck so that one can climb over.
  for (const x of [-0.25, 0.25]) steel.bar([x, -0.2, 2.5], [x, PLATFORM + 1.1, 2.42], 0.05);
  for (let h = 0.3; h < PLATFORM; h += 0.3) steel.bar([-0.25, h, 2.5], [0.25, h, 2.5], 0.03);
  const wire = kit.of(WIRE);
  wire.line(
    [
      [0.1, 6.4, 1.2],
      [0.5, 5.05, 1.5],
      [1.1, 5.02, 2.3],
      [1.2, 2.5, 2.42],
      [1.3, 0.02, 2.7],
    ],
    0.02,
  );
}

/** Each of the two faces of a marshal post's light panel: middle and the way it looks. A shallow V that opens to both ways of the road. */
const PANEL = { x: -2.2, y: 3.3, turn: 0.6, wide: 1, high: 0.8 } as const;
function panel(side: 1 | -1): { at: (across: number, up: number, out: number) => V3 } {
  const [s, c] = [Math.sin(PANEL.turn), Math.cos(PANEL.turn)];
  // The vertex of the V points at the road, in front of the mast.
  const middle: P2 = [PANEL.x + side * (PANEL.wide / 2) * c, -0.05 + (PANEL.wide / 2) * s];
  return {
    at: (across, up, out) => [
      middle[0] - c * across + side * s * out,
      PANEL.y + up,
      middle[1] - side * s * across - c * out,
    ],
  };
}
/** A rectangle in the plane of a panel, `out` metres in front of its middle. */
function onPanel(shape: Shape, side: 1 | -1, wide: number, high: number, out: number): void {
  const { at } = panel(side);
  const [a, b] = [wide / 2, high / 2];
  shape.face([at(-a, -b, out), at(a, -b, out), at(a, b, out), at(-a, b, out)]);
}

function marshalPost(kit: Kit, level: Level): void {
  const orange = kit.of(ORANGE);
  const white = kit.of(WHITE);
  const dark = kit.of(DARK);
  const steel = kit.of(STEEL);
  if (level === 2) {
    orange.box([0, 1, 2.5], [2.2, 2.2, 1.6], false);
    ahead(dark, PANEL.x - 0.85, PANEL.x + 0.85, PANEL.y - 0.4, PANEL.y + 0.4, 0.1);
    astern(dark, PANEL.x - 0.85, PANEL.x + 0.85, PANEL.y - 0.4, PANEL.y + 0.4, 0.2);
    ahead(steel, PANEL.x - 0.06, PANEL.x + 0.06, 0, 2.9, 0.4);
    return;
  }
  // The mast with its two panels.
  steel.bar([PANEL.x, -0.5, 0.4], [PANEL.x, 3.9, 0.4], 0.09, 0.09, true);
  for (const side of [-1, 1] as const) {
    const { at } = panel(side);
    const [a, b] = [PANEL.wide / 2, PANEL.high / 2];
    // Back, then the four edges of the housing.
    onPanel(dark, side, PANEL.wide, PANEL.high, 0);
    dark.face([at(a, -b, -0.09), at(-a, -b, -0.09), at(-a, b, -0.09), at(a, b, -0.09)]);
    const ring: P2[] = [
      [-a, -b],
      [a, -b],
      [a, b],
      [-a, b],
    ];
    ring.forEach(([u, v], i) => {
      const [p, q] = ring[(i + 1) % 4]!;
      const [o, e] = [at(0, 0, 0), at(u + p, v + q, 0)];
      dark.facing(
        [at(u, v, 0), at(p, q, 0), at(p, q, -0.09), at(u, v, -0.09)],
        [e[0] - o[0], e[1] - o[1], e[2] - o[2]],
      );
    });
    steel.bar([PANEL.x, PANEL.y, 0.4], at(0, 0, -0.09), 0.06);
  }
  // Floor, side walls, back wall and roof: open to the front.
  const [w, z0, z1] = [1.1, 1.7, 3.3];
  kit.of(CAST).box([0, -0.21, 2.5], [2.3, 0.58, 1.7]);
  for (const x of [-w + 0.03, w - 0.03]) orange.box([x, 1.13, (z0 + z1) / 2], [0.06, 2.1, z1 - z0]);
  orange.box([0, 1.13, z1 - 0.03], [2 * w - 0.12, 2.1, 0.06]);
  white.box([0, 2.25, 2.4], [2.5, 0.1, 2.1]);
  // White band under the roof.
  for (const x of [-w - 0.016, w + 0.016])
    white.box([x, 1.85, (z0 + z1) / 2], [0.012, 0.25, z1 - z0]);
  astern(white, -w, w, 1.72, 1.98, z1 + 0.012);
  // Frame of the opening in the barrier, between the places of the marshals.
  for (const x of [-0.7, 0.7]) orange.bar([x, -0.5, 0.1], [x, 1.15, 0.1], 0.09, 0.09, true);
  orange.bar([-0.7, 1.1, 0.1], [0.7, 1.1, 0.1], 0.06);
  if (level === 1) return;
  const uv = printed(Print.marshal);
  ahead(kit.of(print), -0.5, 0.5, 2.3, 2.8, 1.33, uv);
  white.box([0, 2.55, 1.352], [1.04, 0.54, 0.02]);
  // Gutter and door posts.
  steel.bar([-1.25, 2.18, 3.47], [1.25, 2.18, 3.47], 0.07);
  for (const x of [-w + 0.03, w - 0.03]) steel.bar([x, 0.08, z0 - 0.02], [x, 2.2, z0 - 0.02], 0.07);
  // Shelf with three extinguishers.
  steel.box([0.35, 0.95, 3.08], [1.3, 0.04, 0.34]);
  const red = kit.of(RED);
  for (let i = 0; i < 3; i++) {
    const x = -0.1 + i * 0.42;
    red.lathe(
      [x, 0.97, 3.08],
      [
        [0, 0.09],
        [0.4, 0.09],
        [0.47, 0.03],
      ],
      kit.lean ? 4 : 7,
    );
    dark.box([x, 1.49, 3.08], [0.07, 0.08, 0.1]);
  }
  if (kit.lean) return;
  // Folded flags on their sticks, leaning against the side wall.
  [ORANGE, RED, WHITE].forEach((colour, i) => {
    const z = 2.2 + i * 0.25;
    steel.bar([-0.72, 0.08, z], [-1, 1.45, z], 0.025);
    kit.of(colour).box([-0.93, 1.3, z], [0.09, 0.36, 0.1]);
  });
  // Two brooms, heads down.
  for (const [x, z] of [
    [0.75, 2.6],
    [0.55, 2.85],
  ] as const) {
    steel.bar([x, 0.14, z], [1, 1.6, z], 0.03);
    dark.box([x, 0.13, z], [0.16, 0.1, 0.42]);
  }
}

/** A white board on the mast with the post's number. */
function postNumber(n: number): Model {
  return model([300], (kit) => {
    const [z, y] = [0.33, 2.4];
    kit.of(WHITE).box([PANEL.x, y, z], [0.7, 0.7, 0.03]);
    const digits = [...String(n)].map(Number);
    digits.forEach((digit, i) => {
      // The reader's left is +x. The middle of a cell, so that a digit is not squeezed.
      const x = PANEL.x + ((digits.length - 1) / 2 - i) * 0.3;
      const [u, v, w, h] = Print.digit(digit);
      ahead(
        kit.of(print),
        x - 0.15,
        x + 0.15,
        y - 0.25,
        y + 0.25,
        z - 0.025,
        printed([u + w * 0.2, v, w * 0.6, h]),
      );
    });
  });
}

const FLAG_LIGHT = {
  yellow: [9, 6, 0.1],
  green: [0.2, 8, 0.8],
  red: [9, 0.15, 0.08],
  blue: [0.15, 1.2, 10],
} as const;
function flagPanel(colour: readonly [number, number, number]): Model {
  return {
    castsShadow: false,
    ...model([1500], (kit) => {
      const burning = kit.of(glow([...colour]));
      for (const side of [-1, 1] as const) onPanel(burning, side, 0.9, 0.7, 0.015);
    }),
  };
}

const SPAN = 26;
const DECK = 6.9;
/** Height of the bowstring arch over `x`. */
const archAt = (x: number): number => DECK - 0.2 + 5.8 * (1 - (x / SPAN) ** 2);

const sponsor = (brand: number): P2[] => printed(Print.sponsor(brand));

/** One flight of a stair along x, sawtooth near, a slab further off. */
function flight(
  kit: Kit,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  z: number,
  stepped: boolean,
): void {
  const n = Math.max(2, Math.round(Math.abs(y1 - y0) / 0.23));
  const [dx, dy] = [(x1 - x0) / n, (y1 - y0) / n];
  const teeth: P2[] = stepped
    ? Array.from({ length: n }, (_, i): P2[] => {
        // Every step is level: going down it is left first and then dropped from.
        const top = y0 + (dy > 0 ? i + 1 : i) * dy;
        return [
          [x0 + i * dx, top],
          [x0 + (i + 1) * dx, top],
        ];
      }).flat()
    : [[x0, y0]];
  kit
    .of(CAST)
    .plate(
      [[x0, y0 - 0.35], ...teeth, [x1, y1], [x1, y1 - 0.35]],
      [],
      [0, 0, z],
      [1, 0, 0],
      [0, 1, 0],
      1.3,
    );
  const steel = kit.of(STEEL);
  for (const at of [z - 0.68, z + 0.68]) {
    steel.bar([x0, y0 + 1.1, at], [x1, y1 + 1.1, at], 0.06);
    if (!stepped) continue;
    for (let i = 0; i <= 4; i++) {
      const [x, y] = [x0 + ((x1 - x0) * i) / 4, y0 + ((y1 - y0) * i) / 4];
      steel.bar([x, y, at], [x, y + 1.1, at], 0.05);
    }
  }
}

function bridge(kit: Kit, level: Level): void {
  const white = kit.of(WHITE);
  const cast = kit.of(CAST);
  const banner = (): void => {
    ahead(kit.of(print), -6, 6, 6.55, 9.55, -2.02, sponsor(1));
    astern(kit.of(print), -6, 6, 6.55, 9.55, 2.02, sponsor(4));
    for (const z of [-1.99, 1.99]) kit.of(DARK).box([0, 8.05, z], [12.2, 3.2, 0.03]);
  };
  if (level === 2) {
    white.box([0, DECK - 0.2, 0], [2 * SPAN, 0.5, 3.2]);
    white.box([0, 9.55, 0], [2 * SPAN, 0.18, 3.4]);
    for (const x of [-27, 27]) cast.box([x, 1.2, 0], [1.4, 10.4, 2.6], false);
    ahead(kit.of(print), -6, 6, 6.55, 9.55, -2.02, sponsor(1));
    astern(kit.of(print), -6, 6, 6.55, 9.55, 2.02, sponsor(4));
    return;
  }
  const near = level === 0 && !kit.lean;
  // Deck, its two edge girders and the roof.
  cast.box([0, DECK - 0.1, 0], [2 * SPAN + 2, 0.2, 3.1]);
  for (const z of [-1.62, 1.62]) white.box([0, DECK - 0.22, z], [2 * SPAN + 2, 0.46, 0.14]);
  white.box([0, 9.52, 0], [2 * SPAN + 0.6, 0.16, 3.5]);
  kit.of(GREY).box([0, 9.66, 0], [2 * SPAN, 0.12, 2.4]);
  // Glazing between slim posts.
  const pane = kit.of(PANE);
  for (const z of [-1.5, 1.5]) {
    ahead(pane, -SPAN, SPAN, DECK + 0.45, 9.44, z - 0.012);
    astern(pane, -SPAN, SPAN, DECK + 0.45, 9.44, z + 0.012);
    for (const at of [DECK + 0.45, 8.1]) white.bar([-SPAN, at, z], [SPAN, at, z], 0.08);
    const gap = near ? 2 : 8;
    for (let x = -SPAN; x <= SPAN; x += gap) white.bar([x, DECK, z], [x, 9.45, z], 0.09);
  }
  // The arches and their hangers.
  const n = level === 0 && !kit.lean ? 26 : 12;
  for (const z of [-1.82, 1.82]) {
    const path = Array.from({ length: n + 1 }, (_, i): V3 => {
      const x = -SPAN + (2 * SPAN * i) / n;
      return [x, archAt(x), z];
    });
    white.bars(path, 0.28, 0.4);
    for (let x = -22; x <= 22; x += near ? 4 : 11)
      if (archAt(x) - DECK > 0.5) white.bar([x, DECK, z], [x, archAt(x), z], 0.1);
  }
  banner();
  // Piers, and at both ends a stair in two flights that turns back on itself.
  for (const side of [-1, 1]) {
    const pier = side * 26.6;
    for (const z of [-1.1, 1.1]) cast.box([pier, 1.3, z], [0.8, 10.8, 0.6]);
    cast.box([pier, DECK - 0.55, 0], [1, 0.4, 3.2]);
    cast.box([side * 27.45, DECK - 0.15, -0.55], [1.1, 0.3, 2.9]);
    const [a, b] = [side * 28, side * 33];
    flight(kit, a, DECK, b, 3.45, -1.3, near);
    flight(kit, b, 3.45, a, 0, 0.3, near);
    cast.box([side * 33.55, 3.3, -0.5], [1.1, 0.3, 2.9]);
    for (const z of [-1.3, 0.3]) white.bar([side * 33.6, -4, z], [side * 33.6, 3.2, z], 0.22);
    if (level === 0)
      for (const z of [-1.95, 0.9]) {
        const x = side * 34.05;
        kit.of(STEEL).bar([x, 4.55, z], [side * 33, 4.55, z], 0.06);
        kit.of(STEEL).bar([x, 3.45, z], [x, 4.55, z], 0.05);
      }
  }
}

/** A board of 4 : 1 on two posts, so low that it just shows over the barrier. */
function board(brand: number): Model {
  return model([120, 1200], (kit, level) => {
    const [w, lo, hi] = [2.45, 0.95, 2.17];
    ahead(kit.of(print), -w, w, lo, hi, 0, printed(Print.sponsor(brand)));
    const steel = kit.of(STEEL);
    if (level === 1) {
      astern(steel, -w, w, lo, hi, 0.04);
      for (const x of [-1.8, 1.8]) ahead(steel, x - 0.06, x + 0.06, 0, lo, 0.04);
      return;
    }
    // The back sheet, a frame round the print, posts with struts.
    astern(kit.of(GREY), -w, w, lo, hi, 0.02);
    for (const y of [lo - 0.03, hi + 0.03])
      steel.bar([-w - 0.06, y, 0.012], [w + 0.06, y, 0.012], 0.06, 0.06, true);
    for (const x of [-w - 0.03, w + 0.03]) steel.bar([x, lo, 0.012], [x, hi, 0.012], 0.06);
    for (const x of [-1.8, 1.8]) {
      steel.bar([x, -0.5, 0.08], [x, hi - 0.1, 0.08], 0.08);
      if (!kit.lean) steel.bar([x, 1.5, 0.1], [x, -0.2, 0.8], 0.05);
    }
  });
}

export const CIRCUIT: Readonly<Record<string, Model>> = {
  screen: model([150, 450, 3000], screen),
  "camera-tower": model([120, 350, 900], cameraTower),
  "marshal-post": model([110, 350, 900], marshalPost),
  ...Object.fromEntries(
    Array.from({ length: 16 }, (_, i) => [`post-number-${i + 1}`, postNumber(i + 1)]),
  ),
  ...Object.fromEntries(
    Object.entries(FLAG_LIGHT).map(([name, colour]) => [`panel-${name}`, flagPanel(colour)]),
  ),
  bridge: model([150, 400, 3000], bridge),
  ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`board-${i}`, board(i)])),
};
