/** Central station: a head house of stone towards the town, a shed of iron and glass over the tracks behind it. */
import { arch, type P2, type V3 } from "@vektor/shell/shape";
import { type Kit, type Model, type Moving, moved, turned } from "../kit/model";
import { bench, bicycles, bush, lampPost, pitched, railing, rect, vehicle } from "../kit/parts";
import { sign } from "../kit/signs";
import type { StuffName } from "../kit/stuffs";
import { band, pane } from "./care-parts";
import { ball } from "./leisure";
import { archWindow } from "./power-parts";

/** The head house: the middle stands forward, the wings step back, pavilions close them. */
const FACE = -15;
const WING = -13;
const BACK = -4.4;
/** The shed: its arches span z, the trains run along x under them. */
const [SHED, SPAN, SPRING, RISE, ENDS] = [7.4, 11.2, 5.2, 9.6, 30];
const [TRACK_A, TRACK_B] = [3.8, 13.8];
const CLOCK: V3 = [0, 16.9, FACE - 0.42];
/** Seconds of one round of the train: waits, leaves, waits outside, comes back. */
const ROUND = 44;
/** How far the train draws out to +x. */
const OUT = 27;

const smooth = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};
const phase = (time: number, seed: number): number => (time + seed * ROUND) % ROUND;

/** A point of the shed's vault, `t` from the front foot (0) over the top to the back foot (1). */
const vault = (x: number, t: number, more = 0): V3 => [
  x,
  SPRING + Math.sin(t * Math.PI) * (RISE + more),
  SHED - Math.cos(t * Math.PI) * (SPAN + more),
];
/** A strip of the vault from t0 to t1, faced outwards. */
function skin(
  kit: Kit,
  level: "near" | "far",
  stuff: StuffName,
  t0: number,
  t1: number,
  n: number,
  more = 0,
): void {
  kit[level](stuff).grid(
    Array.from({ length: n + 1 }, (_, i): V3[] => {
      const t = t0 + ((t1 - t0) * i) / n;
      return [vault(ENDS, t, more), vault(-ENDS, t, more)];
    }),
  );
}

function shed(kit: Kit): void {
  // Sheet at the feet, glass above, a raised lantern along the ridge.
  for (const [a, b] of [
    [0, 0.12],
    [0.92, 1],
  ] as const)
    skin(kit, "near", "zinc", a, b, 2);
  skin(kit, "near", "clear", 0.12, 0.43, 4);
  skin(kit, "near", "clear", 0.57, 0.92, 5);
  skin(kit, "near", "copper", 0.43, 0.57, 3, 0.75);
  skin(kit, "far", "zinc", 0, 0.43, 3);
  skin(kit, "far", "copper", 0.43, 0.57, 2, 0.75);
  skin(kit, "far", "zinc", 0.57, 1, 3);
  for (const t of [0.43, 0.57])
    for (const level of ["near", "far"] as const)
      kit[level](level === "near" ? "glassWarm" : "zinc").facing(
        [vault(-ENDS, t), vault(ENDS, t), vault(ENDS, t, 0.75), vault(-ENDS, t, 0.75)],
        [0, 0, t < 0.5 ? -1 : 1],
      );
  for (let x = -ENDS; x <= ENDS; x += 7.5) {
    for (let i = 0; i < 12; i++)
      kit.near("steelGreen").bar(vault(x, i / 12, 0.08), vault(x, (i + 1) / 12, 0.08), 0.28, 0.3);
    for (const z of [SHED - SPAN, SHED + SPAN]) {
      kit.near("steelGreen").box([x, SPRING / 2, z], [0.36, SPRING, 0.36], false);
      kit.near("stone").box([x, 0.6, z], [0.7, 1.2, 0.7], false);
      const s = Math.sign(SHED - z);
      kit.fine("steelGreen").bar([x, SPRING - 1.6, z], [x, SPRING + 0.9, z + s * 1.5], 0.16);
    }
  }
  for (const z of [SHED - SPAN, SHED + SPAN]) {
    kit.near("steelGreen").box([0, SPRING, z], [ENDS * 2 + 0.5, 0.45, 0.45]);
    kit.near("teal").box([0, SPRING - 0.42, z], [ENDS * 2, 0.36, 0.2]);
  }
  for (const t of [0.12, 0.23, 0.33, 0.67, 0.8, 0.92])
    kit.near("lineGreen").line([vault(-ENDS, t, 0.06), vault(ENDS, t, 0.06)], 0.06);
  // The open ends: a tie, hangers and a glazed tympanum.
  for (const x of [-ENDS, ENDS]) {
    const out: V3 = [Math.sign(x), 0, 0];
    const tie = SPRING + 3.2;
    const a = Math.asin((tie - SPRING) / RISE) / Math.PI;
    kit.near("clear").facing(
      Array.from({ length: 11 }, (_, i) => vault(x, a + ((1 - 2 * a) * i) / 10)),
      out,
    );
    kit.near("steelGreen").bar(vault(x, a), vault(x, 1 - a), 0.26, 0.3);
    for (let i = 1; i < 8; i++) {
      const z = vault(x, a)[2] + ((vault(x, 1 - a)[2] - vault(x, a)[2]) * i) / 8;
      const y = SPRING + RISE * Math.sqrt(Math.max(0, 1 - ((z - SHED) / SPAN) ** 2));
      kit.near("lineGreen").line(
        [
          [x, tie, z],
          [x, y, z],
        ],
        0.05,
      );
    }
    kit.fine("gold").lathe(
      [x, SPRING + RISE + 0.7, SHED],
      [
        [0, 0.16],
        [0.5, 0.26],
        [1.4, 0.02],
      ],
      6,
    );
  }
}

/** One window of the great arch: the glass, the stone about it and the iron in it. */
function greatWindow(kit: Kit): void {
  const [foot, wide, top] = [6.4, 9.4, 13.6];
  const spring = top - wide / 2;
  const hole = arch(0, foot, wide, spring, top, 9);
  const z = FACE - 0.05;
  kit.near("glassWarm").facing(
    hole.map(([x, y]): V3 => [x, y, z]),
    [0, 0, -1],
  );
  kit.far("glass").facing(
    arch(0, foot, wide, spring, top, 3).map(([x, y]): V3 => [x, y, z]),
    [0, 0, -1],
  );
  kit
    .near("stone")
    .plate(
      arch(0, foot - 0.2, wide + 1.3, spring + 0.2, top + 0.65, 9),
      [hole],
      [0, 0, FACE - 0.18],
      [1, 0, 0],
      [0, 1, 0],
      0.36,
    );
  for (const x of [-3, -1.5, 0, 1.5, 3]) {
    const y = spring + Math.sqrt((wide / 2) ** 2 - x * x);
    kit.near("steelDark").box([x, (foot + y) / 2, z - 0.06], [0.12, y - foot, 0.08], false);
  }
  for (const y of [foot + 1.2, spring])
    kit.near("steelDark").box([0, y, z - 0.07], [wide, 0.14, 0.08]);
  const half = arch(0, spring, wide * 0.5, spring, spring + wide * 0.25, 6).slice(1, -1);
  kit.fine("lineDark").line(
    half.map(([x, y]): V3 => [x, y, z - 0.08]),
    0.07,
  );
  // Keystone.
  kit.near("teal").box([0, top + 0.35, FACE - 0.42], [0.8, 1, 0.2]);
}

const curve = (z: number): V3[] =>
  Array.from({ length: 13 }, (_, i): V3 => {
    const a = (i / 12) * Math.PI;
    return [Math.cos(a) * 7.9, 14 + Math.sin(a) * 5.9, z];
  });
const ringOf = (r: number): P2[] =>
  Array.from({ length: 24 }, (_, i): P2 => {
    const a = (i / 24) * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
function middle(kit: Kit): void {
  const outline = rect(0, (FACE + BACK) / 2, 16, BACK - FACE);
  kit.near("stoneGrey").walls(rect(0, (FACE + BACK) / 2, 16.3, BACK - FACE + 0.3), {
    from: 0,
    to: 1,
  });
  kit.near("stone").walls(outline, { from: 1, to: 14, top: false });
  kit.far("stone").walls(outline, { from: 0, to: 14, top: false });
  band(kit, outline, 5.3, 5.8, "teal", 0.14);
  band(kit, outline, 13.9, 14.5, "stoneGrey", 0.3);
  // The round gable repeats the shed; the clock sits in it.
  const gable = arch(0, 14.4, 16.4, 14.4, 20.6, 10);
  kit.near("stone").plate(gable, [], [0, 0, FACE + 0.2], [1, 0, 0], [0, 1, 0], 0.5);
  kit.far("stone").facing(
    arch(0, 13.8, 16.4, 14.1, 20.6, 3).map(([x, y]): V3 => [x, y, FACE]),
    [0, 0, -1],
  );
  const rim = gable.slice(1, -1);
  kit.near("stoneGrey").bars(
    rim.map(([x, y]): V3 => [x, y, FACE + 0.05]),
    0.7,
    0.32,
  );
  // Barrel roof of copper behind it.
  kit.near("copper").grid([curve(FACE + 0.4), curve(BACK)]);
  kit
    .far("copper")
    .grid([curve(FACE).filter((_, i) => i % 3 === 0), curve(BACK).filter((_, i) => i % 3 === 0)]);
  for (const level of ["near", "far"] as const)
    kit[level]("stoneGrey").facing(
      curve(BACK).filter((_, i) => i % (level === "far" ? 3 : 1) === 0),
      [0, 0, 1],
    );
  for (let z = FACE + 2.5; z < BACK; z += 2.5)
    kit.fine("copper").bars(
      curve(z).map(([x, y, w]): V3 => [x, y + 0.05, w]),
      0.1,
      0.1,
    );
  // Two turrets frame the gable.
  for (const x of [-8, 8]) {
    kit.both("stone").box([x, 10.5, FACE + 0.3], [1.9, 21, 1.6], false);
    kit.near("teal").box([x, 19.6, FACE + 0.3], [2.05, 0.5, 1.75]);
    kit.near("stoneGrey").box([x, 21.15, FACE + 0.3], [2.3, 0.3, 2]);
    kit.far("copper").lathe(
      [x, 21.3, FACE + 0.3],
      [
        [0, 1.1],
        [2.6, 0.04],
      ],
      4,
    );
    kit.near("copper").lathe(
      [x, 21.3, FACE + 0.3],
      [
        [0, 1.1],
        [0.4, 1.05],
        [1.3, 0.6],
        [2.6, 0.04],
      ],
      8,
    );
    kit.near("gold").lathe(
      [x, 23.8, FACE + 0.3],
      [
        [0, 0.04],
        [0.2, 0.2],
        [0.4, 0.03],
        [1.2, 0.02],
      ],
      6,
    );
    for (const y of [8, 11.5, 16.5])
      kit.near("glassWarm").box([x, y, FACE - 0.5], [0.45, 1.6, 0.08]);
  }
  greatWindow(kit);
  // The clock: a ring of stone about the dial.
  kit
    .near("stoneGrey")
    .plate(ringOf(2.45), [ringOf(1.9)], [0, CLOCK[1], FACE - 0.2], [1, 0, 0], [0, 1, 0], 0.35);
  sign(kit.near("sign"), "dial", [0, CLOCK[1], FACE - 0.12], 3.9, 3.9);
  kit.far("white").facing(
    ringOf(2.1)
      .filter((_, i) => i % 4 === 0)
      .map(([x, y]): V3 => [x, CLOCK[1] + y, FACE - 0.1]),
    [0, 0, -1],
  );
  entrance(kit);
}

/** Three arched doors under a canopy of iron and glass that carries the name. */
function entrance(kit: Kit): void {
  for (const x of [-4.4, 0, 4.4]) {
    const hole = arch(x, 0.5, 2.9, 3.1, 4.5, 6);
    kit.near("glassWarm").facing(
      hole.map(([u, y]): V3 => [u, y, FACE - 0.05]),
      [0, 0, -1],
    );
    kit
      .near("stoneGrey")
      .plate(arch(x, 0.5, 3.6, 3.1, 4.9, 6), [hole], [0, 0, FACE - 0.2], [1, 0, 0], [0, 1, 0], 0.3);
    kit.fine("steelDark").box([x, 1.8, FACE - 0.14], [0.09, 2.6, 0.06]);
    kit.fine("steelDark").box([x, 3.1, FACE - 0.14], [2.9, 0.12, 0.06]);
    for (const s of [-0.2, 0.2])
      kit.fine("bronze").box([x + s, 1.6, FACE - 0.2], [0.05, 0.6, 0.06]);
  }
  for (const [y, deep] of [
    [0.12, 2.6],
    [0.3, 2],
  ] as const)
    kit.near("stoneGrey").box([0, y, FACE - deep / 2], [14.6 + deep, 0.24, deep], false);
  kit.near("steelGreen").box([0, 5, FACE - 3.3], [14.4, 0.55, 0.25]);
  kit.near("clear").facing(
    [
      [-7.2, 5.15, FACE - 3.3],
      [7.2, 5.15, FACE - 3.3],
      [7.2, 5.6, FACE - 0.1],
      [-7.2, 5.6, FACE - 0.1],
    ],
    [0, 1, 0],
  );
  for (let x = -7.2; x <= 7.3; x += 2.4) {
    kit.near("steelGreen").bar([x, 5.15, FACE - 3.3], [x, 5.62, FACE - 0.1], 0.14);
    kit.fine("lineGreen").line(
      [
        [x, 5.2, FACE - 3],
        [x, 6.9, FACE - 0.2],
      ],
      0.03,
    );
  }
  for (const x of [-6.6, 6.6])
    kit.near("steelGreen").box([x, 2.4, FACE - 3], [0.2, 4.8, 0.2], false);
  sign(kit.near("sign"), "station", [0, 5.62, FACE - 3.47], 7.6, 1.3);
  for (const x of [-5.5, 5.5]) kit.near("lampWarm").box([x, 4.66, FACE - 2.4], [0.5, 0.16, 0.5]);
}

/** A wing and its pavilion on the side `s` (1: +x). */
function wing(kit: Kit, s: number): void {
  const outline = rect(s * 13.6, (WING + BACK) / 2, 11.2, BACK - WING);
  kit.near("stoneGrey").walls(rect(s * 13.6, (WING + BACK) / 2, 11.4, BACK - WING + 0.3), {
    from: 0,
    to: 1,
  });
  kit.near("brickPale").walls(outline, { from: 1, to: 10, top: false });
  kit.far("brickPale").walls(outline, { from: 0, to: 10, top: false });
  band(kit, outline, 5.3, 5.8, "teal", 0.14);
  kit
    .near("stone")
    .walls(rect(s * 13.6, (WING + BACK) / 2, 11.7, BACK - WING + 0.5), { from: 9.6, to: 10 });
  pitched(kit, [s * 13.6, (WING + BACK) / 2, 11.2, BACK - WING], {
    from: 10,
    high: 3.6,
    over: 0.5,
    roof: "slate",
    wall: "brickPale",
  });
  for (let i = 0; i < 4; i++) {
    const x = s * (9.9 + i * 2.5);
    archWindow(kit, [x, 1.5, WING], 1.5, 3.2, 0, i % 2 === 0);
    archWindow(kit, [x, 6.5, WING], 1.3, 2.6, 0, false);
    pane(kit, { at: [x, 6.5, BACK], yaw: Math.PI }, 1.3, 2.2);
  }
  // Dormers and chimneys.
  for (const x of [11.6, 16]) {
    kit.near("stone").box([s * x, 11.5, WING + 0.9], [1.3, 1.4, 1.2]);
    kit.near("glassWarm").box([s * x, 11.45, WING + 0.28], [0.8, 0.9, 0.06]);
    gablet(kit, [s * x, 12.2, WING + 1.3], 1.6, 2.2, 0.8, "slate");
  }
  for (const x of [10, 17.8]) {
    kit.near("brick").box([s * x, 13.6, (WING + BACK) / 2 + 1], [0.8, 2.6, 1.6]);
    kit.near("stone").box([s * x, 15, (WING + BACK) / 2 + 1], [1.1, 0.25, 1.9]);
  }
  // Pavilion.
  const [px, pz] = [s * 22.4, (-14 + BACK) / 2];
  const tower = rect(px, pz, 6.6, BACK + 14);
  kit.near("stoneGrey").walls(rect(px, pz, 6.8, BACK + 14.3), { from: 0, to: 1 });
  kit.near("stone").walls(tower, { from: 1, to: 12.4, top: false });
  kit.far("stone").walls(tower, { from: 0, to: 12.4, top: false });
  band(kit, tower, 5.3, 5.8, "teal", 0.14);
  band(kit, tower, 12.1, 12.7, "stoneGrey", 0.3);
  kit.both("slate").walls(rect(px, pz, 6.9, BACK + 14.3), {
    from: 12.7,
    to: 17.2,
    into: rect(px, pz, 2.4, 3.4),
    top: false,
  });
  kit.both("copper").flat(rect(px, pz, 2.4, 3.4), 17.2);
  railing(
    kit,
    [
      [px - 1.2, 17.2, pz - 1.7],
      [px + 1.2, 17.2, pz - 1.7],
      [px + 1.2, 17.2, pz + 1.7],
      [px - 1.2, 17.2, pz + 1.7],
      [px - 1.2, 17.2, pz - 1.7],
    ],
    0.6,
    "lineDark",
    0.6,
  );
  for (const dx of [-1.5, 1.5]) {
    archWindow(kit, [px + dx, 1.5, -14], 1.6, 3.2, 0, false);
    archWindow(kit, [px + dx, 7, -14], 1.4, 3.6, 0, false);
    const zs = pz + dx * 1.6;
    archWindow(kit, [s * 25.7, 1.5, zs], 1.5, 3.2, s > 0 ? -Math.PI / 2 : Math.PI / 2, false);
    archWindow(kit, [s * 25.7, 7, zs], 1.4, 3.4, s > 0 ? -Math.PI / 2 : Math.PI / 2, false);
  }
  // A round window in the roof.
  kit.near("stone").box([px, 14, pz - 4.1], [1.8, 1.8, 1.2]);
  kit.near("glassWarm").box([px, 14, pz - 4.73], [1, 1, 0.06]);
  gablet(kit, [px, 14.9, pz - 3.8], 2.1, 2.2, 0.9, "copper");
}

/** The little roof of a dormer, ridge to the back: near only, as its dormer is. */
function gablet(
  kit: Kit,
  [x, y, z]: V3,
  wide: number,
  deep: number,
  high: number,
  roof: StuffName,
): void {
  const [a, b, w] = [z - deep / 2, z + deep / 2, wide / 2];
  for (const s of [-1, 1])
    kit.near(roof).facing(
      [
        [x + s * w, y, a],
        [x + s * w, y, b],
        [x, y + high, b],
        [x, y + high, a],
      ],
      [s, 1, 0],
    );
  kit.near("stone").facing(
    [
      [x - w, y, a],
      [x + w, y, a],
      [x, y + high, a],
    ],
    [0, 0, -1],
  );
}

/** Platforms, rails and what stands on them. */
function tracks(kit: Kit): void {
  for (const [z0, z1] of [
    [-4.2, 2.1],
    [5.5, 12.1],
  ] as const) {
    const [z, d] = [(z0 + z1) / 2, z1 - z0];
    kit.near("concrete").box([0, 0.45, z], [66, 0.9, d], false);
    kit.far("concrete").flat(rect(0, z, 66, d), 0.9);
    for (const x of [-33, 33])
      kit.near("concrete").facing(
        [
          [x, 0.9, z0],
          [x, 0.9, z1],
          [x + Math.sign(x) * 3, 0.05, z1],
          [x + Math.sign(x) * 3, 0.05, z0],
        ],
        [Math.sign(x), 1, 0],
      );
    for (const edge of [z0 + 0.3, z1 - 0.3]) {
      if (edge < -3) continue;
      kit.near("yellow").box([0, 0.92, edge], [66, 0.02, 0.18], false);
    }
  }
  for (const z of [TRACK_A, TRACK_B]) {
    for (const s of [-0.72, 0.72]) kit.near("steelDark").box([0, 0.14, z + s], [95.6, 0.16, 0.1]);
    for (let x = -47; x <= 47; x += 1.3) kit.fine("woodGrey").flat(rect(x, z, 0.3, 2.5), 0.1);
  }
  for (let x = -24; x <= 24; x += 12) {
    bench(kit, { at: [x, 0.9, 8], yaw: 0 });
    bench(kit, { at: [x, 0.9, 9.2], yaw: Math.PI });
  }
  for (const [x, z, coat] of [
    [-18, 0.6, "red"],
    [-16.8, 0.9, "blue"],
    [7, 1.2, "orange"],
    [15, 7, "green"],
    [-6, 10.6, "yellow"],
    [27, 6.6, "red"],
  ] as const)
    person(kit, [x, 0.9, z], coat);
  // The back: a low wall with piers and the city's tiles.
  kit.near("brickPale").box([0, 0.9, 19.3], [66, 1.8, 0.4], false);
  kit.near("teal").box([0, 1.95, 19.3], [66.2, 0.3, 0.5]);
  for (let x = -30; x <= 30; x += 7.5)
    kit.near("stone").box([x, 1.25, 19.3], [0.7, 2.5, 0.65], false);
  for (let x = -26.25; x < 30; x += 7.5)
    sign(kit.fine("picture"), x % 2 ? "map" : "circus", [x, 1.05, 19.08], 1.4, 1.4);
}
/** Somebody waiting. */
function person(kit: Kit, at: V3, coat: StuffName): void {
  kit.at(at, 0, (k) => {
    for (const x of [-0.11, 0.11]) k.fine("black").box([x, 0.42, 0], [0.16, 0.84, 0.2], false);
    k.fine(coat).box([0, 1.14, 0], [0.48, 0.66, 0.28]);
    ball(k.fine("plaster"), [0, 1.64, 0], [0.13, 0.15, 0.13], 7, 3);
  });
}

/** The one who has waited since 12:04, with his case, under the board. */
function joke(kit: Kit): void {
  const [x, z] = [-37, -8.5];
  for (const dx of [-3.6, 3.6])
    kit.near("steelDark").box([x + dx, 2.2, z + 1.6], [0.2, 4.4, 0.2], false);
  kit.near("steelDark").box([x, 3.65, z + 1.68], [8, 2.05, 0.2]);
  sign(kit.near("sign"), "delayed", [x, 3.65, z + 1.56], 7.6, 1.9);
  bench(kit, { at: [x, 0, z], yaw: 0 });
  const bone = kit.fine("white");
  const at = (dx: number, y: number, dz: number): V3 => [x + dx, y, z + dz];
  ball(bone, at(0, 1.62, 0.12), [0.19, 0.2, 0.18], 9, 5);
  bone.box(at(0, 1.42, 0.06), [0.2, 0.1, 0.18]);
  for (const s of [-0.075, 0.075]) kit.fine("black").box(at(s, 1.64, -0.07), [0.08, 0.09, 0.04]);
  bone.bar(at(0, 0.55, 0.14), at(0, 1.4, 0.16), 0.07);
  for (let i = 0; i < 4; i++) {
    const y = 0.92 + i * 0.12;
    const w = 0.2 - Math.abs(i - 2) * 0.02;
    bone.bars([at(0, y, 0.2), at(-w, y - 0.03, 0.1), at(-0.04, y - 0.06, -0.04)], 0.045);
    bone.bars([at(0, y, 0.2), at(w, y - 0.03, 0.1), at(0.04, y - 0.06, -0.04)], 0.045);
  }
  bone.box(at(0, 0.55, 0.08), [0.36, 0.13, 0.2]);
  for (const s of [-1, 1]) {
    bone.bars(
      [at(s * 0.25, 1.28, 0.12), at(s * 0.34, 0.92, 0.04), at(s * 0.14, 0.72, -0.24)],
      0.065,
    );
    bone.bars(
      [at(s * 0.12, 0.55, 0.02), at(s * 0.16, 0.56, -0.44), at(s * 0.2, 0.08, -0.52)],
      0.08,
    );
    bone.box(at(s * 0.2, 0.06, -0.62), [0.11, 0.07, 0.24]);
  }
  // His hat, his case, and what spiders made of the wait.
  kit.fine("black").box(at(0, 1.83, 0.12), [0.52, 0.04, 0.48]);
  kit.fine("black").box(at(0, 1.97, 0.12), [0.3, 0.26, 0.28]);
  kit.near("rust").box(at(1.45, 0.34, -0.1), [0.8, 0.6, 0.3]);
  kit.fine("black").box(at(1.45, 0.7, -0.1), [0.26, 0.08, 0.08]);
  const web = kit.fine("lineWhite");
  for (const [a, b] of [
    [at(-0.95, 1, 0.34), at(-0.25, 1.3, 0.14)],
    [at(-0.95, 0.48, 0), at(-0.3, 1.05, 0.08)],
    [at(-0.95, 0.75, 0.2), at(-0.34, 0.95, 0.06)],
    [at(-0.7, 1.13, 0.27), at(-0.7, 0.72, 0.06)],
  ] as const)
    web.line([a, b], 0.008);
}

/** The signal box at the east end, and the yards beside the house. */
function yards(kit: Kit): void {
  const [x, z] = [38, -9];
  const box = rect(x, z, 7, 5);
  kit.near("brick").walls(box, { from: 0, to: 3.6, top: false });
  kit.far("brick").walls(box, { from: 0, to: 3.6, top: false });
  kit.near("glassWarm").walls(rect(x, z, 6.9, 4.9), { from: 3.9, to: 5.8, top: false });
  kit.far("glass").walls(box, { from: 3.6, to: 5.9, top: false });
  kit.near("wood").walls(rect(x, z, 7.3, 5.3), { from: 3.5, to: 3.95 });
  for (let dx = -3.45; dx <= 3.5; dx += 1.15)
    for (const dz of [-2.45, 2.45])
      kit.near("white").box([x + dx, 4.85, z + dz], [0.12, 1.9, 0.12], false);
  pitched(kit, [x, z, 7, 5], { from: 5.9, high: 2.2, over: 0.7, hip: 2, roof: "slate" });
  pane(kit, { at: [x - 1.6, 0.9, z - 2.5] }, 1.2, 1.7);
  pane(kit, { at: [x + 1.6, 0.9, z - 2.5] }, 1.2, 1.7);
  kit.near("teal").box([x, 3.2, z - 2.56], [7.2, 0.3, 0.1]);
  bush(kit, [33, 0, -9.5], 0.9);
  bush(kit, [43.5, 0, -9], 1.1);
  // The rank: taxis in the city's colour.
  for (const [cx, paint] of [
    [31, "yellow"],
    [36.5, "yellow"],
    [42, "yellow"],
  ] as const)
    vehicle(kit, { at: [cx, 0, -16.5], yaw: Math.PI / 2 }, paint, "car", "lampWarm");
  bicycles(kit, { at: [-31, 0, -17] }, 9);
  for (const lx of [-28, -10.5, 10.5]) lampPost(kit, [lx, 0, -18.6]);
  // A kiosk that sells coffee to those who wait.
  const kiosk = rect(-44, -15, 4, 4);
  kit.near("wood").walls(kiosk, { from: 0, to: 2.8, top: false });
  kit.far("wood").walls(kiosk, { from: 0, to: 2.8, top: false });
  kit.near("glassWarm").box([-44, 1.75, -17.02], [2.8, 1.1, 0.06]);
  kit.near("white").box([-44, 1.15, -17.25], [3.2, 0.1, 0.5]);
  kit.far("copper").lathe(
    [-44, 2.8, -15],
    [
      [0, 3.1],
      [2, 0.05],
    ],
    4,
  );
  kit.near("copper").lathe(
    [-44, 2.8, -15],
    [
      [0, 3.1],
      [0.3, 2.9],
      [1.4, 1.2],
      [2, 0.05],
    ],
    8,
  );
  sign(kit.near("sign"), "coffee", [-44, 2.75, -17.3], 3.2, 0.8);
}

/** A car of 13 m along x from `x`; `ends` says which of its ends is a driver's. */
function car(kit: Kit, x: number, z: number, paint: StuffName, ends: number): void {
  const long = 12.8;
  const c = x + long / 2;
  const s = kit.near(paint);
  s.box([c, 1.55, z], [long, 1.2, 2.9]);
  s.box([c, 3.3, z], [long, 0.35, 2.9]);
  kit.near("white").box([c, 2.22, z], [long + 0.02, 0.16, 2.94]);
  kit.near("glassWarm").box([c, 2.72, z], [long - 0.1, 0.86, 2.8]);
  for (let i = 0; i <= 8; i++)
    kit.near(paint).box([x + 0.15 + (i * (long - 0.3)) / 8, 2.72, z], [0.3, 0.86, 2.9], false);
  // Rounded roof.
  const roof = (u: number): V3[] =>
    Array.from({ length: 7 }, (_, i): V3 => {
      const a = (i / 6) * Math.PI;
      return [u, 3.47 + Math.sin(a) * 0.55, z - Math.cos(a) * 1.45];
    });
  kit.near("zinc").grid([roof(x + long), roof(x)]);
  for (const [u, out] of [
    [x, -1],
    [x + long, 1],
  ] as const)
    kit.near("zinc").facing(roof(u), [out, 0, 0]);
  for (const d of [2.2, long - 2.2]) {
    kit.near("black").box([x + d, 0.72, z], [2.6, 0.5, 2.2]);
    for (const dx of [-0.8, 0.8])
      kit.fine("steelDark").pipe(
        [
          [x + d + dx, 0.55, z - 0.85],
          [x + d + dx, 0.55, z + 0.85],
        ],
        0.4,
        9,
      );
    for (const side of [-1.47, 1.47]) {
      kit.near("steelDark").box([x + d, 2.2, z + side], [1.2, 2.3, 0.04]);
      kit.fine("glassWarm").box([x + d, 2.65, z + side * 1.01], [0.8, 1, 0.04]);
    }
  }
  kit.fine("black").box([x + long + 0.1, 1.6, z], [0.3, 2.2, 1.4]);
  if (ends !== 0) {
    const u = ends > 0 ? x + long : x;
    kit.near("yellow").box([u + ends * 0.12, 1.55, z], [0.25, 1.2, 2.8]);
    kit.near("glass").box([u + ends * 0.04, 2.75, z], [0.14, 1, 2.5]);
    for (const side of [-0.9, 0.9])
      kit.near("lampWhite").box([u + ends * 0.27, 1.45, z + side], [0.08, 0.24, 0.3]);
  }
}
function train(kit: Kit, from: number, z: number, paint: StuffName): void {
  // From far the three are one.
  kit.far(paint).box([from + 19.7, 1.95, z], [39.4, 2.1, 2.9], false);
  kit.far("zinc").box([from + 19.7, 3.45, z], [39.4, 0.9, 2.6], false);
  for (let i = 0; i < 3; i++) car(kit, from + i * 13.3, z, paint, i === 0 ? -1 : i === 2 ? 1 : 0);
}

const departing: Moving = {
  build: (kit) => train(kit, -20, TRACK_A, "steelRed"),
  move(m, now) {
    const p = phase(now.time, now.seed);
    moved(m, OUT * (smooth((p - 14) / 9) - smooth((p - 31) / 9)), 0, 0);
  },
};

/** A semaphore at the end of the platform: down while the train may go. */
const PIVOT: V3 = [41, 6.6, 8.4];
const signal: Moving = {
  build(kit) {
    kit.near("steelRed").box([PIVOT[0] - 1.1, PIVOT[1], PIVOT[2] - 0.25], [2.6, 0.46, 0.08]);
    kit.near("white").box([PIVOT[0] - 1.9, PIVOT[1], PIVOT[2] - 0.3], [0.3, 0.46, 0.04]);
    kit.near("lampRed").box([PIVOT[0] + 0.35, PIVOT[1], PIVOT[2] - 0.25], [0.3, 0.3, 0.12]);
  },
  move(m, now) {
    const p = phase(now.time, now.seed);
    turned(m, "z", 0.75 * (smooth((p - 11) / 2) - smooth((p - 24) / 2)), PIVOT);
  },
};

const hand = (long: number, wide: number, per: number, z: number): Moving => ({
  build(kit) {
    kit.near("black").box([0, CLOCK[1] + long / 2 - 0.2, z], [wide, long, 0.05]);
  },
  move(m, now) {
    turned(m, "z", ((now.hour / per) % 1) * Math.PI * 2, [0, CLOCK[1], z]);
  },
});

export const railwayStation: Model = {
  item: "railway-station",
  high: 24,
  ground: "paved",
  yard: [
    { kind: "rail", ring: rect(0, TRACK_A, 96, 3.4) },
    { kind: "rail", ring: rect(0, 15.6, 96, 6.8) },
    { kind: "parking", ring: rect(36.5, -16.6, 19, 5) },
    { kind: "grass", ring: rect(-42, -8, 3, 6) },
  ],
  trees: [
    [-45, -7],
    [-29, -10],
    [29, -11],
    [45, -13],
    [-33, -15],
    [-45, 8.5],
    [45, 8.5],
  ],
  build(kit) {
    middle(kit);
    for (const s of [-1, 1]) wing(kit, s);
    shed(kit);
    tracks(kit);
    train(kit, -44, TRACK_B, "steelGreen");
    // The signal's post.
    kit.near("steelWhite").box([PIVOT[0], 3.8, PIVOT[2]], [0.24, 7.6, 0.24], false);
    kit.far("steelWhite").box([PIVOT[0], 3.8, PIVOT[2]], [0.3, 7.6, 0.3], false);
    joke(kit);
    yards(kit);
  },
  moving: [departing, signal, hand(1.35, 0.2, 12, FACE - 0.24), hand(1.85, 0.11, 1, FACE - 0.3)],
  lamps: [
    { at: [0, 4.2, -18.5], range: 18, color: [34, 24, 14] },
    { at: [-16, 4.5, 8], range: 18, color: [28, 22, 15] },
    { at: [16, 4.5, 8], range: 18, color: [28, 22, 15] },
    { at: [-37, 4, -10], range: 12, color: [24, 18, 12] },
  ],
};
