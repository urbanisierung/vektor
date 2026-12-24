/** Where the city sweats: the sports ground and the open air pool. */
import type { P2, V3 } from "@vektor/shell/shape";
import { type Kit, type Model, type Moving, moved, turned } from "../kit/model";
import { bench, circle, figure, hedge, lampPost, railing, rect, ring, fence } from "../kit/parts";
import { picture, sign } from "../kit/signs";
import type { StuffName } from "../kit/stuffs";
import { ball, bloom, chance, flowers, parasol, sitter, table } from "./leisure";

const ORIGIN: V3 = [0, 0, 0];

// --- The sports ground.

const FIELD = { x: -9, z: -2, half: 11 };
/** The running track's outline at radius `r` from its two middles. */
function oval(r: number, n = 14): P2[] {
  const { x, z, half } = FIELD;
  const end = (cx: number, from: number): P2[] =>
    Array.from({ length: n + 1 }, (_, i): P2 => {
      const a = from + (i / n) * Math.PI;
      return [cx + Math.cos(a) * r, z + Math.sin(a) * r];
    });
  return [...end(x + half, -Math.PI / 2), ...end(x - half, Math.PI / 2)];
}
/** Turns `m` so that what was built at the origin looking to -z runs the track at `s` metres. */
function onTrack(m: Float32Array, s: number, r: number): void {
  const { x, z, half } = FIELD;
  const straight = 2 * half;
  const bend = Math.PI * r;
  let d = s % (2 * (straight + bend));
  let px: number;
  let pz: number;
  let dx: number;
  let dz: number;
  // Front straight towards +x, round, back straight, round.
  if (d < straight) [px, pz, dx, dz] = [x - half + d, z - r, 1, 0];
  else if ((d -= straight) < bend) {
    const a = d / r - Math.PI / 2;
    [px, pz, dx, dz] = [x + half + Math.cos(a) * r, z + Math.sin(a) * r, -Math.sin(a), Math.cos(a)];
  } else if ((d -= bend) < straight) [px, pz, dx, dz] = [x + half - d, z + r, -1, 0];
  else {
    const a = (d - straight) / r + Math.PI / 2;
    [px, pz, dx, dz] = [x - half + Math.cos(a) * r, z + Math.sin(a) * r, -Math.sin(a), Math.cos(a)];
  }
  turned(m, "y", Math.atan2(-dx, -dz), ORIGIN);
  moved(m, px, 0, pz);
}

/** Somebody at full speed, looking to -z. */
function sprinter(kit: Kit, coat: StuffName): void {
  const p = kit.near(coat);
  p.bar([0, 0.95, 0.05], [0, 1.55, -0.18], 0.42, 0.26, true);
  const skin = kit.near("plaster");
  ball(skin, [0, 1.8, -0.25], [0.15, 0.17, 0.15], 7, 3);
  const leg = kit.near("black");
  leg
    .bar([-0.12, 0.95, 0.05], [-0.12, 0.55, -0.45], 0.16)
    .bar([-0.12, 0.55, -0.45], [-0.12, 0.05, -0.35], 0.13);
  leg
    .bar([0.12, 0.95, 0.05], [0.12, 0.45, 0.3], 0.16)
    .bar([0.12, 0.45, 0.3], [0.12, 0.55, 0.85], 0.13);
  skin
    .bar([-0.26, 1.45, -0.12], [-0.28, 1.2, 0.25], 0.09)
    .bar([0.26, 1.45, -0.12], [0.28, 1.3, -0.55], 0.09);
}

function grandstand(kit: Kit): void {
  const [x0, x1] = [-22, 4];
  const mid = (x0 + x1) / 2;
  const w = x1 - x0;
  for (let r = 0; r < 5; r++) {
    const [z, y] = [13.6 + r * 1, 0.6 + r * 0.55];
    kit.near("concrete").box([mid, y / 2, z + 0.5], [w, y, 1], false);
    for (let i = 0; i < 24; i++) {
      const x = x0 + 0.65 + i * 1.07;
      if (i === 8 || i === 16) continue;
      kit.near(r % 2 ? "white" : "teal").box([x, y + 0.2, z + 0.65], [0.85, 0.4, 0.45], false);
      if (chance(i + r * 30, 2) < 0.22)
        sitter(
          kit,
          [x, y + 0.45, z + 0.55],
          0,
          (["red", "yellow", "blue", "orange"] as const)[i % 4]!,
        );
    }
  }
  kit.far("teal").facing(
    [
      [x0, 1, 13.6],
      [x1, 1, 13.6],
      [x1, 3.2, 18.6],
      [x0, 3.2, 18.6],
    ],
    [0, 1, -0.4],
  );
  // Timber: back wall of slats, posts, a roof that rises to the track.
  for (const s of [kit.near("wood"), kit.far("wood")])
    s.box([mid, 2.9, 19], [w + 0.4, 5.8, 0.3], false);
  kit.near("teal").box([mid, 4.9, 19], [w + 0.5, 0.45, 0.4]);
  for (let i = 0; i <= 26; i++)
    kit.fine("woodGrey").box([x0 + i, 2.9, 19.18], [0.1, 5.8, 0.06], false);
  // Behind: buttresses of timber, doors of the changing rooms, small windows.
  for (let i = 0; i <= 6; i++)
    kit.near("woodGrey").box([x0 + (i * w) / 6, 2.4, 19.25], [0.4, 4.8, 0.3], false);
  for (let i = 0; i < 6; i++) {
    const x = x0 + ((i + 0.5) * w) / 6;
    if (i % 2) kit.near("teal").box([x, 1.15, 19.17], [1.2, 2.3, 0.08]);
    else kit.near("glassWarm").box([x, 2.3, 19.17], [1.8, 0.8, 0.06]);
  }
  for (let i = 0; i <= 6; i++) {
    const x = x0 + (i * w) / 6;
    kit.near("wood").box([x, 2.9, 14.4], [0.24, 5.8, 0.24], false);
    kit.near("wood").bar([x, 4.3, 14.4], [x, 6.05, 12.4], 0.18);
    kit.near("wood").bar([x, 5.6, 18.9], [x, 5.9, 12.4], 0.2, 0.3, true);
    if (i % 3 === 0) kit.far("wood").box([x, 3, 14.4], [0.3, 6, 0.3], false);
  }
  const roof: V3[] = [
    [x0 - 0.6, 6.45, 12],
    [x1 + 0.6, 6.45, 12],
    [x1 + 0.6, 5.85, 19.6],
    [x0 - 0.6, 5.85, 19.6],
  ];
  for (const level of ["near", "far"] as const) {
    kit[level]("copper").facing(roof, [0, 1, 0]);
    kit[level]("wood").facing(
      roof.map(([x, y, z]): V3 => [x, y - 0.2, z]),
      [0, -1, 0],
    );
  }
  kit.near("white").bar([x0 - 0.6, 6.35, 12], [x1 + 0.6, 6.35, 12], 0.15, 0.3, true);
  for (const s of [-1, 1])
    kit.near("wood").facing(
      [
        [mid + (s * w) / 2, 0, 13.6],
        [mid + (s * w) / 2, 5.6, 14.4],
        [mid + (s * w) / 2, 5.6, 19],
        [mid + (s * w) / 2, 0, 19],
      ],
      [s, 0, 0],
    );
}

/** The club: the old house of brick and the new room of timber and glass. */
function club(kit: Kit): void {
  const old = rect(24, -14.5, 9, 7);
  for (const s of [kit.near("brickFront"), kit.far("brickFront")])
    s.walls(old, { from: 0, to: 4, top: false });
  kit.near("stone").walls(rect(24, -14.5, 9.2, 7.2), { from: 0, to: 0.5, top: false });
  for (const s of [kit.near("teal"), kit.far("teal")])
    s.walls(rect(24, -14.5, 9.16, 7.16), { from: 3.45, to: 3.95, top: false });
  // Steep roof with gables, by hand: ridge along x.
  for (const level of ["near", "far"] as const) {
    for (const s of [-1, 1]) {
      kit[level]("tiles").facing(
        [
          [19, 3.8, -14.5 + s * 4],
          [29, 3.8, -14.5 + s * 4],
          [29, 7, -14.5],
          [19, 7, -14.5],
        ],
        [0, 1, s],
      );
      kit[level]("brick").facing(
        [
          [24 + s * 4.5, 4, -18],
          [24 + s * 4.5, 4, -11],
          [24 + s * 4.5, 7, -14.5],
        ],
        [s, 0, 0],
      );
    }
  }
  for (const s of [-1, 1])
    kit.near("white").facing(
      [
        [19, 3.75, -14.5 + s * 4],
        [29, 3.75, -14.5 + s * 4],
        [28.5, 4, -14.5 + s * 3.5],
        [19.5, 4, -14.5 + s * 3.5],
      ],
      [0, -1, 0],
    );
  kit.near("zinc").bar([19, 7, -14.5], [29, 7, -14.5], 0.3, 0.12, true);
  kit.near("brickDark").box([27, 6.8, -13], [0.7, 2, 0.7]);
  // A clock of sorts in the gable's place, and the door.
  kit.near("stone").box([22, 1.45, -18.06], [1.8, 2.9, 0.14]);
  kit.near("glassWarm").box([22, 1.3, -18.12], [1.3, 2.6, 0.08]);
  picture(kit.near("sign"), "football", [
    [26.7, 3.2, -18.08],
    [26.7, 1.4, -18.08],
    [24.9, 1.4, -18.08],
    [24.9, 3.2, -18.08],
  ]);
  // The new room.
  const room = rect(31.5, -14.5, 6, 6.4);
  for (const s of [kit.near("glassFront"), kit.far("glassFront")])
    s.walls(room, { from: 0, to: 3.4, top: false });
  for (const s of [kit.near("wood"), kit.far("wood")])
    s.walls(rect(31.5, -14.5, 6.5, 6.9), { from: 3.4, to: 3.85, bottom: true, top: false });
  for (const s of [kit.near("grass"), kit.far("grass")]) s.flat(rect(31.5, -14.5, 6.5, 6.9), 3.85);
  for (let i = 0; i < 6; i++)
    ball(
      kit.fine("hedge"),
      [29.5 + i * 0.8, 3.95, -15.5 + chance(i) * 2],
      [0.3, 0.25, 0.3],
      5,
      2,
      0,
    );
}

function sportsBuild(kit: Kit): void {
  const { x, z, half } = FIELD;
  kit.near("track").flat(oval(14.5), 0.06, true, [oval(9.5)]);
  kit.far("track").flat(oval(14.5, 5), 0.06, true, [oval(9.5, 5)]);
  for (const r of [9.6, 10.8, 12, 13.2, 14.4])
    kit.near("white").flat(oval(r + 0.05), 0.09, true, [oval(r - 0.05)]);
  // Finish: a chequered line on the straight by the road.
  for (let i = 0; i < 10; i++)
    for (let k = 0; k < 2; k++)
      kit
        .near((i + k) % 2 ? "white" : "black")
        .flat(rect(x + 7 + k * 0.45, z - 14.25 + i * 0.5, 0.45, 0.5), 0.1);
  for (const dz of [-15.1, -8.9])
    kit.near("white").box([x + 7.2, 1.3, z + dz], [0.16, 2.6, 0.16], false);
  kit.near("red").box([x + 7.2, 2.6, z - 12], [0.14, 0.5, 6.4]);
  // Grass in the middle: goals, a jumping pit, lines.
  kit.near("turf").flat(oval(9.4), 0.05);
  kit.far("turf").flat(oval(9.4, 5), 0.05);
  const line = (a: number, b: number, w: number, d: number): void =>
    kit.near("white").flat(rect(x + a, z + b, w, d), 0.09);
  for (const s of [-1, 1]) {
    line(0, s * 7.5, 30, 0.14);
    line(s * 15, 0, 0.14, 15);
    const gx = x + s * 15;
    kit.near("lineWhite").line(
      [
        [gx, 0, z - 2],
        [gx, 2, z - 2],
        [gx, 2, z + 2],
        [gx, 0, z + 2],
      ],
      0.07,
    );
    for (let k = 0; k <= 6; k++)
      kit.fine("lineWhite").line(
        [
          [gx, 2, z - 2 + (k * 4) / 6],
          [gx + s * 1.2, 0, z - 2 + (k * 4) / 6],
        ],
        0.012,
      );
  }
  line(0, 0, 0.14, 15);
  kit.near("white").flat(circle(x, z, 3, 20), 0.09, true, [circle(x, z, 2.86, 20)]);
  kit.near("sand").flat(rect(x - 6, z + 5.4, 6, 2.2), 0.11);
  kit.near("white").flat(rect(x - 1.8, z + 5.4, 0.3, 1.6), 0.11);
  figure(kit, { at: [x - 4, 0, z - 3], yaw: 1 }, "teal", "white");
  figure(kit, { at: [x + 3, 0, z + 1], yaw: -2 }, "red", "white");
  ball(kit.near("white"), [x + 1.5, 0.2, z - 0.5], [0.2, 0.2, 0.2], 7, 4);

  // The tortoise is about to win.
  const [tx, tz] = [x + 6.2, z - 12.6];
  ball(kit.near("steelGreen"), [tx, 0.3, tz], [0.85, 0.6, 0.65], 10, 3, 0);
  ball(kit.near("wood"), [tx, 0.28, tz], [0.92, 0.12, 0.72], 10, 2);
  for (let i = 0; i < 5; i++)
    ball(
      kit.fine("hedge"),
      [tx - 0.4 + i * 0.2, 0.82 - Math.abs(i - 2) * 0.09, tz + (i % 2) * 0.3 - 0.15],
      [0.2, 0.1, 0.2],
      6,
      2,
      0,
    );
  ball(kit.near("green"), [tx + 1.15, 0.55, tz], [0.3, 0.22, 0.22], 8, 4);
  kit.near("green").bar([tx + 0.7, 0.3, tz], [tx + 1.1, 0.55, tz], 0.2);
  for (const dz of [-0.55, 0.55])
    for (const dx of [-0.55, 0.55])
      kit.near("green").box([tx + dx, 0.14, tz + dz], [0.28, 0.28, 0.24], false);
  kit.fine("black").box([tx + 1.3, 0.62, tz - 0.19], [0.07, 0.07, 0.04]);
  kit.fine("red").box([tx, 0.93, tz], [0.5, 0.06, 0.5]);
  // The hare sleeps a little way back, sure of himself.
  const [hx, hz] = [x + 2.4, z - 14.3];
  ball(kit.near("woodGrey"), [hx, 0.34, hz], [0.75, 0.36, 0.42], 10, 4);
  ball(kit.near("woodGrey"), [hx + 0.85, 0.34, hz], [0.32, 0.28, 0.28], 8, 4);
  for (const dz of [-0.14, 0.14])
    kit
      .near("woodGrey")
      .bar([hx + 0.85, 0.5, hz + dz], [hx + 0.15, 0.85, hz + dz * 2.5], 0.17, 0.08, true);
  ball(kit.fine("white"), [hx - 0.75, 0.42, hz], [0.18, 0.18, 0.18], 6, 3);
  kit.fine("black").box([hx + 1.08, 0.4, hz - 0.22], [0.14, 0.03, 0.04]);
  for (let i = 0; i < 3; i++) {
    const [px, py, s] = [hx + 1 + i * 0.4, 0.9 + i * 0.45, 0.1 + i * 0.05];
    kit.near("lineDark").line(
      [
        [px - s, py + s, hz],
        [px + s, py + s, hz],
        [px - s, py - s, hz],
        [px + s, py - s, hz],
      ],
      0.035,
    );
  }

  grandstand(kit);
  club(kit);
  // Tennis: net, fence, a high chair and two who play.
  for (let i = 0; i <= 3; i++)
    kit.fine("lineWhite").line(
      [
        [20.2, 0.25 + i * 0.27, 4],
        [31.8, 0.25 + i * 0.27, 4],
      ],
      0.015,
    );
  for (let i = 0; i <= 24; i++)
    kit.fine("lineWhite").line(
      [
        [20.2 + i * 0.483, 0.2, 4],
        [20.2 + i * 0.483, 1.05, 4],
      ],
      0.012,
    );
  kit.near("white").bar([20.2, 1.08, 4], [31.8, 1.08, 4], 0.06, 0.1);
  for (const px of [20.1, 31.9]) kit.near("steelDark").box([px, 0.6, 4], [0.14, 1.2, 0.14], false);
  fence(kit, ring(rect(26, 4, 14.4, 26.4)).slice(0, 5), 3, "lineGreen");
  for (const dx of [-0.4, 0.4])
    for (const dz of [-0.4, 0.4])
      kit.near("lineWhite").line(
        [
          [33 + dx * 1.3, 0, 4 + dz * 1.3],
          [33 + dx, 2, 4 + dz],
        ],
        0.05,
      );
  sitter(kit, [32.95, 2.3, 4], Math.PI / 2, "white");
  kit.near("wood").box([33, 2.15, 4], [0.9, 0.12, 0.9]);
  for (const [px, pz, yaw, c] of [
    [24, -5.5, Math.PI, "yellow"],
    [28, 13.5, 0, "red"],
  ] as const) {
    figure(kit, { at: [px, 0, pz], yaw }, c, "white");
    kit.near("lineDark").line(
      [
        [px + 0.3, 1, pz],
        [px + 0.7, 1.3, pz],
      ],
      0.025,
    );
  }
  // Floodlights.
  for (const [px, pz] of [
    [-34.6, -17.6],
    [-34.6, 17.6],
    [14, -18.6],
    [14, 17.6],
  ] as const) {
    for (const s of [kit.near("steelWhite"), kit.far("steelWhite")])
      s.walls(rect(px, pz, 0.45, 0.45), {
        from: 0,
        to: 14,
        into: rect(px, pz, 0.25, 0.25),
        top: false,
      });
    const yaw = Math.atan2(px - x, pz - z);
    kit.at([px, 14.4, pz], yaw, (k) => {
      for (const s of [k.near("steelDark"), k.far("steelDark")])
        s.box([0, 0, 0.1], [2.2, 1.3, 0.3]);
      for (let i = 0; i < 6; i++)
        k.near("lampWhite").box(
          [-0.65 + (i % 3) * 0.65, -0.3 + Math.floor(i / 3) * 0.6, -0.1],
          [0.42, 0.4, 0.12],
        );
    });
  }
  // Hedge and gate along the road.
  for (const [a, b] of [
    [
      [-35.4, -19.3],
      [-13, -19.3],
    ],
    [
      [-7, -19.3],
      [12.5, -19.3],
    ],
    [
      [-35.4, 19.4],
      [-23, 19.4],
    ],
    [
      [5, 19.4],
      [35.4, 19.4],
    ],
    [
      [-35.4, -18.8],
      [-35.4, 18.9],
    ],
    [
      [35.4, -18.8],
      [35.4, 18.9],
    ],
  ] as const) {
    hedge(kit, a, b, 1, 0.8);
    kit
      .far("hedge")
      .box(
        [(a[0] + b[0]) / 2, 0.5, (a[1] + b[1]) / 2],
        [Math.abs(b[0] - a[0]) || 0.8, 1, Math.abs(b[1] - a[1]) || 0.8],
        false,
      );
  }
  for (const px of [-12.6, -7.4]) {
    for (const s of [kit.near("brick"), kit.far("brick")])
      s.box([px, 1.2, -19.3], [0.8, 2.4, 0.8], false);
    kit.near("teal").box([px, 2.1, -19.3], [0.84, 0.22, 0.84]);
    kit.near("stone").box([px, 2.5, -19.3], [1, 0.2, 1]);
    ball(kit.near("stone"), [px, 2.85, -19.3], [0.28, 0.28, 0.28], 8, 4);
  }
  for (const px of [18, 33]) {
    table(kit, [px, 0, -9.3], 3, px);
    parasol(kit, [px, 0, -9.3], 1.3, 2.4, "teal", "white");
  }
  bench(kit, { at: [15.8, 0, -4], yaw: -Math.PI / 2 });
  bench(kit, { at: [15.8, 0, 3], yaw: -Math.PI / 2 });
  for (const [px, pz] of [
    [17, -18.4],
    [-2, -18.6],
  ] as const)
    lampPost(kit, [px, 0, pz]);
  flowers(
    kit,
    [
      [3, -18.4],
      [9, -18.4],
    ],
    0.7,
    ["red", "white"],
    5,
  );
  figure(kit, { at: [x + 9, 0, z - 16.8], yaw: -2.6 }, "black", "black");
  figure(kit, { at: [x + half + 3, 0, z - 15.8], yaw: 2.2 }, "orange", "blue");
}

const runners: Moving[] = [
  ["yellow", 12.6, 5.2, 0],
  ["red", 11.4, 4.6, 14],
  ["blue", 10.2, 4.2, 37],
].map(([coat, r, speed, start]) => ({
  build: (kit: Kit) => sprinter(kit, coat as StuffName),
  move(m: Float32Array, now) {
    onTrack(m, (start as number) + now.time * (speed as number) + now.seed * 80, r as number);
    m[13] = m[13]! + Math.abs(Math.sin(now.time * 9 + (start as number))) * 0.12;
  },
}));
const tennisBall: Moving = {
  build(kit) {
    ball(kit.near("yellow"), [0, 0, 0], [0.17, 0.17, 0.17], 6, 3);
  },
  move(m, now) {
    const t = now.time * 1.9 + now.seed * 6;
    turned(m, "y", 0, ORIGIN);
    moved(m, 26 - 2 * Math.cos(t), 1.3 + 1.2 * Math.abs(Math.sin(t)), 4 - 8.5 * Math.cos(t));
  },
};

export const sportsGround: Model = {
  item: "sports-ground",
  high: 15,
  ground: "grass",
  yard: [
    { kind: "paved", ring: rect(-10, -18, 7, 4) },
    { kind: "paved", ring: rect(16.6, -3, 4, 33) },
    { kind: "paved", ring: rect(26, -10, 19, 3) },
    { kind: "sand", ring: rect(26, 4, 14, 26) },
    { kind: "tennis", ring: rect(26, 4, 11, 23.8) },
  ],
  trees: [
    [-32, -15],
    [-32.5, 14.5],
    [-27, 16.5],
    [9, 16.5],
    [15.5, -13],
    [33.5, -8],
  ],
  build: sportsBuild,
  moving: [...runners, tennisBall],
  lamps: [
    { at: [-9, 9, -2], range: 26, color: [50, 52, 48] },
    { at: [-9, 5, 14], range: 14, color: [30, 22, 13] },
    { at: [24, 3, -19], range: 11, color: [28, 19, 10] },
  ],
};

// --- The open air pool.

/** The long basin: 25 m along x. */
const POOL = { x: -7.5, z: 1.5, w: 25, d: 12.5 };

/** A rim of pale stone round a basin, the water gleaming in it. */
function basin(kit: Kit, outline: P2[], rim: P2[]): void {
  kit.near("stone").flat(rim, 0.3, true, [outline]);
  kit.near("stone").walls(rim, { from: 0, to: 0.3, top: false });
  kit.near("teal").walls(outline, { from: 0.06, to: 0.18, top: false });
  kit.far("stone").flat(rim, 0.05, true, [outline]);
}

function tower(kit: Kit): void {
  const [x, z] = [-22.3, 1.5];
  for (const dz of [-1.1, 1.1])
    for (const s of [kit.near("concrete"), kit.far("concrete")])
      s.box([x - 0.2, 3.9, z + dz], [0.7, 7.8, 0.45], false);
  for (const [y, reach] of [
    [3, 2.2],
    [5.2, 2.8],
    [7.8, 3.3],
  ] as const) {
    for (const s of [kit.near("concrete"), kit.far("concrete")])
      s.box([x - 0.9 + reach / 2 + 0.3, y, z], [reach + 1.2, 0.25, 2.8]);
    kit.near("teal").box([x - 0.9 + reach / 2 + 0.3, y - 0.18, z], [reach + 1.25, 0.14, 2.86]);
    for (const dz of [-1.35, 1.35])
      railing(
        kit,
        [
          [x - 1.1, y + 0.1, z + dz],
          [x + reach - 0.2, y + 0.1, z + dz],
        ],
        1,
        "lineWhite",
        0.9,
      );
  }
  const s = kit.near("lineGrey");
  for (const dz of [-0.35, 0.35])
    s.line(
      [
        [x - 1.2, 0, z + dz],
        [x - 1.2, 8.8, z + dz],
      ],
      0.05,
    );
  for (let y = 0.4; y < 8.8; y += 0.4)
    kit.fine("lineGrey").line(
      [
        [x - 1.2, y, z - 0.35],
        [x - 1.2, y, z + 0.35],
      ],
      0.03,
    );
  // Springboard at a metre.
  kit.near("concrete").box([-20.8, 0.5, 6], [0.8, 1, 0.8], false);
  kit.near("white").bar([-21.5, 1.05, 6], [-18.6, 1.1, 6], 0.55, 0.08, true);
  // The one on top has been thinking about it for an hour.
  figure(kit, { at: [x + 2.6, 7.95, z], yaw: -Math.PI / 2 }, "red", "plaster");
  for (const dx of [-0.6, 0.6])
    kit.near("white").box([x + 1 + dx, 1.3, z - 1.42], [0.1, 2.6, 0.1], false);
  sign(kit.near("sign"), "no-diving", [x + 1, 2.2, z - 1.5], 4, 1);
}

/** The changing hall under a roof like a wave. */
function hall(kit: Kit): void {
  const [x0, x1, z0, z1] = [-22, 8, 13.6, 19];
  const mid = (x0 + x1) / 2;
  for (const s of [kit.near("plasterFrontWhite"), kit.far("plasterFrontWhite")])
    s.walls(rect(mid, (z0 + z1) / 2, x1 - x0, z1 - z0), {
      from: 0,
      to: 3.6,
      top: false,
      storey: 3.6,
      bay: 3,
    });
  for (const s of [kit.near("teal"), kit.far("teal")])
    s.walls(rect(mid, (z0 + z1) / 2, x1 - x0 + 0.12, z1 - z0 + 0.12), {
      from: 3.1,
      to: 3.6,
      top: false,
    });
  const top = (x: number): number => 4.5 + Math.sin(((x - x0) / (x1 - x0)) * Math.PI * 5) * 0.75;
  for (const [level, n] of [
    ["near", 40],
    ["far", 10],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const [a, b] = [
        x0 - 0.6 + ((x1 - x0 + 1.2) * i) / n,
        x0 - 0.6 + ((x1 - x0 + 1.2) * (i + 1)) / n,
      ];
      kit[level]("sheetBlue").facing(
        [
          [a, top(a), z0 - 1.6],
          [b, top(b), z0 - 1.6],
          [b, top(b), z1 + 0.4],
          [a, top(a), z1 + 0.4],
        ],
        [0, 1, 0],
      );
      kit[level]("white").facing(
        [
          [a, top(a) - 0.28, z0 - 1.6],
          [b, top(b) - 0.28, z0 - 1.6],
          [b, top(b), z0 - 1.6],
          [a, top(a), z0 - 1.6],
        ],
        [0, 0, -1],
      );
      for (const z of [z0, z1])
        kit[level]("plasterWhite").facing(
          [
            [a < x0 ? x0 : a, 3.6, z],
            [b > x1 ? x1 : b, 3.6, z],
            [b > x1 ? x1 : b, top(b) - 0.2, z],
            [a < x0 ? x0 : a, top(a) - 0.2, z],
          ],
          [0, 0, z === z0 ? -1 : 1],
        );
      if (level === "near")
        kit.near("white").facing(
          [
            [a, top(a) - 0.28, z0 - 1.6],
            [b, top(b) - 0.28, z0 - 1.6],
            [b, top(b) - 0.28, z0],
            [a, top(a) - 0.28, z0],
          ],
          [0, -1, 0],
        );
    }
  }
  for (let i = 0; i <= 5; i++)
    kit.near("steelWhite").box([x0 + 0.2 + i * 5.92, 2.2, z0 - 1.3], [0.16, 4.4, 0.16], false);
  for (const x of [-18, -7, 4]) {
    kit.near("teal").box([x, 1.3, z0 - 0.06], [1.5, 2.6, 0.1]);
    kit.near("glassWarm").box([x, 1.7, z0 - 0.13], [0.8, 0.9, 0.06]);
  }
  sign(kit.near("sign"), "pool", [-12.5, 3.05, z0 - 0.14], 4, 1);
}

function towel(
  kit: Kit,
  x: number,
  z: number,
  yaw: number,
  cloth: StuffName,
  taken: boolean,
): void {
  kit.at([x, 0, z], yaw, (k) => {
    k.near(cloth).flat(rect(0, 0, 1.1, 2.1), 0.06);
    k.fine("white").flat(rect(0, -0.6, 1.1, 0.18), 0.09);
    k.fine("white").flat(rect(0, 0.6, 1.1, 0.18), 0.09);
    if (!taken) return;
    // Somebody lying in the sun.
    const skin = k.fine("plaster");
    ball(skin, [0, 0.22, -0.75], [0.14, 0.14, 0.16], 7, 3);
    k.fine(cloth === "blue" ? "yellow" : "blue").box([0, 0.18, -0.2], [0.42, 0.2, 0.75]);
    for (const dx of [-0.11, 0.11]) skin.box([dx, 0.15, 0.55], [0.15, 0.14, 0.85]);
  });
}

function poolBuild(kit: Kit): void {
  const { x, z, w, d } = POOL;
  basin(kit, rect(x, z, w, d), rect(x, z, w + 1.2, d + 1.2));
  for (const s of [kit.near("waterPool"), kit.far("waterPool")]) s.flat(rect(x, z, w, d), 0.1);
  for (let i = 0; i < 5; i++) {
    const lz = z - d / 2 + (i + 0.5) * (d / 5);
    kit.near("blue").flat(rect(x, lz, w - 4, 0.25), 0.13);
    for (const dx of [-w / 2 + 2, w / 2 - 2])
      kit.near("blue").flat(rect(x + dx, lz, 0.25, 1), 0.13);
    // Starting blocks at the near end, numbered by their colour.
    kit.near("white").box([x + w / 2 + 0.6, 0.55, lz], [0.6, 0.5, 0.6], false);
    kit.near("teal").box([x + w / 2 + 0.56, 0.86, lz], [0.75, 0.14, 0.7]);
  }
  for (let i = 1; i < 5; i++) {
    const lz = z - d / 2 + i * (d / 5);
    for (let k = 0; k < 10; k++) {
      const a = x - w / 2 + (k * w) / 10;
      kit.near(k % 2 ? "lineWhite" : "lineRed").line(
        [
          [a, 0.18, lz],
          [a + w / 10, 0.18, lz],
        ],
        0.07,
      );
    }
  }
  // Flags over the backstroke end.
  kit.near("lineGrey").line(
    [
      [x + w / 2 - 4, 2, z - d / 2 - 0.4],
      [x + w / 2 - 4, 2, z + d / 2 + 0.4],
    ],
    0.02,
  );
  for (const dz of [-d / 2 - 0.4, d / 2 + 0.4])
    kit.near("steelWhite").box([x + w / 2 - 4, 1, z + dz], [0.1, 2, 0.1], false);
  for (let i = 0; i < 16; i++) {
    const fz = z - d / 2 + i * 0.8;
    kit.fine((["red", "yellow", "teal"] as const)[i % 3]!).facing(
      [
        [x + w / 2 - 4, 2, fz],
        [x + w / 2 - 4, 2, fz + 0.45],
        [x + w / 2 - 4, 1.6, fz + 0.22],
      ],
      [1, 0, 0],
    );
  }
  for (const s of [-1, 1])
    kit.near("lineWhite").line(
      [
        [x + 3, 0.3, z + s * (d / 2 - 0.15)],
        [x + 3, 1.1, z + s * (d / 2)],
        [x + 3, 1.1, z + s * (d / 2 + 0.5)],
        [x + 3, 0.3, z + s * (d / 2 + 0.6)],
      ],
      0.04,
    );
  tower(kit);
  hall(kit);

  // The children's pool and its mushroom.
  const [mx, mz] = [15, -8];
  basin(kit, circle(mx, mz, 6, 24), circle(mx, mz, 6.7, 24));
  kit.near("waterPool").flat(circle(mx, mz, 6, 24), 0.1);
  kit.far("waterPool").flat(circle(mx, mz, 6, 8), 0.1);
  kit.near("white").lathe(
    [mx, 0, mz],
    [
      [0, 0.55],
      [0.3, 0.35],
      [2.6, 0.3],
    ],
    12,
  );
  kit.far("white").lathe(
    [mx, 0, mz],
    [
      [0, 0.45],
      [2.6, 0.3],
    ],
    6,
  );
  const cap: P2[] = [
    [2.45, 2.3],
    [2.7, 2.25],
    [3.2, 1.7],
    [3.55, 0.9],
    [3.65, 0.02],
  ];
  kit.near("red").lathe([mx, 0, mz], cap, 24);
  kit.near("white").lathe(
    [mx, 0, mz],
    [
      [2.45, 0.3],
      [2.45, 2.3],
    ],
    24,
  );
  kit.far("red").lathe(
    [mx, 0, mz],
    [
      [2.5, 2.3],
      [3.65, 0.05],
    ],
    8,
  );
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const r = i % 2 ? 1.75 : 0.9;
    ball(
      kit.near("white"),
      [mx + Math.cos(a) * r, i % 2 ? 3.17 : 3.5, mz + Math.sin(a) * r],
      [0.26, 0.1, 0.26],
      7,
      2,
      0,
    );
  }
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const p = (r: number, y: number): V3 => [mx + Math.cos(a) * r, y, mz + Math.sin(a) * r];
    kit.near("lineWhite").line([p(2.28, 2.5), p(2.65, 2.15), p(2.95, 1.2), p(3.05, 0.1)], 0.03);
  }
  for (const [dx, dz, c] of [
    [-3.5, -1, "yellow"],
    [3.2, 2.6, "red"],
    [1, -4, "green"],
  ] as const) {
    ball(kit.fine("plaster"), [mx + dx, 0.55, mz + dz], [0.15, 0.16, 0.15], 7, 3);
    ball(kit.fine(c), [mx + dx, 0.18, mz + dz], [0.45, 0.14, 0.45], 10, 3);
  }

  // Towels on the lawns, parasols.
  const cloths = ["red", "yellow", "blue", "orange", "teal", "green"] as const;
  for (let i = 0; i < 9; i++)
    towel(
      kit,
      -20 + i * 3.1 + chance(i) * 0.8,
      -13.5 + (i % 3) * 2.2,
      (chance(i, 2) - 0.5) * 0.8,
      cloths[i % 6]!,
      i % 3 !== 1,
    );
  for (let i = 0; i < 6; i++)
    towel(
      kit,
      11.5 + (i % 3) * 3.8,
      5 + Math.floor(i / 3) * 4.4 + chance(i, 5),
      (chance(i, 6) - 0.5) * 1.2,
      cloths[(i + 2) % 6]!,
      i % 2 === 0 && i !== 4,
    );
  for (const [px, pz, c] of [
    [-16, -11.2, "teal"],
    [-6.5, -15.4, "red"],
    [2.5, -10, "yellow"],
    [13.5, 7.6, "teal"],
    [20.6, 9.8, "red"],
  ] as const)
    parasol(kit, [px, 0, pz], 1.4, 2.3, c, "white");
  // One towel is reserved: a chain round it, posts, a padlock.
  const [rx, rz] = [21, 2.5];
  towel(kit, rx, rz, 0, "red", false);
  const posts = ring(rect(rx, rz, 1.9, 2.9));
  for (const [px, , pz] of posts.slice(0, 4)) {
    kit.near("steelDark").box([px, 0.4, pz], [0.14, 0.8, 0.14], false);
    ball(kit.near("gold"), [px, 0.85, pz], [0.12, 0.12, 0.12], 6, 3);
  }
  for (let i = 0; i < 4; i++) {
    const [a, b] = [posts[i]!, posts[i + 1]!];
    kit.near("lineDark").line(
      [
        [a[0], 0.72, a[2]],
        [(a[0] + b[0]) / 2, 0.45, (a[2] + b[2]) / 2],
        [b[0], 0.72, b[2]],
      ],
      0.035,
    );
  }
  kit.near("gold").box([rx, 0.28, rz - 1.45], [0.34, 0.32, 0.14]);
  kit.near("lineGrey").line(
    [
      [rx - 0.1, 0.43, rz - 1.45],
      [rx - 0.1, 0.56, rz - 1.45],
      [rx + 0.1, 0.56, rz - 1.45],
      [rx + 0.1, 0.43, rz - 1.45],
    ],
    0.03,
  );

  // The guard on his high chair, asleep or not.
  for (const dx of [-0.5, 0.5])
    for (const dz of [-0.5, 0.5])
      kit.near("lineWhite").line(
        [
          [7.5 + dx * 1.3, 0, 6 + dz * 1.3],
          [7.5 + dx, 2.2, 6 + dz],
        ],
        0.06,
      );
  kit.near("white").box([7.5, 2.25, 6], [1.1, 0.12, 1.1]);
  sitter(kit, [7.5, 2.4, 6], Math.PI / 2, "red", "red");
  parasol(kit, [8, 2.2, 6], 0.9, 1.9, "orange", "white");
  figure(kit, { at: [8, 0, -1.5], yaw: Math.PI / 2 }, "blue", "plaster");
  figure(kit, { at: [-16, 0, 9], yaw: 0.3 }, "yellow", "plaster");
  bench(kit, { at: [-2, 0, 11.6], yaw: 0 });
  bench(kit, { at: [-14, 0, 11.6], yaw: 0 });

  // Around it a hedge; the way in with its turnstile and the ticket hut.
  for (const [a, b] of [
    [
      [-23.4, -19.3],
      [3, -19.3],
    ],
    [
      [9, -19.3],
      [23.4, -19.3],
    ],
    [
      [-23.4, 19.4],
      [23.4, 19.4],
    ],
    [
      [-23.4, -18.8],
      [-23.4, 18.9],
    ],
    [
      [23.4, -18.8],
      [23.4, 18.9],
    ],
  ] as const) {
    hedge(kit, a, b, 1.3, 0.8);
    kit
      .far("hedge")
      .box(
        [(a[0] + b[0]) / 2, 0.65, (a[1] + b[1]) / 2],
        [Math.abs(b[0] - a[0]) || 0.8, 1.3, Math.abs(b[1] - a[1]) || 0.8],
        false,
      );
  }
  for (const px of [3.4, 8.6])
    for (const s of [kit.near("white"), kit.far("white")])
      s.box([px, 1.6, -19], [0.5, 3.2, 0.5], false);
  for (const s of [kit.near("teal"), kit.far("teal")]) s.box([6, 3.45, -19], [6.4, 0.8, 0.6]);
  sign(kit.near("sign"), "pool", [6, 3.45, -19.33], 3, 0.75);
  for (const px of [5, 7]) kit.fine("chrome").box([px, 0.9, -19], [1.3, 0.07, 0.07]);
  kit.near("steelDark").box([6, 0.55, -19], [0.2, 1.1, 0.2], false);
  kit.near("wood").box([11, 1.3, -17.3], [2.4, 2.6, 2], false);
  kit
    .near("copper")
    .walls(rect(11, -17.3, 3, 2.6), { from: 2.6, to: 3.5, into: rect(11, -17.3, 0.2, 0.2) });
  kit.near("glassWarm").box([11, 1.6, -18.32], [1.5, 0.9, 0.05]);
  sign(kit.near("sign"), "coffee", [11, 2.35, -18.35], 1.6, 0.4);
  flowers(
    kit,
    [
      [13.5, -18.2],
      [18, -18.2],
      [22, -18],
    ],
    0.8,
    ["yellow", "red"],
    4,
  );
  for (let i = 0; i < 40; i++)
    bloom(
      kit.fine(i % 2 ? "white" : "yellow"),
      [-21 + chance(i, 8) * 20, 0, -18 + chance(i, 9) * 4],
      0.09,
    );
  lampPost(kit, [2.4, 0, -17.8]);
  lampPost(kit, [8.6, 0, 11.4]);
}

/** Two who swim their lengths: there, a turn, and back. */
const swimmers: Moving[] = [
  [1, 0, "red"],
  [3, 2.2, "yellow"],
].map(([lane, start, cap]) => ({
  build(kit: Kit) {
    ball(kit.near(cap as StuffName), [0, 0.3, -0.45], [0.2, 0.2, 0.22], 8, 4);
    ball(kit.near("plaster"), [0, 0.16, 0.05], [0.35, 0.12, 0.5], 8, 2);
    kit.near("plaster").bar([0.28, 0.15, -0.15], [0.5, 0.55, -0.7], 0.1, 0.1, true);
    kit.near("plaster").bar([-0.28, 0.15, -0.15], [-0.45, 0.12, 0.5], 0.1, 0.1, true);
    for (const s of [-1, 1])
      kit.near("foam").facing(
        [
          [0, 0.14, 0.5],
          [s * 0.15, 0.14, 0.6],
          [s * 0.7, 0.14, 2.1],
          [s * 0.4, 0.14, 2.1],
        ],
        [0, 1, 0],
      );
  },
  move(m: Float32Array, now) {
    const t = now.time * 0.13 + (start as number) + now.seed * 6;
    const heading = Math.max(-1, Math.min(1, Math.sin(t) * 6));
    turned(m, "y", (-Math.PI / 2) * heading, ORIGIN);
    moved(
      m,
      POOL.x - 10.5 * Math.cos(t),
      0,
      POOL.z - POOL.d / 2 + ((lane as number) + 0.5) * (POOL.d / 5),
    );
  },
}));

export const swimmingPool: Model = {
  item: "pool",
  high: 9,
  ground: "grass",
  yard: [
    { kind: "paved", ring: rect(-8.5, 3, 30, 19) },
    { kind: "paved", ring: rect(-8, 13, 31, 2) },
    { kind: "paved", ring: circle(15, -8, 8.2, 24) },
    { kind: "paved", ring: rect(6, -14, 5, 11.6) },
    { kind: "paved", ring: rect(7.5, -7, 6, 4) },
  ],
  trees: [
    [-21, -16],
    [20, -17],
    [21, 16],
    [12, 17],
    [21, -1],
  ],
  build: poolBuild,
  moving: swimmers,
  lamps: [
    { at: [-8, 4, -7], range: 18, color: [24, 30, 32] },
    { at: [15, 4, -8], range: 12, color: [24, 30, 32] },
    { at: [-7, 3.5, 12], range: 16, color: [30, 22, 13] },
    { at: [6, 4, -18], range: 11, color: [30, 21, 12] },
  ],
  smoke: [{ at: [15, 3.7, -8], kind: "splash", rate: 6, up: 1.2 }],
};
