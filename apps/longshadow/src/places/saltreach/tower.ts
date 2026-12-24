/** The lighthouse, and the stair down the chalk. */
import type { V3 } from "@vektor/shell";
import type { Level, Piece, Site } from "../kit";
import { bar, box, flat, jobFor, pole, rope, type Tool } from "../kit/props-wood";
import { tool } from "./wreck";

const EIGHTH = Math.PI / 4;
/** Corner `i` of an eight-sided ring this far across the flats; face 0 looks north. */
const corner = (i: number, across: number, y: number): V3 => {
  const a = (i - 0.5) * EIGHTH;
  const r = across / 2 / Math.cos(EIGHTH / 2);
  return [Math.sin(a) * r, y, -Math.cos(a) * r];
};

/** The sides of an eight-sided drum. */
function drum(t: Tool, y0: number, y1: number, across0: number, across1: number): void {
  for (let i = 0; i < 8; i++)
    flat(t, [
      corner(i + 1, across0, y0),
      corner(i, across0, y0),
      corner(i, across1, y1),
      corner(i + 1, across1, y1),
    ]);
}
function lid(t: Tool, y: number, across: number, up = true): void {
  const ring = Array.from({ length: 8 }, (_, i) => corner(i, across, y));
  flat(t, up ? ring.toReversed() : ring);
}
function slab(t: Tool, y0: number, y1: number, across: number): void {
  drum(t, y0, y1, across, across);
  lid(t, y1, across);
  lid(t, y0, across, false);
}

export function lighthouse(site: Site, piece: Piece): void {
  const [across, gallery, room] = piece.size;
  const { luck } = jobFor(site, piece);
  for (const level of ["near", "far"] as Level[]) {
    const white = tool(site, piece, "whitewash", 3, level);
    const bronze = tool(site, piece, "bronze", 0.5, level);
    drum(white, -9, gallery - 0.3, across, across);
    slab(tool(site, piece, "stone", 0.5, level), gallery - 0.3, gallery, 7);
    const top = gallery + 2.8;
    slab(bronze, top, top + 0.35, room + 0.6);
    bronze.stock.lathe(
      [0, top + 0.35, 0],
      [
        [0, room / 2 + 0.15],
        [0.5, room / 2 - 0.2],
        [1.1, 1.6],
        [1.5, 0.7],
        [1.65, 0.3],
        [1.9, 0.34],
        [2.1, 0.12],
        [2.9, 0.03],
        [2.95, 0],
      ],
      level === "near" ? 24 : 8,
      0.5,
    );
    // The shutters: the land side is blind.
    for (const i of [0, 7]) {
      const [a, b] = [corner(i, room, gallery), corner(i + 1, room, gallery)];
      const mid: V3 = [(a[0] + b[0]) / 2, gallery, (a[2] + b[2]) / 2];
      const along: V3 = [(b[0] - a[0]) * 0.48, 0, (b[2] - a[2]) * 0.48];
      const at = (u: number, y: number, out: number): V3 => [
        mid[0] * (1 + out) + along[0] * u,
        y,
        mid[2] * (1 + out) + along[2] * u,
      ];
      for (let y = gallery + 0.1; y < top; y += 0.24)
        bar(bronze, at(-1, y, 0.01), at(1, y, 0.01), 0.1, 0.2, level === "near" ? 0.02 : 0);
      for (const u of [-1, 0, 1])
        bar(bronze, at(u, gallery, 0.04), at(u, top, 0.04), 0.09, 0.09, 0.01);
    }
  }
  const stone = tool(site, piece, "stone", 0.5);
  const bronze = tool(site, piece, "bronze", 0.5);
  const iron = tool(site, piece, "iron", 0.5);
  const glass = tool(site, piece, "glass", 1);
  const dark = tool(site, piece, "tarred", 1.6);
  const moss = tool(site, piece, "thatchMoss", 1.8);
  drum(stone, -9, 0.9, across + 0.25, across + 0.2);
  lid(stone, 0.9, across + 0.2);
  for (const y of [5.6, 11.2]) slab(stone, y - 0.07, y + 0.07, across + 0.2);
  slab(stone, gallery - 0.75, gallery - 0.3, across + 0.45);
  for (const y of [5.6, 11.2]) box(stone, [across / 2 + 0.12, y, 0], [0.45, 0.18, 1.7], 0.03);
  // Door to the south, and small deep windows.
  box(dark, [0, 1.25, across / 2], [1.2, 2.3, 0.12], 0.02);
  box(stone, [0, 2.55, across / 2 + 0.04], [1.7, 0.25, 0.22], 0.03);
  for (const s of [-0.72, 0.72]) box(stone, [s, 1.25, across / 2 + 0.04], [0.22, 2.4, 0.2], 0.03);
  for (const [face, y] of [
    [4, 8.5],
    [6, 5],
    [4, 13.6],
    [1, 9.6],
    [5, 12],
  ] as const) {
    const [a, b] = [corner(face, across + 0.04, y), corner(face + 1, across + 0.04, y)];
    const at = (u: number, dy: number, out = 1): V3 => [
      (a[0] + (b[0] - a[0]) * u) * out,
      y + dy,
      (a[2] + (b[2] - a[2]) * u) * out,
    ];
    flat(dark, [at(0.62, -0.5), at(0.38, -0.5), at(0.38, 0.5), at(0.62, 0.5)]);
    for (const dy of [-0.58, 0.58]) bar(stone, at(0.34, dy), at(0.66, dy), 0.2, 0.14, 0.02);
  }
  // Moss where the afternoon never came: the east faces, low down.
  for (let i = 0; i < 260; i++) {
    const face = 1 + Math.floor(luck() * 3);
    const y = 0.9 + luck() * luck() * 5;
    const [a, b] = [corner(face, across + 0.015, y), corner(face + 1, across + 0.015, y)];
    const u = 0.04 + 0.9 * luck();
    const at = (du: number, dy: number): V3 => [
      a[0] + (b[0] - a[0]) * (u + du),
      y + dy,
      a[2] + (b[2] - a[2]) * (u + du),
    ];
    const s = 0.02 + luck() * 0.06;
    flat(moss, [at(s, 0), at(0, -s * 2), at(-s, 0), at(0, s * 3)]);
  }
  // Lamp room: bronze mullions, glazing bars, and what panes are left high up. None between north and north-east.
  const top = gallery + 2.8;
  for (let i = 0; i < 8; i++) {
    if (i !== 1) bar(bronze, corner(i, room, gallery), corner(i, room, top), 0.14, 0.14, 0.02);
    bar(bronze, corner(i, room, top - 0.7), corner(i + 1, room, top - 0.7), 0.07, 0.09);
    if (i !== 0 && i !== 7) {
      const q = [
        corner(i + 1, room, top - 0.66),
        corner(i, room, top - 0.66),
        corner(i, room, top),
        corner(i + 1, room, top),
      ];
      flat(glass, q);
      flat(glass, q.toReversed());
    }
  }
  // The gallery's rail, open where the ladder comes up.
  for (let i = 0; i < 8; i++) {
    const [a, b] = [corner(i, 6.8, gallery), corner(i + 1, 6.8, gallery)];
    for (let k = 0; k < 4; k++) {
      const p: V3 = [a[0] + ((b[0] - a[0]) * k) / 4, gallery, a[2] + ((b[2] - a[2]) * k) / 4];
      pole(iron, p, [p[0], gallery + 1, p[2]], 0.025, 0.025, 5, luck);
    }
    if (i !== 2) bar(iron, [a[0], gallery + 1, a[2]], [b[0], gallery + 1, b[2]], 0.07, 0.05);
  }
  // The ladder up the east face.
  const x = across / 2 + 0.1;
  for (const z of [-0.3, 0.3]) bar(iron, [x, 0, z], [x, gallery - 0.3, z], 0.05, 0.07);
  for (let y = 0.3; y < gallery - 0.3; y += 0.32)
    bar(iron, [x, y, -0.3], [x, y, 0.3], 0.035, 0.035, 0);
}

/** Planks as steps over a ramp, a rail on the side away from the chalk, legs down to it. */
export function flight(site: Site, piece: Piece): void {
  const [long, drop] = piece.size;
  const { luck } = jobFor(site, piece);
  const planks = tool(site, piece, "planks", 1.6, "both");
  const wood = tool(site, piece, "timber", 1.2);
  const line = tool(site, piece, "rope", 0.3);
  const tilt = (piece.style >> 4) / 1000 - 8;
  const run = long * Math.cos(tilt);
  const y = (x: number): number => x * Math.tan(tilt);
  const out = Math.cos(piece.yaw) >= 0 ? 1 : -1;
  const n = Math.max(2, Math.round(Math.abs(long * Math.sin(tilt)) / 0.22));
  for (let i = 0; i < n; i++) {
    const x = -run / 2 + ((i + 0.5) * run) / n;
    box(planks, [x, y(x) - 0.03, (luck() - 0.5) * 0.06], [run / n + 0.03, 0.07, 2], 0.012);
  }
  for (const z of [-0.92, 0.92])
    bar(
      wood,
      [-run / 2, y(-run / 2) - 0.26, z],
      [run / 2, y(run / 2) - 0.26, z],
      0.14,
      0.28,
      0.025,
    );
  const posts = 5;
  for (let i = 0; i <= posts; i++) {
    const x = -run / 2 + (run * i) / posts;
    pole(wood, [x, y(x) - 0.2, out], [x, y(x) + 1.05, out], 0.06, 0.05, 6, luck);
    if (i % 2 === 0) {
      // A leg down towards the chalk, and a brace back into it.
      const foot = y(x) - drop - 1.2;
      pole(wood, [x, y(x) - 0.3, out * 0.8], [x, foot, out * 0.85], 0.11, 0.13, 7, luck);
      bar(wood, [x, y(x) - 0.35, out * 0.6], [x, y(x) - drop * 0.7 - 0.8, -out], 0.1, 0.12);
    }
    if (i < posts) {
      const to = -run / 2 + (run * (i + 1)) / posts;
      rope(line, [x, y(x) + 1, out], [to, y(to) + 1, out], 0.09, 3, luck);
    }
  }
}
