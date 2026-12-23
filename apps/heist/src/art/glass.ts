import { ParticleKind } from "@vektor/engine";
import { CueKind, FIRST_PANE, Kind, Match, PANE_COUNT } from "@vektor/heist-wasm";
import {
  Cue,
  CUE_STRIDE,
  type GameFrame,
  Mesher,
  type Sim,
  Solid,
  SOLID_STRIDE,
  type V3,
} from "@vektor/shell";
import { noise, obox } from "./drones";
import { type Kit, NO_ROOM, type Part } from "./kit";

/** Floor of the upper storey. */
const UPPER = 4.1;
/** Panes that can be breaking at once, and the most pieces of one. */
export const POOL = 4;
export const SHARDS = 70;
const THICK = 0.008;
const LIE = 8;
const SHRINK = 1;
const GRAVITY = 9.81;

const X: V3 = [1, 0, 0];
const Y: V3 = [0, 1, 0];
const Z: V3 = [0, 0, 1];

/** A flat pane as a unit box: x the thickness, y up, z along. */
function sheet(): Mesher {
  const m = new Mesher();
  obox(m, [0, 0, 0], [0.5, 0.5, 0.5]);
  return m;
}

/** The polished, green edges of that box. */
function paneEdges(): Mesher {
  const m = new Mesher();
  for (const s of [-1, 1]) {
    obox(m, [0, s * 0.498, 0], [0.53, 0.0022, 0.5]);
    obox(m, [0, 0, s * 0.4975], [0.53, 0.4956, 0.0027]);
  }
  return m;
}

/** A hood: four walls and a top of 8 mm glass, open below. */
function hood(): Mesher {
  const m = new Mesher();
  for (const s of [-1, 1]) {
    obox(m, [s * 0.496, -0.004, 0], [0.004, 0.496, 0.5]);
    obox(m, [0, -0.004, s * 0.496], [0.492, 0.496, 0.004]);
  }
  obox(m, [0, 0.496, 0], [0.5, 0.004, 0.5]);
  return m;
}

function hoodEdges(): Mesher {
  const m = new Mesher();
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) obox(m, [a * 0.497, 0, b * 0.497], [0.0042, 0.5, 0.0042]);
    for (const y of [-0.497, 0.497]) {
      obox(m, [a * 0.497, y, 0], [0.0042, 0.0042, 0.493]);
      obox(m, [0, y, a * 0.497], [0.493, 0.0042, 0.0042]);
    }
  }
  return m;
}

/** What stays in the frame of a flat pane: jagged teeth all round, in the unit box's space. */
function paneRest(): Mesher {
  const m = new Mesher();
  let n = 0;
  const rand = () => noise(++n * 1.37);
  // Along each side: t runs 0..1, d goes inwards.
  const sides = [
    (t: number, d: number): [number, number] => [t - 0.5, -0.5 + d * 0.8],
    (t: number, d: number): [number, number] => [t - 0.5, 0.5 - d * 0.8],
    (t: number, d: number): [number, number] => [-0.5 + d, t - 0.5],
    (t: number, d: number): [number, number] => [0.5 - d, t - 0.5],
  ];
  for (const side of sides) {
    let t = 0;
    while (t < 0.999) {
      const next = Math.min(1, t + 0.045 + rand() * 0.13);
      const long = rand() > 0.82 ? 0.2 : 0.075;
      const tip = t + (next - t) * (rand() * 1.4 - 0.2);
      const end = side(Math.min(1, Math.max(0, tip)), 0.012 + rand() * long);
      m.prism([side(t, 0), side(next, 0), end], [0, 0, 0], Z, Y, 0.1);
      t = next;
    }
  }
  return m;
}

/** Stubs of a hood's walls, standing up from the plinth. */
function hoodRest(): Mesher {
  const m = new Mesher();
  let n = 500;
  const rand = () => noise(++n * 1.71);
  const walls: [V3, V3][] = [
    [[0, 0, -0.496], X],
    [[0, 0, 0.496], X],
    [[-0.496, 0, 0], Z],
    [[0.496, 0, 0], Z],
  ];
  for (const [at, u] of walls) {
    let t = -0.5;
    while (t < 0.499) {
      const next = Math.min(0.5, t + 0.05 + rand() * 0.13);
      const high = rand() > 0.85 ? 0.38 : 0.11;
      const tip = Math.min(0.5, Math.max(-0.5, t + (next - t) * (rand() * 1.4 - 0.2)));
      const end = [tip, -0.485 + rand() * high] as const;
      m.prism([[t, -0.5], [next, -0.5], end], at, u, Y, 0.004);
      t = next;
    }
  }
  return m;
}

/** One piece: a triangle (0,0) (1,0) (0,1) around its middle, one unit thick. */
function piece(): Mesher {
  const m = new Mesher();
  m.prism(
    [
      [-1 / 3, -1 / 3],
      [2 / 3, -1 / 3],
      [-1 / 3, 2 / 3],
    ],
    [0, 0, 0],
    X,
    Y,
    0.5,
  );
  return m;
}

/** Column-major: a scaling by `s` and a move to `c`. */
function place(
  out: Float32Array,
  o: number,
  c: Float32Array,
  at: number,
  sx: number,
  sy: number,
  sz: number,
): void {
  out.fill(0, o, o + 16);
  out[o] = sx;
  out[o + 5] = sy;
  out[o + 10] = sz;
  out[o + 12] = c[at]!;
  out[o + 13] = c[at + 1]!;
  out[o + 14] = c[at + 2]!;
  out[o + 15] = 1;
}

const set3 = (out: number[], x: number, y: number, z: number): number[] => {
  out[0] = x;
  out[1] = y;
  out[2] = z;
  return out;
};

export function createGlass(kit: Kit, sim: Sim): Part {
  const { engine } = kit;
  const { solids } = sim;
  const glass = engine.addMaterial({
    baseColor: [0.55, 0.75, 0.72],
    roughness: 0.03,
    opacity: 0.055,
  });
  const edge = engine.addMaterial({
    baseColor: [0.1, 0.5, 0.34],
    roughness: 0.08,
    opacity: 0.7,
    emissive: [0.003, 0.02, 0.013],
  });
  const broken = engine.addMaterial({
    baseColor: [0.5, 0.82, 0.74],
    roughness: 0.04,
    opacity: 0.16,
    emissive: [0.004, 0.012, 0.01],
  });

  // Every pane's box, and the glass that never breaks.
  const count = Math.max(0, Math.min(PANE_COUNT, sim.solidCount - FIRST_PANE));
  const centre = new Float32Array(PANE_COUNT * 3);
  const half = new Float32Array(PANE_COUNT * 3);
  const cased = new Uint8Array(PANE_COUNT);
  for (let n = 0; n < count; n++) {
    const s = (FIRST_PANE + n) * SOLID_STRIDE;
    for (let k = 0; k < 3; k++) {
      centre[n * 3 + k] = solids[s + Solid.center + k]!;
      half[n * 3 + k] = solids[s + Solid.half + k]!;
    }
    cased[n] = solids[s + Solid.kind] === Kind.case ? 1 : 0;
  }
  for (let i = FIRST_PANE + PANE_COUNT; i < sim.solidCount; i++) {
    const s = i * SOLID_STRIDE;
    if (solids[s + Solid.kind] !== Kind.glass) continue;
    const at: V3 = [solids[s]!, solids[s + 1]!, solids[s + 2]!];
    const h: V3 = [solids[s + 3]!, solids[s + 4]!, solids[s + 5]!];
    obox(kit.mesh(glass, NO_ROOM, false), at, h);
    // Its edges: along the longest side, top and bottom of a wall or the two sides of a roof.
    const flat = h[1] < h[2];
    const rim = kit.mesh(edge, NO_ROOM, false);
    for (const k of [-1, 1]) {
      if (flat && h[1] < 0.2 && h[2] > 0.2) {
        obox(rim, [at[0] + k * h[0], at[1], at[2]], [0.012, h[1] + 0.002, h[2]]);
        obox(rim, [at[0], at[1], at[2] + k * h[2]], [h[0], h[1] + 0.002, 0.012]);
      } else {
        obox(rim, [at[0], at[1] + k * h[1], at[2]], [h[0] + 0.002, 0.008, h[2] + 0.002]);
      }
    }
  }

  const group = (mesher: Mesher, material: typeof glass, n: number) => {
    const data = new Float32Array(n * 16);
    const transforms = engine.createTransforms(n);
    const batch = engine.addBatch({
      mesh: engine.addMesh(mesher.build(30)),
      material,
      transforms,
      instances: Uint32Array.from({ length: n }, (_, i) => i),
      castsShadow: false,
    });
    return { data, transforms, batch };
  };
  const panes = group(sheet(), glass, PANE_COUNT);
  const edges = group(paneEdges(), edge, PANE_COUNT);
  const hoods = group(hood(), glass, PANE_COUNT);
  const rims = group(hoodEdges(), edge, PANE_COUNT);
  const rest = group(paneRest(), broken, PANE_COUNT);
  const stubs = group(hoodRest(), broken, PANE_COUNT);
  const shards = group(piece(), broken, POOL * SHARDS);
  // Every sixth piece catches the light: the same matrices, a brighter glass.
  const glints = engine.addBatch({
    mesh: engine.addMesh(piece().build(30)),
    material: engine.addMaterial({
      baseColor: [0.75, 0.95, 0.9],
      roughness: 0.02,
      opacity: 0.45,
      emissive: [0.03, 0.08, 0.07],
    }),
    transforms: shards.transforms,
    instances: Uint32Array.from({ length: Math.ceil((POOL * SHARDS) / 6) }, (_, i) => i * 6),
    castsShadow: false,
  });
  shards.batch.visible = glints.visible = false;
  const standing = [panes, edges, hoods, rims, rest, stubs];

  const isBroken = (n: number): boolean =>
    ((sim.words[Match.panes + (n >> 5)]! >>> (n & 31)) & 1) === 1;

  const was = new Uint8Array(PANE_COUNT).fill(2);
  const refresh = (n: number, gone: boolean): void => {
    const o = n * 16;
    const c = n * 3;
    const [hx, hy, hz] = [half[c]!, half[c + 1]!, half[c + 2]!];
    for (const g of standing) g.data.fill(0, o, o + 16);
    if (n >= count) return;
    const whole = gone ? [] : cased[n] ? [hoods, rims] : [panes, edges];
    for (const g of whole) place(g.data, o, centre, c, hx * 2, hy * 2, hz * 2);
    if (gone) place((cased[n] ? stubs : rest).data, o, centre, c, hx * 2, hy * 2, hz * 2);
  };

  // The pieces in flight.
  const room = POOL * SHARDS;
  const pos = new Float32Array(room * 3);
  const vel = new Float32Array(room * 3);
  const axis = new Float32Array(room * 3);
  const spin = new Float32Array(room);
  const angle = new Float32Array(room);
  /** The two edges from the first corner, as they were cut. */
  const sides = new Float32Array(room * 6);
  /** Length of the first, the second along it and across it. */
  const shape = new Float32Array(room * 3);
  const floor = new Float32Array(room);
  /** 0 falling, 1 after the bounce, 2 lying. */
  const state = new Uint8Array(room);
  const born = new Float64Array(POOL).fill(-1);
  const used = new Uint8Array(POOL);
  /** Which way the last glass cue of each pane flew. */
  const flew = new Float32Array(PANE_COUNT * 3);
  let seed = 0;
  const rand = (): number => noise(++seed * 0.7193);

  const corner = new Float32Array(3 * 3);
  /** Adds a piece cut from the triangle in `corner`. */
  const add = (slot: number, n: number, time: number): void => {
    if (used[slot]! >= SHARDS) return;
    const i = slot * SHARDS + used[slot]!++;
    const c = n * 3;
    // Glass crumbles as it goes: most pieces are smaller than their cut.
    const size = 0.45 + rand() * 0.55;
    for (let k = 0; k < 3; k++) {
      pos[i * 3 + k] = (corner[k]! + corner[3 + k]! + corner[6 + k]!) / 3;
      sides[i * 6 + k] = (corner[3 + k]! - corner[k]!) * size;
      sides[i * 6 + 3 + k] = (corner[6 + k]! - corner[k]!) * size;
    }
    const [ux, uy, uz] = [sides[i * 6]!, sides[i * 6 + 1]!, sides[i * 6 + 2]!];
    const [vx, vy, vz] = [sides[i * 6 + 3]!, sides[i * 6 + 4]!, sides[i * 6 + 5]!];
    const long = Math.hypot(ux, uy, uz) || 1;
    const along = (ux * vx + uy * vy + uz * vz) / long;
    shape[i * 3] = long;
    shape[i * 3 + 1] = along;
    shape[i * 3 + 2] = Math.sqrt(Math.max(0, vx * vx + vy * vy + vz * vz - along * along));

    let dx = flew[c]!;
    let dy = flew[c + 1]!;
    let dz = flew[c + 2]!;
    let ox = 0;
    let oz = 0;
    if (cased[n]) {
      ox = pos[i * 3]! - centre[c]!;
      oz = pos[i * 3 + 2]! - centre[c + 2]!;
      const far = Math.hypot(ox, oz) || 1;
      [ox, oz] = [(ox / far) * 0.9, (oz / far) * 0.9];
    } else if (!dx && !dy && !dz) {
      // Out of the pane, to the side that was drawn for all of it.
      dx = born[slot]! % 0.2 < 0.1 ? 0.6 : -0.6;
    }
    const push = 0.6 + rand() * 1.8;
    vel[i * 3] = dx * push + ox + (rand() - 0.5) * 0.8;
    vel[i * 3 + 1] = dy * push + rand() * 1.1 - 0.2;
    vel[i * 3 + 2] = dz * push + oz + (rand() - 0.5) * 0.8;
    const [a, b, d] = [rand() - 0.5, rand() - 0.5, rand() - 0.5];
    const l = Math.hypot(a, b, d) || 1;
    axis[i * 3] = a / l;
    axis[i * 3 + 1] = b / l;
    axis[i * 3 + 2] = d / l;
    spin[i] = 3 + rand() * 9;
    angle[i] = 0;
    state[i] = 0;
    floor[i] = centre[c + 1]! - half[c + 1]! < UPPER - 0.1 ? 0 : UPPER;
    born[slot] = time;
  };

  /** Cuts one rectangle into jittered triangles: from `at`, `a` across and `b` up. */
  const cut = (
    slot: number,
    n: number,
    time: number,
    at: readonly number[],
    a: readonly number[],
    b: readonly number[],
    nx: number,
    ny: number,
    face: number,
  ): void => {
    const set = (to: number, i: number, j: number): void => {
      const h = n * 131 + face * 37 + i * 11 + j * 5.3;
      const u = (i + (i > 0 && i < nx ? (noise(h) - 0.5) * 0.75 : 0)) / nx;
      const v = (j + (j > 0 && j < ny ? (noise(h + 0.41) - 0.5) * 0.75 : 0)) / ny;
      for (let k = 0; k < 3; k++) corner[to * 3 + k] = at[k]! + a[k]! * u + b[k]! * v;
    };
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const other = noise(n + face * 17 + i * 3.7 + j * 9.1) > 0.5;
        set(0, i, j);
        set(1, i + 1, j);
        set(2, other ? i + 1 : i, j + 1);
        add(slot, n, time);
        if (other) set(0, i, j);
        else set(0, i + 1, j);
        set(1, i + 1, j + 1);
        set(2, i, j + 1);
        add(slot, n, time);
      }
  };

  // Scratch for `cut`, so that breaking does not allocate.
  const at = [0, 0, 0];
  const across = [0, 0, 0];
  const up = [0, 0, 0];

  const shatter = (slot: number, n: number, time: number): void => {
    used[slot] = 0;
    born[slot] = time;
    const c = n * 3;
    const [x, y, z] = [centre[c]!, centre[c + 1]!, centre[c + 2]!];
    const [hx, hy, hz] = [half[c]!, half[c + 1]!, half[c + 2]!];
    if (cased[n]) {
      for (let face = 0; face < 4; face++) {
        const front = face < 2;
        const s = face % 2 ? 1 : -1;
        set3(at, front ? x - hx : x + s * hx, y - hy, front ? z + s * hz : z - hz);
        set3(across, front ? hx * 2 : 0, 0, front ? 0 : hz * 2);
        cut(slot, n, time, at, across, set3(up, 0, hy * 2, 0), 2, 3, face);
      }
      set3(at, x - hx, y + hy, z - hz);
      cut(slot, n, time, at, set3(across, hx * 2, 0, 0), set3(up, 0, 0, hz * 2), 2, 3, 4);
    } else {
      set3(at, x, y - hy, z - hz);
      cut(slot, n, time, at, set3(across, 0, 0, hz * 2), set3(up, 0, hy * 2, 0), 5, 7, 0);
    }
    // Glitter.
    for (let k = 0; k < 16; k++) {
      const a = rand() * 2 - 1;
      const b = rand() * 2 - 1;
      engine.effects.emit(
        k % 4 ? ParticleKind.splash : ParticleKind.spark,
        x + (cased[n] ? (rand() * 2 - 1) * hx : 0),
        y + b * hy,
        z + a * hz,
        flew[c]! * 1.5 + rand() - 0.5,
        0.6,
        flew[c + 2]! * 1.5 + rand() - 0.5,
        1,
      );
    }
  };

  /** Writes the piece `i` with its edges `u` and `v` scaled by `k`. */
  const write = (
    i: number,
    ux: number,
    uy: number,
    uz: number,
    vx: number,
    vy: number,
    vz: number,
    k: number,
  ): void => {
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const t = (THICK * k) / (Math.hypot(nx, ny, nz) || 1);
    [nx, ny, nz] = [nx * t, ny * t, nz * t];
    const d = shards.data;
    const o = i * 16;
    d[o] = ux * k;
    d[o + 1] = uy * k;
    d[o + 2] = uz * k;
    d[o + 4] = vx * k;
    d[o + 5] = vy * k;
    d[o + 6] = vz * k;
    d[o + 8] = nx;
    d[o + 9] = ny;
    d[o + 10] = nz;
    d[o + 12] = pos[i * 3]!;
    d[o + 13] = pos[i * 3 + 1]!;
    d[o + 14] = pos[i * 3 + 2]!;
    d[o + 15] = 1;
  };

  const turned = new Float32Array(6);
  /** Edges of piece `i` turned by its angle around its axis, into `turned`. */
  const turn = (i: number): void => {
    const [x, y, z] = [axis[i * 3]!, axis[i * 3 + 1]!, axis[i * 3 + 2]!];
    const c = Math.cos(angle[i]!);
    const s = Math.sin(angle[i]!);
    for (let e = 0; e < 6; e += 3) {
      const [a, b, d] = [sides[i * 6 + e]!, sides[i * 6 + e + 1]!, sides[i * 6 + e + 2]!];
      const k = (x * a + y * b + z * d) * (1 - c);
      turned[e] = a * c + (y * d - z * b) * s + x * k;
      turned[e + 1] = b * c + (z * a - x * d) * s + y * k;
      turned[e + 2] = d * c + (x * b - y * a) * s + z * k;
    }
  };

  const step = (i: number, n: number, dt: number): void => {
    if (state[i] === 2) return;
    const o = i * 3;
    vel[o + 1] = vel[o + 1]! - GRAVITY * dt;
    for (let k = 0; k < 3; k++) pos[o + k] = pos[o + k]! + vel[o + k]! * dt;
    angle[i] = angle[i]! + spin[i]! * dt;
    // A hood's pieces may stay on its plinth.
    const c = n * 3;
    const above =
      cased[n] &&
      Math.abs(pos[o]! - centre[c]!) < half[c]! + 0.05 &&
      Math.abs(pos[o + 2]! - centre[c + 2]!) < half[c + 2]! + 0.05;
    const ground = (above ? centre[c + 1]! - half[c + 1]! : floor[i]!) + THICK / 2 + 0.001;
    if (pos[o + 1]! > ground || vel[o + 1]! > 0) return;
    pos[o + 1] = ground + (i % 7) * 0.0006;
    if (state[i] === 0 && vel[o + 1]! < -1) {
      state[i] = 1;
      vel[o] = vel[o]! * 0.45;
      vel[o + 1] = -vel[o + 1]! * 0.18;
      vel[o + 2] = vel[o + 2]! * 0.45;
      spin[i] = spin[i]! * 0.55;
      return;
    }
    // Flat on the floor, turned as it came down.
    state[i] = 2;
    turn(i);
    const h = Math.atan2(turned[2]!, turned[0]!);
    const [co, si] = [Math.cos(h), Math.sin(h)];
    const [long, along, across2] = [shape[o]!, shape[o + 1]!, shape[o + 2]!];
    sides[i * 6] = co * long;
    sides[i * 6 + 1] = 0;
    sides[i * 6 + 2] = si * long;
    sides[i * 6 + 3] = co * along + si * across2;
    sides[i * 6 + 4] = 0;
    sides[i * 6 + 5] = si * along - co * across2;
    angle[i] = 0;
  };

  const pane = new Int8Array(POOL);
  const { cues } = sim;
  let first = true;

  return {
    update({ dt, time, cues: heard }: GameFrame): void {
      for (let i = 0; i < heard; i++) {
        const o = i * CUE_STRIDE;
        const n = cues[o + Cue.seat]!;
        if (cues[o + Cue.kind] !== CueKind.glass || n >= count) continue;
        for (let k = 0; k < 3; k++) flew[n * 3 + k] = cues[o + Cue.dir + k]!;
      }
      let changed = false;
      for (let n = 0; n < PANE_COUNT; n++) {
        const gone = n < count && isBroken(n);
        if (was[n] === Number(gone)) continue;
        was[n] = Number(gone);
        refresh(n, gone);
        changed = true;
        if (!gone || first) continue;
        let slot = 0;
        for (let s = 1; s < POOL; s++) if (born[s]! < born[slot]!) slot = s;
        pane[slot] = n;
        shards.data.fill(0, slot * SHARDS * 16, (slot + 1) * SHARDS * 16);
        shatter(slot, n, time);
      }
      first = false;
      if (changed)
        for (const g of standing) {
          g.transforms.write(g.data);
        }

      let flying = false;
      for (let slot = 0; slot < POOL; slot++) {
        if (born[slot]! < 0) continue;
        const age = time - born[slot]!;
        const k = 1 - Math.max(0, age - LIE) / SHRINK;
        if (k <= 0) {
          born[slot] = -1;
          shards.data.fill(0, slot * SHARDS * 16, (slot + 1) * SHARDS * 16);
          shards.transforms.write(shards.data);
          continue;
        }
        flying = true;
        for (let j = 0; j < used[slot]!; j++) {
          const i = slot * SHARDS + j;
          step(i, pane[slot]!, Math.min(dt, 1 / 30));
          turn(i);
          write(i, turned[0]!, turned[1]!, turned[2]!, turned[3]!, turned[4]!, turned[5]!, k);
        }
      }
      shards.batch.visible = glints.visible = flying;
      if (flying) shards.transforms.write(shards.data);
    },
  };
}
