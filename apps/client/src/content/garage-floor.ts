/** Paint, drains and the furniture that stands on the floor or hangs over it. */
import { block, CLEAR, flat, floorY, type Kit, LIFT, quad, rampSide, write } from "./garage-kit";
import type { GarageMaterials } from "./garage";
import { Mesher, type V3 } from "./mesh";

const BAY = 2.5;
const UP: V3 = [0, 1, 0];

/** Writes on the floor, read by someone travelling towards `dir` along X. */
function floorText(
  m: Mesher,
  text: string,
  size: number,
  x: number,
  y: number,
  z: number,
  dir: number,
): void {
  write(m, text, size, [x, y, z], [0, 0, dir], [dir, 0, 0]);
}

/** Clips a convex polygon in XZ to a rectangle. */
function clip(
  poly: readonly (readonly [number, number])[],
  [x0, z0, x1, z1]: readonly [number, number, number, number],
): [number, number][] {
  let out = poly.map(([x, z]): [number, number] => [x, z]);
  for (const [axis, limit, sign] of [
    [0, x0, 1],
    [0, x1, -1],
    [1, z0, 1],
    [1, z1, -1],
  ] as const) {
    const next: [number, number][] = [];
    out.forEach((a, i) => {
      const b = out[(i + 1) % out.length] ?? a;
      const [da, db] = [(a[axis] - limit) * sign, (b[axis] - limit) * sign];
      if (da >= 0) next.push(a);
      if (da * db < 0) {
        const t = da / (da - db);
        next.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    });
    out = next;
  }
  return out;
}

/** Yellow hatching around the pillar at (x, z). */
function hatch(m: Mesher, x: number, z: number, y: number): void {
  const out = 0.75;
  const inner = 0.4;
  const rects = [
    [x - out, z - out, x + out, z - inner],
    [x - out, z + inner, x + out, z + out],
    [x - out, z - inner, x - inner, z + inner],
    [x + inner, z - inner, x + out, z + inner],
  ] as const;
  for (let k = -5; k <= 5; k++) {
    const s = k * 0.3;
    const strip: [number, number][] = [
      [x - 1 + s, z - 1],
      [x - 0.91 + s, z - 1],
      [x + 1.09 + s, z + 1],
      [x + 1 + s, z + 1],
    ];
    for (const r of rects) {
      const p = clip(strip, r);
      if (p.length > 2)
        m.face(
          p.map(([px, pz]) => [px, y, pz]),
          UP,
        );
    }
  }
  for (const s of [-1, 1]) {
    flat(m, x - out, z + s * out - 0.03, x + out, z + s * out + 0.03, y);
    flat(m, x + s * out - 0.03, z - out, x + s * out + 0.03, z + out, y);
  }
}

/** Lane arrow lying on the floor, pointing along X: long and slim, as painted for drivers. */
function arrow(m: Mesher, x: number, z: number, y: number, dir: number): void {
  flat(m, x - dir * 1.8, z - 0.09, x + dir * 0.6, z + 0.09, y);
  m.face(
    [
      [x + dir * 0.6, y, z - 0.38],
      [x + dir * 1.8, y, z],
      [x + dir * 0.6, y, z + 0.38],
    ],
    UP,
  );
}

/** A slot drain with its grate, along X or Z. */
function slot(
  kit: Kit,
  mat: GarageMaterials,
  deck: number,
  x: number,
  z: number,
  len: number,
  alongX: boolean,
): void {
  const y = floorY(deck);
  const frame = kit.get(mat.darkSteel, deck, false);
  const bars = kit.get(mat.galvanised, deck, false);
  const put = (m: Mesher, s0: number, s1: number, t0: number, t1: number, h: number): void => {
    if (alongX) flat(m, x + s0, z + t0, x + s1, z + t1, y + h);
    else flat(m, x + t0, z + s0, x + t1, z + s1, y + h);
  };
  put(frame, -len / 2, len / 2, -0.13, 0.13, LIFT * 0.5);
  for (const t of [-0.12, 0.1]) put(bars, -len / 2, len / 2, t, t + 0.02, LIFT * 1.5);
  for (let s = -len / 2; s <= len / 2 - 0.03; s += 0.09)
    put(bars, s, s + 0.028, -0.1, 0.1, LIFT * 1.5);
}

function paint(kit: Kit, mat: GarageMaterials, deck: number): void {
  const y = floorY(deck) + LIFT;
  const white = kit.get(mat.whitePaint, deck, false);
  const yellow = kit.get(mat.yellowPaint, deck, false);
  const roof = deck === 3;
  // Bays along both long walls.
  for (const s of [-1, 1]) {
    for (let x = -30; x <= 30.1; x += BAY) flat(white, x - 0.05, s * 16.6, x + 0.05, s * 21.2, y);
    for (let x = -30; x < 29; x += BAY) {
      if (!roof)
        write(
          white,
          `${deck + 6}${String(Math.round((x + 30) / BAY) + (s > 0 ? 25 : 1)).padStart(2, "0")}`,
          0.32,
          [x + BAY / 2, y, s * 17.2],
          [s, 0, 0],
          [0, 0, s],
        );
      wheelStop(kit, mat, deck, x + BAY / 2, s * 21.4);
    }
    // Lines at the bay mouths and the aisle edges.
    for (let x = -30; x < 30; x += 1.5)
      flat(white, x, s * 16.55 - 0.05, x + 0.9, s * 16.55 + 0.05, y);
    flat(white, -30, s * 4.8 - 0.06, 30, s * 4.8 + 0.06, y);
    for (let x = -24; x <= 24; x += 16) arrow(white, x, s * 2.4, y, s);
  }
  for (let x = -29; x < 29; x += 3) flat(yellow, x, -0.05, x + 1.5, 0.05, y + 0.001);
  for (let i = 0; i < 8; i++) {
    for (const z of [-6, 6, -20, 20]) if (!roof) hatch(yellow, -28 + 8 * i, z, y + 0.001);
  }
  // Expansion joints and drains.
  const joint = kit.get(mat.rubber, deck, false);
  for (const x of [-16.2, 0.2, 16.2]) {
    if (Math.abs(x) >= 14 || deck === 0)
      flat(joint, x, -21.6, x + 0.035, 21.6, floorY(deck) + LIFT * 0.25);
    else
      for (const s of [-1, 1])
        flat(joint, x, s * 7.6, x + 0.035, -s * 7.6, floorY(deck) + LIFT * 0.25);
  }
  for (const x of [-22.4, 22.4]) slot(kit, mat, deck, x, 0, 9, false);
  for (const s of [-1, 1])
    for (let x = -24; x <= 24; x += 24) slot(kit, mat, deck, x, s * 5.4, 4, true);
}

/** A kerb-like stop, 9 cm high, with yellow ends. */
function wheelStop(kit: Kit, mat: GarageMaterials, deck: number, x: number, z: number): void {
  const y = floorY(deck);
  const profile: [number, number][] = [
    [-0.14, 0],
    [0.14, 0],
    [0.08, 0.09],
    [-0.08, 0.09],
  ];
  kit.get(mat.rubber, deck).prism(profile, [x, y, z], [0, 0, 1], UP, 0.6);
  for (const s of [-1, 1]) {
    kit.get(mat.yellowPaint, deck).prism(profile, [x + s * 0.72, y, z], [0, 0, 1], UP, 0.12);
  }
}

/** Zebra, "SLOW", the height bar at the ramp foot and the big deck number past its head. */
function rampMarks(kit: Kit, mat: GarageMaterials, deck: number): void {
  const side = rampSide(deck);
  const z = side * 12;
  const y = floorY(deck) + LIFT;
  const white = kit.get(mat.whitePaint, deck, false);
  const yellow = kit.get(mat.yellowPaint, deck, false);
  for (let k = -3.5; k <= 3.5; k += 1) {
    flat(white, -side * 16.6, z + k - 0.25, -side * 14.5, z + k + 0.25, y);
  }
  slot(kit, mat, deck, -side * 14.25, z, 8, false);
  floorText(yellow, "SLOW", 1.3, -side * 19.4, y + 0.001, z, side);
  flat(white, -side * 17.45 - 0.15, z - 3.8, -side * 17.45 + 0.15, z + 3.8, y);

  // Height bar: striped steel on two rods, its sign facing the approach.
  const top = floorY(deck) + CLEAR;
  const at = -side * 14.5;
  const h = floorY(deck) + 2.62;
  const steel = kit.get(mat.darkSteel, deck);
  const bar = kit.get(mat.yellowPaint, deck);
  block(bar, [at - 0.05, h, z - 3.7], [at + 0.05, h + 0.16, z + 3.7], 0.015);
  for (const s of [-3.4, 3.4])
    block(steel, [at - 0.015, h + 0.16, z + s - 0.015], [at + 0.015, top, z + s + 0.015]);
  const face = at - side * 0.052;
  const black = kit.get(mat.rubber, deck, false);
  for (let s = -3.6; s < 3.5; s += 0.5) {
    if (Math.abs(s + 0.1) < 0.9) continue;
    black.face(
      [
        [face, h + 0.005, z + s],
        [face, h + 0.005, z + s + 0.2],
        [face, h + 0.155, z + s + 0.35],
        [face, h + 0.155, z + s + 0.15],
      ],
      [-side, 0, 0],
    );
  }
  block(steel, [at - 0.04, h + 0.16, z - 0.75], [at + 0.04, h + 0.46, z + 0.75], 0.01);
  write(
    kit.get(mat.whitePaint, deck, false),
    "2.6 M",
    0.2,
    [at - side * 0.045, h + 0.31, z],
    [0, 0, side],
    UP,
  );
}

/** The deck's number, about 3 m tall, where a car leaves the ramp from below. */
function deckNumber(kit: Kit, mat: GarageMaterials, deck: number): void {
  const side = deck === 0 ? 1 : rampSide(deck - 1);
  const x = deck === 0 ? -23 : side * 20;
  const z = deck === 0 ? 11 : side * 11.5;
  const y = floorY(deck) + LIFT;
  floorText(kit.get(mat.whitePaint, deck, false), String(deck + 6), 3, x, y, z, side);
  const band = kit.get(mat.bands[deck] ?? mat.bands[0], deck, false);
  for (const s of [-1, 1]) flat(band, x - 2, z + s * 1.5 - 0.12, x + 2, z + s * 1.5 + 0.12, y);
}

/** A convex traffic mirror on a pillar face, looking along X: deep dome, thin rim, a hood. */
function mirror(
  kit: Kit,
  mat: GarageMaterials,
  deck: number,
  x: number,
  z: number,
  dir: number,
): void {
  const y = floorY(deck) + 2.32;
  const turned = (list: readonly (readonly [number, number])[]) =>
    dir > 0 ? list : list.map(([a, r]) => [-a, r] as const).toReversed();
  const dome = [
    [0.012, 0],
    [0.012, 0.26],
    [0.05, 0.235],
    [0.085, 0.18],
    [0.11, 0.095],
    [0.118, 0],
  ] as const;
  const rim = [
    [0, 0],
    [0, 0.29],
    [0.022, 0.29],
    [0.022, 0],
  ] as const;
  kit.round(mat.mirror, deck).lathe(turned(dome), 20, [x, y, z], "x");
  kit.round(mat.darkSteel, deck).lathe(turned(rim), 20, [x, y, z], "x");
  const hood = kit.get(mat.yellowPaint, deck);
  block(hood, [x, y + 0.29, z - 0.2], [x + dir * 0.11, y + 0.32, z + 0.2]);
}

function payStation(kit: Kit, mat: GarageMaterials): void {
  const body = kit.get(mat.darkSteel, 0);
  const x = -31.7;
  block(body, [x, 0, -0.55], [x + 0.11, 1.85, 0.55], 0.015);
  block(kit.get(mat.yellowPaint, 0), [x, 1.85, -0.6], [x + 0.12, 2.15, 0.6], 0.015);
  write(kit.get(mat.rubber, 0, false), "PAY", 0.18, [x + 0.122, 2, 0], [0, 0, -1], UP);
  quad(kit.get(mat.screen, 0, false), [x + 0.112, 1.25, 0.3], [0, 0, -0.6], [0, 0.36, 0]);
  const metal = kit.get(mat.galvanised, 0, false);
  for (let i = 0; i < 12; i++) {
    const [r, c] = [Math.floor(i / 3), i % 3];
    block(
      metal,
      [x + 0.11, 0.86 + r * 0.075, 0.02 + c * 0.075],
      [x + 0.118, 0.915 + r * 0.075, 0.075 + c * 0.075],
    );
  }
  block(metal, [x + 0.11, 0.98, -0.32], [x + 0.119, 1.0, -0.1]);
  block(metal, [x + 0.11, 0.6, -0.3], [x + 0.119, 0.74, 0.3]);
}

/** Roof only: round drains and a tube rail on top of the perimeter wall. */
function roofKit(kit: Kit, mat: GarageMaterials): void {
  const y = floorY(3);
  const frame = kit.get(mat.darkSteel, 3, false);
  const bars = kit.get(mat.galvanised, 3, false);
  for (const x of [-20, 0, 20]) {
    for (const z of [-9, 3]) {
      frame.lathe(
        [
          [0, 0],
          [0.003, 0.26],
          [0.004, 0],
        ],
        16,
        [x, y, z],
        "y",
      );
      for (let k = -0.15; k <= 0.16; k += 0.06) {
        const w = Math.sqrt(0.22 * 0.22 - k * k);
        flat(bars, x - w, z + k - 0.01, x + w, z + k + 0.01, y + 0.006);
      }
    }
  }
  const rail = kit.get(mat.galvanised, 3);
  const tube = kit.round(mat.galvanised, 3);
  const [x, z] = [31.85, 21.85];
  tube.pipe(
    [
      [-x, y + 1.42, -z],
      [x, y + 1.42, -z],
      [x, y + 1.42, z],
      [-x, y + 1.42, z],
      [-x, y + 1.42, -z],
    ],
    0.03,
    8,
  );
  const post = (px: number, pz: number): void => {
    block(rail, [px - 0.022, y + 1.09, pz - 0.022], [px + 0.022, y + 1.41, pz + 0.022]);
  };
  for (let px = -x; px <= x; px += x / 16) for (const s of [-1, 1]) post(px, s * z);
  for (let pz = -z + 2; pz < z - 1; pz += 2) for (const s of [-1, 1]) post(s * x, pz);
}

export function drawFloor(kit: Kit, mat: GarageMaterials): void {
  for (let deck = 0; deck < 4; deck++) {
    paint(kit, mat, deck);
    deckNumber(kit, mat, deck);
    if (deck === 3) continue;
    rampMarks(kit, mat, deck);
    const z = rampSide(deck);
    for (const x of [-12, 12]) {
      for (const pz of [6, 20])
        mirror(kit, mat, deck, x + Math.sign(x) * 0.35, z * pz, Math.sign(x));
    }
  }
  payStation(kit, mat);
  roofKit(kit, mat);
}
