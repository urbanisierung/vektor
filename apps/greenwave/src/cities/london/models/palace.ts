/** The Palace of Westminster, by the plan the map has of it: river front, north front, Westminster Hall, its two great towers. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { circle, type P2, rect, type V3 } from "@vektor/shell/shape";
import { gothic, pane, pinnacle, sides, slab, spot } from "./kit";

type Box = readonly [x0: number, z0: number, x1: number, z1: number];
const outline = ([x0, z0, x1, z1]: Box): P2[] =>
  rect((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0);

/** Ranges around the courts: outline, height of the walls, of the roof. Their long walls are Gothic, whatever lies behind is plain. */
const RANGES: readonly (readonly [Box, number, number])[] = [
  [[29.8, -101, 40, -36], 24, 4],
  [[29.8, -28.5, 40, 34], 25, 5],
  [[29.8, 42.5, 40, 107], 24, 4],
  [[29.1, -36.7, 40.2, -28.2], 31, 6],
  [[29.1, 34, 40.2, 42.6], 31, 6],
  [[38.9, -130.4, 50.6, -121.3], 28, 6],
  [[39.2, -110, 50.6, -101], 28, 6],
  [[41.4, -121.3, 50, -110], 22, 5],
  [[39.2, 107, 50.7, 115.6], 28, 6],
  [[41.4, 115.6, 50, 127], 22, 5],
  [[38.9, 127, 50.6, 135.8], 28, 6],
  [[-20, -130.4, 38.9, -121], 20, 5],
  [[-20, -121, -5, -84], 20, 5],
  [[-24.6, 120, 38.9, 134.6], 20, 5],
];
const PLAIN: readonly (readonly [Box, number])[] = [
  [[14, -101, 29.8, -34], 22],
  [[16, 40, 29.8, 120], 22],
  [[-15, 44, 2, 120], 22],
  [[-46, 9, -30, 115], 21],
  [[-23, -43, 6, -8], 26],
  [[-16, -86, 1.3, -39], 26],
  [[0, -8, 29.8, 9], 26],
  [[-20, 13, 2, 46], 25],
];
/** Middle, side, height of the walls, of the spire. */
const TURRETS: readonly (readonly [number, number, number, number, number])[] = [
  [-6.9, -82.3, 4.4, 42, 9],
  [27.3, -104, 4, 31, 8],
  [27.3, 109, 4, 31, 8],
  [27.5, 3, 5, 36, 13],
  [-15.3, 38, 6.4, 42, 8],
  [-20, -83.3, 3.8, 28, 6],
];

export const PALACE: Model = {
  id: "palace-of-westminster",
  marks: [3],
  at: [-874, 4.2, 899],
  bearing: 7.1,
  far: 700,
  build(kit) {
    const s = spot(kit);
    for (const [box, high, roof] of RANGES) {
      const walls = outline(box);
      gothic(kit, walls, {
        from: -5,
        to: high,
        storeys: [5.4, 11, 17].map((y) => y + 5 - 5.4 + 1.2),
        bay: 4.2,
      });
      s.far("floodStoneMid").walls(walls, { from: -5, to: high });
      hip(kit, box, high, roof);
    }
    for (const [box, high] of PLAIN) {
      s.near("floodStoneDim").walls(outline(box), { from: -5, to: high, top: false });
      s.near("roof").flat(outline(box), high);
      s.far("floodStoneDim").walls(outline(box), { from: -5, to: high });
    }
    for (const [x, z, wide, high, spire] of TURRETS) {
      const around = (r: number): P2[] => circle(x, z, r, 8, Math.PI / 8);
      s.both("floodStoneMid").walls(around(wide / 2), { from: 10, to: high });
      s.near("floodStone").walls(around(wide / 2 + 0.3), { from: high - 1, to: high + 0.6 });
      s.near("floodStone").walls(around(wide / 2 + 0.25), {
        from: high * 0.8,
        to: high * 0.8 + 0.5,
        bottom: true,
      });
      for (let k = 0; k < 8; k++) {
        const a = Math.PI / 8 + (k * Math.PI) / 4;
        pinnacle(
          s.near("floodStone"),
          [x + Math.cos(a) * wide * 0.52, high, z + Math.sin(a) * wide * 0.52],
          0.5,
          1.4,
          2,
        );
      }
      s.both("steelSlate").walls(around(wide / 2 - 0.3), {
        from: high,
        to: high + spire,
        into: around(0.06),
        top: false,
      });
      s.near("floodGold").box([x, high + spire + 0.5, z], [0.12, 1.4, 0.12]);
    }
    hall(kit);
    central(kit);
    victoria(kit);
  },
};

/** A roof of iron plates with its crest. */
function hip(kit: Kit, [x0, z0, x1, z1]: Box, from: number, high: number): void {
  const s = spot(kit);
  const inset = Math.min(x1 - x0, z1 - z0) / 2 - 0.25;
  const top: Box = [x0 + inset, z0 + inset, x1 - inset, z1 - inset];
  s.both("steelSlate").walls(outline([x0 + 0.6, z0 + 0.6, x1 - 0.6, z1 - 0.6]), {
    from,
    to: from + high,
    into: outline(top),
  });
  s.near("floodStoneDim").bar(
    [top[0], from + high + 0.2, top[1]],
    [top[2], from + high + 0.2, top[3]],
    0.15,
    0.5,
  );
}

/** Westminster Hall with its great roof, and St Stephen's beside it. */
function hall(kit: Kit): void {
  const s = spot(kit);
  for (const [x0, x1, z0, z1, eaves, ridge, along] of [
    [-72.2, -45.5, -81, -6, 15, 28.5, "z"],
    [-78, -21, -6, 7, 19, 28, "x"],
    [-22, 0, -6, 9, 20, 28, "x"],
  ] as const) {
    gothic(
      kit,
      outline([x0, z0, x1, z1]),
      { from: -5, to: eaves, storeys: [7], bay: 5.4, lit: 0.6 },
      false,
    );
    s.far("floodStoneMid").walls(outline([x0, z0, x1, z1]), { from: -5, to: eaves });
    const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const ends: [V3, V3] =
      along === "z"
        ? [
            [mx, ridge, z0],
            [mx, ridge, z1],
          ]
        : [
            [x0, ridge, mz],
            [x1, ridge, mz],
          ];
    const slope = (a: V3, b: V3, out: V3): void =>
      s.both("steelSlate").facing([a, b, ends[1], ends[0]], out);
    if (along === "z") {
      slope([x0, eaves, z0], [x0, eaves, z1], [-1, 1, 0]);
      slope([x1, eaves, z0], [x1, eaves, z1], [1, 1, 0]);
      for (const z of [z0, z1])
        s.both("floodStoneMid").facing(
          [
            [x0, eaves, z],
            [x1, eaves, z],
            [mx, ridge + 0.4, z],
          ],
          [0, 0, z === z0 ? -1 : 1],
        );
    } else {
      slope([x0, eaves, z0], [x1, eaves, z0], [0, 1, -1]);
      slope([x0, eaves, z1], [x1, eaves, z1], [0, 1, 1]);
      for (const x of [x0, x1])
        s.both("floodStoneMid").facing(
          [
            [x, eaves, z0],
            [x, eaves, z1],
            [x, ridge + 0.4, mz],
          ],
          [x === x0 ? -1 : 1, 0, 0],
        );
    }
  }
  // The great window over the hall's door, between two towers.
  const face = spot(kit, [-58.9, 0, -81], 0);
  pane(face.near("warmWindow"), 0, 9, 7.6, 15.5, 20.5, -0.62, 6);
  for (let i = -3; i <= 3; i++)
    slab(
      face.near("floodStone"),
      [i * 1.05 - 0.1, i * 1.05 + 0.1],
      [9, 18.6 - Math.abs(i) * 0.7],
      -0.62,
      0.12,
      false,
    );
  for (const x of [-11, 11]) {
    face.both("floodStone").box([x, 9, -0.2], [5.4, 28, 5.4]);
    for (const dx of [-2.4, 2.4])
      pinnacle(face.near("floodStone"), [x + dx, 23, -2.6], 0.8, 1.6, 2.6);
  }
}

const lantern = (r: number): P2[] => circle(-7.4, 2.9, r, 8, Math.PI / 8);
/** The lantern over the central lobby. */
function central(kit: Kit): void {
  const s = spot(kit);
  s.both("floodStoneMid")
    .walls(lantern(9), { from: 20, to: 36, into: lantern(7.6), top: false })
    .walls(lantern(7.6), { from: 36, to: 50, into: lantern(5.4), top: false })
    .walls(lantern(3.6), { from: 50, to: 62 });
  s.both("floodStone").walls(lantern(3.3), { from: 62, to: 86, into: lantern(0.12), top: false });
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const at = (r: number, y: number): V3 => [-7.4 + Math.cos(a) * r, y, 2.9 + Math.sin(a) * r];
    const edge = a + Math.PI / 8;
    const corner = (r: number, y: number): V3 => [
      -7.4 + Math.cos(edge) * r,
      y,
      2.9 + Math.sin(edge) * r,
    ];
    pinnacle(s.near("floodStone"), corner(7.9, 34), 1, 8, 6);
    pinnacle(s.near("floodStone"), corner(4.6, 49), 0.7, 9, 5);
    const wall = spot(kit, [at(0, 0)[0], 0, at(0, 0)[2]], -a - Math.PI / 2);
    pane(wall.near("warmWindow"), 0, 51.5, 1.3, 58, 59.6, -3.38);
    pane(wall.near("glass"), 0, 38, 1.6, 45, 47, -6.95);
  }
  s.near("floodGold").box([-7.4, 87, 2.9], [0.2, 2.4, 0.2]);
}

/** 98 m to the tips of its turrets, and the flagstaff over them. */
function victoria(kit: Kit): void {
  const [x, z] = [-36.6, 125.2];
  const half = 10.4;
  const s = spot(kit);
  s.both("floodStoneMid").walls(rect(x, z, half * 2, half * 2), { from: -5, to: 82 });
  sides(kit, [x, 0, z], (w) => {
    const face = -half;
    for (const y of [17, 28, 40, 52, 63.5, 77, 82])
      slab(w.near("floodStone"), [-half - 0.5, half + 0.5], [y - 0.4, y + 0.6], face, 0.5);
    for (let i = -3; i <= 3; i++)
      slab(w.near("floodStone"), [i * 2.5 - 0.22, i * 2.5 + 0.22], [17, 82], face, 0.32, false);
    // Three great windows, two storeys high; rows of niches between.
    for (const cx of [-5, 0, 5])
      for (const [y, high] of [
        [29.5, 20],
        [53.5, 21],
      ] as const) {
        pane(w.near("floodStoneDim"), cx, y, 3.7, y + high * 0.78, y + high, face - 0.05, 5);
        for (const dx of [-0.85, 0.85])
          pane(
            w.near("glass"),
            cx + dx,
            y + 0.8,
            1.25,
            y + high * 0.72,
            y + high * 0.84,
            face - 0.08,
          );
        slab(
          w.near("floodStone"),
          [cx - 1.8, cx + 1.8],
          [y + high * 0.38, y + high * 0.38 + 1],
          face,
          0.16,
        );
      }
    for (let i = 0; i < 12; i++) {
      const cx = (i - 5.5) * 1.55;
      pane(w.near("floodStoneDim"), cx, 41, 0.9, 49.5, 50.6, face - 0.04);
      pane(w.near("floodStoneDim"), cx, 77.9, 0.9, 80.4, 81.2, face - 0.04);
      pane(w.near("floodStoneDim"), cx, 18.4, 0.9, 25.8, 26.8, face - 0.04);
    }
    pane(w.near("floodStoneDim"), 0, -4, 9, 8, 15.5, face - 0.05, 6);
    slab(w.near("floodStone"), [-half, half], [82, 84.4], face, 0.2);
    teeth16(w, half, face);
  });
  for (const [dx, dz] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const) {
    const corner = (r: number): P2[] => circle(x + dx * half, z + dz * half, r, 8, Math.PI / 8);
    s.both("floodStone").walls(corner(2.3), { from: -5, to: 89 });
    for (const y of [17, 28, 40, 52, 63.5, 77, 86.5])
      s.near("floodStoneMid").walls(corner(2.6), { from: y, to: y + 0.7, bottom: true });
    s.both("floodStone").walls(corner(1.7), { from: 89, to: 93, into: corner(1.5) });
    s.both("steelSlate").walls(corner(1.8), { from: 93, to: 98.4, into: corner(0.1), top: false });
    s.near("floodGold").box([x + dx * half, 99, z + dz * half], [0.2, 1.8, 0.2]);
  }
  s.both("steelSlate").walls(rect(x, z, 18, 18), { from: 82, to: 90, into: rect(x, z, 5, 5) });
  s.near("steelDark").box([x, 104, z], [0.34, 30, 0.34]);
  s.near("lineWhite").line(
    [
      [x, 104, z],
      [x, 119, z],
    ],
    0.12,
  );
}
function teeth16(w: ReturnType<typeof spot>, half: number, face: number): void {
  for (let i = 0; i < 9; i++)
    pinnacle(w.near("floodStone"), [(i - 4) * (half / 5.2), 84.4, face + 0.2], 0.5, 0.8, 1.7);
}
