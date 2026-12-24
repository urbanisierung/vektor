/**
 * The museums on Central Park. The Met: a long front of limestone with paired columns and three great arches, glass roofs behind.
 * The Guggenheim, 1959: a white spiral drum that widens upwards, the small drum beside it and the slab behind.
 * Natural History: red-brown granite with round turrets and green roofs, the memorial's great arch to the park, and on the north
 * side the sphere in its cube of glass.
 */
import type { Kit, Model } from "./kit/model";
import { arch, circle, type P2, rect, type V3 } from "./kit/shape";

/** A column on a front that looks to -z. */
function column(kit: Kit, x: number, z: number, from: number, to: number, r: number): void {
  kit.near("floodStoneMid").lathe(
    [x, 0, z],
    [
      [from, r * 1.35],
      [from + 1, r],
      [to - 1.4, r * 0.85],
      [to, r * 1.4],
    ],
    8,
  );
}

/** A flat shape `proud` before a wall at `z` that looks to -z. */
const onFront = (points: readonly P2[], z: number): V3[] => points.map(([x, y]) => [x, y, z]);

/** Metres east and uptown of the Met's middle to its axes: the front looks east. */
const metPlan = (outline: readonly P2[]): P2[] => outline.map(([u, v]) => [-v, -u]);
const MET: readonly P2[] = [
  [-32.3, 155.8],
  [80.2, 155.7],
  [80.2, 91.2],
  [68.4, 91.2],
  [68.4, -85.5],
  [80.2, -85.4],
  [80.3, -148.8],
  [-34.3, -148.8],
  [-34.2, -138.3],
  [-89.8, -138.5],
  [-89.7, -85.4],
  [-67.8, -85.5],
  [-67.8, -15],
  [-85.9, -26.3],
  [-109.3, -2.7],
  [-109.4, 8.3],
  [-85.9, 31.7],
  [-67.8, 20],
  [-67.9, 90.3],
  [-90.5, 90.4],
  [-90.5, 143.2],
  [-32.2, 143.2],
];

/** A long glass roof with its ridge along x. */
function skylight(kit: Kit, x: number, z: number, w: number, d: number, from: number): void {
  kit.both("glass").walls(rect(x, z, w, d), {
    from,
    to: from + 4,
    into: rect(x, z, w - d * 0.7, 0.4),
  });
}

function met(kit: Kit): void {
  const stone = kit.both("limestone");
  kit.both("granite").walls(metPlan(MET), { from: -3, to: 5, top: false });
  stone.walls(metPlan(MET), { from: 5, to: 21, top: false });
  kit.both("roof").flat(metPlan(MET), 21);
  // The attic, a step behind the cornice, of the wings and pavilions.
  for (const [x0, x1, z] of [
    [-155, -92, -80.4],
    [-90, -34, -68.4],
    [29, 85, -68.4],
    [87, 148, -80.4],
  ] as const) {
    const [mid, wide] = [(x0 + x1) / 2, x1 - x0];
    kit.both("limestone").walls(rect(mid, z + 7, wide, 11), { from: 21, to: 24.5 });
    kit.near("limestone").walls(rect(mid, z + 0.5, wide + 1.4, 3), {
      from: 19.4,
      to: 21.4,
      bottom: true,
    });
    const n = Math.round(wide / 9);
    for (let i = 0; i <= n; i++) {
      const x = x0 + 1.5 + ((wide - 3) * i) / n;
      column(kit, x, z - 1.2, 5, 19.4, 0.75);
      if (i === n) continue;
      const c = x + (wide - 3) / n / 2;
      kit.near("warmWindow").facing(onFront(arch(c, 7, 3.6, 14.5, 16.3, 4), z - 0.12), [0, 0, -1]);
      kit.far("warmWindow").facing(onFront(rect(c, 11.5, 3.6, 9), z - 0.12), [0, 0, -1]);
    }
  }
  // The middle pavilion: three arches between paired columns, and on each pair a heap of blocks never carved.
  const z = -75;
  const centre = -2.6;
  kit.both("floodStoneMid").walls(rect(centre, z + 7, 58, 12), { from: -3, to: 27 });
  kit.both("floodStoneMid").walls(rect(centre, z + 7, 54, 10), { from: 27, to: 30 });
  for (const i of [-1, 0, 1]) {
    const c = centre + i * 17;
    kit.near("warmWindow").facing(onFront(arch(c, 6, 10, 17, 22, 8), z + 0.85), [0, 0, -1]);
    kit.far("warmWindow").facing(onFront(rect(c, 13.5, 10, 15), z + 0.85), [0, 0, -1]);
    const rim = onFront(arch(c, 6, 11, 17, 22.6, 8), z + 0.6);
    kit.near("limestone").bars(rim, 0.8, 0.8);
    for (const y of [11, 17])
      kit.near("lineDark").line(
        [
          [c - 5, y, z + 0.5],
          [c + 5, y, z + 0.5],
        ],
        0.15,
      );
  }
  for (const i of [-1.5, -0.5, 0.5, 1.5]) {
    const c = centre + i * 17;
    for (const s of [-1, 1]) column(kit, c + s * 1.6, z - 0.4, 6, 23, 1);
    kit.near("floodStoneMid").walls(rect(c, z, 6.4, 3.4), { from: 23, to: 26, bottom: true });
    kit.both("floodStoneMid").walls(rect(c, z + 2.5, 5, 4), {
      from: 30,
      to: 33.5,
      into: rect(c, z + 2.5, 1.4, 1.2),
    });
  }
  // The great stair to the avenue.
  for (let i = 0; i < 10; i++)
    kit.near("granite").walls(rect(centre, z - 2.4 - i * 1.1, 46 + i, 1.1), {
      from: -3,
      to: 6 - i * 0.6,
    });
  kit.far("granite").walls(rect(centre, z - 7, 50, 11), { from: -3, to: 3 });
  // Roofs of glass over the courts.
  for (const [x, zz, w, d] of [
    [-122, -35, 52, 22],
    [-122, 5, 52, 22],
    [-62, -38, 46, 18],
    [-62, -12, 46, 18],
    [-62, 25, 46, 24],
    [-2, -35, 40, 34],
    [-2, 12, 30, 30],
    [56, -38, 46, 18],
    [56, -12, 46, 18],
    [56, 25, 46, 24],
    [112, -35, 56, 22],
    [112, 5, 56, 22],
    [112, 55, 44, 30],
  ] as const)
    skylight(kit, x, zz, w, d, 21.4);
  // The Lehman wing's pyramid to the park, and the sloping glass of the north wing.
  kit.both("glass").walls(circle(-3, 90, 17, 8, Math.PI / 8), {
    from: 21,
    to: 31,
    into: circle(-3, 90, 0.6, 8, Math.PI / 8),
  });
  kit.both("glass").facing(
    [
      [-156, 6, -28],
      [-156, 6, 30],
      [-148, 21.4, 30],
      [-148, 21.4, -28],
    ],
    [-1, 1, 0],
  );
}

export const metMuseum: Model = {
  id: "met-museum",
  marks: [29],
  at: [555, 28.2, -5486],
  bearing: 119,
  build: met,
};

/** A closed ring of the drum: out from `low` to `high` radius, with its underside and its top. */
function ring(kit: Kit, level: "near" | "far", [x, z]: P2, [from, to]: P2, [low, high]: P2): void {
  const stone = kit[level]("floodMarble");
  const sides = level === "near" ? 36 : 12;
  stone.lathe(
    [x, 0, z],
    [
      [from, low - 2.5],
      [from, low],
    ],
    sides,
  );
  stone.lathe(
    [x, 0, z],
    [
      [from, low],
      [to, high],
    ],
    sides,
  );
  stone.lathe(
    [x, 0, z],
    [
      [to, high],
      [to, high - 2.5],
    ],
    sides,
  );
}

/** The drum of glass that shows between the rings. */
function slot(kit: Kit, [x, z]: P2, [from, to]: P2, r: number): void {
  kit.both("warmWindow").lathe(
    [x, 0, z],
    [
      [from, r],
      [to, r],
    ],
    24,
  );
}

function guggenheim(kit: Kit): void {
  // x is uptown, z east: the front looks west to the park.
  const main: P2 = [-12, -1.5];
  const small: P2 = [17, -5.5];
  for (const level of ["near", "far"] as const) {
    for (const [y, r] of [
      [8, 12.6],
      [12.8, 14.2],
      [17.6, 15.8],
      [22.4, 17.4],
    ] as const)
      ring(kit, level, main, [y, y + 3.8], [r, r + 0.7]);
    ring(kit, level, small, [8, 11.5], [8.4, 8.7]);
    ring(kit, level, small, [12.6, 16.5], [9.2, 9.5]);
  }
  for (const [y, r] of [
    [11.8, 11.8],
    [16.6, 13.4],
    [21.4, 15],
  ] as const)
    slot(kit, main, [y, y + 1], r);
  slot(kit, main, [-3, 8], 10.5);
  slot(kit, small, [8, 12.6], 7);
  // The dome of glass over the great hall, with its ribs.
  const dome: P2[] = [
    [26.2, 11],
    [28, 8],
    [29.2, 4],
    [29.6, 0.05],
  ];
  kit.near("glass").lathe([main[0], 0, main[1]], dome, 12);
  kit.far("glass").lathe([main[0], 0, main[1]], dome, 8);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    kit.near("floodMarble").bars(
      dome.map(([y, r]): V3 => [main[0] + Math.cos(a) * r, y + 0.1, main[1] + Math.sin(a) * r]),
      0.3,
    );
  }
  // The long flat band that ties both drums, on a ground floor set back behind it.
  const band: P2[] = [
    [-29.5, -17],
    [-25, -19.5],
    [26, -19.5],
    [30, -16],
    [30, 3],
    [-27, 3],
  ];
  kit.both("floodMarble").walls(band, { from: 4.6, to: 8, bottom: true });
  kit.both("floodMarble").walls(rect(0, 8, 59, 15), { from: -3, to: 8 });
  kit.both("glass").walls(rect(3, -9, 46, 17), { from: -3, to: 4.6, top: false });
  // The slab of galleries behind, with its grid of small windows.
  kit
    .both("brickWhite")
    .walls(rect(13, 9, 32, 11), { from: 8, to: 41.6, top: false, bay: 2.7, storey: 3.5 });
  kit.both("roof").flat(rect(13, 9, 32, 11), 41.6);
  kit.near("floodMarble").walls(rect(13, 9, 32.8, 11.8), { from: 40.8, to: 42, top: false });
}

export const guggenheimMuseum: Model = {
  id: "guggenheim",
  marks: [30],
  at: [938, 33.3, -5886],
  bearing: 299,
  build: guggenheim,
};

/** A range with windows under a hipped roof of copper, its ridge along the longer side. */
function range(kit: Kit, x: number, z: number, w: number, d: number, eave: number): void {
  kit.both("brickGranite").walls(rect(x, z, w, d), { from: -3, to: eave, top: false });
  const ridge = w > d ? rect(x, z, w - d, 0.4) : rect(x, z, 0.4, d - w);
  const high = eave + Math.min(w, d) * 0.36;
  kit.both("copper").walls(rect(x, z, w + 1.2, d + 1.2), { from: eave, to: high, into: ridge });
  kit.near("brownstone").walls(rect(x, z, w + 1.6, d + 1.6), {
    from: eave - 1.2,
    to: eave,
    top: false,
    bottom: true,
  });
}

/** A round tower with a pointed cap. */
function turret(kit: Kit, x: number, z: number, r: number, eave: number): void {
  for (const level of ["near", "far"] as const) {
    const n = level === "near" ? 14 : 6;
    kit[level]("brickGranite").walls(circle(x, z, r, n), { from: -3, to: eave, top: false });
    kit[level]("copper").lathe(
      [x, 0, z],
      [
        [eave, r + 0.8],
        [eave + r * 1.9, 0.05],
      ],
      n,
    );
  }
  kit.near("brownstone").walls(circle(x, z, r + 0.5, 14), {
    from: eave - 1,
    to: eave + 0.1,
    bottom: true,
  });
}

/** The profile of the sphere, in `n` steps. */
const globe = (n: number): P2[] =>
  Array.from({ length: n + 1 }, (_, i): P2 => {
    const a = (i / n) * Math.PI - Math.PI / 2;
    return [17 + Math.sin(a) * 12.5, Math.max(Math.cos(a) * 12.5, 0.05)];
  });

/** East and north of Natural History's middle to its axes. */
const westward = (u: number, v: number): P2 => [-v, -u];

/** The cube of glass and the sphere in it, to the north. */
function roseCentre(kit: Kit): void {
  const [x, z, half, top] = [-93, -1, 15, 30];
  kit.both("limestone").walls(rect(x, z, half * 2 + 1, half * 2 + 1), { from: -3, to: 4 });
  const glass = rect(x, z, half * 2, half * 2);
  kit.both("clearGlass").walls(glass, { from: 4, to: top });
  for (const [a, b] of glass)
    kit.both("lineWhite").line(
      [
        [a, 4, b],
        [a, top, b],
      ],
      0.25,
    );
  for (const y of [10.5, 17, 23.5, top])
    kit.near("lineWhite").line(
      [...glass, glass[0]!].map(([a, b]): V3 => [a, y, b]),
      0.09,
    );
  kit.near("floodMarble").lathe([x, 0, z], globe(14), 28);
  kit.far("floodMarble").lathe([x, 0, z], globe(6), 10);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    kit.near("lineWhite").line(
      [
        [x + Math.cos(a) * 10, 4, z + Math.sin(a) * 10],
        [x + Math.cos(a) * 6, 7.5, z + Math.sin(a) * 6],
      ],
      0.5,
    );
  }
}

function naturalHistory(kit: Kit): void {
  // x is downtown, z west: the memorial looks east to the park.
  const put = (u: number, v: number, w: number, d: number, eave: number): void =>
    range(kit, ...westward(u, v), d, w, eave);
  // What lies between the ranges, but for the cube's court.
  const core: readonly P2[] = [
    westward(-103, -64),
    westward(98, -64),
    westward(98, 62),
    westward(92, 105),
    westward(16, 105),
    westward(16, 76),
    westward(-18, 76),
    westward(-18, 105),
    westward(-44, 105),
    westward(-55, 92),
    westward(-78, 90),
    westward(-78, 45),
    westward(-97, 10),
    westward(-103, -40),
  ];
  kit.both("brickGranite").walls(core, { from: -3, to: 14, top: false });
  kit.both("roof").flat(core, 14);
  // To 77th Street, the oldest front in pink granite.
  put(-58, -56, 82, 20, 22);
  put(52, -56, 82, 20, 22);
  put(-90, -10, 18, 70, 21);
  put(-69, 62, 17, 56, 20);
  put(86, -14, 19, 62, 23);
  put(82, 80, 19, 56, 23);
  put(54, 98, 60, 18, 21);
  put(-32, 96, 24, 17, 19);
  put(-2, 6, 28, 100, 25);
  put(-42, -18, 50, 18, 20);
  put(40, -18, 54, 18, 20);
  put(42, 48, 58, 18, 19);
  // Turrets at the corners and beside the door.
  for (const [u, v, r, eave] of [
    [98.5, -72, 7.3, 27],
    [-104, -72, 7.3, 27],
    [18.5, -71.5, 6, 31],
    [-24.5, -71.5, 6, 31],
  ] as const)
    turret(kit, ...westward(u, v), r, eave);
  // The door between the middle turrets, under a steep gable.
  const [sx, sz] = westward(-3, -62);
  kit.both("brickGranite").walls(rect(sx, sz, 10, 36), { from: -3, to: 29, top: false });
  kit.both("copper").walls(rect(sx, sz, 11, 37), { from: 29, to: 40, into: rect(sx, sz, 0.4, 37) });
  kit.near("warmWindow").facing(
    arch(-sz, 1, 11, 9, 14.5, 6).map(([a, y]): V3 => [sx + 5.15, y, -a]),
    [1, 0, 0],
  );
  // Theodore Roosevelt's memorial: a triumphal arch of pale stone to the park.
  const [mx, mz] = westward(100, 31);
  kit.both("floodStoneMid").walls(rect(mx, mz, 38, 16), { from: -3, to: 31 });
  kit.both("floodStoneMid").walls(rect(mx, mz + 1, 30, 12), { from: 31, to: 36 });
  kit.near("limestone").walls(rect(mx, mz, 40, 18), { from: 27, to: 28.5, bottom: true });
  const front = mz - 8;
  kit.near("warmWindow").facing(onFront(arch(mx, 7, 13, 18, 24.5, 8), front - 0.15), [0, 0, -1]);
  kit.far("warmWindow").facing(onFront(rect(mx, 14, 12, 16), front - 0.15), [0, 0, -1]);
  for (const s of [-1, 1])
    for (const d of [9, 16]) column(kit, mx + s * d, front - 1.6, 6, 26, 1.2);
  for (let i = 0; i < 8; i++)
    kit.near("granite").walls(rect(mx, front - 3.4 - i, 34 + i, 1), { from: -3, to: 6 - i * 0.7 });
  roseCentre(kit);
}

export const naturalHistoryMuseum: Model = {
  id: "natural-history",
  marks: [31],
  at: [-355, 26.8, -5674],
  bearing: 119,
  build: naturalHistory,
};
