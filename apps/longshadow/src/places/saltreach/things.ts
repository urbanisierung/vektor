/** What tells who lived here, and what Tam turns, carries and opens. */
import type { V3 } from "@vektor/shell";
import type { Piece, Site } from "../kit";
import type { DrawThing } from "../kit/moving";
import { bar, box, cloth, flat, jobFor, pole, rope, type Tool } from "../kit/props-wood";
import { Stock } from "../kit/stock";
import { tool } from "./wreck";

export function flagstaff(site: Site, piece: Piece): void {
  const [, h] = piece.size;
  const { luck } = jobFor(site, piece);
  const wood = tool(site, piece, "timber", 1.2, "both");
  pole(wood, [0, -0.5, 0], [0, h, 0], 0.13, 0.06, 9, luck);
  bar(wood, [-1.1, h - 2.4, 0], [1.1, h - 2.4, 0], 0.07, 0.07);
  const linen = tool(site, piece, "cloth", 0.6);
  // Held out by a wind that stopped.
  cloth(linen, 10, 4, 2.6, 1.3, (u, v): V3 => [
    0.07 + u * 2.6,
    h - 0.2 - v * 1.3 * (1 - 0.35 * u) - 0.35 * u,
    Math.sin(u * 7) * 0.22 * u,
  ]);
  const line = tool(site, piece, "rope", 0.3);
  for (const x of [-1.1, 1.1]) rope(line, [x, h - 2.4, 0], [x * 0.3, 1, 0.3], 0.1, 6, luck);
}

/** A boat keel up, the roof of the net shed. */
export function upturned(site: Site, piece: Piece): void {
  const [long, high, wide] = piece.size;
  const { luck } = jobFor(site, piece);
  const tar = tool(site, piece, "tarred", 1.6, "both");
  const planks = tool(site, piece, "planks", 1.6);
  const wood = tool(site, piece, "timber", 1.2);
  const stations = Array.from({ length: 17 }, (_, i) => -long / 2 + (long * i) / 16);
  const at = (x: number, a: number): V3 => {
    const u = (2 * x) / long;
    const half = (wide / 2) * Math.max(0.03, 1 - Math.abs(u) ** 1.9) + 0.03;
    return [x, 1.1 + (high - 0.9) * Math.sin(a) * (1 - 0.62 * u * u), Math.cos(a) * half];
  };
  const rows = Array.from({ length: 13 }, (_, r) => stations.map((x) => at(x, (r / 12) * Math.PI)));
  // Rows run from the south side over the keel to the north.
  tar.stock.grid(rows, (r, i) => [stations[i]! / 1.6, r / 4]);
  planks.stock.grid(
    rows.map((row) => row.toReversed()),
    (r, i) => [i / 4, r / 4],
  );
  for (let i = 1; i < stations.length; i++)
    bar(wood, at(stations[i - 1]!, Math.PI / 2), at(stations[i]!, Math.PI / 2), 0.14, 0.14, 0.03);
  // Boards close its back, and the two walls it lies on.
  const rubble = tool(site, piece, "rubble", 2.4);
  for (const z of [-1.25, 1.25]) box(rubble, [0, 0.55, z], [4.6, 1.2, 0.34], 0.05);
  for (let z = -1.1; z <= 1.1; z += 0.25)
    box(planks, [-2.3, 0.7 + luck() * 0.05, z], [0.06, 1.45, 0.23], 0.008);
  for (let i = 0; i < 4; i++)
    pole(wood, [-1.2 + i * 0.5, 0, -0.5 + luck()], [-1.2 + i * 0.5, 0.5, 0], 0.18, 0.14, 8, luck);
}

export function nets(site: Site, piece: Piece): void {
  const [w, h] = piece.size;
  const { luck } = jobFor(site, piece);
  const wood = tool(site, piece, "timber", 1.2);
  const line = tool(site, piece, "rope", 0.3);
  const cork = tool(site, piece, "wicker", 0.4);
  for (const x of [-w / 2, 0, w / 2]) pole(wood, [x, -0.3, 0], [x, h, 0], 0.08, 0.06, 7, luck);
  bar(wood, [-w / 2, h - 0.05, 0], [w / 2, h - 0.05, 0], 0.07, 0.07);
  const low = (x: number): number => 0.45 + 0.35 * Math.abs(Math.sin((x / w) * 6.3));
  const step = 0.2;
  for (let x = -w / 2; x < w / 2 - step; x += step) {
    rope(line, [x, h - 0.1, 0.05], [x + step * 2.5, low(x), 0.12], 0.04, 3, luck);
    rope(line, [x + step * 2.5, h - 0.1, 0.05], [x, low(x), 0.12], 0.04, 3, luck);
  }
  for (let x = -w / 2 + 0.2; x < w / 2; x += 0.45)
    box(cork, [x, low(x) - 0.04, 0.12], [0.14, 0.1, 0.1], 0.04);
}

const shackle = (i: number): V3 => [0.85 + Math.cos(i) * 0.16, 1.62 + Math.sin(i) * 0.16, 0.05];

const coil = (k: number): V3 => {
  const [a, r] = [k * 0.8, 0.5 - k * 0.008];
  return [1.2 + Math.cos(a) * r, 0.05 + k * 0.006, 0.5 + Math.sin(a) * r];
};

export function anchor(site: Site, piece: Piece): void {
  const { luck } = jobFor(site, piece);
  const iron = tool(site, piece, "iron", 0.5);
  const wood = tool(site, piece, "timber", 1.2);
  // Lies on one fluke and the end of its stock.
  pole(iron, [-0.7, 0.14, 0], [0.75, 1.5, 0.05], 0.09, 0.07, 8, luck);
  for (const s of [-1, 1]) {
    pole(iron, [-0.7, 0.14, 0], [-0.55 + s * 0.3, 0.3 + s * 0.35, s * 0.1], 0.08, 0.05, 7, luck);
    const tip: V3 = [-0.55 + s * 0.45, 0.45 + s * 0.45, s * 0.1];
    flat(iron, [
      [tip[0] - 0.2, tip[1], 0],
      [tip[0] + 0.15, tip[1] - 0.1, 0],
      [tip[0], tip[1] + 0.25, 0],
    ]);
  }
  bar(wood, [0.55, 1.3, -0.9], [0.55, 1.3, 0.9], 0.14, 0.14, 0.03);
  for (let i = 0; i < 8; i++)
    pole(iron, shackle((i * Math.PI) / 4), shackle(((i + 1) * Math.PI) / 4), 0.025, 0.025, 5, luck);
  const line = tool(site, piece, "rope", 0.3);
  for (let i = 0; i < 26; i++) {
    pole(line, coil(i), coil(i + 1), 0.045, 0.045, 5, luck, false);
  }
}

/** Style 0: a mooring stump, worn and ringed; 1: her sternpost, torn off and stood in the sand. */
export function stump(site: Site, piece: Piece): void {
  const [w, h] = piece.size;
  const { luck } = jobFor(site, piece);
  const wood = tool(site, piece, "timber", 1.2, "both");
  const iron = tool(site, piece, "iron", 0.5);
  const weed = tool(site, piece, "thatchMoss", 1.8);
  pole(wood, [0, -0.6, 0], [0, h, 0], w * 0.62, w * 0.48, 9, luck);
  for (const y of [h * 0.55, h - 0.35])
    pole(iron, [0, y, 0], [0, y + 0.1, 0], w * 0.64, w * 0.64, 9, luck, false);
  for (let i = 0; i < 9; i++) {
    const a = luck() * 6.3;
    const [x, z] = [Math.cos(a) * w * 0.6, Math.sin(a) * w * 0.6];
    const long = 0.3 + luck() * 0.8;
    cloth(weed, 1, 3, 0.14, long, (u, v): V3 => [
      x + (u - 0.5) * 0.14,
      0.9 + luck() * 0.02 - v * long * 0.9,
      z * (1 + v * 0.25),
    ]);
  }
  if (piece.style >> 4 === 1) {
    box(iron, [0.28, h * 0.7, 0], [0.3, 0.2, 0.5], 0.03);
    bar(wood, [0, h - 0.1, 0], [0.5, h + 0.55, 0.1], 0.2, 0.18, 0.04);
  }
}

/** The broken hull on its sandbar: planks and ribs where the slabs of the simulation are. */
export function pen(site: Site, piece: Piece): void {
  const { luck } = jobFor(site, piece);
  const tar = tool(site, piece, "tarred", 1.6, "both");
  const wood = tool(site, piece, "timber", 1.2);
  const planks = tool(site, piece, "planks", 1.6);
  const weed = tool(site, piece, "thatchMoss", 1.8);
  for (const s of [-1, 1]) {
    for (const [z, long, high] of [
      [-4.8, 3.6, 2.8],
      [0.7, 7.4, 4.6],
    ] as const) {
      const at = (y: number, dz: number): V3 => [s * (4.35 + (y + 0.2) * 0.447), y, z + dz];
      for (let y = -0.1; y < high - 0.2; y += 0.34) {
        const end = long / 2 - (y > high - 1 ? luck() * 0.8 : 0);
        bar(tar, at(y, -long / 2), at(y, end), 0.16, 0.31, 0.015);
      }
      for (let dz = -long / 2 + 0.2; dz < long / 2; dz += 1.3)
        bar(wood, at(-0.3, dz), at(high + luck() * 0.5, dz), 0.3, 0.26, 0.03);
      for (let i = 0; i < 8; i++) {
        const dz = (luck() - 0.5) * long;
        const hang = 0.4 + luck();
        cloth(weed, 1, 3, 0.18, hang, (u, v): V3 => {
          const p = at(1.4 - v * hang, dz + (u - 0.5) * 0.18);
          return [p[0] + s * 0.14, Math.max(0.02, p[1]), p[2]];
        });
      }
    }
  }
  for (let y = -0.1; y < 4.6; y += 0.34)
    bar(
      tar,
      [-5.6, y, 5.3 + (y - 2.1) * 0.447],
      [5.6, y, 5.3 + (y - 2.1) * 0.447],
      0.16,
      0.31,
      0.015,
    );
  for (let z = -0.6; z <= 5.3; z += 0.32)
    box(planks, [(luck() - 0.5) * 0.4, 4.5, z], [11.2, 0.24, 0.3], 0.012);
  for (const x of [-4.5, 0, 4.5]) box(wood, [x, 4.3, 2.3], [0.25, 0.22, 6.2], 0.03);
  const far = tool(site, piece, "tarred", 1.6, "far");
  box(far, [0, 4.4, 2.3], [11.4, 0.3, 6], 0);
}

/** The small things: the laid table's settings, the brass plate at the bell, and the vane's niche. */
export function extra(site: Site, piece: Piece): void {
  const which = piece.style >> 4;
  const { luck } = jobFor(site, piece);
  const brass = tool(site, piece, "bronze", 0.5);
  if (which === 0) {
    box(brass, [0, 0, 0], [0.42, 0.28, 0.03], 0.008);
    for (let y = -0.08; y < 0.1; y += 0.05)
      box(
        tool(site, piece, "iron", 0.5),
        [(luck() - 0.5) * 0.04, y, -0.018],
        [0.3, 0.012, 0.004],
        0,
      );
  } else if (which === 1) {
    // Laid for two, and never sat at.
    const stone = tool(site, piece, "stone", 0.5);
    const linen = tool(site, piece, "linen", 0.6);
    box(linen, [0, 0.765, 0], [1.7, 0.008, 0.6], 0.002);
    for (const x of [-0.6, 0.6]) {
      stone.stock.lathe(
        [x, 0.77, 0],
        [
          [0, 0],
          [0, 0.14],
          [0.025, 0.17],
          [0.012, 0.13],
          [0.012, 0],
        ],
        14,
        0.5,
      );
      brass.stock.lathe(
        [x + 0.28, 0.77, -0.12],
        [
          [0, 0],
          [0, 0.04],
          [0.11, 0.055],
          [0.1, 0.045],
          [0.02, 0],
        ],
        10,
        0.5,
      );
    }
    const glass = tool(site, piece, "sea", 1);
    glass.stock.lathe(
      [0.05, 0.77, 0.08],
      [
        [0, 0],
        [0, 0.06],
        [0.17, 0.06],
        [0.23, 0.02],
        [0.31, 0.02],
        [0.31, 0],
      ],
      10,
      1,
    );
    const wood = tool(site, piece, "planks", 1.6);
    box(wood, [0, 0.86, -0.28], [0.34, 0.18, 0.04], 0.008);
  } else if (which === 3) {
    const chalk = tool(site, piece, "rubble", 2.4, "both");
    for (const x of [-0.9, 0.9])
      for (let y = -1.2; y < 1.2; y += 0.4)
        box(
          chalk,
          [x + (luck() - 0.5) * 0.06, y + 0.2, 0],
          [0.52, 0.39, 2.55 + luck() * 0.12],
          0.06,
        );
    box(chalk, [0, -1.35, 0], [2.3, 0.25, 2.6], 0.06);
    // Down into the slope it grew from.
    for (let i = 0; i < 9; i++) {
      const w = 2.3 + luck() * 0.5 + i * 0.12;
      box(chalk, [(luck() - 0.5) * 0.3, -1.75 - i * 0.55, -0.3 - i * 0.12], [w, 0.56, 2.4], 0.14);
    }
    pole(tool(site, piece, "iron", 0.5), [0, 0, -0.9], [0, 0, -0.06], 0.04, 0.04, 6, luck);
  }
}

/** The four things of the cabin: cup, sextant, book, bottle. */
/** On the sextant's arc. */
const arc = (k: number): V3 => [
  Math.sin(-0.6 + k * 0.15) * 0.28,
  0.29 - Math.cos(-0.6 + k * 0.15) * 0.27,
  0,
];

export function keepsake(which: number): { name: string; stock: Stock } {
  const stock = new Stock();
  const t: Tool = { stock, size: 0.5 };
  if (which === 0) {
    stock.lathe(
      [0, 0, 0],
      [
        [0, 0],
        [0, 0.05],
        [0.13, 0.075],
        [0.12, 0.062],
        [0.02, 0.045],
        [0.02, 0],
      ],
      14,
      0.5,
    );
    for (const [a, b] of [
      [
        [0.07, 0.11, 0],
        [0.13, 0.08, 0],
      ],
      [
        [0.13, 0.08, 0],
        [0.06, 0.03, 0],
      ],
    ] as const)
      bar(t, a, b, 0.018, 0.018, 0.004);
    return { name: "bronze", stock };
  }
  if (which === 1) {
    for (const x of [-0.16, 0.16]) bar(t, [0, 0.26, 0], [x, 0.03, 0], 0.025, 0.02, 0.004);
    for (let i = 0; i < 8; i++) {
      bar(t, arc(i), arc(i + 1), 0.025, 0.035, 0.004);
    }
    bar(t, [0, 0.27, 0.02], [0.05, 0.02, 0.02], 0.02, 0.012, 0.003);
    box(t, [-0.07, 0.17, 0.025], [0.14, 0.035, 0.035], 0.008);
    return { name: "bronze", stock };
  }
  if (which === 2) {
    box(t, [0, 0.035, 0], [0.26, 0.055, 0.34], 0.01);
    box(t, [-0.12, 0.035, 0], [0.04, 0.075, 0.35], 0.015);
    return { name: "cloth", stock };
  }
  stock.lathe(
    [0, 0, 0],
    [
      [0, 0],
      [0, 0.06],
      [0.18, 0.062],
      [0.24, 0.022],
      [0.33, 0.02],
      [0.34, 0.03],
      [0.36, 0],
    ],
    12,
    0.5,
  );
  return { name: "sea", stock };
}

/** The pale shape in the dust where thing `which` stood. */
export function dust(t: Tool, x: number, y: number, z: number, which: number): void {
  const sides = [14, 3, 4, 8][which]!;
  const [rx, rz] = [
    [0.1, 0.1],
    [0.24, 0.19],
    [0.2, 0.24],
    [0.09, 0.09],
  ][which]!;
  const turn = which === 2 ? Math.PI / 4 : 0;
  const at = (i: number, r: number): V3 => {
    const a = (i / sides) * Math.PI * 2 + turn;
    return [x + Math.sin(a) * rx! * r, y, z + Math.cos(a) * rz! * r];
  };
  for (let i = 0; i < sides; i++)
    flat(t, [at(i, 0.75), at(i, 1.1), at(i + 1, 1.1), at(i + 1, 0.75)]);
}

/** Pallet of the old boom, in its slings. */
export const pallet: DrawThing = (stock, [w, h, d]) => {
  const planks: Tool = { stock: stock("planks"), size: 1.6 };
  const line: Tool = { stock: stock("rope"), size: 0.3 };
  for (let i = 0; i < 7; i++)
    box(planks, [0, h / 2 - 0.05, -d / 2 + (d * (i + 0.5)) / 7], [w, 0.09, d / 7 - 0.02], 0.01);
  for (const x of [-w / 2 + 0.12, w / 2 - 0.12])
    box(planks, [x, -0.02, 0], [0.18, h - 0.1, d], 0.02);
  let seed = 3;
  const luck = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      rope(line, [(x * w) / 2.1, h / 2, (z * d) / 2.1], [0, 1.9, 0], 0, 1, luck);
};

const spoke = (i: number, radius: number): V3 => [
  Math.sin((i * Math.PI) / 8) * radius,
  Math.cos((i * Math.PI) / 8) * radius,
  0,
];

/** A ship's wheel on the windlass, pale with use. Its axle is z. */
export const windlass: DrawThing = (stock, [w, , deep]) => {
  const wood: Tool = { stock: stock("planks"), size: 1.6 };
  const bronze: Tool = { stock: stock("bronze"), size: 0.5 };
  const r = w / 2;
  for (let i = 0; i < 16; i++)
    bar(wood, spoke(i, r * 0.82), spoke(i + 1, r * 0.82), 0.1, 0.11, 0.02, [0, 0, 1]);
  for (let i = 0; i < 8; i++) {
    bar(wood, spoke(i * 2, 0.08), spoke(i * 2, r * 1.05), 0.07, 0.07, 0.015, [0, 0, 1]);
    bar(bronze, spoke(i * 2, r * 1.02), spoke(i * 2, r * 1.16), 0.09, 0.09, 0.03, [0, 0, 1]);
  }
  bar(bronze, [0, 0, -0.12], [0, 0, 0.12], 0.3, 0.3, 0.08);
  bar(wood, [0, 0, -deep * 1.5], [0, 0, deep * 1.5], 0.2, 0.2, 0.07);
};

/** A plate of polished bronze in a frame, facing -z. */
export const looking: DrawThing = (stock, [w, h]) => {
  const plate: Tool = { stock: stock("mirror"), size: 1 };
  const bronze: Tool = { stock: stock("bronze"), size: 0.5 };
  box(plate, [0, 0, -0.03], [w - 0.14, h - 0.14, 0.035], 0.008);
  for (const x of [-w / 2 + 0.04, w / 2 - 0.04]) box(bronze, [x, 0, 0], [0.09, h, 0.1], 0.02);
  for (const y of [-h / 2 + 0.04, h / 2 - 0.04]) box(bronze, [0, y, 0], [w, 0.09, 0.1], 0.02);
  for (const x of [-w / 2 - 0.06, w / 2 + 0.06]) {
    bar(bronze, [x, 0, 0], [x, -h / 2 - 0.1, 0.05], 0.05, 0.05);
    bar(bronze, [x - 0.05 * Math.sign(x), 0, 0], [x, 0, 0], 0.09, 0.09, 0.02);
  }
  bar(
    bronze,
    [-w / 2 - 0.06, -h / 2 - 0.08, 0.05],
    [w / 2 + 0.06, -h / 2 - 0.08, 0.05],
    0.07,
    0.07,
  );
  // The handle she takes it by.
  bar(bronze, [w / 2 + 0.06, 0, 0], [w / 2 + 0.3, -0.12, 0.2], 0.05, 0.05);
};

export const vane: DrawThing = (stock, [w]) => {
  const bronze: Tool = { stock: stock("bronze"), size: 0.5 };
  const gold: Tool = { stock: stock("mirror"), size: 1 };
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const at = (r: number, off: number): V3 => [
      Math.sin(a + off) * r,
      Math.cos(a + off) * r,
      off * 0.15,
    ];
    bar(bronze, [0, 0, 0], at(w / 2, 0), 0.04, 0.04);
    const blade = [at(w * 0.22, 0), at(w * 0.55, 0), at(w * 0.55, 0.42), at(w * 0.25, 0.3)];
    flat(gold, blade);
    flat(gold, blade.toReversed());
  }
};

/** What slid over the hatch: casks and a crate in a cargo net. */
export const cargo: DrawThing = (stock, [w, h, d]) => {
  const planks: Tool = { stock: stock("planks"), size: 1.6 };
  const line: Tool = { stock: stock("rope"), size: 0.3 };
  for (const [x, z] of [
    [-0.75, -0.55],
    [-0.7, 0.5],
    [0.05, -0.1],
  ] as const) {
    planks.stock.lathe(
      [x, -h / 2, z],
      [
        [0, 0],
        [0, 0.34],
        [0.2, 0.42],
        [0.45, 0.45],
        [0.7, 0.42],
        [0.9, 0.34],
        [0.9, 0],
      ],
      12,
      1.6,
    );
    for (const y of [0.14, 0.74])
      line.stock.lathe(
        [x, -h / 2 + y, z],
        [
          [0, 0.41],
          [0.05, 0.425],
        ],
        12,
        0.5,
      );
  }
  for (let y = -h / 2 + 0.11; y < h / 2 - 0.1; y += 0.22)
    box(planks, [0.75, y, 0.2], [0.8, 0.2, 1.3], 0.015);
  let seed = 5;
  const luck = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const top = (x: number, z: number): V3 => [
    x,
    h / 2 - 0.02 - 0.45 * ((2 * x) / w) ** 4 - 0.45 * ((2 * z) / d) ** 4,
    z,
  ];
  for (let i = -5; i <= 5; i++) {
    const [x, z] = [(i * w) / 11, (i * d) / 11];
    for (let k = -5; k < 5; k++) {
      rope(line, top(x, (k * d) / 10), top(x, ((k + 1) * d) / 10), 0, 1, luck);
      rope(line, top((k * w) / 10, z), top(((k + 1) * w) / 10, z), 0, 1, luck);
    }
    rope(line, top(x, d / 2), [x * 1.06, -h / 2, d / 2 + 0.05], 0, 1, luck);
    rope(line, top(x, -d / 2), [x * 1.06, -h / 2, -d / 2 - 0.05], 0, 1, luck);
  }
};
