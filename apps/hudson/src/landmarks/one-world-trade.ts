/**
 * One World Trade Center, 2014. A square base of 57 m behind glass fins; above it the square shaft whose corners are cut back into tall
 * triangles, so that it is an octagon half way up and at 417 m a square turned by 45 degrees. Rings on the roof, the mast to 541 m.
 */
import type { Kit, Model } from "./kit/model";
import { circle, type P2, rect, type V3 } from "./kit/shape";

/** Half sides of the base and of the shaft. */
const BASE = 32;
const W = 31;
const LOW = 57;
const HIGH = 417;

function shaft(kit: Kit): void {
  for (let q = 0; q < 4; q++) {
    const yaw = (q * Math.PI) / 2;
    const glass = kit.both("curtainBlue").place([0, 0, 0], yaw);
    // The upright triangle of a front, and the leaning one of a corner.
    glass.facing(
      [
        [W, LOW, -W],
        [-W, LOW, -W],
        [0, HIGH, -W],
      ],
      [0, 0, -1],
    );
    glass.facing(
      [
        [W, LOW, -W],
        [W, HIGH, 0],
        [0, HIGH, -W],
      ],
      [1, 0, -1],
    );
    glass.place();
    const steel = kit.both("chrome").place([0, 0, 0], yaw);
    for (const x of [-W, W]) steel.bar([x, LOW, -W], [0, HIGH, -W], 0.8);
    steel.bar([W, HIGH - 0.4, 0], [0, HIGH - 0.4, -W], 1, 1.8, true);
    steel.place();
  }
  const roof: P2[] = [
    [0, -W + 0.4],
    [W - 0.4, 0],
    [0, W - 0.4],
    [-W + 0.4, 0],
  ];
  kit.both("roof").flat(roof, HIGH - 0.8);
}

function base(kit: Kit): void {
  kit.both("floodSteel").walls(rect(0, 0, BASE * 2, BASE * 2), { from: -6, to: LOW, top: false });
  kit.both("roofPale").flat(rect(0, 0, BASE * 2, BASE * 2), LOW, true, [rect(0, 0, W * 2, W * 2)]);
  for (let q = 0; q < 4; q++) {
    const yaw = (q * Math.PI) / 2;
    const fins = kit.near("chrome").place([0, 0, 0], yaw);
    for (let x = -BASE + 0.8; x < BASE; x += 1.6) fins.box([x, 36, -BASE - 0.2], [0.25, 41, 0.4]);
    for (const y of [15, 28, 41]) fins.box([0, y, -BASE - 0.5], [BASE * 2 + 0.6, 0.35, 0.2]);
    fins.box([0, LOW + 0.2, -BASE], [BASE * 2 + 0.8, 0.8, 0.8]);
    for (let x = -10; x <= 10; x += 4) fins.box([x, 5.5, -BASE - 0.3], [0.3, 11, 0.2]);
    fins.place();
    const door = kit.near("glass").place([0, 0, 0], yaw);
    door.box([0, 5, -BASE], [20, 12, 0.3]);
    door.place();
    kit
      .near("lineLamp")
      .place([0, 0, 0], yaw)
      .lamp([-16, 56, -BASE - 1], 0.25)
      .lamp([0, 56, -BASE - 1], 0.25)
      .lamp([16, 56, -BASE - 1], 0.25)
      .place();
  }
}

function mast(kit: Kit): void {
  kit.near("steelDark").walls(circle(0, 0, 13, 16), { from: HIGH - 0.8, to: 431 });
  kit.far("steelDark").walls(circle(0, 0, 16, 8), { from: HIGH - 0.8, to: 431 });
  for (const y of [419, 424.6, 430.2]) {
    kit.near("steelPale").walls(circle(0, 0, 21.5, 28), { from: y, to: y + 1.5, bottom: true });
    kit.far("steelPale").walls(circle(0, 0, 21.5, 8), { from: y, to: y + 1.5 });
  }
  for (const [x, z] of circle(0, 0, 20.5, 16))
    kit.near("steelPale").bar([x, HIGH - 1, z], [x, 431.7, z], 0.5);

  for (const [shape, sides] of [
    [kit.near("steelPale"), 10],
    [kit.far("steelPale"), 4],
  ] as const)
    shape.lathe(
      [0, 0, 0],
      [
        [431, 3.2],
        [470, 2.6],
        [470, 2],
        [508, 1.5],
        [508, 1],
        [530, 0.7],
        [530, 0.4],
        [541, 0.15],
      ],
      sides,
    );
  for (const [y, r] of [
    [447, 4.6],
    [462, 4.2],
    [477, 3.8],
    [492, 3.4],
    [508, 3],
  ] as const) {
    kit.near("chrome").walls(circle(0, 0, r, 12), { from: y, to: y + 0.9, bottom: true });
    for (const [x, z] of circle(0, 0, r + 0.2, 3)) kit.near("lineLamp").lamp([x, y + 1.4, z], 0.2);
  }
  for (const [x, z] of circle(0, 0, 21, 8, Math.PI / 8)) {
    const cable: V3[] = [
      [x, 431.7, z],
      [0, 492, 0],
    ];
    kit.near("lineGrey").line(cable, 0.12);
  }
  for (const [x, z] of circle(0, 0, 21.8, 8)) kit.both("lineLamp").lamp([x, 432.4, z], 0.3);
  kit.both("lineLampRed").lamp([0, 525, 1.2], 0.45);
  kit.both("lineLamp").lamp([0, 541.6, 0], 1);
}

export const oneWorldTrade: Model = {
  id: "one-world-trade",
  marks: [23],
  at: [-3643.4, 5, 1887.9],
  bearing: 27.4,
  far: 2400,
  build(kit) {
    base(kit);
    shaft(kit);
    mast(kit);
  },
};
