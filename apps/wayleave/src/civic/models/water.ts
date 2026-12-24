/** Water, and what the city throws away. */
import { arch, type P2, type V3 } from "@vektor/shell/shape";
import { type Kit, type Model, type Moving, moved, turned } from "../kit/model";
import {
  bench,
  bush,
  circle,
  column,
  door,
  fence,
  hedge,
  lampPost,
  rect,
  spaced,
} from "../kit/parts";
import { sign } from "../kit/signs";
import { incinerator } from "./incinerator";
import { ball, flowers, sitter } from "./leisure";
import { archWindow, gallery, roundWindow } from "./power-parts";
import { sewageWorks } from "./sewage";
import { landfill, recyclingYard } from "./waste";

// The water tower: eight sides, the first looks to the road.
const EIGHTH = Math.PI / 4;
const eight = (r: number): P2[] => circle(0, 0, r, 8, Math.PI / 8);
/** From the middle to the middle of a side. */
const flat = (r: number): number => r * Math.cos(Math.PI / 8);
const SHAFT = 3.9;
const TANK = 5.5;
/** Foot and eaves of the tank. */
const [DECK, EAVES] = [17.6, 24.2];
/** The sill of the duck's window. */
const DUCK: V3 = [0, 19.7, -flat(TANK) - 0.35];
const VANE: V3 = [0, 34.9, 0];

export const waterTower: Model = {
  item: "water-tower",
  high: 36.5,
  ground: "grass",
  yard: [
    { kind: "paved", ring: eight(7.2) },
    { kind: "paved", ring: rect(0, -6.8, 3.6, 2.4) },
  ],
  trees: [
    [-6, 6],
    [6.2, 5.6],
    [-6.3, -5],
  ],
  build(kit) {
    shaft(kit);
    tank(kit);
    roof(kit);
    kiosk(kit);
    towerYard(kit);
  },
  moving: [vane(), duck()],
  lamps: [{ at: [0, 3.6, -6], range: 12, color: [30, 21, 12] }],
};

function shaft(kit: Kit): void {
  kit.both("stoneGrey").walls(eight(SHAFT + 0.7), { from: 0, to: 0.7 });
  kit.near("stone").walls(eight(SHAFT + 0.45), { from: 0.7, to: 1.4 });
  kit.near("brick").walls(eight(SHAFT), { from: 1.4, to: 15, top: false });
  kit.far("brick").walls(eight(SHAFT + 0.2), { from: 0.7, to: 15, top: false });
  const face = 2 * SHAFT * Math.sin(Math.PI / 8);
  const z = -flat(SHAFT);
  for (let k = 0; k < 8; k++)
    kit.at([0, 0, 0], k * EIGHTH, (s) => {
      // The face stands proud of a dark back, so that the tall arch is deep.
      const hole = arch(0, 1.5, face - 0.95, 12.4, 13.5, 6);
      s.near("brick").plate(
        [
          [-face / 2 - 0.14, 1.4],
          [face / 2 + 0.14, 1.4],
          [face / 2 + 0.14, 14.6],
          [-face / 2 - 0.14, 14.6],
        ],
        [hole],
        [0, 0, z - 0.17],
        [1, 0, 0],
        [0, 1, 0],
        0.34,
      );
      s.near("stone").plate(
        arch(0, 11.6, face - 0.55, 12.4, 13.75, 6),
        [arch(0, 11.6, face - 0.95, 12.4, 13.5, 6)],
        [0, 0, z - 0.38],
        [1, 0, 0],
        [0, 1, 0],
        0.14,
      );
      s.near("teal").box([0, 14.25, z - 0.36], [face + 0.34, 0.4, 0.1]);
      if (k % 2 === 0) {
        if (k !== 0) archWindow(s, [0, 2.6, z], 1.1, 2.6, 0, false);
        archWindow(s, [0, 6.7, z], 1.1, 2.4, 0, false);
        archWindow(s, [0, 10.6, z], 0.9, 2.1, 0, false);
      } else {
        roundWindow(s, [0, 11.6, z], 0.55);
        archWindow(s, [0, 4.6, z], 0.7, 1.7, 0, false);
      }
      // Dark slots at the far level: the tower keeps its stripes.
      s.far("brickDark").facing(
        [
          [-0.7, 2, z - 0.25],
          [0.7, 2, z - 0.25],
          [0.7, 13, z - 0.25],
          [-0.7, 13, z - 0.25],
        ],
        [0, 0, -1],
      );
    });
  // Buttresses on the corners, stepped once.
  for (const [i, [x, cz]] of eight(SHAFT + 0.28).entries()) {
    const yaw = -Math.atan2(x, -cz);
    kit.at([x, 0, cz], yaw, (s) => {
      s.near("brick").box([0, 4.6, -0.05], [0.66, 6.4, 0.55], false);
      s.near("stone").bar([0, 7.8, -0.22], [0, 8.4, 0.12], 0.7, 0.2, true);
      s.near("brick").box([0, 11, 0.04], [0.46, 7.2, 0.36], false);
      s.near("stone").box([0, 14.7, 0], [0.75, 0.3, 0.6]);
      if (i % 2) s.fine("zinc").box([0.1, 8, -0.38], [0.1, 15, 0.1], false);
    });
  }
  door(kit, { at: [0, 0, -flat(SHAFT) - 0.34] }, { wide: 1.3, high: 2.6, steps: 3, leaf: "teal" });
  sign(kit.near("sign"), "sorry", [0, 4.05, -flat(SHAFT) - 0.75], 2.9, 0.62);
}

/** The corbels that carry the tank, the gallery round its foot, and the tank in pale brick. */
function tank(kit: Kit): void {
  kit.near("stone").walls(eight(SHAFT + 0.35), { from: 14.6, to: 15, bottom: true });
  for (const level of ["near", "far"] as const)
    kit[level](level === "near" ? "brickPale" : "brick").walls(eight(SHAFT + 0.05), {
      from: 15,
      to: DECK,
      into: eight(TANK + 0.2),
      top: false,
    });
  // Brackets: three steps each, five on a side.
  for (let k = 0; k < 8; k++)
    kit.at([0, 0, 0], k * EIGHTH, (s) => {
      for (let i = 0; i < 4; i++) {
        const x = -1.35 + i * 0.9;
        for (let step = 0; step < 3; step++) {
          const r = SHAFT + 0.5 + step * 0.5;
          s.near(step % 2 ? "brick" : "stone").box(
            [x * (r / (SHAFT + 1)), 15.5 + step * 0.66, -flat(r) - 0.1],
            [0.3, 0.66, 0.55],
          );
        }
      }
    });
  kit.near("brickPale").walls(eight(TANK), { from: DECK, to: EAVES, top: false });
  kit.far("brickPale").walls(eight(TANK), { from: DECK, to: EAVES, top: false });
  for (const [from, to, stuff, r] of [
    [DECK, DECK + 0.45, "stone", 0.3],
    [22.7, 23.3, "teal", 0.12],
    [23.5, EAVES, "stone", 0.4],
  ] as const) {
    kit.near(stuff).walls(eight(TANK + r), { from, to, bottom: true });
    kit.far(stuff).walls(eight(TANK + r + 0.05), { from, to, top: false });
  }
  gallery(kit, [0, DECK - 0.05, 0], TANK - 0.1, 1.35, 24);
  for (const [x, z] of eight(TANK + 0.1)) {
    const yaw = -Math.atan2(x, -z);
    kit.at([x, 0, z], yaw, (s) => {
      s.near("stone").box([0, 20.9, 0], [0.55, 5.6, 0.34], false);
      s.near("stone").box([0, 23.35, -0.1], [0.75, 0.3, 0.45]);
    });
  }
  for (let k = 0; k < 8; k++)
    kit.at([0, 0, 0], k * EIGHTH, (s) => {
      const z = -flat(TANK);
      if (k === 0) return duckWindow(s, z);
      for (const x of [-0.95, 0.95]) archWindow(s, [x, 19.4, z], 1.05, 2.6, 0, false);
      s.far("glass").facing(
        [
          [-1.4, 19.4, z - 0.06],
          [1.4, 19.4, z - 0.06],
          [1.4, 22, z - 0.06],
          [-1.4, 22, z - 0.06],
        ],
        [0, 0, -1],
      );
      // Little pendants under the eaves.
      for (let i = -3; i <= 3; i++)
        s.fine("stone").box([i * 0.55, 23.4, z - 0.3], [0.16, 0.2, 0.2]);
    });
}

/** The top window, wide open: whoever lives in the tank looks out. */
function duckWindow(s: Kit, z: number): void {
  s.near("black").facing(
    arch(0, 19.6, 2.3, 21.6, 22.6, 6).map(([x, y]): V3 => [x, y, z - 0.05]),
    [0, 0, -1],
  );
  s.near("stone").plate(
    arch(0, 19.4, 2.8, 21.6, 22.85, 6),
    [arch(0, 19.6, 2.3, 21.6, 22.6, 6)],
    [0, 0, z - 0.14],
    [1, 0, 0],
    [0, 1, 0],
    0.3,
  );
  s.near("stone").box([0, 19.45, z - 0.35], [3.1, 0.25, 0.75]);
  // Shutters thrown back against the wall.
  for (const side of [-1, 1]) {
    s.near("teal").box([side * 1.68, 20.9, z - 0.2], [0.5, 2.5, 0.1]);
    for (const y of [20.1, 20.9, 21.7])
      s.fine("white").box([side * 1.68, y, z - 0.27], [0.4, 0.07, 0.04]);
  }
  s.far("black").facing(
    [
      [-1.1, 19.6, z - 0.08],
      [1.1, 19.6, z - 0.08],
      [1.1, 22.4, z - 0.08],
      [-1.1, 22.4, z - 0.08],
    ],
    [0, 0, -1],
  );
}

/** It looks about, and nods. */
function duck(): Moving {
  const [x, y, z] = DUCK;
  return {
    build(kit) {
      ball(kit.near("yellow"), [x, y + 0.62, z + 0.15], [0.85, 0.62, 0.8], 14, 8);
      ball(kit.near("yellow"), [x, y + 1.6, z - 0.3], [0.56, 0.54, 0.54], 14, 8);
      ball(kit.near("orange"), [x, y + 1.48, z - 0.86], [0.32, 0.11, 0.28], 10, 4);
      ball(kit.near("orange"), [x, y + 1.33, z - 0.78], [0.25, 0.07, 0.2], 8, 3);
      for (const s of [-1, 1]) {
        ball(kit.fine("white"), [x + s * 0.24, y + 1.76, z - 0.74], [0.13, 0.14, 0.08], 8, 4);
        ball(kit.fine("black"), [x + s * 0.23, y + 1.76, z - 0.81], [0.07, 0.08, 0.04], 6, 3);
        ball(kit.near("yellow"), [x + s * 0.8, y + 0.7, z + 0.1], [0.16, 0.34, 0.5], 8, 4);
      }
    },
    move(m, now) {
      const t = now.time * 0.7 + now.seed * 9;
      turned(m, "y", 0.3 * Math.sin(t) * Math.sin(t * 0.37), DUCK);
      moved(m, 0, 0.05 * Math.sin(t * 2.6), 0);
    },
  };
}

function roof(kit: Kit): void {
  const rings: readonly P2[] = [
    [EAVES, TANK + 0.75],
    [24.7, TANK + 0.15],
    [26.4, 4.3],
    [28.2, 2.75],
    [29.8, 1.75],
  ];
  kit.near("zinc").walls(eight(TANK + 0.82), { from: EAVES - 0.1, to: EAVES + 0.08, bottom: true });
  for (let i = 1; i < rings.length; i++) {
    const [a, b] = [rings[i - 1]!, rings[i]!];
    kit.near("copper").walls(eight(a[1]), { from: a[0], to: b[0], into: eight(b[1]), top: false });
  }
  kit.far("copper").walls(eight(TANK + 0.75), {
    from: EAVES,
    to: 27,
    into: eight(3.6),
    top: false,
  });
  kit.far("copper").walls(eight(3.6), { from: 27, to: 29.8, into: eight(1.75), top: false });
  // Ribs on the eight ridges.
  for (let k = 0; k < 8; k++) {
    const a = Math.PI / 8 + k * EIGHTH;
    const at = ([y, r]: P2): V3 => [Math.cos(a) * r, y + 0.05, Math.sin(a) * r];
    kit.near("copper").bars(rings.map(at), 0.22, 0.18);
  }
  // A round window in a little gable to each of the four winds.
  for (let k = 0; k < 4; k++)
    kit.at([0, 0, 0], k * 2 * EIGHTH, (s) => {
      const z = -4.75;
      s.near("copper").plate(
        [
          [-1, 24.6],
          [1, 24.6],
          [1, 25.9],
          [0, 26.9],
          [-1, 25.9],
        ],
        [],
        [0, 0, z + 0.35],
        [1, 0, 0],
        [0, 1, 0],
        1.3,
      );
      for (const side of [-1, 1])
        s.near("white").bar([side * 1.18, 25.75, z - 0.34], [0, 26.95, z - 0.34], 0.16, 0.14, true);
      roundWindow(s, [0, 25.5, z - 0.3], 0.45);
    });
  lantern(kit);
}

function lantern(kit: Kit): void {
  kit.near("stone").walls(eight(2), { from: 29.6, to: 30, bottom: true });
  kit.near("glassWarm").walls(eight(1.25), { from: 30, to: 31.8, top: false });
  kit.far("glassWarm").walls(eight(1.4), { from: 29.8, to: 31.8, top: false });
  for (const [x, z] of eight(1.42)) kit.near("white").box([x, 30.9, z], [0.22, 1.8, 0.22], false);
  kit.near("teal").walls(eight(1.7), { from: 31.7, to: 32.05, bottom: true });
  kit.both("copper").lathe(
    [0, 32.05, 0],
    [
      [0, 1.75],
      [0.45, 1.45],
      [1.05, 0.95],
      [1.45, 0.35],
      [1.75, 0.12],
    ],
    8,
  );
  kit.near("gold").lathe(
    [0, 33.7, 0],
    [
      [0, 0.1],
      [0.18, 0.32],
      [0.45, 0.28],
      [0.6, 0.05],
    ],
    10,
  );
  kit.both("steelDark").box([0, 34.9, 0], [0.12, 1.6, 0.12], false);
  for (const [a, b] of [
    [0.8, 0],
    [0, 0.8],
  ] as const) {
    kit.near("gold").bar([-a, 34.45, -b], [a, 34.45, b], 0.07);
    for (const s of [-1, 1]) kit.fine("gold").box([s * a, 34.45, s * b], [0.18, 0.18, 0.18]);
  }
}

/** The weather vane: a golden fish, nose into the wind. */
function vane(): Moving {
  const [x, y, z] = VANE;
  return {
    build(kit) {
      const s = kit.near("gold");
      s.bar([x, y + 0.6, z - 1.3], [x, y + 0.6, z + 1.2], 0.09, 0.09, true);
      s.plate(
        [
          [-1.25, 0],
          [-0.75, 0.34],
          [-0.1, 0.32],
          [0.45, 0.07],
          [0.95, 0.5],
          [0.85, 0],
          [0.95, -0.5],
          [0.45, -0.07],
          [-0.1, -0.32],
          [-0.75, -0.34],
        ],
        [],
        [x, y + 1.05, z],
        [0, 0, 1],
        [0, 1, 0],
        0.08,
      );
      for (const side of [-1, 1])
        kit.fine("black").box([x + side * 0.06, y + 1.15, z - 0.85], [0.03, 0.1, 0.1]);
    },
    move(m, now) {
      turned(m, "y", now.windTurn + 0.12 * Math.sin(now.time * 1.7 + now.seed * 5), VANE);
    },
  };
}

/** What the good years added: a glass room with a planted roof at the back, where one reads the meters in comfort. */
function kiosk(kit: Kit): void {
  const out = rect(0, 4.9, 5.6, 3.6);
  kit.near("concrete").walls(rect(0, 4.9, 5.8, 3.8), { from: 0, to: 0.35 });
  kit.near("glassFront").walls(out, { from: 0.35, to: 3.6, top: false, storey: 3.2, bay: 1.4 });
  kit.far("glassFront").walls(out, { from: 0, to: 3.6, top: false });
  kit.both("wood").box([0, 3.75, 4.95], [6.2, 0.3, 4.2]);
  kit.both("grass").flat(rect(0, 4.95, 5.8, 3.8), 3.93);
  for (const x of [-2.1, -0.7, 0.9, 2.2]) bush(kit, [x, 3.6, 5.4 + (x % 1) * 0.5], 0.38);
  kit.near("lineTeal").line(
    [
      [3.3, 0, 3.6],
      [3.3, 4.6, 3.6],
      [2.4, 4.6, 3.3],
    ],
    0.14,
    0,
    6,
  );
}

function towerYard(kit: Kit): void {
  fence(
    kit,
    [
      [-2, 0, -7.6],
      [-7.6, 0, -7.6],
      [-7.6, 0, 7.6],
      [7.6, 0, 7.6],
      [7.6, 0, -7.6],
      [2, 0, -7.6],
    ],
    1.2,
    "lineDark",
  );
  for (const x of [-2, 2]) {
    kit.near("brick").box([x, 0.9, -7.5], [0.6, 1.8, 0.6], false);
    kit.near("stone").box([x, 1.9, -7.5], [0.8, 0.2, 0.8]);
    ball(kit.near("teal"), [x, 2.25, -7.5], [0.28, 0.28, 0.28], 10, 5);
  }
  lampPost(kit, [-2.9, 0, -6.4], 3.6);
  bench(kit, { at: [5.6, 0, -3.4], yaw: -Math.PI / 2 - 0.35 });
  hedge(kit, [-7, -6.9], [-3.6, -6.9], 0.8);
  hedge(kit, [3.6, -6.9], [7, -6.9], 0.8);
  flowers(
    kit,
    [
      [-6.9, -2.5],
      [-6.9, 2.5],
    ],
    0.9,
  );
  for (const [x, z] of [
    [-5.2, -5.9],
    [5.4, -5.8],
    [6.9, 1.5],
  ] as const)
    bush(kit, [x, 0, z], 0.6);
}

// The pumping station.
const [X0, X1, Z0, Z1, TOP] = [-9, 4, -4, 7, 7];
const MX = (X0 + X1) / 2;
const MZ = (Z0 + Z1) / 2;
const WHEEL: V3 = [MX - 0.3, 3.3, -1.9];
const WHEEL_R = 2.35;
/** The basin's inner water: x and z from and to. */
const BASIN = [6.4, 11.2, -7, 9.5] as const;
const TAP: P2 = [-10.6, -5.4];

export const pumpStation: Model = {
  item: "pump-station",
  high: 19,
  ground: "grass",
  yard: [
    { kind: "paved", ring: rect(-2.5, -8, 17, 8) },
    { kind: "paved", ring: rect(8.8, 1.2, 6.4, 18.4) },
  ],
  trees: [
    [-9.5, 9.5],
    [1, 10],
    [-10, -9.8],
  ],
  build(kit) {
    hall(kit);
    portico(kit);
    dome(kit);
    engine(kit);
    basin(kit);
    tap(kit);
    angler(kit);
    stationYard(kit);
  },
  moving: [flywheel(), crank()],
  smoke: [{ at: [BASIN[0] + 1.6, 1, 5], kind: "splash", rate: 6, up: 1.2 }],
  lamps: [
    { at: [MX, 5.2, -1], range: 14, color: [36, 24, 12] },
    { at: [-2.5, 3.5, -9], range: 12, color: [28, 22, 14] },
  ],
};

/** One wall of the hall: a drawing with arched holes, a pane with mullions in each. */
function arcade(
  kit: Kit,
  wide: number,
  holes: readonly (readonly [x: number, w: number, foot: number, top: number])[],
): void {
  const drawn = holes.map(([x, w, foot, top]) => arch(x, foot, w, top - w / 2, top, 6));
  kit.near("brick").plate(
    [
      [-wide / 2, 0.8],
      [wide / 2, 0.8],
      [wide / 2, TOP],
      [-wide / 2, TOP],
    ],
    drawn,
    [0, 0, 0.2],
    [1, 0, 0],
    [0, 1, 0],
    0.4,
  );
  holes.forEach(([x, w, foot, top], i) => {
    const spring = top - w / 2;
    kit.near("clear").facing(
      drawn[i]!.map(([a, b]): V3 => [a, b, 0.24]),
      [0, 0, -1],
    );
    kit
      .near("stone")
      .plate(
        arch(x, spring - 0.1, w + 0.55, spring, top + 0.28, 6),
        [arch(x, spring - 0.1, w, spring, top, 6)],
        [0, 0, -0.06],
        [1, 0, 0],
        [0, 1, 0],
        0.14,
      );
    kit.near("stone").box([x, foot - 0.12, -0.05], [w + 0.5, 0.24, 0.35]);
    kit.near("teal").box([x, top + 0.2, -0.16], [0.36, 0.55, 0.16]);
    for (const dx of w > 2 ? [-w / 4, 0, w / 4] : [0])
      kit
        .near("steelWhite")
        .box([x + dx, (foot + spring) / 2, 0.18], [0.07, spring - foot, 0.07], false);
    for (let y = foot + 1.5; y < spring + 0.1; y += 1.5)
      kit.fine("steelWhite").box([x, y, 0.18], [w, 0.06, 0.06]);
    kit.near("steelWhite").box([x, spring, 0.18], [w, 0.1, 0.1]);
    for (let a = 1; a < 6; a++) {
      const turn = (a / 6) * Math.PI;
      kit
        .fine("steelWhite")
        .bar(
          [x, spring, 0.18],
          [x + (Math.cos(turn) * w) / 2, spring + (Math.sin(turn) * w) / 2, 0.18],
          0.05,
        );
    }
    kit.far("glassWarm").facing(
      [
        [x - w / 2, foot, -0.03],
        [x + w / 2, foot, -0.03],
        [x + w / 2, top - 0.3, -0.03],
        [x - w / 2, top - 0.3, -0.03],
      ],
      [0, 0, -1],
    );
  });
  kit.far("brick").facing(
    [
      [-wide / 2, 0, 0],
      [wide / 2, 0, 0],
      [wide / 2, TOP, 0],
      [-wide / 2, TOP, 0],
    ],
    [0, 0, -1],
  );
}

function hall(kit: Kit): void {
  const [w, d] = [X1 - X0, Z1 - Z0];
  kit.near("stoneGrey").walls(rect(MX, MZ, w + 0.3, d + 0.3), { from: 0, to: 0.8, top: false });
  kit.near("paving").flat(rect(MX, MZ, w, d), 0.82);
  kit.at([MX, 0, Z0], 0, (k) =>
    arcade(k, w, [
      [-4.65, 1.7, 1.3, 5.4],
      [0, 5.6, 0.9, 6.3],
      [4.65, 1.7, 1.3, 5.4],
    ]),
  );
  kit.at([MX, 0, Z1], Math.PI, (k) =>
    arcade(k, w, [
      [-4, 2.2, 1.6, 5.8],
      [0, 2.2, 1.6, 5.8],
      [4, 2.2, 1.6, 5.8],
    ]),
  );
  const sides: [number, number][] = [
    [X0, Math.PI / 2],
    [X1, -Math.PI / 2],
  ];
  for (const [x, yaw] of sides)
    kit.at([x, 0, MZ], yaw, (k) =>
      arcade(k, d, [
        [-2.8, 2.6, 1.6, 6],
        [2.8, 2.6, 1.6, 6],
      ]),
    );
  // Piers at the corners, a teal band under the cornice, a parapet.
  for (const x of [X0, X1])
    for (const z of [Z0, Z1]) {
      kit.both("stone").box([x, TOP / 2, z], [0.95, TOP, 0.95], false);
      for (let y = 1.6; y < 6; y += 1.1) kit.fine("stone").box([x, y, z], [1.08, 0.5, 1.08]);
    }
  kit.near("teal").walls(rect(MX, MZ, w + 0.3, d + 0.3), { from: TOP - 0.55, to: TOP, top: false });
  kit
    .both("stone")
    .walls(rect(MX, MZ, w + 1.1, d + 1.1), { from: TOP, to: TOP + 0.5, bottom: true });
  kit.near("zinc").flat(rect(MX, MZ, w + 0.4, d + 0.4), TOP + 0.52);
  // Urns at the back corners.
  for (const [x, z] of [
    [X0, Z0],
    [X1, Z0],
    [X0, Z1],
    [X1, Z1],
  ] as const)
    kit.near("stone").lathe(
      [x, TOP + 0.5, z],
      [
        [0, 0.34],
        [0.25, 0.18],
        [0.55, 0.44],
        [0.95, 0.36],
        [1.05, 0.12],
        [1.35, 0.02],
      ],
      10,
    );
}

/** Four columns, an entablature with the name, a pediment with a golden drop. */
function portico(kit: Kit): void {
  const z = Z0 - 0.9;
  for (const x of [-5.95, -3.35, 3.35, 5.95]) column(kit, [MX + x, 0.5, z], 6, 0.34, "stone");
  kit.near("stoneGrey").box([MX, 0.25, z - 0.1], [13.4, 0.5, 1.7], false);
  for (let i = 0; i < 2; i++)
    kit.near("stoneGrey").box([MX, 0.08 + i * 0.16, z - 1.4 + i * 0.3], [6 - i, 0.16, 0.7], false);
  kit.both("stone").box([MX, 7, z + 0.2], [13.2, 1, 1.7]);
  kit.near("stone").box([MX, 7.58, z + 0.1], [13.6, 0.18, 2.1]);
  sign(kit.near("sign"), "pumps", [MX, 7, z - 0.67], 5.6, 0.8);
  const gable: P2[] = [
    [-4.6, 7.65],
    [4.6, 7.65],
    [0, 10.1],
  ];
  for (const level of ["near", "far"] as const)
    kit[level]("stone").plate(gable, [], [MX, 0, z + 0.2], [1, 0, 0], [0, 1, 0], 1.1);
  for (const s of [-1, 1])
    kit.near("copper").bar([MX + s * 5.1, 7.65, z + 0.1], [MX, 10.35, z + 0.1], 1.6, 0.22, true);
  const drop: P2[] = [
    ...Array.from({ length: 9 }, (_, i): P2 => {
      const a = Math.PI + (i / 8) * Math.PI;
      return [Math.cos(a) * 0.5, 8.45 + Math.sin(a) * 0.5];
    }),
    [0, 9.5],
  ];
  kit.near("teal").facing(
    drop.map(([x, y]): V3 => [MX + x, y, z - 0.38]),
    [0, 0, -1],
  );
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++)
      kit.fine("gold").box([MX + s * (1 + i * 0.6), 8.2 - i * 0.13, z - 0.38], [0.45, 0.1, 0.05]);
}

/** A drum with round windows, the copper dome, a lantern, and a golden drop on top. */
function dome(kit: Kit): void {
  const at = (r: number): P2[] => circle(MX, MZ, r, 16);
  kit.near("stoneGrey").walls(at(5), { from: TOP + 0.4, to: TOP + 1.1 });
  kit.near("brick").walls(at(4.5), { from: TOP + 1.1, to: 10.8, top: false });
  kit.far("brick").walls(circle(MX, MZ, 4.6, 8), { from: TOP + 0.4, to: 11, top: false });
  for (let k = 0; k < 8; k++)
    kit.at([MX, 0, MZ], (k / 8) * Math.PI * 2, (s) => {
      roundWindow(s, [0, 9.45, -4.55], 0.7);
    });
  for (const [x, z] of circle(MX, MZ, 4.55, 8, Math.PI / 8))
    kit.near("stone").box([x, 9.45, z], [0.45, 2.7, 0.45], false);
  kit.near("teal").walls(at(4.65), { from: 10.55, to: 10.85, top: false });
  kit.near("stone").walls(at(4.95), { from: 10.85, to: 11.25, bottom: true });
  const curve: P2[] = Array.from({ length: 8 }, (_, i): P2 => {
    const a = (i / 7) * 1.36;
    return [11.2 + Math.sin(a) * 4.6, Math.cos(a) * 4.6];
  });
  kit.near("copper").lathe([MX, 0, MZ], curve, 24);
  kit.far("copper").lathe(
    [MX, 0, MZ],
    [
      [11, 4.7],
      [14, 3.4],
      [15.8, 0.9],
    ],
    8,
  );
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    kit.near("copper").bars(
      curve.map(([y, r]): V3 => [MX + Math.cos(a) * (r + 0.02), y, MZ + Math.sin(a) * (r + 0.02)]),
      0.14,
      0.14,
    );
  }
  kit.near("stone").walls(at(1.3), { from: 15.5, to: 15.95 });
  kit.near("glassWarm").walls(circle(MX, MZ, 0.8, 8), { from: 15.9, to: 17, top: false });
  for (const [x, z] of circle(MX, MZ, 0.95, 8))
    kit.near("white").box([x, 16.45, z], [0.15, 1.1, 0.15], false);
  kit.near("copper").lathe(
    [MX, 17, MZ],
    [
      [0, 1.25],
      [0.35, 0.95],
      [0.75, 0.45],
      [0.95, 0.1],
    ],
    8,
  );
  kit.far("copper").lathe(
    [MX, 15.6, MZ],
    [
      [0, 1.2],
      [2.4, 1.1],
      [3.4, 0.01],
    ],
    6,
  );
  kit.near("gold").lathe(
    [MX, 17.9, MZ],
    [
      [0, 0.1],
      [0.18, 0.34],
      [0.42, 0.34],
      [0.7, 0.18],
      [1.1, 0.01],
    ],
    8,
  );
}

/** What stands still of the engine: its bed, bearings, the cylinder and the riser. */
function engine(kit: Kit): void {
  const [x, y, z] = WHEEL;
  kit.near("concreteDark").box([x + 1, 1.05, z + 0.55], [7.4, 0.5, 1.6], false);
  for (const dz of [0.6])
    for (const s of [-1, 1])
      kit.near("steelGreen").bar([x + s * 1.1, 0.9, z + dz], [x, y, z + dz], 0.35, 0.3, true);
  kit.near("steelGreen").pipe(
    [
      [x + 2.9, 1.9, z - 0.05],
      [x + 4.7, 1.9, z - 0.05],
    ],
    0.65,
    12,
  );
  for (const dx of [2.9, 3.8, 4.7])
    kit.near("bronze").pipe(
      [
        [x + dx, 1.9, z - 0.05],
        [x + dx + 0.12, 1.9, z - 0.05],
      ],
      0.72,
      12,
    );
  kit.near("red").pipe(
    [
      [x + 3.8, 2.4, z],
      [x + 3.8, 4.4, z],
      [x + 3.8, 4.4, 4],
      [x + 3.8, 0.8, 4],
    ],
    0.3,
    8,
  );
  // A second pump behind, under its own dome, and a lamp over all.
  for (const px of [MX - 3, MX + 3]) {
    kit.near("steelBlue").lathe(
      [px, 0.8, 4],
      [
        [0, 1.2],
        [1.8, 1.2],
        [2.4, 0.8],
        [2.7, 0.02],
      ],
      14,
    );
    kit.near("bronze").lathe(
      [px, 2.4, 4],
      [
        [0, 1.26],
        [0.16, 1.26],
      ],
      14,
    );
  }
  kit.near("lampWarm").box([MX, 6.4, z + 1], [3.4, 0.14, 0.5]);
  kit.near("teal").box([MX, 1.4, Z1 - 0.5], [X1 - X0 - 1, 1.1, 0.1]);
}

function flywheel(): Moving {
  const [x, y, z] = WHEEL;
  const at = (i: number, n: number, q: number): V3 => {
    const a = (i / n) * Math.PI * 2;
    return [x + Math.cos(a) * q, y + Math.sin(a) * q, z];
  };
  return {
    build(kit) {
      kit.near("steelRed").pipe(
        Array.from({ length: 25 }, (_, i) => at(i, 24, WHEEL_R)),
        0.2,
        8,
      );
      kit.near("chrome").pipe(
        Array.from({ length: 25 }, (_, i) => at(i, 24, WHEEL_R - 0.26)),
        0.06,
        5,
      );
      for (let i = 0; i < 6; i++)
        kit.near("steelRed").bar(at(i, 6, 0.2), at(i, 6, WHEEL_R - 0.1), 0.17, 0.17);
      kit.near("gold").pipe(
        [
          [x, y, z - 0.3],
          [x, y, z + 0.6],
        ],
        0.36,
        10,
      );
      kit.near("chrome").box([x + 0.85, y, z - 0.3], [0.24, 0.24, 0.3]);
    },
    move(m, now) {
      turned(m, "z", now.time * 1.6 + now.seed * 6.28, WHEEL);
    },
  };
}
/** The crosshead runs in and out of the cylinder. */
function crank(): Moving {
  const [x, , z] = WHEEL;
  return {
    build(kit) {
      kit.near("chrome").pipe(
        [
          [x + 1.6, 1.9, z - 0.05],
          [x + 3.6, 1.9, z - 0.05],
        ],
        0.14,
        8,
      );
      kit.near("bronze").box([x + 1.6, 1.9, z - 0.05], [0.5, 0.6, 0.45]);
    },
    move(m, now) {
      turned(m, "y", 0, WHEEL);
      m[12] = Math.cos(now.time * 1.6 + now.seed * 6.28) * 0.6;
    },
  };
}

/** The basin with its stone rim, two great pipes from it into the hall, and the spout that returns too much. */
function basin(kit: Kit): void {
  const [a, b, c, d] = BASIN;
  const [x, z] = [(a + b) / 2, (c + d) / 2];
  for (const level of ["near", "far"] as const) {
    const s = kit[level]("stone");
    s.box([x, 0.45, c - 0.3], [b - a + 1.2, 0.9, 0.6], false);
    s.box([x, 0.45, d + 0.3], [b - a + 1.2, 0.9, 0.6], false);
    s.box([a - 0.3, 0.45, z], [0.6, 0.9, d - c], false);
    s.box([b + 0.3, 0.45, z], [0.6, 0.9, d - c], false);
    kit[level]("water").flat(rect(x, z, b - a, d - c), 0.6);
  }
  kit.near("teal").box([a - 0.62, 0.55, z], [0.06, 0.3, d - c]);
  for (const pz of [-1, 2.4]) {
    kit.near("steelGreen").pipe(
      [
        [X1, 1.7, pz],
        [a + 1, 1.7, pz],
        [a + 1.5, 1.3, pz],
        [a + 1.5, 0.3, pz],
      ],
      0.55,
      12,
    );
    for (const px of [X1 + 0.35, 5, a + 0.6])
      kit.near("steelDark").pipe(
        [
          [px, 1.7, pz],
          [px + 0.16, 1.7, pz],
        ],
        0.68,
        12,
      );
    // The valve's wheel.
    kit.near("red").pipe(
      Array.from({ length: 11 }, (_, i): V3 => {
        const t = (i / 10) * Math.PI * 2;
        return [5 + Math.cos(t) * 0.45, 2.85, pz + Math.sin(t) * 0.45];
      }),
      0.06,
      5,
    );
    kit.near("steelDark").bar([5, 2.2, pz], [5, 2.85, pz], 0.1);
    kit.fine("red").box([5, 2.85, pz], [0.9, 0.06, 0.06]);
    kit.near("concrete").box([5.2, 0.55, pz], [0.5, 1.1, 0.8], false);
  }
  // The spout: a bronze lion's mouth on a little stele.
  kit.near("stone").box([a + 1.6, 1.1, d + 0.1], [1.2, 2.2, 0.5], false);
  kit.near("stone").box([a + 1.6, 2.3, d + 0.1], [1.5, 0.22, 0.7]);
  ball(kit.near("bronze"), [a + 1.6, 1.6, d - 0.2], [0.32, 0.32, 0.2], 10, 5);
  kit.near("bronze").pipe(
    [
      [a + 1.6, 1.5, d - 0.2],
      [a + 1.6, 1.45, d - 0.9],
    ],
    0.09,
    6,
  );
  kit.fine("foam").pipe(
    [
      [a + 1.6, 1.42, d - 0.92],
      [a + 1.6, 1.25, d - 1.35],
      [a + 1.6, 0.62, d - 1.55],
    ],
    0.05,
    5,
  );
  // Lilies.
  for (const [px, pz] of [
    [7.6, -5],
    [10, -3.4],
    [9.4, -5.8],
    [10.3, 6.6],
    [7.4, 0.6],
  ] as const) {
    kit.fine("green").flat(circle(px, pz, 0.34, 8), 0.63);
    ball(kit.fine("white"), [px + 0.08, 0.7, pz], [0.11, 0.1, 0.11], 6, 2, 0);
  }
  for (const [px, pz] of [
    [11.6, 9.9],
    [11.6, -7.4],
  ] as const)
    bush(kit, [px - 0.4, 0, pz + 0.3], 0.55);
}

/** Only in the pumping station is the water not for you to take: the tap outside, and the bucket. */
function tap(kit: Kit): void {
  const [x, z] = TAP;
  kit.near("stone").box([x, 0.7, z + 0.25], [0.5, 1.4, 0.3], false);
  kit.near("bronze").pipe(
    [
      [x, 1.1, z + 0.15],
      [x, 1.1, z - 0.3],
      [x, 0.92, z - 0.36],
    ],
    0.06,
    6,
  );
  kit.fine("red").box([x, 1.24, z - 0.12], [0.26, 0.07, 0.07]);
  kit.fine("bronze").box([x, 1.18, z - 0.12], [0.05, 0.12, 0.05]);
  kit.near("chrome").lathe(
    [x, 0.04, z - 0.38],
    [
      [0, 0.22],
      [0.46, 0.3],
      [0.5, 0.32],
      [0.46, 0.27],
      [0.06, 0.2],
    ],
    12,
  );
  kit.near("water").flat(circle(x, z - 0.38, 0.26, 12), 0.4);
  kit.fine("lineDark").line(
    Array.from({ length: 7 }, (_, i): V3 => {
      const a = (i / 6) * Math.PI;
      return [x + Math.cos(a) * 0.3, 0.52 + Math.sin(a) * 0.22, z - 0.38];
    }),
    0.014,
  );
  // One drop on its way, and the puddle it has made.
  ball(kit.fine("foam"), [x, 0.7, z - 0.36], [0.03, 0.06, 0.03], 5, 3);
  kit.fine("water").flat(circle(x + 0.3, z - 0.5, 0.45, 9), 0.06);
}

/** He has a permit, he says. */
function angler(kit: Kit): void {
  const [x, z] = [BASIN[1] + 0.35, -1.5];
  const yaw = Math.PI / 2;
  sitter(kit, [x, 1.02, z], yaw, "green", "blue");
  kit.fine("yellow").lathe(
    [x, 1.98, z],
    [
      [0, 0.26],
      [0.04, 0.14],
      [0.2, 0.11],
      [0.24, 0.02],
    ],
    9,
  );
  kit.fine("lineDark").line(
    [
      [x - 0.3, 1.3, z],
      [x - 2.6, 2.7, z - 0.2],
    ],
    0.025,
  );
  kit.fine("lineWhite").line(
    [
      [x - 2.6, 2.7, z - 0.2],
      [x - 2.9, 0.66, z - 0.3],
    ],
    0.006,
  );
  ball(kit.fine("red"), [x - 2.9, 0.66, z - 0.3], [0.09, 0.09, 0.09], 6, 3);
  kit.fine("steelBlue").box([x + 0.05, 1.05, z + 0.8], [0.45, 0.3, 0.5], false);
}

function stationYard(kit: Kit): void {
  fence(
    kit,
    [
      [-5.5, 0, -11.6],
      [-11.6, 0, -11.6],
      [-11.6, 0, 11.6],
      [11.8, 0, 11.6],
      [11.8, 0, -11.6],
      [0.5, 0, -11.6],
    ],
    1.3,
    "lineDark",
  );
  for (const x of [-5.5, 0.5]) {
    kit.near("brick").box([x, 0.9, -11.5], [0.7, 1.8, 0.7], false);
    kit.near("teal").box([x, 1.92, -11.5], [0.9, 0.24, 0.9]);
    ball(kit.near("stone"), [x, 2.3, -11.5], [0.32, 0.32, 0.32], 10, 5);
  }
  for (const [x, z] of spaced(
    [
      [-7, 0, -11],
      [-11, 0, -11],
    ],
    1.6,
  ).map(([a, , c]): P2 => [a, c]))
    bush(kit, [x, 0, z], 0.55);
  hedge(kit, [1.6, -11], [5.5, -11], 0.8);
  flowers(
    kit,
    [
      [-10.6, -2],
      [-10.6, 3],
      [-10.6, 7],
    ],
    1,
  );
  flowers(
    kit,
    [
      [-7.5, 9],
      [-2.5, 9.3],
      [2.5, 9],
    ],
    0.9,
  );
  lampPost(kit, [-7, 0, -8.6], 3.8);
  lampPost(kit, [2, 0, -8.6], 3.8);
  bench(kit, { at: [3.6, 0, -8.2], yaw: -0.4 });
  for (const x of [-7.4, 2.4]) bush(kit, [x, 0, -5.8], 0.6, 0.3);
}

export const waterModels: readonly Model[] = [
  waterTower,
  pumpStation,
  sewageWorks,
  incinerator,
  recyclingYard,
  landfill,
];
