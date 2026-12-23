/** What is seen through the windows and from the roof: walls and roofs from outside, the street, the town. */
import type { Rgb } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { type Kit, slab } from "./kit";
import { type Area, AREAS, FACADE, GAP } from "./plan";
import { NO_ROOM } from "./shell";
import { cut, facadeHole, put } from "./solids";

const HALF = GAP / 2;
const T = 0.05;

/** Fixed random numbers: the town looks the same every day. */
export function random(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Faces of an area's outer walls that no other area leans against. */
function cladding(kit: Kit, area: Area): void {
  const m = kit.mesh(
    area.id === "lobby" ? kit.materials.concrete : kit.materials.paintGrey,
    NO_ROOM,
  );
  for (const axis of [0, 2] as const) {
    const across = (2 - axis) as 0 | 2;
    for (const outward of [false, true]) {
      const face = outward ? area.max[across] + HALF : area.min[across] - HALF;
      const holes = AREAS.filter((b) => b !== area && !b.open)
        .filter((b) => {
          const other = outward ? b.min[across] - HALF : b.max[across] + HALF;
          return outward
            ? other <= face + 0.4 && b.max[across] > face + 0.5
            : other >= face - 0.4 && b.min[across] < face - 0.5;
        })
        .map((b) => [b.min[axis] - HALF, b.min[1] - HALF, b.max[axis] + HALF, b.max[1] + HALF]);
      for (const g of FACADE) {
        const h = facadeHole(g);
        if (h.axis === axis && outward && Math.abs((h.max[across] as number) - face) < 0.2)
          holes.push([h.min[axis], h.min[1], h.max[axis], h.max[1]]);
      }
      const top = area.max[1] + (area.open ? -99 : 0.55);
      if (top < area.min[1]) continue;
      const wall = [area.min[axis] - HALF - T, area.min[1] - HALF, area.max[axis] + HALF + T, top];
      for (const [u0, y0, u1, y1] of cut(wall, holes) as V4[]) {
        const [from, to] = outward ? [face + 0.002, face + T] : [face - T, face - 0.002];
        slab(m, put(axis, u0, y0, from), put(axis, u1, y1, to));
      }
    }
  }
}
type V4 = [number, number, number, number];

function roofs(kit: Kit): void {
  for (const a of AREAS) {
    if (a.open) continue;
    const y = a.max[1] + HALF;
    slab(
      kit.mesh(kit.materials.concrete, NO_ROOM),
      [a.min[0] - HALF, y + 0.002, a.min[2] - HALF],
      [a.max[0] + HALF, y + 0.05, a.max[2] + HALF],
    );
  }
}

function town(kit: Kit): void {
  const { materials } = kit;
  const ground = kit.mesh(materials.concrete, NO_ROOM);
  slab(ground, [-32, -0.25, 22.4], [32, -0.02, 33]);
  slab(kit.mesh(materials.polishedDark, NO_ROOM), [-160, -0.3, 33], [160, -0.12, 46]);
  slab(ground, [-160, -0.25, 46], [160, -0.02, 52]);
  // Lane marks, bollards, trees in tubs.
  for (let x = -60; x < 60; x += 6)
    slab(kit.mesh(materials.paper, NO_ROOM, false), [x, -0.12, 39.4], [x + 2.6, -0.115, 39.55]);
  for (let x = -27; x <= 27; x += 3) {
    if (Math.abs(x) < 4) continue;
    kit.mesh(materials.steel, NO_ROOM).lathe(
      [
        [0, 0.07],
        [0.85, 0.07],
        [0.88, 0.05],
        [0.88, 0.001],
      ],
      14,
      [x, -0.02, 31.8],
      "y",
    );
  }
  const rand = random(7);
  for (const x of [-24, -13, 12, 22]) tree(kit, [x, -0.02, 27.5], 5.2 + rand(), rand);
  // Houses across the street, then higher ones behind.
  const walls = [
    materials.brick,
    materials.concrete,
    materials.brickWhite,
    materials.warm,
    materials.grey,
  ];
  const glass = kit.mesh(materials.screen, NO_ROOM, false);
  const trim = kit.mesh(materials.paintWhite, NO_ROOM, false);
  const house = (x: number, z: number, w: number, h: number, wall: number): void => {
    slab(kit.mesh(walls[wall % walls.length]!, NO_ROOM), [x, -0.1, z], [x + w, h, z + 12]);
    slab(trim, [x - 0.15, h - 0.35, z - 0.25], [x + w + 0.15, h, z]);
    const n = Math.floor(w / 2.3);
    const step = w / n;
    for (let y = 4; y < h - 2; y += 3.1)
      for (let i = 0; i < n; i++) {
        const c = x + (i + 0.5) * step;
        slab(glass, [c - 0.55, y, z - 0.03], [c + 0.55, y + 1.7, z]);
        slab(trim, [c - 0.65, y - 0.1, z - 0.12], [c + 0.65, y, z]);
        slab(trim, [c - 0.03, y, z - 0.05], [c + 0.03, y + 1.7, z - 0.01]);
      }
    slab(glass, [x + 0.6, 0.4, z - 0.04], [x + w - 0.6, 2.9, z]);
    slab(
      kit.mesh(
        [materials.fabricRed, materials.fabricGreen, materials.fabricBlue][wall % 3]!,
        NO_ROOM,
      ),
      [x + 0.5, 3, z - 1.1],
      [x + w - 0.5, 3.08, z],
    );
  };
  let x = -95;
  for (let i = 0; x < 95; i++) {
    const w = 8 + Math.floor(rand() * 9);
    house(x, 52, w, 10.5 + Math.floor(rand() * 4) * 3.1, i);
    x += w + (i % 4 === 3 ? 3 : 0.02);
  }
  // Towers in the haze, as plain volumes with bands of glass.
  const tower = (cx: number, cz: number, w: number, h: number): void => {
    slab(kit.mesh(materials.grey, NO_ROOM, false), [cx - w, -1, cz - w], [cx + w, h, cz + w]);
    for (let y = 4; y < h - 2; y += 3.6)
      slab(glass, [cx - w - 0.06, y, cz - w - 0.06], [cx + w + 0.06, y + 2.2, cz + w + 0.06]);
  };
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + rand() * 0.12;
    const d = 130 + rand() * 90;
    tower(Math.sin(a) * d, Math.cos(a) * d, 8 + rand() * 9, 22 + rand() * rand() * 75);
  }
  slab(kit.mesh(materials.concreteDark, NO_ROOM, false), [-320, -0.6, -320], [320, -0.35, 320]);
}

/** A slender tree: trunk, branches and leaves as small quads in clouds. */
export function tree(kit: Kit, at: V3, height: number, rand: () => number): void {
  const bark = kit.mesh(kit.materials.walnut, NO_ROOM);
  const leaf = kit.mesh(kit.materials.leaf, NO_ROOM);
  const up = (y: number, x = 0, z = 0): V3 => [at[0] + x, at[1] + y, at[2] + z];
  slab(kit.mesh(kit.materials.darkSteel, NO_ROOM), up(0, -0.9, -0.9), up(0.55, 0.9, 0.9), 0.02);
  slab(kit.mesh(kit.materials.soil, NO_ROOM), up(0.5, -0.82, -0.82), up(0.56, 0.82, 0.82));
  bark.pipe(
    [up(0.4), up(height * 0.3, 0.05), up(height * 0.6, -0.04, 0.05), up(height * 0.85)],
    0.075,
    9,
  );
  for (let b = 0; b < 11; b++) {
    const a = b * 2.4;
    const y = height * (0.4 + 0.045 * b);
    const far = (1.35 - b * 0.07) * (0.8 + rand() * 0.4);
    const end: Rgb = [Math.cos(a) * far, y + 0.75, Math.sin(a) * far];
    bark.pipe(
      [up(y), up(y + 0.4, end[0] * 0.55, end[2] * 0.55), up(end[1], end[0], end[2])],
      0.022,
      5,
    );
    for (let i = 0; i < 95; i++) {
      const [p, q, s] = [rand() * 6.3, Math.acos(rand() * 2 - 1), 0.62 * Math.cbrt(rand())];
      const c = up(
        end[1] + s * Math.cos(q) * 0.8,
        end[0] * 0.85 + s * Math.sin(q) * Math.cos(p),
        end[2] * 0.85 + s * Math.sin(q) * Math.sin(p),
      );
      const [ux, uy, uz] = [rand() - 0.5, rand() * 0.5 - 0.25, rand() - 0.5];
      const [vx, vy, vz] = [-uz, rand() - 0.5, ux];
      const k = 0.12;
      const l = (e: number, f: number): V3 => [
        c[0] + (ux * e + vx * f) * k,
        c[1] + (uy * e + vy * f) * k,
        c[2] + (uz * e + vz * f) * k,
      ];
      const [n0, n1, n2, n3] = [l(-1, 0), l(0, -0.7), l(1, 0), l(0, 0.7)];
      leaf.tri(n0, n1, n2);
      leaf.tri(n0, n2, n3);
      leaf.tri(n0, n2, n1);
      leaf.tri(n0, n3, n2);
    }
  }
}

export function buildOutside(kit: Kit): void {
  for (const area of AREAS) cladding(kit, area);
  roofs(kit);
  town(kit);
}
