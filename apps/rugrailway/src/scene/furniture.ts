/** Bed, desk, shelf, toy box and what lies on and in them. It stands where core/room.ts says. */
import type { V3 } from "@vektor/shell";
import { BED, BOOKS, DESK, PLACES, SHELF, TOYBOX } from "../core/room";
import { type Kit, Model, random } from "../look/kit";
import { ball, sheet, star, turned } from "./forms";

export const DESK_LAMP: V3 = [18.2, DESK.max[1], -12.4];
export const FLOOR_LAMP: V3 = [-13.2, 0, 7.6];
/** The bulb of the desk lamp, and where it shines. */
export const DESK_BULB: V3 = [16.9, 9.6, -11.2];

function bed(kit: Kit): void {
  const { m } = kit;
  const frame = new Model();
  const [x0, x1] = [BED.min[0], BED.max[0]];
  const cx = (x0 + x1) / 2;
  const w = (x1 - x0) / 2;
  const wood = frame.round(m.birch);
  // Head and foot: boards with a round top.
  const board = (z: number, top: number): void => {
    const outline: [number, number][] = [[-w, 0.5]];
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      outline.push([-w + 2 * w * u, top - 1.2 + 1.2 * Math.sin(Math.PI * u) ** 0.6]);
    }
    outline.push([w, 0.5]);
    frame.flat(m.birch).prism(outline, [cx, 0, z], [1, 0, 0], [0, 1, 0], 0.2);
    for (const s of [-1, 1]) {
      wood.box([cx + s * (w - 0.3), (top - 1) / 2, z], [0.32, (top - 1) / 2, 0.26], 0.09);
      ball(wood, [cx + s * (w - 0.3), top - 0.75, z], [0.42, 0.42, 0.42], 18);
    }
  };
  board(-15.2, 9);
  board(5.15, 6.6);
  for (const x of [x0 + 0.2, x1 - 0.14]) wood.box([x, 3.15, -5], [0.14, 0.5, 10], 0.07);
  wood.box([-11.9, 1.4, -5], [0.28, 1.4, 0.28], 0.08);
  for (let i = 0; i < 9; i++) wood.box([cx, 3.02, -13.6 + i * 2.15], [w - 0.1, 0.08, 0.5], 0.03);
  kit.place(frame);

  const soft = new Model();
  soft.round(m.sheet).box([cx, 3.95, -5], [w - 0.12, 0.72, 9.85], 0.3);
  ball(soft.round(m.sheet), [cx, 5.55, -13], [3.1, 0.95, 1.55], 40, 0.5, ([x, y, z]) => [
    x,
    y - 0.25 * Math.exp(-(x * x) / 1.6 - z * z) + 0.05 * Math.sin(x * 3 + z * 2),
    z + 0.06 * Math.sin(x * 4),
  ]);
  // The quilt: patches that swell between their seams, and an edge that hangs over.
  const patches = [m.quiltA, m.quiltC, m.quiltB, m.quiltC, m.quiltD, m.quiltA, m.quiltC];
  const [n, k] = [6, 11];
  const [a, b] = [(x1 - x0 - 0.1) / n, 15.9 / k];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < k; j++) {
      const [px, pz] = [x0 + 0.05 + i * a, -11.1 + j * b];
      sheet(soft.round(patches[(i * 3 + j * 5 + ((i * j) % 3)) % 7]!), 6, 6, (u, v) => [
        px + u * a,
        4.86 + 0.13 * (Math.sin(Math.PI * u) * Math.sin(Math.PI * v)) ** 0.45,
        pz + (1 - v) * b,
      ]);
    }
  for (let j = 0; j < k; j++) {
    const pz = -11.1 + j * b;
    sheet(
      soft.round(patches[(18 + j * 5) % 7]!),
      6,
      7,
      (u, v) => {
        const out = 0.34 * Math.sin((v * Math.PI) / 2) ** 0.6;
        return [
          x1 - 0.05 + out + 0.07 * Math.sin((pz + u * b) * 2.1) * v,
          4.86 - 1.75 * v + 0.05 * Math.sin((pz + u * b) * 1.3),
          pz + (1 - u) * b,
        ];
      },
      true,
    );
  }
  kit.place(soft, true, 70);
}

function desk(kit: Kit): void {
  const { m } = kit;
  const model = new Model();
  const [x0, y0, z0] = DESK.min;
  const [x1, y1, z1] = DESK.max;
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const wood = model.round(m.beech);
  wood.box([cx, (y0 + y1) / 2, cz], [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], 0.1);
  for (const z of [-13.9, -1.1]) wood.box([12.9, y0 / 2, z], [0.28, y0 / 2, 0.28], 0.07);
  // Drawers at the wall.
  const box = model.round(m.trim);
  box.box([19.3, y0 / 2 + 0.1, cz], [0.7, y0 / 2 - 0.1, 6.9], 0.05);
  for (const z of [-11.9, -7.5, -3.1])
    for (const y of [1.6, 3.7]) {
      box.box([18.62, y, z], [0.07, 0.92, 2], 0.05);
      ball(model.round(m.brass), [18.45, y, z], [0.14, 0.14, 0.14], 12);
    }
  kit.place(model);

  const things = new Model();
  // The lamp: a heavy foot, two arms, an enamelled shade.
  const [lx, ly, lz] = DESK_LAMP;
  const shade = things.round(m.yellow);
  turned(
    shade,
    [lx, ly, lz],
    [
      [0, 0],
      [0, 0.85],
      [0.12, 0.85],
      [0.2, 0.7],
      [0.26, 0.12],
      [0.5, 0.1],
      [0.5, 0],
    ],
    36,
  );
  const steel = things.round(m.steel);
  steel.pipe(
    [
      [lx, ly + 0.3, lz],
      [lx + 0.9, ly + 3.1, lz - 0.6],
    ],
    0.08,
    10,
  );
  steel.pipe(
    [
      [lx + 0.9, ly + 3.1, lz - 0.6],
      [17.1, 10.7, -11.5],
    ],
    0.08,
    10,
  );
  ball(steel, [lx + 0.9, ly + 3.1, lz - 0.6], [0.18, 0.18, 0.18], 14);
  const cap: V3 = [17.1, 10.7, -11.5];
  turned(
    shade,
    cap,
    [
      [-1.35, 1.12],
      [-1.35, 1.18],
      [-0.75, 0.95],
      [-0.25, 0.5],
      [0.12, 0.3],
      [0.2, 0],
    ],
    36,
  );
  turned(
    things.round(m.white),
    cap,
    [
      [0.05, 0],
      [-0.3, 0.45],
      [-0.8, 0.9],
      [-1.35, 1.12],
    ],
    36,
  );
  // A jar of pencils, and paper with crayons.
  const jar: V3 = [19.1, y1, -3.4];
  turned(
    things.round(m.blue),
    jar,
    [
      [0, 0],
      [0, 0.42],
      [1.05, 0.42],
      [1.05, 0.36],
      [0.2, 0.34],
      [0.2, 0],
    ],
    24,
  );
  const ink = [m.red, m.yellow, m.green, m.cream, m.blue];
  const r = random(5);
  for (let i = 0; i < 7; i++) {
    const t = i * 0.9;
    const lean = 0.2 + 0.12 * r();
    const [c, s] = [Math.cos(t), Math.sin(t)];
    const top = 1.6 + 0.5 * r();
    const from: V3 = [jar[0] - c * 0.15, y1 + 0.25, jar[2] - s * 0.15];
    const to: V3 = [jar[0] + c * (0.15 + lean), y1 + top, jar[2] + s * (0.15 + lean)];
    things.round(ink[i % 5]!).pipe([from, to], 0.07, 6);
    const tip: V3 = [
      to[0] + (to[0] - from[0]) * 0.13,
      to[1] + (to[1] - from[1]) * 0.13,
      to[2] + (to[2] - from[2]) * 0.13,
    ];
    things.round(m.birch).pipe([to, tip], 0.045, 6);
  }
  kit.place(things);

  // The frog's pool: a glass with water in it.
  const [gx, gy, gz] = PLACES.water.at;
  const glass = new Model();
  turned(
    glass.round(m.glass),
    [gx, gy, gz],
    [
      [0, 0],
      [0, 0.98],
      [0.12, 1.06],
      [1.72, 1.2],
      [1.76, 1.17],
      [1.72, 1.14],
      [0.22, 0.99],
      [0.2, 0],
    ],
    40,
  );
  kit.place(glass, false, 50);
  const pool = new Model();
  turned(
    pool.round(m.water),
    [gx, gy, gz],
    [
      [0.22, 0],
      [0.22, 0.97],
      [1.08, 1.05],
      [1.1, 0],
    ],
    40,
  );
  kit.place(pool, false, 50);
}

function shelf(kit: Kit): void {
  const { m } = kit;
  const model = new Model();
  const [x0, , z0] = SHELF.min;
  const [x1, top, z1] = SHELF.max;
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const [w, d] = [(x1 - x0) / 2, (z1 - z0) / 2];
  const wood = model.round(m.birch);
  wood.box([cx, top - 0.16, cz], [w, 0.16, d], 0.05);
  for (const s of [-1, 1])
    wood.box([cx + s * (w - 0.16), top / 2 - 0.2, cz], [0.16, top / 2 - 0.15, d - 0.05], 0.04);
  for (const y of [0.3, 3.9]) wood.box([cx, y, cz], [w - 0.3, 0.14, d - 0.08], 0.03);
  model.flat(m.trim).box([cx, top / 2, z0 + 0.06], [w - 0.2, top / 2 - 0.2, 0.04]);
  kit.place(model);

  const books = new Model();
  const covers = [m.red, m.blue, m.cream, m.green, m.yellow, m.walnut, m.blue, m.cream];
  const r = random(11);
  for (const [floor, until] of [
    [0.44, 0.82],
    [4.04, 0.6],
  ] as const) {
    let x = x0 + 0.42;
    let i = Math.floor(r() * 8);
    const end = x0 + 0.42 + (x1 - x0 - 0.9) * until;
    while (x < end) {
      const wide = 0.2 + 0.34 * r();
      const high = 1.9 + 1.05 * r();
      const deep = 1.05 + 0.25 * r();
      upright(
        books,
        [x + wide / 2, floor, z1 - 0.35 - deep],
        wide / 2,
        high / 2,
        deep,
        covers[i++ % 8]!,
        m.pages,
      );
      x += wide + 0.03;
    }
  }
  // Beside them a wooden cat, a ball, blocks.
  ball(books.round(m.rubber), [x1 - 1.15, 1.26, z1 - 1.3], [0.82, 0.82, 0.82], 32);
  books.round(m.cream).lathe(
    Array.from({ length: 9 }, (_, i) => {
      const a = -0.25 + (i / 8) * 0.5;
      return [Math.sin(a) * 0.835, Math.cos(a) * 0.835] as const;
    }),
    40,
    [x1 - 1.15, 1.26, z1 - 1.3],
    "x",
  );
  const blocks = [m.yellow, m.red, m.blue, m.green];
  for (let i = 0; i < 4; i++)
    books
      .round(blocks[i]!)
      .box(
        [x1 - 1.5 + (i % 3) * 0.62 - (i === 3 ? 0.4 : 0), 4.32 + (i === 3 ? 0.56 : 0), z1 - 1.1],
        [0.28, 0.28, 0.28],
        0.05,
        i * 0.35,
      );
  kit.place(books);
}
function upright(
  books: Model,
  at: V3,
  w: number,
  h: number,
  d: number,
  cover: Kit["m"]["red"],
  pages: Kit["m"]["pages"],
): void {
  const c = books.round(cover);
  for (const s of [-1, 1])
    c.box([at[0] + s * (w - 0.025), at[1] + h, at[2] + d], [0.025, h, d], 0.012);
  // The back is round.
  const back: [number, number][] = [];
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * Math.PI;
    back.push([-Math.cos(a) * w, Math.sin(a) * 0.07]);
  }
  c.prism(back, [at[0], at[1] + h, at[2] + 2 * d - 0.01], [1, 0, 0], [0, 0, 1], h);
  books.flat(pages).box([at[0], at[1] + h, at[2] + d - 0.04], [w - 0.04, h - 0.06, d - 0.05]);
}

function toyBox(kit: Kit): void {
  const { m } = kit;
  const model = new Model();
  const [x0, , z0] = TOYBOX.min;
  const [x1, top, z1] = TOYBOX.max;
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const [w, d] = [(x1 - x0) / 2, (z1 - z0) / 2];
  const h = top / 2;
  const wood = model.round(m.beech);
  for (let i = 0; i < 3; i++) {
    const y = 0.25 + (i + 0.5) * ((top - 0.3) / 3);
    const s = (top - 0.3) / 6 - 0.03;
    for (const k of [-1, 1]) {
      wood.box([cx, y, cz + k * (d - 0.14)], [w, s, 0.14], 0.05);
      wood.box([cx + k * (w - 0.14), y, cz], [0.14, s, d - 0.28], 0.05);
    }
  }
  model.flat(m.walnut).box([cx, 0.35, cz], [w - 0.2, 0.1, d - 0.2]);
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      model
        .round(m.red)
        .box([cx + a * (w - 0.12), h, cz + b * (d - 0.12)], [0.24, h + 0.04, 0.24], 0.08);
  star(model.flat(m.yellow), [x0 - 0.02, h, cz], [0, 0, 1], [0, 1, 0], 0.95, 0.16);
  star(model.flat(m.yellow), [cx, h, z1 + 0.02], [1, 0, 0], [0, 1, 0], 0.95, 0.16);
  // Full of toys.
  const r = random(33);
  const blocks = [m.red, m.blue, m.yellow, m.green, m.cream, m.birch];
  for (let i = 0; i < 70; i++) {
    const s = 0.3 + 0.12 * r();
    const [x, z] = [cx + (r() - 0.5) * 2 * (w - 0.8), cz + (r() - 0.5) * 2 * (d - 0.8)];
    const y = 1.7 + 1.5 * r() * (1 - 0.4 * Math.hypot((x - cx) / w, (z - cz) / d));
    const part = model.round(blocks[i % 6]!);
    if (i % 5 === 4)
      turned(
        part,
        [x, y - s, z],
        [
          [0, 0],
          [0, s],
          [2 * s, s],
          [2 * s, 0],
        ],
        18,
      );
    else if (i % 7 === 6)
      part.prism(
        [
          [-s * 1.4, -s],
          [s * 1.4, -s],
          [0, s * 1.2],
        ],
        [x, y, z],
        [Math.cos(i), 0, Math.sin(i)],
        [0, 1, 0],
        s,
      );
    else part.box([x, y, z], [s, s, s * (i % 3 === 0 ? 2 : 1)], 0.06, i * 1.3);
  }
  ball(model.round(m.yellow), [cx + 1.1, 3.6, cz - 0.6], [0.95, 0.95, 0.95], 30);
  kit.place(model);
}

/** A book that lies: cover, pages, back. */
function lying(kit: Kit, model: Model, i: number): void {
  const { m } = kit;
  const { min, max } = BOOKS[i]!;
  const cover = [m.blue, m.red, m.green][i]!;
  const [cx, cz] = [(min[0] + max[0]) / 2, (min[2] + max[2]) / 2];
  const [w, h, d] = [(max[0] - min[0]) / 2, (max[1] - min[1]) / 2, (max[2] - min[2]) / 2];
  const cy = (min[1] + max[1]) / 2;
  const c = model.round(cover);
  for (const s of [-1, 1]) c.box([cx, cy + s * (h - 0.035), cz], [w, 0.035, d], 0.02);
  c.box([cx - w + 0.05, cy, cz], [0.06, h, d], 0.04);
  model.flat(m.pages).box([cx + 0.04, cy, cz], [w - 0.1, h - 0.06, d - 0.1]);
  // A picture on the cover.
  const y = max[1] + 0.004;
  const inner = [w - 0.35, d - 0.35] as const;
  model.flat(m.cream).box([cx + 0.1, y, cz], [inner[0], 0.006, inner[1]]);
  if (i === 1) star(model.flat(m.yellow), [cx + 0.1, y, cz], [1, 0, 0], [0, 0, -1], 0.7, 0.03);
}

/** Things on the floor that stand in the way of track. */
function onFloor(kit: Kit): void {
  const { m } = kit;
  const model = new Model();
  for (let i = 0; i < BOOKS.length; i++) lying(kit, model, i);
  // The lamp beside the bed: a moon of paper on three legs.
  const [x, , z] = FLOOR_LAMP;
  for (let i = 0; i < 3; i++) {
    const a = i * 2.09 + 0.4;
    model.round(m.beech).pipe(
      [
        [x + Math.sin(a) * 0.85, 0, z + Math.cos(a) * 0.85],
        [x + Math.sin(a) * 0.3, 2.3, z + Math.cos(a) * 0.3],
      ],
      0.1,
      10,
    );
  }
  turned(
    model.round(m.beech),
    [x, 2.2, z],
    [
      [0, 0],
      [0, 0.45],
      [0.14, 0.45],
      [0.14, 0],
    ],
    24,
  );
  // The honey under the bed.
  const [hx, hy, hz] = PLACES.honey.at;
  turned(
    model.round(m.pot),
    [hx, hy, hz],
    [
      [0, 0],
      [0, 0.42],
      [0.08, 0.5],
      [0.35, 0.6],
      [0.7, 0.56],
      [0.92, 0.42],
      [1, 0.44],
      [1.06, 0.44],
      [1.06, 0.36],
      [0.9, 0.34],
    ],
    32,
  );
  ball(model.round(m.honey), [hx, hy + 0.92, hz], [0.36, 0.09, 0.36], 24);
  for (const [a, l] of [
    [0.5, 0.42],
    [1.6, 0.25],
    [-0.4, 0.3],
  ] as const) {
    const at = (r: number, y: number): V3 => [hx + Math.sin(a) * r, hy + y, hz + Math.cos(a) * r];
    model
      .round(m.honey)
      .pipe([at(0.4, 1.06), at(0.47, 0.98), at(0.52, 1 - l), at(0.55, 0.92 - l)], 0.055, 8);
  }
  model.round(m.beech).pipe(
    [
      [hx - 0.1, hy + 0.9, hz],
      [hx - 0.55, hy + 1.6, hz - 0.35],
    ],
    0.05,
    8,
  );
  ball(model.round(m.beech), [hx - 0.62, hy + 1.72, hz - 0.4], [0.14, 0.14, 0.14], 14);
  kit.place(model);
}

/** On the walls and under the ceiling, where no track gets. */
function above(kit: Kit): void {
  const { m } = kit;
  const model = new Model();
  // A shelf over the desk with a globe, books and a plant.
  const wood = model.round(m.birch);
  wood.box([18.7, 13, -7.4], [1.3, 0.14, 5.2], 0.05);
  for (const z of [-11.4, -3.4]) wood.box([19.4, 12.6, z], [0.5, 0.35, 0.1], 0.04);
  const covers = [m.green, m.cream, m.red, m.blue, m.yellow];
  let z = -12.2;
  const r = random(8);
  for (let i = 0; i < 9; i++) {
    const wide = 0.2 + 0.25 * r();
    const h = 0.9 + 0.5 * r();
    model.round(covers[i % 5]!).box([18.9, 13.14 + h, z], [0.95, h, wide / 2], 0.05);
    model.flat(m.pages).box([18.86, 13.14 + h, z], [0.94, h - 0.07, wide / 2 - 0.04]);
    z += wide + 0.03;
  }
  const pot: V3 = [18.6, 13.14, -3.9];
  turned(
    model.round(m.pot),
    pot,
    [
      [0, 0],
      [0, 0.55],
      [1.1, 0.8],
      [1.2, 0.8],
      [1.2, 0.7],
      [1, 0.68],
      [1, 0],
    ],
    28,
  );
  turned(
    model.round(m.earth),
    pot,
    [
      [0.98, 0.7],
      [1.02, 0],
    ],
    20,
  );
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4;
    const out = 0.7 + 1.1 * r();
    const up = 1.3 + 1.5 * r() - (i % 4 === 0 ? 1.6 : 0);
    const tip: V3 = [pot[0] + Math.sin(a) * out, pot[1] + 1.1 + up, pot[2] + Math.cos(a) * out];
    const mid: V3 = [
      pot[0] + Math.sin(a) * out * 0.45,
      pot[1] + 1.4 + Math.max(up, 0.4) * 0.8,
      pot[2] + Math.cos(a) * out * 0.45,
    ];
    const root: V3 = [pot[0], pot[1] + 1, pot[2]];
    const w = 0.2;
    const [sx, sz] = [Math.cos(a) * w, -Math.sin(a) * w];
    const leaf = model.round(m.leaf);
    sheet(
      leaf,
      2,
      6,
      (u, v) => {
        const q = (k: number): number =>
          (1 - v) ** 2 * root[k]! + 2 * v * (1 - v) * mid[k]! + v * v * tip[k]!;
        const s = (u - 0.5) * 2 * Math.sin(Math.PI * Math.min(1, v * 0.96 + 0.04)) ** 0.7;
        return [q(0) + sx * s, q(1) + Math.abs(s) * 0.08, q(2) + sz * s];
      },
      true,
    );
  }
  // A globe.
  turned(
    model.round(m.walnut),
    [18.5, 13.14, -6.6],
    [
      [0, 0],
      [0, 0.55],
      [0.12, 0.5],
      [0.2, 0.1],
      [0.5, 0.08],
      [0.5, 0],
    ],
    24,
  );
  ball(model.round(m.blue), [18.5, 14.65, -6.6], [0.95, 0.95, 0.95], 34);
  for (const [a, b, s] of [
    [-1.4, 0.4, 0.42],
    [-1.9, -0.3, 0.3],
    [-0.9, 0.1, 0.35],
    [-1.3, -0.6, 0.22],
    [-2.4, 0.5, 0.4],
  ] as const) {
    const p: V3 = [
      18.5 + Math.sin(a) * Math.cos(b) * 0.62,
      14.65 + Math.sin(b) * 0.62,
      -6.6 + Math.cos(a) * Math.cos(b) * 0.62,
    ];
    ball(model.round(m.green), p, [s, s * 1.1, s], 16);
  }
  // A model plane on threads.
  const at: V3 = [9.5, 19, 1];
  const red = model.round(m.red);
  ball(red, at, [0.55, 0.55, 2.1], 22);
  model.round(m.cream).box([at[0], at[1] + 0.1, at[2] + 0.4], [3, 0.07, 0.5], 0.05);
  model.round(m.cream).box([at[0], at[1] + 1.05, at[2] + 0.4], [2.8, 0.07, 0.45], 0.05);
  for (const s of [-1.9, 1.9])
    model.round(m.beech).pipe(
      [
        [at[0] + s, at[1], at[2] + 0.4],
        [at[0] + s, at[1] + 1.05, at[2] + 0.4],
      ],
      0.05,
      6,
    );
  model.round(m.cream).box([at[0], at[1] + 0.15, at[2] - 1.8], [1, 0.05, 0.3], 0.03);
  red.box([at[0], at[1] + 0.6, at[2] - 1.85], [0.05, 0.5, 0.3], 0.03);
  model.round(m.beech).box([at[0], at[1], at[2] + 2.15], [0.9, 0.1, 0.05], 0.03, 0);
  ball(model.round(m.yellow), [at[0], at[1], at[2] + 2.2], [0.14, 0.14, 0.14], 12);
  for (const s of [-1.6, 1.6])
    model.round(m.white).pipe(
      [
        [at[0] + s, at[1] + 1.1, at[2] + 0.4],
        [at[0], 25, at[2]],
      ],
      0.012,
      4,
    );
  // The lamp under the ceiling: a ball of paper.
  model.round(m.black).pipe(
    [
      [0, 25, 4],
      [0, 23.6, 4],
    ],
    0.04,
    6,
  );
  kit.place(model);
}

export function buildFurniture(kit: Kit): void {
  bed(kit);
  desk(kit);
  shelf(kit);
  toyBox(kit);
  onFloor(kit);
  above(kit);
}
