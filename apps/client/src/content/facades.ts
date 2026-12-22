/** The buildings across the street: shops below, uneven windows above, clutter on the roofs. */
import { random } from "./garage-kit";
import { type Kit, type StreetMaterials, Wall } from "./street-kit";
import type { V3 } from "./mesh";

type Random = () => number;
const pick = <T>(rnd: Random, list: readonly T[]): T => list[Math.floor(rnd() * list.length)] as T;

interface House {
  wall: Wall;
  width: number;
  floors: number;
}

/** A glowing or dark pane with its frame, mullions and blind. */
function window(
  kit: Kit,
  mat: StreetMaterials,
  w: Wall,
  [u0, v0, u1, v1]: readonly [number, number, number, number],
  tone: number,
  rnd: Random,
): void {
  const frame = kit.get(mat.darkSteel, 0, false);
  const lit = tone >= 0;
  w.panel(
    kit.get(lit ? (mat.tones[tone] as typeof mat.glass) : mat.glass, 0, false),
    u0,
    v0,
    u1,
    v1,
    0.02,
  );
  if (lit) {
    // The room behind: ceiling, darker side walls, curtains, something standing at the sill.
    const [wide, tall] = [u1 - u0, v1 - v0];
    const ceiling = kit.get(mat.ceilings[tone] as typeof mat.glass, 0, false);
    const shade = kit.get(mat.shades[tone] as typeof mat.glass, 0, false);
    w.panel(ceiling, u0 + wide * 0.12, v1 - tall * 0.13, u1 - wide * 0.12, v1, 0.024);
    const near = rnd() < 0.5 ? 0.1 : 0.2;
    w.panel(shade, u0, v0, u0 + wide * near, v1, 0.026);
    w.panel(shade, u1 - wide * (0.3 - near), v0, u1, v1, 0.026);
    for (let u = u0 + wide * 0.22; u < u1 - wide * 0.3; u += 0.35 + rnd() * 0.5) {
      if (rnd() < 0.6)
        w.panel(shade, u, v0, u + 0.15 + rnd() * 0.3, v0 + tall * (0.1 + rnd() * 0.35), 0.028);
    }
  }
  const panes = u1 - u0 > 1.7 ? 3 : u1 - u0 > 0.9 ? 2 : 1;
  for (let i = 1; i < panes; i++) {
    const u = u0 + ((u1 - u0) * i) / panes;
    w.panel(frame, u - 0.025, v0, u + 0.025, v1, 0.04);
  }
  const bar = v0 + (v1 - v0) * 0.7;
  w.panel(frame, u0, bar, u1, bar + 0.045, 0.045);
  for (const [a, b] of [
    [u0 - 0.06, u0],
    [u1, u1 + 0.06],
  ] as const) {
    w.panel(frame, a, v0, b, v1, 0.05);
  }
  // Blinds, part of the way down.
  if (lit && rnd() < 0.3) {
    const drop = (v1 - v0) * (0.25 + rnd() * 0.45);
    w.panel(kit.get(mat.tones[5] as typeof mat.glass, 0, false), u0, v1 - drop, u1, v1, 0.035);
    for (let v = v1 - drop; v < v1; v += 0.16) w.panel(frame, u0, v, u1, v + 0.02, 0.038);
  }
}

/** Lit windows come in runs, as rooms do. -1 is dark. */
function lights(count: number, rnd: Random): number[] {
  const out = Array.from({ length: count }, () => -1);
  for (let i = 0; i < count; i++) {
    if (rnd() > 0.125) continue;
    const tone = pick(rnd, [0, 0, 0, 1, 1, 2, 2, 3, 4]);
    const run = 1 + Math.floor(rnd() * rnd() * 4);
    for (let k = i; k < Math.min(count, i + run); k++) out[k] = tone;
  }
  return out;
}

function shops(kit: Kit, mat: StreetMaterials, { wall: w, width }: House, rnd: Random): void {
  const stone = kit.get(mat.concrete, 0);
  const frame = kit.get(mat.darkSteel, 0, false);
  w.block(stone, 0, 3.35, width, 3.6, 0, 0.18);
  let u = 0.5;
  while (u < width - 2.6) {
    const span = Math.min(2.4 + rnd() * 3, width - u - 0.4);
    const open = rnd() < 0.3;
    if (open) {
      w.panel(kit.get(pick(rnd, mat.shops), 0, false), u, 0.55, u + span - 1.1, 2.55, 0.02);
      for (let a = u + 0.9; a < u + span - 1.2; a += 0.9)
        w.panel(frame, a - 0.03, 0.55, a + 0.03, 2.55, 0.04);
      // Shelves and stock as dark shapes against the light.
      for (let a = u + 0.2; a < u + span - 1.7; a += 0.55 + rnd() * 0.5) {
        w.panel(frame, a, 0.55, a + 0.25 + rnd() * 0.2, 0.9 + rnd() * 0.8, 0.03);
      }
    } else {
      // A closed shutter.
      w.panel(frame, u, 0.3, u + span - 1.1, 2.55, 0.02);
      const slat = kit.get(mat.galvanised, 0, false);
      for (let v = 0.42; v < 2.5; v += 0.17)
        w.panel(slat, u + 0.04, v, u + span - 1.14, v + 0.025, 0.03);
    }
    // Door beside it.
    const d = u + span - 0.95;
    w.panel(frame, d, 0.1, d + 0.85, 2.55, 0.03);
    w.panel(kit.get(mat.glass, 0, false), d + 0.12, 1.1, d + 0.73, 2.3, 0.045);
    w.block(stone, d - 0.1, 0, d + 0.95, 0.12, 0, 0.3);
    // Sign board, now and then lit, and an awning.
    const sign =
      open && rnd() < 0.6 ? (mat.tones[pick(rnd, [1, 3, 4])] as typeof mat.glass) : mat.darkSteel;
    w.block(kit.get(sign, 0, false), u + 0.1, 2.82, u + span - 1.2, 3.18, 0, 0.08);
    if (rnd() < 0.45) {
      const m = kit.get(pick(rnd, [mat.bands[0], mat.bands[1], mat.bands[2], mat.darkSteel]), 0);
      const [a, b] = [u - 0.1, u + span - 1];
      const p = w.point.bind(w);
      const out: V3 = [w.normal[0], 1, w.normal[2]];
      const lip = [p(a, 2.4, 1.1), p(b, 2.4, 1.1), p(b, 2.8, 0), p(a, 2.8, 0)];
      m.face(lip, out);
      m.face(lip, [-out[0], -1, -out[2]]);
      w.panel(m, a, 2.22, b, 2.4, 1.1);
    }
    u += span + 0.5 + rnd();
  }
}

/** Water tanks, air conditioners, stair heads and aerials. */
function roof(
  kit: Kit,
  mat: StreetMaterials,
  { wall: w, width }: House,
  h: number,
  rnd: Random,
): void {
  const stone = kit.get(mat.concrete, 0);
  w.block(stone, -0.15, h, width + 0.15, h + 0.35, -0.4, 0.3);
  const steel = kit.get(mat.darkSteel, 0);
  const zinc = kit.get(mat.galvanised, 0);
  for (let u = 1; u < width - 3; u += 3 + rnd() * 4) {
    const kind = rnd();
    if (kind < 0.3) {
      w.block(zinc, u, h + 0.5, u + 1.3, h + 1.35, -3.2, -1.8);
      w.panel(steel, u + 0.2, h + 0.65, u + 1.1, h + 1.2, -1.79);
      w.block(steel, u + 0.1, h, u + 1.2, h + 0.5, -3, -2);
    } else if (kind < 0.5) {
      const c = w.point(u + 1.2, 0, -2.6);
      kit.round(mat.galvanised, 0).lathe(
        [
          [h + 1.2, 0],
          [h + 1.2, 1.05],
          [h + 3, 1.05],
          [h + 3.6, 0],
        ],
        12,
        [c[0], 0, c[2]],
        "y",
      );
      for (const s of [0.45, 1.95])
        w.block(steel, u + s - 0.06, h, u + s + 0.06, h + 1.2, -2.7, -2.5);
    } else if (kind < 0.65) {
      w.block(kit.get(pick(rnd, mat.walls), 0), u, h, u + 2.4, h + 2.3, -5, -1.4);
      w.panel(steel, u + 0.7, h, u + 1.5, h + 1.9, -1.38);
    } else if (kind < 0.8) {
      const tall = h + 2.5 + rnd() * 3;
      w.block(steel, u, h, u + 0.07, tall, -1.6, -1.53);
      for (let k = 0; k < 3; k++)
        w.block(steel, u - 0.5, tall - k * 0.4, u + 0.57, tall - k * 0.4 + 0.04, -1.6, -1.56);
    }
  }
}

function house(kit: Kit, mat: StreetMaterials, plot: House, rnd: Random): void {
  const { wall: w, width, floors } = plot;
  const skin = pick(rnd, mat.walls);
  const storey = 2.9 + rnd() * 0.8;
  const h = 3.6 + floors * storey;
  w.block(kit.get(skin, 0), 0, 0, width, h, -9, 0);
  shops(kit, mat, plot, rnd);
  const stone = kit.get(mat.concrete, 0, false);
  const bay = 1.7 + rnd() * 1.7;
  const count = Math.floor((width - 0.6) / bay);
  const margin = (width - count * bay) / 2;
  const open = bay * (0.45 + rnd() * 0.35);
  const tall = storey * (0.45 + rnd() * 0.2);
  const banded = rnd() < 0.4;
  const balconies = rnd() < 0.35 ? 2 + Math.floor(rnd() * 2) : 0;
  const stair = rnd() < 0.6 ? Math.floor(rnd() * count) : -1;
  for (let f = 0; f < floors; f++) {
    const v = 3.6 + f * storey + (storey - tall) * 0.55;
    const lit = lights(count, rnd);
    if (banded) w.block(stone, 0, v - 0.3, width, v - 0.14, 0, 0.09);
    for (let i = 0; i < count; i++) {
      const c = margin + (i + 0.5) * bay;
      if (i === stair) {
        // The stairwell: narrow panes half a floor off, lit by one cold tube.
        const tone = rnd() < 0.55 ? 4 : -1;
        window(kit, mat, w, [c - 0.3, v - storey * 0.3, c + 0.3, v + tall * 0.5], tone, rnd);
        continue;
      }
      window(kit, mat, w, [c - open / 2, v, c + open / 2, v + tall], lit[i] ?? -1, rnd);
      if (balconies > 0 && i % balconies === 1) {
        balcony(kit, mat, w, c - open / 2 - 0.25, c + open / 2 + 0.25, v - 0.02);
      }
      if (!banded) w.block(stone, c - open / 2 - 0.12, v - 0.11, c + open / 2 + 0.12, v, 0, 0.13);
      if (rnd() < 0.06) {
        w.block(kit.get(mat.galvanised, 0), c - 0.35, v - 0.6, c + 0.35, v - 0.14, 0, 0.3);
      }
    }
  }
  // Drain pipe down one side.
  w.block(kit.get(mat.darkSteel, 0), 0.12, 0, 0.24, h, 0, 0.12);
  roof(kit, mat, plot, h, rnd);
}

/** A slab with a railing in front of a window. */
function balcony(kit: Kit, mat: StreetMaterials, w: Wall, u0: number, u1: number, v: number): void {
  const steel = kit.get(mat.darkSteel, 0, false);
  w.block(kit.get(mat.concrete, 0), u0, v - 0.14, u1, v, 0, 0.85);
  w.block(steel, u0, v + 0.95, u1, v + 1, 0.8, 0.85);
  for (let u = u0; u <= u1; u += (u1 - u0) / 9)
    w.panel(steel, u - 0.015, v, u + 0.015, v + 0.95, 0.83);
  for (const u of [u0, u1]) w.block(steel, u - 0.02, v + 0.95, u + 0.02, v + 1, 0, 0.82);
}

/** A row of houses along a wall of length `length` starting at `at`, facing `normal`. */
export function terrace(
  kit: Kit,
  mat: StreetMaterials,
  at: V3,
  normal: V3,
  length: number,
  seed: number,
): void {
  const rnd = random(seed);
  const row = new Wall(at, normal);
  let u = 0;
  while (length - u > 6) {
    let width = 9 + rnd() * 13;
    if (length - u - width < 9) width = length - u;
    const back = rnd() * 1.6;
    const wall = new Wall(row.point(u, 0, -back), normal);
    const floors = 2 + Math.floor(rnd() * rnd() * 7 + rnd() * 2);
    house(kit, mat, { wall, width: width - 0.15, floors }, rnd);
    u += width;
  }
}
