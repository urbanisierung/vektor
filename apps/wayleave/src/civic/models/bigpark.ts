/** The big park: a lake to row on, a glasshouse of the rich years, and a gardener with ideas. */
import type { P2, V3 } from "@vektor/shell/shape";
import { type Kit, type Model, type Moving, moved, turned } from "../kit/model";
import { bench, circle, figure, hedge, lampPost, railing, rect } from "../kit/parts";
import {
  ball,
  bird,
  bloom,
  chance,
  flowers,
  oval,
  parasol,
  ribbon,
  sitter,
  spline,
  stones,
} from "./leisure";

const LAKE = spline(
  [
    [-33, 2],
    [-30, -6],
    [-22, -9],
    [-12, -7],
    [-3, -4],
    [-1, 4],
    [-5, 12],
    [-15, 14],
    [-26, 13],
    [-32, 9],
  ],
  5,
  true,
);
const ISLAND = spline(
  [
    [-19.6, 3],
    [-16.5, 0.6],
    [-13, 2.4],
    [-12.4, 5.4],
    [-15.6, 7.4],
    [-19.2, 6],
  ],
  4,
  true,
);
/** Where the bridge starts and ends, along z. */
const BRIDGE = { x: -16, from: -9.6, to: 1.6, high: 2.7 };

/** A humped bridge of pale stone, high enough for a boat. */
function bridge(kit: Kit): void {
  const { x, from, to, high } = BRIDGE;
  const n = 14;
  const deck = (i: number): [number, number] => [
    from + ((to - from) * i) / n,
    0.15 + high * Math.sin((i / n) * Math.PI),
  ];
  for (let i = 0; i < n; i++) {
    const [[a, ya], [b, yb]] = [deck(i), deck(i + 1)];
    kit.near("paving").facing(
      [
        [x - 1.1, ya, a],
        [x + 1.1, ya, a],
        [x + 1.1, yb, b],
        [x - 1.1, yb, b],
      ],
      [0, 1, 0],
    );
    kit.near("stoneGrey").facing(
      [
        [x - 1.1, ya - 0.3, a],
        [x + 1.1, ya - 0.3, a],
        [x + 1.1, yb - 0.3, b],
        [x - 1.1, yb - 0.3, b],
      ],
      [0, -1, 0],
    );
    for (const s of [-1, 1])
      kit.near("stone").facing(
        [
          [x + s * 1.1, ya - 0.35, a],
          [x + s * 1.1, yb - 0.35, b],
          [x + s * 1.1, yb + 0.02, b],
          [x + s * 1.1, ya + 0.02, a],
        ],
        [s, 0, 0],
      );
    if (i % 2 === 0) {
      const [c, yc] = deck(i + 2);
      for (const s of [-1, 1])
        kit.far("stone").facing(
          [
            [x + s * 1.1, ya - 0.35, a],
            [x + s * 1.1, yc - 0.35, c],
            [x + s * 1.1, yc + 0.4, c],
            [x + s * 1.1, ya + 0.4, a],
          ],
          [s, 0, 0],
        );
    }
  }
  for (const s of [-1, 1]) {
    const rail = Array.from({ length: n + 1 }, (_, i): V3 => [
      x + s * 1.05,
      deck(i)[1],
      deck(i)[0],
    ]);
    railing(kit, rail, 1, "lineWhite", 0.8);
    for (const i of [0, n]) {
      const [z, y] = deck(i);
      kit.near("stone").box([x + s * 1.1, y + 0.5, z], [0.4, 1.3, 0.4]);
      ball(kit.near("teal"), [x + s * 1.1, y + 1.3, z], [0.22, 0.22, 0.22], 8, 4);
    }
    // Feet in the water on both sides of the arch.
    for (const i of [3, 11]) {
      const [z, y] = deck(i);
      kit.near("stone").box([x + s * 0.8, (y - 0.3) / 2, z], [0.5, y - 0.3, 0.7], false);
    }
  }
}

/** The glasshouse of 1899: iron ribs, a barrel of glass, a little dome, palms within. */
function glasshouse(kit: Kit): void {
  const [x, z, w, d] = [25, 8.5, 20, 10];
  const foot = rect(x, z, w, d);
  kit.near("brick").walls(foot, { from: 0, to: 0.8, top: false });
  kit
    .near("teal")
    .walls(rect(x, z, w + 0.1, d + 0.1), { from: 0.8, to: 1.05, top: false, bottom: true });
  kit.far("brick").walls(foot, { from: 0, to: 1, top: false });
  kit.near("paving").flat(rect(x, z, w, d), 0.07);
  kit.near("clear").walls(foot, { from: 1.05, to: 4.2, top: false });
  kit.far("clear").walls(foot, { from: 1, to: 4.2, top: false });
  for (let i = 0; i <= 10; i++) {
    const px = x - w / 2 + (i * w) / 10;
    for (const s of [-1, 1])
      kit.near("white").box([px, 2.6, z + (s * d) / 2], [0.14, 3.2, 0.14], false);
  }
  for (let i = 1; i < 5; i++)
    for (const s of [-1, 1])
      kit
        .near("white")
        .box([x + (s * w) / 2, 2.6, z - d / 2 + (i * d) / 5], [0.14, 3.2, 0.14], false);
  kit
    .near("white")
    .walls(rect(x, z, w + 0.3, d + 0.3), { from: 4.2, to: 4.45, bottom: true, top: false });
  // The barrel.
  const arch = (i: number, px: number): V3 => {
    const a = (i / 12) * Math.PI;
    return [px, 4.45 + Math.sin(a) * 3.2, z - Math.cos(a) * (d / 2)];
  };
  for (const level of ["near", "far"] as const) {
    const step = level === "near" ? 1 : 4;
    for (let i = 0; i < 12; i += step)
      kit[level]("clear").facing(
        [
          arch(i, x - w / 2),
          arch(i, x + w / 2),
          arch(i + step, x + w / 2),
          arch(i + step, x - w / 2),
        ],
        [0, 1, (i + step / 2 - 6) / 6],
      );
    for (const s of [-1, 1])
      kit[level]("clear").facing(
        Array.from({ length: 12 / step + 1 }, (_, i) => arch(i * step, x + (s * w) / 2)),
        [s, 0, 0],
      );
  }
  for (let k = 0; k <= 8; k++) {
    const px = x - w / 2 + (k * w) / 8;
    kit.near("lineWhite").line(
      Array.from({ length: 13 }, (_, i) => arch(i, px)),
      0.07,
    );
  }
  for (const i of [3, 6, 9])
    kit.near("lineWhite").line([arch(i, x - w / 2), arch(i, x + w / 2)], 0.05);
  for (const level of ["near", "far"] as const)
    kit[level]("white").bar(arch(6, x - w / 2), arch(6, x + w / 2), 0.25, 0.2, true);
  // The dome on the middle.
  const dome: P2[] = [
    [7.4, 2.6],
    [8.3, 2.3],
    [9.2, 1.5],
    [9.7, 0.6],
  ];
  kit.near("clear").lathe([x, 0, z], dome, 8);
  kit.near("white").lathe(
    [x, 0, z],
    [
      [7.2, 2.75],
      [7.5, 2.7],
    ],
    8,
  );
  kit.near("copper").lathe(
    [x, 0, z],
    [
      [9.65, 0.7],
      [10.1, 0.5],
      [10.5, 0.03],
    ],
    8,
  );
  kit.far("copper").lathe(
    [x, 0, z],
    [
      [7.4, 2.6],
      [9.2, 1.5],
      [10.5, 0.05],
    ],
    8,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    kit.near("lineWhite").line(
      dome.map(([y, r]): V3 => [x + Math.cos(a) * r, y, z + Math.sin(a) * r]),
      0.06,
    );
  }
  kit.near("gold").lathe(
    [x, 10.5, z],
    [
      [0, 0.05],
      [0.2, 0.18],
      [0.4, 0.04],
      [0.9, 0.01],
    ],
    8,
  );
  // Porch to the front.
  for (const sx of [-1.4, 1.4])
    kit.near("white").box([x + sx, 1.8, z - d / 2 - 0.9], [0.2, 3.6, 0.2], false);
  kit.near("copper").facing(
    [
      [x - 1.7, 3.5, z - d / 2 - 1.2],
      [x + 1.7, 3.5, z - d / 2 - 1.2],
      [x, 4.7, z - d / 2 - 1.2],
    ],
    [0, 0, -1],
  );
  for (const s of [-1, 1])
    kit.near("copper").facing(
      [
        [x + s * 1.7, 3.5, z - d / 2 - 1.2],
        [x, 4.7, z - d / 2 - 1.2],
        [x, 4.7, z - d / 2],
        [x + s * 1.7, 3.5, z - d / 2],
      ],
      [s, 1, 0],
    );
  kit.near("glassWarm").box([x, 1.6, z - d / 2 - 0.02], [2.2, 3, 0.05]);
  // Palms, ferns and a bench for who is cold.
  for (const [px, pz, h] of [
    [x - 6.5, z + 1, 4],
    [x, z + 0.5, 6],
    [x + 6, z - 0.5, 3.4],
  ] as const) {
    kit.near("woodGrey").lathe(
      [px, 0, pz],
      [
        [0, 0.28],
        [h, 0.14],
      ],
      7,
    );
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + px;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const out: V3 = [px + c * 2.1, h - 0.4, pz + s * 2.1];
      for (const side of [1, -1])
        kit
          .near("green")
          .facing(
            [
              [px, h, pz],
              [px + c * 1.1 - s * 0.45 * side, h + 0.45, pz + s * 1.1 + c * 0.45 * side],
              out,
            ],
            [0, side, 0],
          );
    }
  }
  for (let i = 0; i < 12; i++)
    ball(
      kit.fine("hedge"),
      [x - 8.6 + i * 1.56, 0.4, z + 3.6],
      [0.6, 0.55 + chance(i) * 0.4, 0.6],
      6,
      2,
      0,
    );
  figure(kit, { at: [x - 3, 0, z - 1], yaw: 0.6 }, "green", "brickDark");
}

/** The bandstand: eight posts, a tent of red and white, three who play. */
function bandstand(kit: Kit): void {
  const [x, z] = [7, -5];
  const floor = circle(x, z, 4, 8, Math.PI / 8);
  kit.near("stone").walls(floor, { from: 0, to: 0.9, top: false });
  kit.near("wood").flat(floor, 0.9);
  kit
    .near("teal")
    .walls(circle(x, z, 4.05, 8, Math.PI / 8), { from: 0.45, to: 0.75, top: false, bottom: true });
  kit.far("stone").walls(floor, { from: 0, to: 0.9 });
  const posts = circle(x, z, 3.5, 8, Math.PI / 8);
  posts.forEach(([px, pz], i) => {
    kit.near("white").box([px, 2.45, pz], [0.18, 3.1, 0.18], false);
    if (i % 4 === 0) kit.far("white").box([px, 2.45, pz], [0.4, 3.1, 0.4], false);
    const [qx, qz] = posts[(i + 1) % 8]!;
    if (i !== 5)
      railing(
        kit,
        [
          [px, 0.9, pz],
          [qx, 0.9, qz],
        ],
        0.9,
        "lineTeal",
        0.55,
      );
  });
  const roof: P2[] = [
    [3.85, 4.4],
    [4.5, 3.4],
    [5.3, 1.7],
    [6.4, 0.2],
  ];
  for (let i = 0; i < 16; i++) {
    const arc: P2 = [(i / 16) * Math.PI * 2, ((i + 1) / 16) * Math.PI * 2];
    const stuff = i % 2 ? "white" : "red";
    kit.near(stuff).lathe([x, 0, z], roof, 2, arc);
    kit.near(stuff).lathe(
      [x, 0, z],
      [
        [3.45, 4.42],
        [3.86, 4.4],
      ],
      2,
      arc,
    );
    kit.fine("white").lathe(
      [x, 0, z],
      roof.toReversed().map(([y, r]): P2 => [y - 0.05, r]),
      2,
      arc,
    );
  }
  kit.far("red").lathe(
    [x, 0, z],
    [
      [3.6, 4.4],
      [4.5, 3.4],
      [6.4, 0.05],
    ],
    8,
  );
  kit.near("gold").lathe(
    [x, 6.35, z],
    [
      [0, 0.1],
      [0.3, 0.25],
      [0.55, 0.04],
      [1.2, 0.01],
    ],
    8,
  );
  stone_steps(kit, x, z - 3.7);
  for (const [dx, dz, a] of [
    [-1.4, 0.5, -0.5],
    [0.2, 1.3, 0],
    [1.5, 0.3, 0.6],
  ] as const) {
    sitter(kit, [x + dx, 1.4, z + dz], a, "blue", "black");
    const s = kit.fine("gold");
    s.lathe(
      [x + dx + 0.1, 1.55, z + dz - 0.6],
      [
        [0, 0.04],
        [0.3, 0.07],
        [0.55, 0.32],
      ],
      8,
    );
    s.bar([x + dx + 0.1, 1.55, z + dz - 0.6], [x + dx, 2, z + dz - 0.12], 0.07);
  }
  // Those who listen.
  for (let i = 0; i < 6; i++) {
    const [px, pz] = [x - 3.3 + i * 1.3, z - 6.6 - (i % 2) * 0.8];
    kit.fine("woodGrey").box([px, 0.45, pz], [0.5, 0.08, 0.45]);
    kit.fine("woodGrey").box([px, 0.22, pz], [0.4, 0.44, 0.06], false);
    if (i !== 2)
      sitter(kit, [px, 0.5, pz], Math.PI, (["red", "yellow", "teal", "white"] as const)[i % 4]!);
  }
}
function stone_steps(kit: Kit, x: number, z: number): void {
  for (let i = 0; i < 4; i++)
    kit.near("stoneGrey").box([x, (i + 0.5) * 0.22, z - 0.9 + i * 0.3], [2, 0.22, 0.32], false);
}

/** A hedge cut as a long necked dinosaur, which is having another hedge for lunch. */
function dinosaur(kit: Kit): void {
  const [x, z] = [-29, -14.5];
  const h = kit.near("hedge");
  ball(h, [x, 2.4, z], [2.3, 1.45, 1.2], 12, 6);
  for (const dx of [-1.3, 1.2])
    for (const dz of [-0.65, 0.65])
      h.lathe(
        [x + dx, 0, z + dz],
        [
          [0, 0.52],
          [0.3, 0.38],
          [2.2, 0.5],
        ],
        8,
      );
  // Tail to the left (-x), neck up and down to lunch at +x.
  const tail: V3[] = [
    [x - 1.9, 2.5, z],
    [x - 3.4, 2.1, z + 0.15],
    [x - 4.5, 1.1, z + 0.5],
    [x - 5.6, 0.7, z + 0.6],
  ];
  [0.6, 0.4, 0.22].forEach((r, i) => h.pipe([tail[i]!, tail[i + 1]!], r, 8));
  const neck: V3[] = [
    [x + 1.5, 2.9, z],
    [x + 2.6, 4.4, z],
    [x + 3.7, 4.9, z],
    [x + 4.8, 4.2, z],
    [x + 5.4, 3.0, z],
  ];
  [0.62, 0.48, 0.42, 0.4].forEach((r, i) => h.pipe([neck[i]!, neck[i + 1]!], r, 8));
  for (const p of neck.slice(1, 4)) ball(h, p, [0.47, 0.47, 0.47], 8, 4);
  ball(h, [x + 5.7, 2.75, z], [0.8, 0.45, 0.55], 10, 4);
  h.bar([x + 5.4, 2.4, z], [x + 6.3, 2.05, z], 0.7, 0.25, true);
  for (const s of [-1, 1]) {
    ball(kit.near("white"), [x + 5.75, 3.08, z + s * 0.4], [0.17, 0.17, 0.12], 8, 4);
    ball(kit.fine("black"), [x + 5.82, 3.08, z + s * 0.5], [0.08, 0.08, 0.06], 6, 3);
  }
  for (let i = 0; i < 4; i++)
    kit.fine("white").facing(
      [
        [x + 5.6 + i * 0.2, 2.42, z - 0.36],
        [x + 5.72 + i * 0.2, 2.42, z - 0.36],
        [x + 5.66 + i * 0.2, 2.2, z - 0.36],
      ],
      [0, 0, -1],
    );
  // The other hedge, with a bite out of it.
  h.plate(
    [
      [x + 5.2, 0],
      [x + 8.4, 0],
      [x + 8.4, 2.1],
      [x + 7.3, 2.1],
      [x + 7.2, 1.6],
      [x + 6.7, 1.75],
      [x + 6.4, 1.2],
      [x + 6, 1.55],
      [x + 5.2, 1.5],
    ],
    [],
    [0, 0, z],
    [1, 0, 0],
    [0, 1, 0],
    1.3,
  );
  for (let i = 0; i < 7; i++) bloomLeaf(kit, [x + 6 + chance(i) * 1.6, 0.08, z - 1 - chance(i, 2)]);
  const far = kit.far("hedge");
  ball(far, [x, 2.4, z], [2.3, 1.45, 1.2], 5, 2);
  far.box([x, 0.7, z], [3, 1.4, 1.4], false);
  far.bar([x + 1.5, 2.8, z], [x + 3.7, 4.9, z], 0.8).bar([x + 3.7, 4.9, z], [x + 5.6, 2.8, z], 0.8);
  far.box([x + 6.9, 0.9, z], [2.8, 1.8, 1.3], false);
  // The gardener, pleased with himself, and his shears.
  figure(kit, { at: [x + 2.6, 0, z - 2.4], yaw: Math.PI - 0.5 }, "green", "brickDark");
  kit.fine("lineGrey").line(
    [
      [x + 2.9, 1, z - 2.4],
      [x + 3.3, 1.45, z - 2.3],
    ],
    0.03,
  );
  kit.fine("lineGrey").line(
    [
      [x + 2.9, 1.15, z - 2.3],
      [x + 3.3, 1.2, z - 2.4],
    ],
    0.03,
  );
}
function bloomLeaf(kit: Kit, [x, y, z]: V3): void {
  kit.fine("hedge").facing(
    [
      [x - 0.14, y, z],
      [x, y, z + 0.1],
      [x + 0.14, y, z],
      [x, y, z - 0.1],
    ],
    [0, 1, 0],
  );
}

/** Four beds of roses round a fountain of a sundial, an arbour at the back of them. */
function roses(kit: Kit): void {
  const [cx, cz] = [26, -10.5];
  kit.near("sand").flat(rect(cx, cz, 16, 13), 0.05);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const [x, z] = [cx + sx * 4.3, cz + sz * 3.3];
      kit.near("stone").walls(rect(x, z, 6, 4.4), { from: 0, to: 0.25, top: false });
      kit.near("hedge").flat(rect(x, z, 6, 4.4), 0.22);
      const colour = sx * sz > 0 ? "red" : "white";
      for (let i = 0; i < 20; i++) {
        const [px, pz] = [x - 2.3 + (i % 5) * 1.15, z - 1.5 + Math.floor(i / 5) * 1];
        ball(kit.near("hedge"), [px, 0.3, pz], [0.36, 0.45, 0.36], 4, 2, 0);
        for (let k = 0; k < 3; k++)
          bloom(
            kit.fine(colour),
            [
              px + Math.cos(k * 2.1 + i) * 0.27,
              0.6 + (k % 2) * 0.12,
              pz + Math.sin(k * 2.1 + i) * 0.27,
            ],
            0.13,
          );
        if (i % 2 === 0) kit.near(colour).flat(rect(px, pz, 0.45, 0.45), 0.77);
      }
      kit.far(colour).flat(rect(x, z, 6, 4.4), 0.5);
    }
  kit.near("stone").lathe(
    [cx, 0, cz],
    [
      [0, 0.6],
      [0.2, 0.3],
      [1.1, 0.2],
      [1.2, 0.5],
      [1.3, 0.5],
      [1.3, 0.02],
    ],
    12,
  );
  kit.near("bronze").facing(
    [
      [cx, 1.3, cz - 0.3],
      [cx, 1.3, cz + 0.3],
      [cx, 1.75, cz + 0.3],
    ],
    [1, 0, 0],
  );
  kit.near("bronze").facing(
    [
      [cx, 1.3, cz - 0.3],
      [cx, 1.3, cz + 0.3],
      [cx, 1.75, cz + 0.3],
    ],
    [-1, 0, 0],
  );
  // Arbour of white arches with climbing roses.
  for (let k = 0; k < 4; k++) {
    const z = cz + 6.9;
    const x = cx - 3 + k * 2;
    kit.near("lineWhite").line(
      [
        [x, 0, z - 0.8],
        [x, 2.2, z - 0.8],
        [x, 2.8, z],
        [x, 2.2, z + 0.8],
        [x, 0, z + 0.8],
      ],
      0.07,
    );
    const climb: readonly [number, number][] = [
      [0.4, -0.8],
      [1.1, -0.8],
      [1.8, -0.8],
      [2.4, -0.55],
      [2.8, 0],
      [2.4, 0.55],
      [1.8, 0.8],
      [1.1, 0.8],
      [0.4, 0.8],
    ];
    climb.forEach(([y, dz], i) =>
      ball(kit.fine((i + k) % 3 ? "hedge" : "red"), [x, y, z + dz], [0.22, 0.24, 0.2], 5, 2),
    );
  }
}

function build(kit: Kit): void {
  stones(kit, LAKE, 1.15, 0.45);
  stones(kit, ISLAND, 0.9, 0.35, "near", "stone");
  // On the island a little white temple that only ducks reach without the bridge.
  for (const [px, pz] of circle(-16.3, 4.6, 1.5, 6))
    kit.near("white").lathe(
      [px, 0, pz],
      [
        [0, 0.18],
        [0.15, 0.13],
        [2.3, 0.1],
        [2.4, 0.18],
      ],
      8,
    );
  kit.near("stone").lathe(
    [-16.3, 0, 4.6],
    [
      [2.4, 1.85],
      [2.7, 1.85],
    ],
    12,
  );
  for (const level of ["near", "far"] as const)
    kit[level]("copper").lathe(
      [-16.3, 0, 4.6],
      [
        [2.7, 1.75],
        [3.3, 1.3],
        [3.8, 0.05],
      ],
      level === "near" ? 16 : 6,
    );
  kit.far("white").box([-16.3, 1.3, 4.6], [0.5, 2.7, 0.5], false);
  bridge(kit);
  glasshouse(kit);
  bandstand(kit);
  dinosaur(kit);
  roses(kit);

  // A jetty for the boats, reeds, lilies.
  kit.near("wood").box([-4.2, 0.2, -1], [4, 0.14, 1.6]);
  for (const x of [-5.8, -4, -2.4])
    for (const z of [-1.7, -0.3]) kit.fine("woodGrey").box([x, 0.2, z], [0.16, 0.6, 0.16]);
  for (const [x, z] of [
    [-30.5, 6],
    [-24, -7],
    [-4.5, 9],
    [-28, 11.5],
  ] as const)
    for (let i = 0; i < 16; i++) {
      const [u, v] = [x + Math.sin(i * 2.4) * 0.09 * i, z + Math.cos(i * 2.4) * 0.09 * i];
      kit.fine("lineGreen").line(
        [
          [u, 0, v],
          [u + 0.1, 0.8 + (i % 4) * 0.25, v],
        ],
        0.025,
      );
    }
  for (let i = 0; i < 14; i++) {
    const [x, z] = [-27 + chance(i, 7) * 7, 8 + chance(i, 8) * 4];
    kit.near("green").flat(circle(x, z, 0.45, 7), 0.06);
    if (i % 3 === 0) ball(kit.fine("plasterWhite"), [x, 0.14, z], [0.18, 0.13, 0.18], 6, 2, 0);
  }

  // Meadow behind: flowers in the grass, a picnic.
  for (let i = 0; i < 90; i++) {
    const [x, z] = [1.5 + chance(i, 11) * 12, 7 + chance(i, 12) * 11];
    bloom(kit.fine((["yellow", "white", "orange", "blue"] as const)[i % 4]!), [x, 0.08, z], 0.14);
  }
  kit.near("red").flat(rect(7, 13, 3.2, 2.6), 0.06);
  kit.fine("white").flat(rect(7, 13, 3.2, 0.3), 0.09);
  kit.fine("white").flat(rect(7, 13, 0.3, 2.6), 0.09);
  sitter(kit, [6, 0.2, 13], -1.5, "teal");
  sitter(kit, [8, 0.2, 13.3], 1.6, "yellow");
  kit.fine("wood").box([7.2, 0.25, 12.6], [0.7, 0.4, 0.5]);
  parasol(kit, [7, 0, 14.6], 1.6, 2.4, "teal", "white");

  flowers(
    kit,
    spline(
      [
        [-6, -15.5],
        [-1, -13],
        [1.5, -13],
      ],
      5,
    ),
    1.4,
    ["red", "yellow"],
    4,
  );
  flowers(
    kit,
    spline(
      [
        [6.6, -15.5],
        [9, -14],
        [13, -15],
        [15.5, -17],
      ],
      4,
    ),
    1.4,
    ["white", "orange", "blue"],
    4,
  );

  // Hedge around, open at the gate.
  for (const [a, b] of [
    [
      [-39.2, -19.2],
      [0.4, -19.2],
    ],
    [
      [5.6, -19.2],
      [39.2, -19.2],
    ],
    [
      [-39.2, 19.2],
      [39.2, 19.2],
    ],
    [
      [-39.2, -18.8],
      [-39.2, 18.8],
    ],
    [
      [39.2, -18.8],
      [39.2, 18.8],
    ],
  ] as const) {
    hedge(kit, a, b, 1.2, 1);
    kit
      .far("hedge")
      .box(
        [(a[0] + b[0]) / 2, 0.6, (a[1] + b[1]) / 2],
        [Math.abs(b[0] - a[0]) || 1, 1.2, Math.abs(b[1] - a[1]) || 1],
        false,
      );
  }
  for (const x of [0.6, 5.4]) {
    for (const s of [kit.near("brick"), kit.far("brick")])
      s.box([x, 1.5, -19.2], [0.9, 3, 0.9], false);
    kit.near("teal").box([x, 2.6, -19.2], [0.94, 0.25, 0.94]);
    kit.near("stone").box([x, 3.1, -19.2], [1.2, 0.25, 1.2]);
    kit.near("lampWarm").box([x, 3.5, -19.2], [0.4, 0.5, 0.4]);
    kit.near("steelDark").box([x, 3.85, -19.2], [0.55, 0.14, 0.55]);
  }
  kit.near("lineDark").line(
    Array.from({ length: 13 }, (_, i): V3 => [
      3 - Math.cos((i / 12) * Math.PI) * 2.2,
      3.1 + Math.sin((i / 12) * Math.PI) * 1.2,
      -19.2,
    ]),
    0.07,
  );

  for (const [x, z, yaw] of [
    [5.6, -13, Math.PI / 2],
    [-9, -12.2, Math.PI],
    [-22, -12.5, Math.PI],
    [1.8, 2, -Math.PI / 2],
    [15.6, 3, Math.PI / 2],
  ] as const)
    bench(kit, { at: [x, 0, z], yaw });
  for (const [x, z] of [
    [1.2, -15.5],
    [-10, -12],
    [14, -4],
    [2, 6],
    [17, 0.5],
    [-24, -12],
  ] as const)
    lampPost(kit, [x, 0, z]);
  figure(kit, { at: [-16.4, 1.7, -6.6], yaw: 0.4 }, "red", "black");
  figure(kit, { at: [-15.6, 1.75, -6.4], yaw: -0.3 }, "yellow", "blue");
  figure(kit, { at: [3.4, 0, -11], yaw: 0.2 }, "orange", "black");
  figure(kit, { at: [19, 0, -2.5], yaw: -1.8 }, "white", "black");
}

/** Where a thing on an oval course is at `a`, looking ahead. */
function ride(m: Float32Array, a: number, [x, z]: P2, rx: number, rz: number): void {
  const [dx, dz] = [-rx * Math.sin(a), rz * Math.cos(a)];
  turned(m, "y", Math.atan2(-dx, -dz), ORIGIN);
  moved(m, x + rx * Math.cos(a), 0, z + rz * Math.sin(a));
}
const ORIGIN: V3 = [0, 0, 0];

/** A rowing boat with one who rows and, if wished, one who is rowed. */
function boat(kit: Kit, hull: "red" | "blue" | "white", two: boolean): void {
  const low: P2[] = [
    [0, -1.4],
    [0.45, -0.7],
    [0.5, 0.7],
    [0.35, 1.2],
    [-0.35, 1.2],
    [-0.5, 0.7],
    [-0.45, -0.7],
  ];
  const high: P2[] = [
    [0, -2],
    [0.75, -0.9],
    [0.8, 0.8],
    [0.55, 1.5],
    [-0.55, 1.5],
    [-0.8, 0.8],
    [-0.75, -0.9],
  ];
  kit.near(hull).walls(low, { from: 0.02, to: 0.55, into: high, top: false });
  kit.near("wood").flat(
    high.map(([x, z]): P2 => [x * 0.9, z * 0.9]),
    0.45,
  );
  kit.near("white").walls(high, { from: 0.55, to: 0.64, top: false });
  sitter(kit, [0, 0.75, 0.2], Math.PI, "white", "blue");
  if (two) {
    sitter(kit, [0, 0.75, -0.9], 0, "red", "black");
    parasol(kit, [0.3, 0.6, -1], 0.7, 1.35, "yellow", "white");
  }
  for (const s of [-1, 1]) {
    kit.fine("wood").bar([s * 0.3, 0.9, 0.05], [s * 2, 0.1, 0.55], 0.07);
    kit.fine("wood").box([s * 2.05, 0.08, 0.57], [0.45, 0.04, 0.18]);
  }
}
const boats: Moving[] = [
  ["red", false, 0, 1],
  ["blue", true, 2.6, 1],
].map(([hull, two, start]) => ({
  build: (kit: Kit) => boat(kit, hull as "red", two as boolean),
  move: (m: Float32Array, now) =>
    ride(m, (start as number) + now.time * 0.09 + now.seed * 6, [-16, 3], 11.5, 7),
}));
/** Two swans, a polite distance apart. */
const swans: Moving[] = [0, 0.3].map((behind, i) => ({
  build(kit: Kit) {
    bird(kit, [0, 0, 0], 0, i ? 1.6 : 2, "white", "white", 0.4);
  },
  move: (m: Float32Array, now) =>
    ride(m, -now.time * 0.06 - now.seed * 4 + behind, [-18, 4], 7.5, 5.2),
}));

export const bigPark: Model = {
  item: "big-park",
  high: 11.4,
  ground: "grass",
  yard: [
    {
      kind: "paved",
      ring: ribbon(
        [
          [3, -20],
          [3, -15],
          [3.2, -12],
        ],
        4,
      ),
    },
    {
      kind: "paved",
      ring: ribbon(
        spline(
          [
            [3, -16],
            [2.5, -10],
            [1, -2],
            [1.5, 5],
            [0, 14],
            [-10, 16.8],
            [-24, 16.6],
            [-35, 11],
            [-36, 0],
            [-30, -9],
            [-20, -11.6],
            [-8, -10.5],
            [0, -13],
            [3, -14],
          ],
          5,
        ),
        2.4,
      ),
    },
    {
      kind: "paved",
      ring: ribbon(
        spline(
          [
            [3, -13],
            [8, -12],
            [14, -5],
            [19, -1],
            [25, 1.5],
          ],
          5,
        ),
        2.4,
      ),
    },
    {
      kind: "paved",
      ring: ribbon(
        [
          [25, 0],
          [25, 3.6],
        ],
        3,
      ),
    },
    {
      kind: "paved",
      ring: ribbon(
        [
          [-16, -11.4],
          [-16, -9],
        ],
        2.4,
      ),
    },
    { kind: "sand", ring: oval(7, -5, 6, 6, 16) },
    { kind: "water", ring: LAKE },
    { kind: "grass", ring: ISLAND },
  ],
  trees: [
    [-36, -15],
    [-36.5, 16],
    [-30, 17],
    [-18, 4],
    [-20.5, -15],
    [-11, -16],
    [-4, 17],
    [12, 3],
    [13, 17],
    [19, 17],
    [36, 17],
    [37, 2],
    [15, -16],
    [37, -3],
    [-37, -8],
  ],
  build,
  moving: [...boats, ...swans],
  lamps: [
    { at: [3, 3.5, -16], range: 13, color: [28, 19, 10] },
    { at: [7, 3.4, -5], range: 13, color: [30, 21, 12] },
    { at: [25, 5, 8.5], range: 17, color: [30, 22, 13] },
    { at: [-16, 4, -4], range: 15, color: [24, 20, 14] },
  ],
};
