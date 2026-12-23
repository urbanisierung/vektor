/** The car park itself: the collider boxes as concrete, and the ceiling structure. */
import type { Engine, MaterialId } from "@vektor/engine";
import { BoxKind, type Sim } from "@vektor/sim-wasm";
import { drawFloor } from "./garage-floor";
import {
  block,
  CLEAR,
  floorY,
  HALF_X,
  HALF_Z,
  Kit,
  type LevelBox,
  levelBoxes,
  LIFT,
  onBox,
  quad,
  random,
  rampSide,
  write,
} from "./garage-kit";
import { drawServices } from "./garage-services";
import type { Materials } from "./materials";
import type { V3 } from "./mesh";
import { identityBatch } from "./static";

/** Materials only the garage needs. */
export interface Extras {
  mirror: MaterialId;
  screen: MaterialId;
}
export type GarageMaterials = Materials & Extras;

export const BEAM = 0.34;
const RIB = 0.16;

export function garageKit(boxes: readonly LevelBox[], mat: GarageMaterials): Kit {
  const kit = new Kit();
  for (const b of boxes) {
    if (b.kind === BoxKind.slab) slab(kit, mat, b);
    else if (b.kind === BoxKind.ramp) ramp(kit, mat, b);
    else if (b.kind === BoxKind.pillar) pillar(kit, mat, b);
    else parapet(kit, mat, b);
  }
  for (let deck = 0; deck < 3; deck++) ceiling(kit, mat, deck);
  facade(kit, mat);
  drawServices(kit, mat);
  drawFloor(kit, mat);
  return kit;
}

export function buildGarage(engine: Engine, sim: Sim, materials: Materials): void {
  const extras: Extras = {
    mirror: engine.addMaterial({ baseColor: [0.7, 0.74, 0.78], roughness: 0.04, metallic: 1 }),
    screen: engine.addMaterial({ baseColor: [0.02, 0.05, 0.06], emissive: [0.15, 0.9, 1.1] }),
  };
  const kit = garageKit(levelBoxes(sim.boxes, sim.boxCount), { ...materials, ...extras });
  identityBatch(engine, kit.meshes());
}

/** All faces of a box, the top apart from the rest. */
function shell(kit: Kit, deck: number, b: LevelBox, top: MaterialId, rest: MaterialId): void {
  const p = (x: number, y: number, z: number): V3 => onBox(b, x, y, z);
  const up: V3 = [-Math.sin(b.angle), Math.cos(b.angle), 0];
  const along: V3 = [Math.cos(b.angle), Math.sin(b.angle), 0];
  const face = (m: MaterialId, points: V3[], out: V3): void => kit.get(m, deck).face(points, out);
  face(top, [p(-1, 1, -1), p(1, 1, -1), p(1, 1, 1), p(-1, 1, 1)], up);
  face(rest, [p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1)], [-up[0], -up[1], 0]);
  for (const s of [-1, 1]) {
    face(
      rest,
      [p(s, -1, -1), p(s, 1, -1), p(s, 1, 1), p(s, -1, 1)],
      [along[0] * s, along[1] * s, 0],
    );
    face(rest, [p(-1, -1, s), p(1, -1, s), p(1, 1, s), p(-1, 1, s)], [0, 0, s]);
  }
}

function slab(kit: Kit, mat: GarageMaterials, b: LevelBox): void {
  shell(kit, b.deck, b, b.deck === 3 ? mat.asphalt : mat.floor, mat.concrete);
}

function ramp(kit: Kit, mat: GarageMaterials, b: LevelBox): void {
  shell(kit, b.deck, b, mat.floor, mat.concrete);
  const grooves = kit.get(mat.rubber, b.deck, false);
  const lift = 1 + LIFT / b.half[1];
  const n = 48;
  for (let i = 1; i < n; i++) {
    const x = -1 + (2 * i) / n;
    const w = 0.02 / b.half[0];
    grooves.face(
      [
        onBox(b, x - w, lift, -0.94),
        onBox(b, x + w, lift, -0.94),
        onBox(b, x + w, lift, 0.94),
        onBox(b, x - w, lift, 0.94),
      ],
      [0, 1, 0],
    );
  }
  const edge = kit.get(mat.yellowPaint, b.deck, false);
  for (const z of [-0.965, 0.965]) {
    const w = 0.06 / b.half[2];
    edge.face(
      [
        onBox(b, -0.995, lift, z - w),
        onBox(b, 0.995, lift, z - w),
        onBox(b, 0.995, lift, z + w),
        onBox(b, -0.995, lift, z + w),
      ],
      [0, 1, 0],
    );
  }
}

/** Square with cut corners, in the XZ plane. */
function octagon(hx: number, hz: number, cut: number): [number, number][] {
  return [
    [hx - cut, -hz],
    [hx, -hz + cut],
    [hx, hz - cut],
    [hx - cut, hz],
    [-hx + cut, hz],
    [-hx, hz - cut],
    [-hx, -hz + cut],
    [-hx + cut, -hz],
  ];
}

const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

function pillar(kit: Kit, mat: GarageMaterials, b: LevelBox): void {
  const [x, y, z] = b.c;
  const [hx, hy, hz] = b.half;
  const y0 = floorY(b.deck);
  const prism = (m: MaterialId, from: number, to: number, grow: number): void => {
    kit
      .get(m, b.deck)
      .prism(
        octagon(hx + grow, hz + grow, 0.04),
        [x, (from + to) / 2, z],
        [1, 0, 0],
        [0, 0, 1],
        (to - from) / 2,
      );
  };
  prism(mat.concrete, y - hy, y + hy, 0);
  prism(mat.bands[b.deck] ?? mat.bands[0], y0 + 0.9, y0 + 1.5, 0.003);
  prism(mat.whitePaint, y0 + 1.55, y0 + 1.59, 0.003);
  prism(mat.darkSteel, y0, y0 + 0.06, 0.006);

  const column = Math.round((x + 28) / 8);
  const name = `${b.deck + 6}${"ABCDEFGH"[column] ?? "A"}`;
  const letters = kit.get(mat.whitePaint, b.deck, false);
  for (const [nx, nz] of SIDES) {
    const out = (nx ? hx : hz) + 0.006;
    write(letters, name, 0.32, [x + nx * out, y0 + 1.2, z + nz * out], [nz, 0, -nx], [0, 1, 0]);
  }
  // Rubber corner guards with chevrons where cars turn past towards the ramps.
  if (Math.abs(x) > 13) return;
  const sz = Math.sign(z) * (Math.abs(z) > 12 ? -1 : 1);
  for (const sx of [-1, 1]) {
    guard(kit, mat, b.deck, [x + sx * hx, y0, z + sz * hz], sx, sz);
  }
}

/** An L of yellow rubber on the corner at `at`, facing (sx, 0, sz). */
function guard(kit: Kit, mat: Materials, deck: number, at: V3, sx: number, sz: number): void {
  const yellow = kit.get(mat.yellowPaint, deck, false);
  const black = kit.get(mat.rubber, deck, false);
  const [x, y, z] = at;
  const W = 0.14;
  const H = 0.85;
  const faces: [V3, V3, V3][] = [
    // origin at the corner, direction along the face, outward normal
    [
      [x, y, z],
      [-sx, 0, 0],
      [0, 0, sz],
    ],
    [
      [x, y, z],
      [0, 0, -sz],
      [sx, 0, 0],
    ],
  ];
  for (const [o, u, n] of faces) {
    const put = (s: number, h: number, d: number): V3 => [
      o[0] + u[0] * s + n[0] * d,
      o[1] + h,
      o[2] + u[2] * s + n[2] * d,
    ];
    yellow.face(
      [put(-0.014, 0.06, 0.014), put(W, 0.06, 0.014), put(W, H, 0.014), put(-0.014, H, 0.014)],
      n,
    );
    yellow.face([put(W, 0.06, 0.014), put(W, H, 0.014), put(W, H, 0), put(W, 0.06, 0)], u);
    for (let h = 0.08; h < H - 0.2; h += 0.22) {
      black.face(
        [
          put(0, h + 0.11, 0.016),
          put(W, h, 0.016),
          put(W, h + 0.1, 0.016),
          put(0, h + 0.21, 0.016),
        ],
        n,
      );
    }
  }
}

function parapet(kit: Kit, mat: GarageMaterials, b: LevelBox): void {
  const [x, , z] = b.c;
  const [hx, , hz] = b.half;
  const y0 = floorY(b.deck);
  const alongX = hx > hz;
  const inset = 0.015;
  const half = alongX ? hx : hz;
  const thick = alongX ? hz : hx;
  /** s along the wall, t across, both from the centre. */
  const at = (s: number, h: number, t: number): V3 =>
    alongX ? [x + s, y0 + h, z + t] : [x + t, y0 + h, z + s];
  block(kit.get(mat.plaster, b.deck), at(-half, 0, -thick + inset), at(half, 1.0, thick - inset));
  block(kit.get(mat.concrete, b.deck), at(-half, 1.0, -thick), at(half, 1.1, thick), 0.02);
  // Joints, a painted stripe and the marks of many bumpers on the drivers' side.
  const perimeter = Math.abs(x) > 31 || Math.abs(z) > 21;
  const faces = perimeter ? [-Math.sign(alongX ? z : x)] : [-1, 1];
  const rnd = random(Math.round((x + 40) * 97 + (z + 30) * 13 + b.deck * 7) + 3);
  const scuff = kit.get(mat.darkSteel, b.deck, false);
  const stripe = kit.get(mat.bands[b.deck] ?? mat.bands[0], b.deck, false);
  for (const t of faces) {
    const normal: V3 = alongX ? [0, 0, t] : [t, 0, 0];
    const panel = (
      m: typeof scuff,
      s0: number,
      s1: number,
      h0: number,
      h1: number,
      tilt = 0,
    ): void => {
      const out = (thick - inset + (m === stripe ? 0.002 : 0.004)) * t;
      m.face(
        [at(s0, h0, out), at(s1, h0 + tilt, out), at(s1, h1 + tilt, out), at(s0, h1, out)],
        normal,
      );
    };
    panel(stripe, -half, half, 0.78, 0.9);
    for (let s = -half + 4; s < half - 1; s += 4) panel(scuff, s, s + 0.012, 0, 1.0);
    for (let i = 0; i < Math.round(half / 2.5); i++) {
      const s = -half + rnd() * (half * 2 - 1.2);
      const h = 0.34 + rnd() * 0.22;
      const len = 0.15 + rnd() * 0.7;
      const thin = 0.008 + rnd() * 0.02;
      panel(scuff, s, s + len, h, h + thin, (rnd() - 0.5) * 0.08);
    }
  }
}

/** True where the slab above `deck` is open: the ramp goes through. */
function inHole(deck: number, x: number, z: number): boolean {
  return Math.abs(x) < 14 && Math.abs(z - rampSide(deck) * 12) < 4;
}

/** The z ranges of a member along Z at `x` under the slab above `deck`. */
function clearOfHole(deck: number, x: number, z0: number, z1: number): [number, number][] {
  if (Math.abs(x) >= 14) return [[z0, z1]];
  const mid = rampSide(deck) * 12;
  const spans: [number, number][] = [
    [z0, Math.min(z1, mid - 4)],
    [Math.max(z0, mid + 4), z1],
  ];
  return spans.filter(([a, b]) => b - a > 0.3);
}

function ceiling(kit: Kit, mat: GarageMaterials, deck: number): void {
  const top = floorY(deck) + CLEAR;
  const m = kit.get(mat.concrete, deck);
  const end = HALF_Z - 0.01;
  for (let i = 0; i < 8; i++) {
    const x = -28 + 8 * i;
    for (const [a, b] of clearOfHole(deck, x, -end, end)) {
      block(m, [x - 0.15, top - BEAM, a], [x + 0.15, top, b], 0.02);
    }
    for (const z of [-20, -6, 6, 20]) {
      if (inHole(deck, x, z)) continue;
      // Haunch: a wedge under the beam, all of it above head height.
      m.prism(
        [
          [-0.95, 0],
          [0.95, 0],
          [0.4, -0.16],
          [-0.4, -0.16],
        ],
        [x, top - BEAM, z],
        [0, 0, 1],
        [0, 1, 0],
        0.17,
      );
    }
  }
  // Two shallow ribs in every bay, and in the half bays at the ends.
  for (let i = -1; i < 8; i++) {
    for (const off of [2.1, 5.9]) {
      const x = -28 + 8 * i + off;
      if (Math.abs(x) > HALF_X - 0.5) continue;
      for (const [a, b] of clearOfHole(deck, x, -end, end)) {
        block(m, [x - 0.07, top - RIB, a], [x + 0.07, top, b]);
      }
    }
  }
  // Trimmer beams along both sides of the hole.
  const mid = rampSide(deck) * 12;
  for (const z of [mid - 4.15, mid + 4.15])
    block(m, [-14, top - 0.3, z - 0.14], [14, top, z + 0.14]);
}

/** Outside the parapets: a precast band at every slab edge and slim fins between the decks. */
function facade(kit: Kit, mat: GarageMaterials): void {
  for (let deck = 1; deck < 4; deck++) {
    const y = floorY(deck);
    const m = kit.get(mat.concrete, deck);
    const [x, z] = [HALF_X, HALF_Z];
    for (const s of [-1, 1]) {
      block(m, [-x - 0.18, y - 0.5, s * z], [x + 0.18, y + 0.12, s * (z + 0.18)], 0.03);
      block(m, [s * x, y - 0.5, -z], [s * (x + 0.18), y + 0.12, z], 0.03);
    }
  }
  const fin = kit.get(mat.darkSteel, 0);
  const h = floorY(3) - 0.5;
  for (const s of [-1, 1]) {
    for (let x = -28; x <= 28; x += 4) {
      quadFin(fin, [x, 0, s * (HALF_Z + 0.24)], [0.05, h, 0.06]);
    }
    for (let z = -18; z <= 18; z += 4) {
      quadFin(fin, [s * (HALF_X + 0.24), 0, z], [0.06, h, 0.05]);
    }
  }
  // A dark reveal under the roof band keeps the silhouette crisp.
  const glow = kit.get(mat.galvanised, 3, false);
  const y = floorY(3) - 0.38;
  for (const s of [-1, 1]) {
    quad(glow, [s * -32.2, y, s * 22.182], [s * 64.4, 0, 0], [0, 0.03, 0]);
    quad(glow, [s * 32.182, y, s * 22.2], [0, 0, s * -44.4], [0, 0.03, 0]);
  }
}

function quadFin(m: Parameters<typeof block>[0], at: V3, size: V3): void {
  block(
    m,
    [at[0] - size[0], at[1], at[2] - size[2]],
    [at[0] + size[0], at[1] + size[1], at[2] + size[2]],
  );
}
