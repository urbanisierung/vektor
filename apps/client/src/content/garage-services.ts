/** Pipes, trays, ducts and the small things fixed to the structure. */
import { CLEAR, floorY, block, type Kit, rampSide } from "./garage-kit";
import type { GarageMaterials } from "./garage";
import type { Mesher, V3 } from "./mesh";

const MAIN = { y: 2.69, z: -3.5 };
const TRAY = { y: 2.66, z: 3.6 };
const DUCT = { y: 2.85, z: -18.55, r: 0.21 };

/** A short sleeve: flange, collar or head plate on a run along `axis`. */
function collar(m: Mesher, at: V3, r: number, len: number, axis: "x" | "y", segments = 10): void {
  m.lathe(
    [
      [-len / 2, 0],
      [-len / 2, r],
      [len / 2, r],
      [len / 2, 0],
    ],
    segments,
    at,
    axis,
  );
}

/** Threaded rod from the slab down to `y`. */
function hanger(m: Mesher, x: number, y: number, top: number, z: number): void {
  block(m, [x - 0.006, y, z - 0.006], [x + 0.006, top, z + 0.006]);
}

/** Where a branch from the main towards `end` stops: short of the ramp hole. */
function branchEnd(deck: number, x: number, end: number): number {
  const side = Math.sign(end);
  return Math.abs(x) < 14 && side === rampSide(deck) ? side * 7.4 : end;
}

function sprinklers(kit: Kit, mat: GarageMaterials, deck: number): void {
  const red = kit.get(mat.redPipe, deck);
  const tube = kit.round(mat.redPipe, deck);
  const metal = kit.get(mat.galvanised, deck, false);
  const y = floorY(deck) + MAIN.y;
  const top = floorY(deck) + CLEAR;
  tube.pipe(
    [
      [-31.63, floorY(deck), MAIN.z],
      [-31.63, y, MAIN.z],
      [31.2, y, MAIN.z],
    ],
    0.055,
    10,
  );
  for (let x = -30; x <= 30; x += 6) {
    collar(red, [x, y, MAIN.z], 0.075, 0.05, "x");
    hanger(metal, x + 1, y + 0.05, top, MAIN.z);
    collar(metal, [x + 1, y, MAIN.z], 0.064, 0.03, "x");
  }
  for (let i = 0; i < 8; i++) {
    const x = -28 + 8 * i + 1.15;
    const high = floorY(deck) + 2.9;
    for (const end of [-17.8, 19.4]) {
      const z = branchEnd(deck, x, end);
      tube.pipe(
        [
          [x, y, MAIN.z],
          [x, high, MAIN.z],
          [x, high, z],
        ],
        0.024,
        6,
      );
      const step = Math.sign(z - MAIN.z) * 3.2;
      for (let at = MAIN.z + step / 2; Math.abs(at - MAIN.z) < Math.abs(z - MAIN.z); at += step) {
        collar(metal, [x, high - 0.06, at], 0.012, 0.09, "y", 6);
        collar(metal, [x, high - 0.125, at], 0.045, 0.008, "y", 8);
        hanger(metal, x, high, top, at + 0.3);
      }
    }
  }
}

function tray(kit: Kit, mat: GarageMaterials, deck: number): void {
  const metal = kit.get(mat.galvanised, deck);
  const y = floorY(deck) + TRAY.y;
  const top = floorY(deck) + CLEAR;
  const [x0, x1] = [-31.6, 31.6];
  for (const s of [-0.17, 0.17]) {
    block(metal, [x0, y, TRAY.z + s - 0.008], [x1, y + 0.07, TRAY.z + s + 0.008]);
  }
  for (let x = x0 + 0.25; x < x1; x += 0.4) {
    block(metal, [x - 0.02, y, TRAY.z - 0.17], [x + 0.02, y + 0.012, TRAY.z + 0.17]);
  }
  for (let x = -30; x <= 30; x += 4) {
    for (const s of [-0.19, 0.19]) hanger(metal, x, y, top, TRAY.z + s);
    block(metal, [x - 0.025, y - 0.02, TRAY.z - 0.21], [x + 0.025, y, TRAY.z + 0.21]);
  }
  const cables = [
    [mat.rubber, -0.11, 0.022],
    [mat.rubber, -0.055, 0.018],
    [mat.darkSteel, 0.01, 0.028],
    [mat.yellowPaint, 0.075, 0.012],
    [mat.rubber, 0.12, 0.02],
  ] as const;
  for (const [material, z, r] of cables) {
    const path: V3[] = [];
    for (let x = x0, i = 0; x <= x1 + 0.1; x += 3.95, i++) {
      path.push([Math.min(x, x1), y + 0.012 + r + (i % 2) * 0.008, TRAY.z + z]);
    }
    kit.round(material, deck, false).pipe(path, r, 5);
  }
}

function duct(kit: Kit, mat: GarageMaterials, deck: number): void {
  const m = kit.get(mat.galvanised, deck);
  const tube = kit.round(mat.galvanised, deck);
  const dark = kit.get(mat.darkSteel, deck, false);
  const y = floorY(deck) + DUCT.y;
  const top = floorY(deck) + CLEAR;
  const { z, r } = DUCT;
  tube.pipe(
    [
      [-29.5, y, z],
      [28.6, y, z],
      [29.3, y + 0.08, z],
      [29.6, top, z],
    ],
    r,
    16,
  );
  for (let x = -29; x <= 28; x += 1.9) collar(m, [x, y, z], r + 0.018, 0.035, "x", 16);
  for (let x = -26; x <= 26; x += 8) {
    // Grille box on the aisle side, and a strap with its rods.
    block(m, [x - 0.3, y - 0.13, z + r - 0.04], [x + 0.3, y + 0.11, z + r + 0.07], 0.01);
    for (let h = -0.09; h <= 0.08; h += 0.045) {
      block(dark, [x - 0.26, y + h, z + r + 0.07], [x + 0.26, y + h + 0.018, z + r + 0.076]);
    }
    for (const s of [-1, 1]) hanger(dark, x + 1.4, y, top, z + s * (r + 0.025));
    collar(dark, [x + 1.4, y, z], r + 0.008, 0.04, "x", 16);
  }
}

/** Drain stacks in the four corners, tight to both walls. */
function drains(kit: Kit, mat: GarageMaterials, deck: number): void {
  const m = kit.get(mat.galvanised, deck);
  const tube = kit.round(mat.galvanised, deck);
  const y = floorY(deck);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const [x, z] = [sx * 31.63, sz * 21.63];
      tube.pipe(
        [
          [x, y, z],
          [x, y + CLEAR, z],
        ],
        0.065,
        10,
      );
      for (const h of [0.25, 1.4, 2.55]) collar(m, [x, y + h, z], 0.078, 0.05, "y");
    }
  }
}

/** Conduit, junction box, extinguisher and call point on the pillar faces. */
function pillarFittings(kit: Kit, mat: GarageMaterials, deck: number): void {
  const y = floorY(deck);
  const metal = kit.get(mat.galvanised, deck, false);
  const red = kit.get(mat.redPipe, deck);
  const white = kit.get(mat.whitePaint, deck, false);
  const steel = kit.get(mat.darkSteel, deck, false);
  for (let i = 0; i < 8; i++) {
    for (const [row, pz] of [-20, -6, 6, 20].entries()) {
      const px = -28 + 8 * i;
      // The face towards the middle of the neighbouring aisle.
      const s = pz < 0 ? 1 : -1;
      const face = pz + s * 0.35;
      const out = (d: number): number => face + s * d;
      const pick = (i * 3 + row + deck) % 5;
      // The ramp lamps hang here.
      if (Math.abs(px) === 12 && Math.abs(pz) === 20) continue;
      if (pick === 0) {
        block(metal, [px + 0.21, y + 1.95, out(0)], [px + 0.23, y + 2.95, out(0.022)]);
        block(metal, [px + 0.14, y + 1.68, out(0)], [px + 0.3, y + 1.95, out(0.065)], 0.008);
        for (const h of [2.2, 2.7]) {
          block(steel, [px + 0.195, y + h, out(0)], [px + 0.245, y + h + 0.02, out(0.028)]);
        }
      } else if (pick === 1) {
        block(red, [px - 0.19, y + 1.66, out(0)], [px + 0.19, y + 2.24, out(0.11)], 0.015);
        block(steel, [px + 0.11, y + 1.88, out(0.11)], [px + 0.14, y + 2.02, out(0.118)]);
        white.face(
          [
            [px - 0.13, y + 2.08, out(0.112)],
            [px + 0.07, y + 2.08, out(0.112)],
            [px + 0.07, y + 2.17, out(0.112)],
            [px - 0.13, y + 2.17, out(0.112)],
          ],
          [0, 0, s],
        );
      } else if (pick === 2) {
        block(red, [px - 0.08, y + 1.7, out(0)], [px + 0.08, y + 1.86, out(0.05)], 0.01);
        block(white, [px - 0.035, y + 1.745, out(0.05)], [px + 0.035, y + 1.815, out(0.056)]);
        block(metal, [px - 0.008, y + 1.86, out(0)], [px + 0.008, y + 2.95, out(0.016)]);
      }
    }
  }
}

export function drawServices(kit: Kit, mat: GarageMaterials): void {
  for (let deck = 0; deck < 3; deck++) {
    sprinklers(kit, mat, deck);
    tray(kit, mat, deck);
    drains(kit, mat, deck);
    pillarFittings(kit, mat, deck);
    if (deck < 2) duct(kit, mat, deck);
  }
}
