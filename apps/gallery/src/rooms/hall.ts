/** The Sculpture Hall: marble under a vault of glass, where the sun draws the ribs on the floor. */
import type { MeshData } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { SCULPTURES } from "../art/catalogue";
import { card } from "../art/hang";
import { floor, linings, ring, strip, sweep, walls } from "../build/shell";
import type { Kit } from "../look/kit";
import { local, roomOf } from "../plan";
import { benchesOf, blockBench } from "./parts";

/** Rise of the vault, and the circle it is part of. */
const RISE = 2.7;
const SPRING = 9.5;
const HALF_WIDTH = 9;
const RADIUS = (HALF_WIDTH * HALF_WIDTH + RISE * RISE) / (2 * RISE);
export const VAULT_TOP = SPRING + RISE;
/** A point of the vault, `t` from -1 in the west to 1 in the east. */
const vault = (t: number, z: number, up = 0): V3 => {
  const a = t * Math.asin(HALF_WIDTH / RADIUS);
  const r = RADIUS + up;
  return [Math.sin(a) * r, SPRING + RISE - RADIUS + Math.cos(a) * r, z];
};
/** Middles of the pilasters; the doors and paintings lie between them. */
const PILASTERS = [-1.1, -3.7, -8.25, -12.9, -19.6, -23.65] as const;

export function buildHall(kit: Kit): void {
  const r = kit.room("hall");
  const { m } = r;
  const { min, max } = roomOf("hall");
  floor(r, "hall", m.marbleFloor, [
    ...ring("hall", m.marbleBlack, 1.05, 0.34),
    { rect: [-2.35, -23, 2.35, -18.2], material: m.marbleBlack },
    { rect: [-2.15, -22.8, 2.15, -18.4], material: m.marbleFloor },
  ]);
  walls(r, "hall", m.ivory, 1.02, SPRING + 0.3);
  walls(r, "hall", m.stone, 0, 1.02);
  strip(r, "hall", m.marbleBlack, 0, 0.16, 0.035, 0.006, 0.1);
  strip(r, "hall", m.stone, 1.0, 1.07, 0.03, 0.008, 0.1);
  linings(r, "hall", m.stone, { casing: 0.22, out: 0.06, thick: 0.05 });

  // Pilasters with base, fluted shaft and a plain capital, carrying the entablature.
  for (const x of [min[0], max[0]]) {
    const s = x < 0 ? 1 : -1;
    for (const z of PILASTERS) {
      const block = (y0: number, y1: number, half: number, out: number, bevel = 0.006): void =>
        r
          .flat(m.stone)
          .box([x + (s * out) / 2, (y0 + y1) / 2, z], [out / 2, (y1 - y0) / 2, half], bevel);
      block(0, 0.34, 0.42, 0.24, 0.01);
      block(0.34, 0.42, 0.39, 0.215, 0.012);
      block(0.42, 0.48, 0.37, 0.19, 0.012);
      block(0.48, 6.22, 0.33, 0.13);
      for (let i = 0; i < 5; i++)
        r.flat(m.stone).box([x + s * 0.137, 3.35, z + (i - 2) * 0.125], [0.012, 2.78, 0.034], 0.01);
      block(6.22, 6.3, 0.36, 0.175, 0.01);
      block(6.3, 6.44, 0.34, 0.15);
      block(6.44, 6.56, 0.41, 0.22, 0.02);
    }
  }
  const { stone } = m;
  // Entablature: three steps, a frieze, dentils, a crown.
  sweep(r, "hall", stone, [
    [0, 6.55],
    [0.17, 6.55],
    [0.17, 6.66],
    [0.19, 6.66],
    [0.19, 6.8],
    [0.215, 6.82],
    [0.14, 6.84],
    [0.14, 7.28],
    [0.17, 7.3],
    [0.17, 7.44],
    [0.4, 7.46],
    [0.4, 7.56],
    [0.43, 7.58],
    [0.47, 7.66],
    [0.48, 7.7],
    [0, 7.74],
  ]);
  const dentil = r.flat(stone);
  for (let z = min[2] + 0.3; z < max[2] - 0.2; z += 0.2)
    for (const s of [-1, 1]) dentil.box([s * (9 - 0.225), 7.385, z], [0.055, 0.055, 0.055]);
  for (let x = min[0] + 0.3; x < max[0] - 0.2; x += 0.2)
    for (const z of [min[2] + 0.225, max[2] - 0.225])
      dentil.box([x, 7.385, z], [0.055, 0.055, 0.055]);
  // Attic panels, and the ledge the vault springs from.
  for (const s of [-1, 1])
    for (let i = 0; i < PILASTERS.length - 1; i++) {
      const [a, b] = [PILASTERS[i]! - 0.45, PILASTERS[i + 1]! + 0.45];
      const frame = (y: number, z: number, hy: number, hz: number): void =>
        r.flat(stone).box([s * 8.985, y, z], [0.02, hy, hz], 0.006);
      for (const y of [8.05, 9.02]) frame(y, (a + b) / 2, 0.035, (a - b) / 2);
      for (const z of [a, b]) frame(8.535, z, 0.52, 0.035);
    }
  sweep(r, "hall", stone, [
    [0, 9.28],
    [0.1, 9.3],
    [0.12, 9.38],
    [0.2, 9.42],
    [0.22, 9.52],
    [0, 9.54],
  ]);

  // The vault: ribs across, purlins along, glass between.
  const bays = 16;
  const pitch = (max[2] - min[2]) / bays;
  const steps = 24;
  const steel = r.round(m.paintWhite);
  for (let i = 0; i <= bays; i++) {
    const z = min[2] + i * pitch;
    const w = i % 4 === 0 ? 0.07 : 0.035;
    const d = i % 4 === 0 ? 0.26 : 0.13;
    const at = Math.max(min[2] + w, Math.min(max[2] - w, z));
    const path = (up: number, side: number): V3[] =>
      Array.from({ length: steps + 1 }, (_, k) => vault((k / steps) * 2 - 1, at + side, up));
    const [a, b, c, e] = [path(-d, -w), path(-d, w), path(0.02, w), path(0.02, -w)];
    steel.grid([a, b, c, e, a].map((row) => row).toReversed());
  }
  for (let k = 1; k < 12; k++) {
    const p = vault((k / 12) * 2 - 1, 0, -0.03);
    r.slab(
      m.paintWhite,
      [p[0] - 0.02, p[1] - 0.045, min[2]],
      [p[0] + 0.02, p[1] + 0.045, max[2]],
      0,
    );
  }
  // Tie rods.
  for (let i = 4; i < bays; i += 4) {
    const z = min[2] + i * pitch;
    r.round(m.darkSteel).pipe(
      [
        [-9, SPRING + 0.1, z],
        [9, SPRING + 0.1, z],
      ],
      0.016,
      8,
    );
    for (const x of [-4.5, 0, 4.5])
      r.round(m.darkSteel).pipe(
        [
          [x, SPRING + 0.1, z],
          [x, vault(x / 9, z)[1] - 0.2, z],
        ],
        0.009,
        6,
      );
  }
  kit.raw(glazing(min[2], max[2]), m.glass, r.room, false);
  // The gables.
  for (const [z, out] of [
    [min[2] - 0.12, 1],
    [max[2] + 0.12, -1],
  ] as const) {
    const points = Array.from({ length: 25 }, (_, k) => vault((k / 24) * 2 - 1, 0, 0.05));
    r.flat(m.ivory).prism(
      points.map(([x, y]) => [x, y] as const),
      [0, 0, z],
      [1, 0, 0],
      [0, 1, 0],
      0.13,
    );
    // A round window that lets nothing in but looks as if.
    const ringed = r.round(stone);
    ringed.grid(
      [
        [0.95, 0.13],
        [0.95, 0.19],
        [0.8, 0.19],
        [0.78, 0.13],
      ].map(([rad, d]) =>
        Array.from({ length: 40 }, (_, k): V3 => {
          const a = ((out > 0 ? k : -k) / 40) * Math.PI * 2;
          return [Math.cos(a) * rad!, 10.75 + Math.sin(a) * rad!, z + out * d!];
        }),
      ),
      true,
    );
  }

  for (const b of benchesOf("hall")) blockBench(r, b, m.marbleFloor, m.marbleBlack);

  // Plinths, their cards, and lamps for what stands on them.
  for (const s of SCULPTURES.filter((o) => o.room === "hall")) {
    const [h, w] = s.plinth;
    const big = s.id === "washington";
    const body = big ? m.marbleFloor : m.stone;
    const box = (y0: number, y1: number, half: number, bevel = 0.005): void =>
      r.flat(body).box([s.x, (y0 + y1) / 2, s.z], [half, (y1 - y0) / 2, half], bevel);
    box(0, big ? 0.16 : 0.09, w, 0.008);
    box(big ? 0.16 : 0.09, h - (big ? 0.12 : 0.06), w - (big ? 0.12 : 0.035));
    box(h - (big ? 0.12 : 0.06), h, w - (big ? 0.05 : 0.015), 0.01);
    // The card faces who comes from the foyer.
    card(r, s, [s.x, Math.min(0.78, h - 0.2), s.z + w - (big ? 0.116 : 0.031)], 0);
    const [reach, tall] = big ? [3.4, 1.9] : [1.9, 0.35];
    for (const side of [-0.65, 0.8]) {
      const from = local([s.x, 0, s.z], side + (big ? 0 : s.yaw * 0.4), 0, 6.1, reach * 1.6);
      r.spot([from[0], 6.2, from[2]], [s.x, h + tall, s.z], {
        strength: big ? 2.4 : 1.5,
        outer: big ? 0.36 : 0.2,
        range: 12,
        can: false,
      });
    }
  }
}

function glazing(z0: number, z1: number): MeshData {
  const n = 24;
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let k = 0; k <= n; k++)
    for (const z of [z0, z1]) {
      const t = (k / n) * 2 - 1;
      const p = vault(t, z);
      const q = vault(t, z, 1);
      vertices.push(...p, q[0] - p[0], q[1] - p[1], 0, 0, 0);
    }
  for (let k = 0; k < n; k++) {
    const a = k * 2;
    indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}
