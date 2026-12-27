/** Tower Bridge: one drives through both towers. The roadway itself is laid by `street/deck.ts`, as wide as the course. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { arch, circle, type P2, rect, rank, type V3 } from "@vektor/shell/shape";
import { pane, pinnacle, slab, type Spot, spot } from "./kit";

/** From the middle to each tower and to each gate on the bank, metres. */
const TOWER = 41.3;
const BANK = 134.5;
const END = 150;
/** The roadway above the sea, as `deck` in packages/cities/places/london.json has it. */
const HEIGHTS: readonly P2[] = [
  [0, 11.2],
  [TOWER, 10.6],
  [BANK, 7.2],
  [END, 6.2],
];
const road = (z: number): number => {
  const at = Math.abs(z);
  const i = HEIGHTS.findIndex(([d], k) => k > 0 && at <= d);
  const [[d0, y0], [d1, y1]] = [HEIGHTS[i - 1]!, HEIGHTS[i]!];
  return y0 + ((y1 - y0) * (at - d0)) / (d1 - d0);
};
/** Half of the opening for the road, and half of a tower. */
const GATE = 7.45;
const WIDE = 10.2;
const DEEP = 6;
/** Where chains and railings run. */
const EDGE = 9.1;

export const TOWER_BRIDGE: Model = {
  id: "tower-bridge",
  marks: [4],
  at: [2538.35, 0, 220.35],
  bearing: 22.9,
  far: 1100,
  build(kit) {
    for (const yaw of [0, Math.PI]) {
      // Each half is drawn towards -z.
      const s = spot(kit, [0, 0, 0], yaw);
      pier(s);
      tower(spot(kit, [Math.sin(yaw) * -TOWER, 0, Math.cos(yaw) * -TOWER], yaw), kit, yaw);
      gate(s);
      for (const x of [-EDGE, EDGE]) chain(s, x);
      span(s);
    }
    walkways(spot(kit));
  },
};

/** Granite, with a point up and down the river. */
function pier(s: Spot): void {
  const outline: P2[] = [
    [-20, -TOWER - 10.6],
    [20, -TOWER - 10.6],
    [28.5, -TOWER],
    [20, -TOWER + 10.6],
    [-20, -TOWER + 10.6],
    [-28.5, -TOWER],
  ];
  s.both("floodStoneDim").walls(outline, { from: -6, to: 8.6 });
  s.near("graniteGrey").walls(
    outline.map(([x, z]): P2 => [x * 1.02, -TOWER + (z + TOWER) * 1.04]),
    { from: 7.6, to: 8.9 },
  );
}

/** One tower with its middle at the spot. */
function tower(s: Spot, kit: Kit, yaw: number): void {
  const [foot, top] = [8.6, 47];
  const floor = 11.8;
  const outline: P2[] = [
    [-WIDE, foot],
    [WIDE, foot],
    [WIDE, top],
    [-WIDE, top],
  ];
  const opening = arch(0, foot, GATE * 2, floor + 5.2, floor + 9.6, 8);
  // Through the whole depth, so that the vault is there, too.
  s.near("floodStoneMid").plate(outline, [opening], [0, 0, 0], [1, 0, 0], [0, 1, 0], DEEP * 2);
  s.far("floodStoneMid").plate(
    outline,
    [arch(0, foot, GATE * 2, floor + 5.2, floor + 9.6, 3)],
    [0, 0, 0],
    [1, 0, 0],
    [0, 1, 0],
    DEEP * 2,
  );
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  const middle: V3 = [-sin * TOWER, 0, -cos * TOWER];
  for (let i = 0; i < 4; i++) {
    const front = spot(kit, middle, yaw + (i * Math.PI) / 2);
    const across = i % 2 === 0;
    const [face, half] = across ? [-DEEP, WIDE] : [-WIDE, DEEP];
    const inner = half - 1.7;
    for (const y of [floor + 11, 30.4, 38.6, 46.4])
      slab(front.near("floodStone"), [-half, half], [y, y + 0.6], face, 0.35);
    // The frame of the gate.
    if (across) {
      const outer = arch(0, floor - 2, GATE * 2 + 2.2, floor + 5.6, floor + 10.9, 8);
      const hole = arch(0, floor - 2, GATE * 2 + 0.05, floor + 5.2, floor + 9.6, 8);
      front
        .near("floodStone")
        .plate(
          outer,
          [hole.map(([u, v]): P2 => [u, v + 0.01])],
          [0, 0, face - 0.2],
          [1, 0, 0],
          [0, 1, 0],
          0.5,
        );
      for (let k = -4; k <= 4; k++)
        slab(
          front.near("floodStoneDim"),
          [k * 1.8 - 0.55, k * 1.8 + 0.55],
          [floor + 11.8, floor + 13.6],
          face,
          0.08,
          false,
        );
    } else {
      window(front, 0, floor + 1, 3, 7.4, face);
      for (const x of [-3, 3]) window(front, x, floor + 2.4, 1.2, 5, face);
    }
    const groups = across ? [-5.5, 0, 5.5] : [-2.4, 2.4];
    for (const [y, high] of [
      [25.6, 4],
      [31.8, 5.6],
      [40, 5.2],
    ] as const)
      for (const x of groups)
        for (const dx of across ? [-0.95, 0, 0.95] : [-0.6, 0.6])
          window(front, x + dx, y, 0.72, high, face);
    for (const x of across ? [-2.75, 2.75] : [0])
      slab(front.near("floodStone"), [x - 0.35, x + 0.35], [23.4, top], face, 0.3, false);
    // A gable over each front, with its own window, between two small pinnacles.
    const g = across ? 3.4 : 2.6;
    const peak = across ? 58 : 55.5;
    const gable: V3[] = [
      [g, top, face],
      [-g, top, face],
      [-g, top + 4.4, face],
      [0, peak, face],
      [g, top + 4.4, face],
    ];
    front.both("floodStone").facing(gable, [0, 0, -1]);
    for (const x of [-1, 1]) {
      front.both("floodStoneMid").facing(
        [
          [x * g, top, face],
          [x * g, top + 4.4, face],
          [x * g, top + 4.4, face + 4],
          [x * g, top, face + 4],
        ],
        [x, 0, 0],
      );
      front.both("steelSlate").facing(
        [
          [x * (g + 0.2), top + 4.2, face],
          [0, peak + 0.1, face],
          [0, peak + 0.1, 0],
          [x * (g + 0.2), top + 4.2, 0],
        ],
        [x, 1, 0],
      );
      pinnacle(front.near("floodStone"), [x * g, top, face + 0.3], 0.9, 5.4, 3.2);
    }
    for (const x of [-0.95, 0.95]) window(front, x, top + 1, 1, 4, face - 0.02);
    pane(front.near("floodStoneDim"), 0, top + 6, 1, top + 7, top + 8.2, face - 0.02);
    for (const x of [-1, 1])
      slab(
        front.near("floodStone"),
        [x > 0 ? g : -inner, x > 0 ? inner : -g],
        [top, top + 1.1],
        face + 0.3,
        0.3,
      );
    front.near("floodGold").box([0, peak + 0.8, face + 0.2], [0.16, 1.6, 0.16]);
  }
  // The turrets at the corners.
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const) {
    const [cx, cz] = [x * (WIDE - 0.5), z * (DEEP - 0.4)];
    const around = (r: number, n = 8): P2[] => circle(cx, cz, r, n, Math.PI / 8);
    s.near("floodStone")
      .walls(around(1.55), { from: foot, to: 50.4, top: false })
      .walls(around(1.55), { from: 50.4, to: 51.2, into: around(1.95), top: false })
      .walls(around(1.95), { from: 51.2, to: 52.4 });
    for (const y of [22.8, 30.4, 38.6, 46.4])
      s.near("floodStoneMid").walls(around(1.78), { from: y, to: y + 0.6, bottom: true });
    for (let k = 0; k < 8; k++) {
      const a = Math.PI / 8 + ((k + 0.5) * Math.PI) / 4;
      const r = 1.47;
      const [nx, nz] = [Math.cos(a), Math.sin(a)];
      for (const y of [47.6, 34, 26])
        s.near("floodStoneDim").facing(
          [
            [cx + nx * r - nz * 0.24, y, cz + nz * r + nx * 0.24],
            [cx + nx * r + nz * 0.24, y, cz + nz * r - nx * 0.24],
            [cx + nx * r + nz * 0.24, y + 2.2, cz + nz * r - nx * 0.24],
            [cx + nx * r - nz * 0.24, y + 2.2, cz + nz * r + nx * 0.24],
          ],
          [nx, 0, nz],
        );
    }
    s.near("steelSlate").walls(around(1.75), {
      from: 52.4,
      to: 60,
      into: around(0.05),
      top: false,
    });
    s.near("floodGold").box([cx, 60.4, cz], [0.18, 1.5, 0.18]);
    const square = rect(cx, cz, 2.8, 2.8);
    s.far("floodStone").walls(square, { from: foot, to: 52.4 });
    s.far("steelSlate").walls(square, { from: 52.4, to: 60, into: rect(cx, cz, 0.1, 0.1) });
  }
  // The great roof, with a crown of gold.
  s.both("steelSlate").walls(rect(0, 0, WIDE * 2 - 2.6, DEEP * 2 - 1.4), {
    from: top,
    to: 64,
    into: rect(0, 0, 4.4, 1.6),
  });
  for (let k = 0; k <= 6; k++)
    for (const z of [-0.8, 0.8])
      pinnacle(s.near("floodGold"), [(k - 3) * 0.72, 64, z], 0.24, 0.4, 0.9);
  for (const x of [-2.2, 2.2]) {
    s.near("floodGold").box([x, 66.2, 0], [0.2, 4.4, 0.2]);
    s.near("floodGold").box([x, 67.2, 0], [1, 0.18, 0.18]);
  }
  // Lamps under the vault.
  for (const z of [-3, 3]) s.near("lampWarm").box([0, floor + 9.2, z], [0.7, 0.3, 0.7]);
}

/** A window with a pointed head, its glass dark or lit. */
function window(s: Spot, x: number, y: number, wide: number, high: number, face: number): void {
  const spring = y + high - wide * 0.8;
  pane(s.near("floodStone"), x, y - 0.18, wide + 0.36, spring, y + high + 0.3, face - 0.03);
  const lit = Math.abs(Math.sin(x * 12.9 + y * 78.2 + face)) > 0.55;
  pane(s.near(lit ? "warmWindow" : "glass"), x, y, wide, spring, y + high, face - 0.06);
  if (wide > 2)
    for (const k of [-1, 0, 1])
      slab(
        s.near("floodStone"),
        [x + (k * wide) / 4 - 0.08, x + (k * wide) / 4 + 0.08],
        [y, spring + 0.4],
        face - 0.05,
        0.1,
        false,
      );
}

/** The gate on the bank, where the chains end. */
function gate(s: Spot): void {
  const y = road(BANK);
  const [top, deep] = [y + 13.4, 3];
  for (const x of [-1, 1]) {
    const [cx, wide] = [x * 9.4, 3.9];
    s.both("floodStoneMid").walls(rect(cx, -BANK, wide, deep * 2), { from: -4, to: top });
    for (const z of [-1, 1])
      for (const y0 of [y + 4.6, y + 9, top - 0.6])
        s.near("floodStone").box([cx, y0, -BANK + z * deep], [wide + 0.5, 0.45, 0.7]);
    s.both("steelSlate").walls(rect(cx, -BANK, wide, deep * 2), {
      from: top,
      to: top + 5.6,
      into: rect(cx, -BANK, 0.2, 2),
    });
    for (const [dx, dz] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const)
      pinnacle(
        s.near("floodStone"),
        [cx + (dx * wide) / 2, top - 5, -BANK + dz * deep],
        0.9,
        6,
        2.8,
      );
    for (const z of [-1, 1]) {
      const face = -BANK + z * (deep + 0.03);
      for (const y0 of [y + 5.6, y + 9.8])
        s.near("floodStoneDim").facing(
          [
            [cx - 0.5, y0, face],
            [cx + 0.5, y0, face],
            [cx + 0.5, y0 + 2.4, face],
            [cx - 0.5, y0 + 2.4, face],
          ],
          [0, 0, z],
        );
    }
    s.near("floodGold").box([cx, top + 6.3, -BANK], [0.16, 1.6, 0.16]);
  }
  // The arch over the road between them.
  const outline: P2[] = [
    [-GATE - 0.1, y + 6.2],
    [GATE + 0.1, y + 6.2],
    [GATE + 0.1, y + 10.4],
    [0, y + 12.2],
    [-GATE - 0.1, y + 10.4],
  ];
  const under = Array.from({ length: 13 }, (_, i): P2 => {
    const a = Math.PI * (i / 12);
    return [Math.cos(a) * GATE, y + 6.2 + Math.sin(a) * 3];
  });
  s.both("floodStone").plate(
    [...under.toReversed(), outline[2]!, outline[3]!, outline[4]!],
    [],
    [0, 0, -BANK],
    [1, 0, 0],
    [0, 1, 0],
    1.6,
  );
}

/** Half of a pair of chains: each a crescent of riveted steel, hung from the tower and from the gate. */
function chain(s: Spot, x: number): void {
  const low: P2 = [-105, road(105) + 2.6];
  for (const [from, to, deep, sag, n] of [
    [[-TOWER - DEEP, 40.6], low, 2.6, 6.4, 12],
    [low, [-BANK + 2.6, road(BANK) + 12.4], 1.4, 1.6, 5],
  ] as const) {
    const at = (t: number, lift: number): V3 => {
      const bend = 4 * t * (1 - t);
      return [
        x,
        from[1] + (to[1] - from[1]) * t - sag * bend + lift * deep * bend,
        from[0] + (to[0] - from[0]) * t,
      ];
    };
    const steps = Array.from({ length: n + 1 }, (_, i) => i / n);
    for (const lift of [0, 1]) {
      const path = steps.map((t) => at(t, lift));
      s.near("steelBlue").bars(path, 0.6, 0.42);
      s.near("lineFloodSteel").line(
        path.map(([a, b, c]): V3 => [a, b + 0.3, c]),
        0.07,
      );
      s.far("steelBlue").bars(
        path.filter((_, i) => i % 3 === 0 || i === n),
        0.8,
      );
    }
    steps.slice(1).forEach((t, i) => {
      const before = steps[i]!;
      s.near("lineWhite").line([at(before, 0), at(t, 1)], 0.1);
      s.near("lineWhite").line([at(before, 1), at(t, 0)], 0.1);
      if (t < 1) s.near("lineWhite").line([at(t, 0), at(t, 1)], 0.1);
      const [hx, hy, hz] = at(t, 0);
      const foot = road(hz) + 1.2;
      if (hy - foot > 0.8)
        s.near("lineBlue").line(
          [
            [hx, foot, hz],
            [hx, hy, hz],
          ],
          0.11,
          rank(i + 1, 5),
        );
    });
  }
}

/** Pavements, railings and girders of one half, and its leaf over the river. */
function span(s: Spot): void {
  const parts: readonly P2[] = [
    [0, TOWER - DEEP - 0.6],
    [TOWER + DEEP + 0.6, BANK - 3.2],
    [BANK + 3.2, END],
  ];
  parts.forEach(([from, to], k) => {
    const n = Math.max(1, Math.round((to - from) / 6));
    const path = Array.from({ length: n + 1 }, (_, i): V3 => {
      const z = -(from + ((to - from) * i) / n);
      return [0, road(z), z];
    });
    const beside = (x: number, y: number): V3[] => path.map(([, h, z]): V3 => [x, h + y, z]);
    for (const x of [-1, 1]) {
      s.near("concrete").bars(beside(x * 8.25, 0.02), 1.7, 0.3);
      s.near("steelBlue").bars(beside(x * EDGE, 0.2), 0.3, 0.5);
      s.near("steelBlue").bars(beside(x * EDGE, 1.45), 0.26, 0.16);
      s.near("steelPale").bars(beside(x * EDGE, 0.95), 0.08, 0.7);
      path.forEach(([, h, z], i) => {
        s.near("steelBlue").box([x * EDGE, h + 0.9, z], [0.36, 1.5, 0.36]);
        if (i % 2 === 0 && i < n) {
          s.near("lineDark").line(
            [
              [x * EDGE, h + 1.6, z],
              [x * EDGE, h + 4.2, z],
            ],
            0.07,
          );
          s.near("lampWarm").box([x * EDGE, h + 4.45, z], [0.34, 0.5, 0.34]);
        }
      });
      if (k > 0) s.both("steelBlue").bars(beside(x * 7.6, -1.1), 0.5, 1.8);
    }
    if (k > 0) s.near("steelDark").bars(beside(0, -0.6), 15.4, 0.5);
    if (k === 0) {
      // The leaf: thin in the middle of the river, deep at its hinge.
      const depth = (z: number): number => 0.9 + 4.6 * (Math.abs(z) / to) ** 2;
      s.near("steelDark").bars(beside(0, -0.6), 15.4, 0.5);
      for (const x of [-7.8, -2.6, 2.6, 7.8]) {
        const lower = path.map(([, h, z]): V3 => [x, h - 0.5 - depth(z), z]);
        const upper = path.map(([, h, z]): V3 => [x, h - 0.6, z]);
        s.both("steelBlue").bars(lower, 0.4, 0.5);
        if (Math.abs(x) < 7) continue;
        s.both("steelBlue").bars(upper, 0.5, 0.9);
        lower.slice(1).forEach((p, i) => {
          s.near("lineWhite").line([upper[i]!, p], 0.11);
          s.near("lineWhite").line([lower[i]!, upper[i + 1]!], 0.11);
          s.near("lineWhite").line([upper[i + 1]!, p], 0.11);
        });
      }
    }
  });
}

/** High over the river, from tower to tower. */
function walkways(s: Spot): void {
  const [low, high] = [42.6, 46.4];
  const end = TOWER - DEEP;
  for (const x of [-6.2, 6.2]) {
    s.both("steelPale").box([x, high + 0.25, 0], [3.8, 0.5, end * 2]);
    s.both("steelBlue").box([x, low - 0.25, 0], [3.8, 0.5, end * 2]);
    s.near("warmWindow").box([x, (low + high) / 2, 0], [2.6, high - low, end * 2], false);
    s.far("floodSteelBright").box([x, (low + high) / 2, 0], [3.4, high - low, end * 2], false);
    const n = 20;
    for (const side of [-1.75, 1.75]) {
      for (let i = 0; i < n; i++) {
        const [a, b] = [-end + (2 * end * i) / n, -end + (2 * end * (i + 1)) / n];
        s.near("lineFloodSteel").line(
          [
            [x + side, low, a],
            [x + side, high, b],
          ],
          0.1,
        );
        s.near("lineFloodSteel").line(
          [
            [x + side, high, a],
            [x + side, low, b],
          ],
          0.1,
        );
        s.near("steelBlue").box([x + side, (low + high) / 2, a], [0.22, high - low, 0.22], false);
      }
      // Brackets that curve down to the towers.
      for (const z of [-1, 1]) {
        const path = Array.from({ length: 7 }, (_, i): V3 => {
          const t = i / 6;
          return [x + side, low - 7 * (1 - t) ** 2, z * (end - 15 * t)];
        });
        s.near("steelBlue").bars(path, 0.35, 0.45);
        path.slice(0, -1).forEach(([px, py, pz], i) => {
          if (i > 0)
            s.near("lineFloodSteel").line(
              [
                [px, py, pz],
                [px, low, pz],
              ],
              0.08,
            );
        });
      }
      s.near("lineLampBlue").line(
        [
          [x + side * 1.1, low - 0.3, -end],
          [x + side * 1.1, low - 0.3, end],
        ],
        0.06,
      );
    }
  }
  // The arms in the middle.
  for (const z of [-1, 1]) s.near("floodGold").box([0, high + 0.2, z * 0.4], [2.2, 2.4, 0.2]);
}
