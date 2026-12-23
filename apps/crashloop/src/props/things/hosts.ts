/** Furniture and holders that other props are put on: each has a face with room on it. */
import { Mesher, type V3 } from "@vektor/shell";
import type { Finish } from "../finish";
import { Build } from "../shapes";
import type { Face, Model } from "../types";
import { curve, cyl, done, fill, front, label, posed, soft, thing, top, turned, TAU } from "./kit";
import type { Makers } from "./types";

/** A face leaning back by `lean` radians from upright. */
const leaning = (name: string, at: V3, lean: number, width: number, height: number): Face => ({
  name,
  at,
  u: [1, 0, 0],
  v: [0, Math.cos(lean), -Math.sin(lean)],
  width,
  height,
});

/** The bars of a frame around `width` x `height`, its bottom at y `y`, back at z `z`. */
function frameBars(
  m: Mesher,
  [y, z]: readonly [number, number],
  width: number,
  height: number,
  bar: number,
  depth: number,
): void {
  const e = Math.min(bar, depth) * 0.25;
  for (const s of [-1, 1]) {
    soft(m, [s * (width / 2 + bar / 2), y, z + depth / 2], bar, height + 2 * bar, depth, e, e);
    soft(m, [0, y + (s < 0 ? 0 : height + bar), z + depth / 2], width, bar, depth, e, e);
  }
}

/**
 * A picture frame for a drawing of `width` x `height` metres: its sheet goes on the face "picture".
 * Hangs, back at z 0.
 */
export function framed(width: number, height: number, finish: Finish = "darkWood"): Model {
  const b = new Build();
  const bar = Math.max(0.012, Math.min(width, height) * 0.07);
  frameBars(b.of(finish), [0, 0], width, height, bar, 0.022);
  b.of("cardboard").box([0, bar + height / 2, 0.003], [width / 2, height / 2, 0.003]);
  b.faces.push(front("picture", [0, bar + height / 2, 0.007], width, height));
  return done(b, true);
}

/** Four straight legs under a top of `width` x `depth`. */
function legs(m: Mesher, width: number, depth: number, height: number, thick: number): void {
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      soft(
        m,
        [x * (width / 2 - thick), 0, z * (depth / 2 - thick)],
        thick,
        height,
        thick,
        0.006,
        0.003,
      );
}

function signStand(b: Build): void {
  const steel = b.of("darkSteel");
  cyl(steel, [0, 0, 0], 0.17, 0.02, 40, 0.006);
  cyl(b.of("aluminium"), [0, 0.02, -0.014], 0.014, 1.04, 16);
  const [lean, y] = [0.26, 1.1];
  const at: V3 = [0, y, 0];
  posed(steel, { at, rx: -lean }, (m) => {
    soft(m, [0, -0.012, -0.008], 0.236, 0.012, 0.012, 0.003, 0.002);
    frameBars(m, [0, -0.012], 0.212, 0.299, 0.012, 0.014);
    m.box([0, 0.15, -0.009], [0.107, 0.15, 0.003], 0.001);
  });
  // The sheet lies on the slope, just before the backing.
  const [c, si] = [Math.cos(lean), Math.sin(lean)];
  b.faces.push(
    leaning("sheet", [0, y + c * 0.15 - si * 0.0055, -si * 0.15 - c * 0.0055], lean, 0.21, 0.297),
  );
}

function easel(b: Build): void {
  const oak = b.of("oak");
  const lean = 0.17;
  const rod = (a: V3, z: V3, r = 0.018): void => oak.pipe([a, z], r, 8);
  for (const x of [-1, 1]) rod([x * 0.42, 0.018, 0.2], [x * 0.14, 1.66, -0.1]);
  rod([0, 0.018, -0.55], [0, 1.66, -0.11]);
  rod([-0.17, 1.62, -0.095], [0.17, 1.62, -0.095], 0.022);
  // The ledge the board stands on.
  soft(oak, [0, 0.76, 0.09], 0.96, 0.03, 0.08, 0.008, 0.004);
  posed(b.of("whitePlastic"), { at: [0, 0.79, 0.09], rx: -lean }, (m) =>
    soft(m, [0, 0, 0], 0.9, 0.6, 0.02, 0.004, 0.002),
  );
  b.faces.push(
    leaning(
      "board",
      [0, 0.79 + Math.cos(lean) * 0.3, 0.09 - Math.sin(lean) * 0.3 + Math.cos(lean) * 0.0105],
      lean,
      0.86,
      0.56,
    ),
  );
}

/** A museum plinth. */
function pedestal(b: Build): void {
  soft(b.of("darkSteel"), [0, 0, 0], 0.44, 0.03, 0.44, 0.004, 0.003);
  soft(b.of("whitePlastic"), [0, 0.03, 0], 0.4, 0.94, 0.4, 0.008, 0.005);
  soft(b.of("aluminium"), [0, 0.97, 0], 0.44, 0.03, 0.44, 0.006, 0.004);
  b.faces.push(top("top", [0, 1.0005, 0], 0.4, 0.4));
}

function lectern(b: Build): void {
  const wood = b.of("darkWood");
  soft(wood, [0, 0, 0], 0.46, 0.04, 0.38, 0.03, 0.008);
  soft(wood, [0, 0.04, -0.03], 0.11, 0.97, 0.08, 0.02, 0.006);
  const [slope, y] = [0.42, 1.09];
  posed(wood, { at: [0, y, 0], rx: slope }, (m) => {
    soft(m, [0, -0.015, 0], 0.58, 0.03, 0.42, 0.01, 0.005);
    soft(m, [0, 0.012, 0.2], 0.58, 0.022, 0.018, 0.006, 0.004);
  });
  b.faces.push({
    name: "top",
    at: [0, y + Math.cos(slope) * 0.0155, Math.sin(slope) * 0.0155],
    u: [1, 0, 0],
    v: [0, Math.sin(slope), -Math.cos(slope)],
    width: 0.52,
    height: 0.36,
  });
}

/** A glass case on a wooden base; things stand on the velvet inside. */
function vitrine(b: Build): void {
  const wood = b.of("darkWood");
  legs(wood, 0.8, 0.5, 0.78, 0.045);
  soft(wood, [0, 0.74, 0], 0.82, 0.14, 0.52, 0.012, 0.005);
  soft(b.of("redFabric"), [0, 0.875, 0], 0.76, 0.012, 0.46, 0.006, 0.002);
  soft(b.of("glass"), [0, 0.887, 0], 0.8, 0.34, 0.5, 0.004, 0.002);
  const brass = b.of("brass");
  for (const x of [-0.4, 0.4])
    for (const z of [-0.25, 0.25]) brass.box([x, 1.057, z], [0.006, 0.17, 0.006], 0.002);
  for (const y of [0.885, 1.227]) {
    for (const z of [-0.25, 0.25]) brass.box([0, y, z], [0.406, 0.006, 0.006], 0.002);
    for (const x of [-0.4, 0.4]) brass.box([x, y, 0], [0.006, 0.006, 0.25], 0.002);
  }
  b.faces.push(top("inside", [0, 0.8875, 0], 0.72, 0.42));
}

function workbench(b: Build): void {
  const steel = b.of("darkSteel");
  legs(steel, 1.56, 0.66, 0.85, 0.06);
  soft(steel, [0, 0.22, 0], 1.46, 0.025, 0.56, 0.006, 0.003);
  soft(steel, [0, 0.8, -0.3], 1.5, 0.05, 0.03, 0.004, 0.002);
  soft(b.of("oak"), [0, 0.85, 0], 1.6, 0.055, 0.7, 0.008, 0.005);
  // A vice on the left corner, out of the way.
  const iron = b.of("blueCeramic");
  soft(iron, [-0.73, 0.905, 0.27], 0.09, 0.05, 0.12, 0.02, 0.006);
  for (const z of [0.29, 0.35]) soft(iron, [-0.73, 0.955, z], 0.11, 0.055, 0.025, 0.008, 0.003);
  b.of("steel").pipe(
    [
      [-0.8, 0.94, 0.375],
      [-0.66, 0.94, 0.375],
    ],
    0.007,
    8,
  );
  b.faces.push(top("top", [0.08, 0.9055, 0], 1.36, 0.64));
}

function desk(b: Build): void {
  const steel = b.of("darkSteel");
  for (const x of [-0.74, -0.3])
    for (const z of [-0.32, 0.32])
      steel.box([x === -0.3 ? 0.74 : x, 0.36, z], [0.025, 0.36, 0.025], 0.006);
  soft(steel, [-0.1, 0.55, -0.34], 1.28, 0.12, 0.02, 0.004, 0.002);
  soft(b.of("oak"), [0, 0.72, 0], 1.6, 0.03, 0.8, 0.008, 0.005);
  // The drawer unit on the right, three drawers.
  soft(b.of("whitePlastic"), [0.48, 0.04, -0.02], 0.42, 0.66, 0.66, 0.008, 0.004);
  for (let i = 0; i < 3; i++) {
    const y = 0.06 + i * 0.215;
    soft(b.of("whitePlastic"), [0.48, y, 0.315], 0.405, 0.2, 0.02, 0.004, 0.003);
    soft(b.of("aluminium"), [0.48, y + 0.15, 0.33], 0.14, 0.018, 0.016, 0.006, 0.003);
  }
  b.faces.push(top("top", [0, 0.7505, 0], 1.52, 0.74));
}

/** A wire basket, open on top. */
function wireBasket(b: Build): void {
  const wire = b.of("steel");
  const loop = (y: number, x: number, z: number, r: number): void =>
    wire.pipe(
      [
        [-x, y, -z],
        [x, y, -z],
        [x, y, z],
        [-x, y, z],
        [-x, y, -z],
      ],
      r,
      5,
    );
  loop(0.004, 0.15, 0.11, 0.003);
  loop(0.06, 0.165, 0.122, 0.0018);
  loop(0.12, 0.18, 0.135, 0.005);
  for (let i = -5; i <= 5; i++) {
    const x = i * 0.03;
    for (const s of [-1, 1])
      wire.pipe(
        [
          [x, 0.004, s * 0.11],
          [x * 1.2, 0.12, s * 0.135],
        ],
        0.0016,
        4,
      );
    wire.pipe(
      [
        [x, 0.004, -0.11],
        [x, 0.004, 0.11],
      ],
      0.0016,
      4,
    );
  }
  for (let i = -3; i <= 3; i++)
    for (const s of [-1, 1])
      wire.pipe(
        [
          [s * 0.15, 0.004, i * 0.03],
          [s * 0.18, 0.12, i * 0.037],
        ],
        0.0016,
        4,
      );
  b.faces.push(top("inside", [0, 0.0075, 0], 0.29, 0.21));
}

function letterTray(b: Build): void {
  const black = b.of("blackPlastic");
  for (const y of [0, 0.085]) {
    soft(black, [0, y, 0], 0.25, 0.006, 0.33, 0.006, 0.002);
    for (const s of [-1, 1]) soft(black, [s * 0.122, y, 0], 0.006, 0.04, 0.33, 0.002, 0.002);
    soft(black, [0, y, -0.162], 0.25, 0.04, 0.006, 0.002, 0.002);
  }
  for (const x of [-0.118, 0.118])
    for (const z of [-0.155, 0.02]) cyl(b.of("steel"), [x, 0.03, z], 0.004, 0.06, 8);
  for (let i = 0; i < 3; i++)
    b.of("paper").box([i * 0.003, 0.0075 + i * 0.002, 0.005], [0.105, 0.0008, 0.148]);
  b.faces.push(top("top", [0, 0.0915, 0.005], 0.22, 0.3));
}

/** A low cupboard of two doors, filing inside. */
function sideboard(b: Build): void {
  legs(b.of("darkSteel"), 1.16, 0.42, 0.09, 0.04);
  soft(b.of("whitePlastic"), [0, 0.09, -0.01], 1.2, 0.6, 0.44, 0.008, 0.004);
  for (const s of [-1, 1]) {
    soft(b.of("whitePlastic"), [s * 0.299, 0.1, 0.215], 0.59, 0.58, 0.018, 0.004, 0.003);
    soft(b.of("aluminium"), [s * 0.04, 0.5, 0.232], 0.014, 0.12, 0.016, 0.006, 0.003);
  }
  soft(b.of("oak"), [0, 0.69, 0], 1.24, 0.028, 0.48, 0.006, 0.004);
  b.faces.push(
    top("top", [0, 0.7185, 0], 1.18, 0.44),
    front("front", [-0.31, 0.38, 0.2245], 0.48, 0.46),
  );
}

/** A trolley with a monitor on a post, for consoles that come to the patient. */
function serviceTrolley(b: Build): void {
  const steel = b.of("aluminium");
  for (const x of [-0.3, 0.3])
    for (const z of [-0.22, 0.22]) {
      steel.pipe(
        [
          [x, 0.1, z],
          [x, 0.9, z],
        ],
        0.014,
        8,
      );
      cyl(b.of("blackPlastic"), [x, 0, z], 0.022, 0.05, 10);
      b.of("blackPlastic").lathe(
        [
          [-0.012, 0],
          [-0.012, 0.045],
          [0.012, 0.045],
          [0.012, 0],
        ],
        18,
        [x, 0.045, z + 0.02],
        "x",
      );
    }
  for (const y of [0.25, 0.86]) soft(b.of("greyPlastic"), [0, y, 0], 0.66, 0.035, 0.5, 0.03, 0.006);
  cyl(steel, [0, 0.89, -0.16], 0.02, 0.33, 14);
  soft(b.of("blackPlastic"), [0, 1.08, -0.12], 0.52, 0.33, 0.04, 0.012, 0.004);
  label(b, 0.49, 0.295, (c, _r, w, h) => fill(c, "#05080d", 0, 0, w, h), {
    at: [0, 1.245, -0.0995],
    finish: "screenGlass",
    density: 0.3,
  });
  soft(b.of("blackPlastic"), [0, 0.895, 0.08], 0.4, 0.02, 0.14, 0.012, 0.004);
  for (let i = 0; i < 36; i++)
    b.of("greyPlastic").box(
      [-0.17 + (i % 12) * 0.031, 0.917, 0.045 + Math.floor(i / 12) * 0.034],
      [0.012, 0.003, 0.013],
    );
  b.faces.push(front("screen", [0, 1.245, -0.099], 0.49, 0.295));
}

function hookRack(b: Build): void {
  soft(b.of("oak"), [0, 0, 0.01], 0.7, 0.11, 0.02, 0.012, 0.005);
  for (let i = 0; i < 4; i++) {
    const x = -0.255 + i * 0.17;
    b.of("brass").pipe(
      curve(
        [
          [x, 0.07, 0.018],
          [x, 0.045, 0.05],
          [x, 0.05, 0.075],
          [x, 0.078, 0.082],
        ],
        6,
      ),
      0.007,
      8,
    );
    posed(b.of("brass"), { at: [x, 0.08, 0.02], rx: Math.PI / 2 }, (m) =>
      cyl(m, [0, 0, 0], 0.016, 0.008, 14),
    );
  }
  // What is hung on it covers the rail and reaches down from the hooks.
  b.faces.push(front("hooks", [0, 0.055, 0.084], 0.62, 0.1));
}

/** A plank on two iron brackets. */
function sill(b: Build): void {
  soft(b.of("oak"), [0, 0.14, 0.11], 0.9, 0.032, 0.22, 0.008, 0.005);
  for (const x of [-0.34, 0.34]) {
    const iron = b.of("darkSteel");
    iron.box([x, 0.07, 0.004], [0.014, 0.07, 0.004], 0.001);
    iron.box([x, 0.136, 0.09], [0.014, 0.004, 0.09], 0.001);
    iron.pipe(
      [
        [x, 0.015, 0.008],
        [x, 0.132, 0.155],
      ],
      0.006,
      6,
    );
  }
  b.faces.push(top("top", [0, 0.1725, 0.11], 0.86, 0.2));
}

/** A round table under a lace cloth that hangs in folds. */
function laceTable(b: Build): void {
  const wood = b.of("darkWood");
  turned(
    wood,
    [0, 0, 0],
    [
      [0, 0],
      [0, 0.04],
      [0.04, 0.035],
      [0.6, 0.028],
      [0.7, 0.05],
      [0.7, 0],
    ],
    20,
  );
  for (let i = 0; i < 3; i++)
    posed(wood, { ry: (i / 3) * TAU }, (m) =>
      m.pipe(
        curve(
          [
            [0, 0.2, 0.02],
            [0, 0.06, 0.14],
            [0, 0.018, 0.27],
          ],
          5,
        ),
        0.018,
        8,
      ),
    );
  const cloth = b.of("whitePlastic");
  const n = 72;
  const ring = (y: number, r: number, wave: number, dip = 0): V3[] =>
    Array.from({ length: n }, (_v, i) => {
      const a = (i / n) * TAU;
      const d = r * (1 + Math.sin(a * 9) * wave);
      return [Math.sin(a) * d, y - (i % 3 === 0 ? dip : 0), Math.cos(a) * d];
    });
  cloth.grid(
    [
      ring(0.55, 0.4, 0.09, 0.025),
      ring(0.62, 0.375, 0.07),
      ring(0.715, 0.33, 0),
      ring(0.722, 0.3, 0),
    ],
    true,
  );
  cloth.face(ring(0.722, 0.3, 0), [0, 1, 0]);
  // The holes of the lace, as a ring of dots near the hem.
  for (let i = 0; i < n; i += 2) {
    const a = (i / n) * TAU;
    const d = 0.385 * (1 + Math.sin(a * 9) * 0.075);
    posed(b.of("fabric"), { at: [Math.sin(a) * d, 0.605, Math.cos(a) * d], ry: a, rx: -0.4 }, (m) =>
      m.box([0, 0, 0], [0.006, 0.006, 0.001]),
    );
  }
  b.faces.push(top("top", [0, 0.7225, 0], 0.42, 0.42));
}

/** A whiteboard on a frame with castors, 2 x 1 m. */
function rollingBoard(b: Build): void {
  const alu = b.of("aluminium");
  for (const x of [-1.04, 1.04]) {
    soft(alu, [x, 0.09, 0], 0.05, 1.82, 0.05, 0.012, 0.004);
    soft(alu, [x, 0.07, 0], 0.06, 0.04, 0.6, 0.012, 0.004);
    for (const z of [-0.27, 0.27]) {
      cyl(b.of("blackPlastic"), [x, 0.05, z], 0.018, 0.025, 10);
      b.of("blackPlastic").lathe(
        [
          [-0.014, 0],
          [-0.014, 0.035],
          [0.014, 0.035],
          [0.014, 0],
        ],
        18,
        [x, 0.035, z],
        "x",
      );
    }
  }
  soft(alu, [0, 0.3, 0], 2.08, 0.04, 0.03, 0.008, 0.003);
  frameBars(alu, [0.82, -0.02], 2.0, 1.0, 0.025, 0.04);
  soft(b.of("whiteCeramic"), [0, 0.845, 0], 2.0, 1.0, 0.016, 0.002, 0.001);
  soft(alu, [0, 0.8, 0.045], 1.4, 0.012, 0.07, 0.008, 0.003);
  for (const [x, finish] of [
    [-0.3, "redPlastic"],
    [-0.15, "blueCeramic"],
  ] as const)
    posed(b.of(finish), { at: [x, 0.822, 0.055], rz: -Math.PI / 2 }, (m) =>
      cyl(m, [0, -0.055, 0], 0.01, 0.11, 12),
    );
  b.faces.push(front("board", [0, 1.345, 0.0085], 1.96, 0.96));
}

export const HOSTS: Makers = {
  signstand: thing(["sign stand"], signStand),
  easel: thing(["easel"], easel),
  pedestal: thing(["pedestal", "plinth"], pedestal),
  lectern: thing(["lectern"], lectern),
  vitrine: thing(["vitrine", "glass case"], vitrine),
  workbench: thing(["workbench"], workbench),
  desk: thing(["desk"], desk),
  wirebasket: thing(["wire basket", "basket"], wireBasket),
  lettertray: thing(["letter tray", "in tray"], letterTray),
  sideboard: thing(["sideboard", "filing cabinet", "cabinet"], sideboard),
  servicetrolley: thing(["service trolley", "trolley"], serviceTrolley),
  hookrack: thing(["hook rack", "hooks"], hookRack, { hangs: true }),
  pictureframe: {
    words: ["picture frame", "frame"],
    hangs: true,
    make: () => framed(0.3, 0.42),
  },
  windowsill: thing(["window sill", "sill"], sill, { hangs: true }),
  lacetable: thing(["round table", "lace table"], laceTable),
  rollingboard: thing(["rolling whiteboard", "easel board"], rollingBoard),
};
