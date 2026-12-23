/** What a match is played for, in the scene: the escape gates, the king's crown, the cops' lights. */
import {
  addLight,
  type Batch,
  type Engine,
  LIGHT_FLOATS,
  LightKind,
  type MaterialId,
  type Rgb,
  type Transforms,
} from "@vektor/engine";
import {
  EXIT_COUNT,
  Match,
  MAX_CARS,
  Mode,
  PARTS,
  Phase,
  type Sim,
  Tel,
  TELEMETRY_STRIDE,
} from "@vektor/sim-wasm";
import type { GameFrame, Part } from "../frame";
import { block, HALF_X, HALF_Z, LIFT, quad, random, write } from "./garage-kit";
import type { Materials } from "./materials";
import { Mesher, type V3 } from "./mesh";
import { identityBatch } from "./static";

/** Half the clear width and the height of a gate's opening. */
const WIDE = 2.5;
const HIGH = 2.5;
const SLATS = 22;
const SLAT = HIGH / SLATS;
/** How far the shutter travels: its bottom rail stays in sight under the housing. */
const LIFT_MAX = 2.38;
/** Seconds to roll up or down. */
const ROLL = 1.5;
const ZONE = 3.2;
/** Above the middle of the body: as high as the beams at 2.76 m allow. */
const CROWN_HEIGHT = 1.5;
/** Red to blue and back, per second. Under 3 for photosensitive players. */
export const FLASH_HZ = 1.4;
/** Middle of the roof bar in car space: on the roof, behind the driver. */
const BAR_Y = 0.6;
const BAR_Z = 0.45;
const BAR_X = 0.3;
const OFF = 0.001;

const UP: V3 = [0, 1, 0];
const RIGHT: V3 = [1, 0, 0];
const GREEN: Rgb = [0.5, 9, 2.8];
const DARK_RED: Rgb = [0.55, 0.02, 0.01];
const GOLD: Rgb = [9, 5.6, 1.5];
const RED: Rgb = [16, 0.3, 0.2];
const BLUE: Rgb = [0.3, 1.2, 20];

export interface Gate {
  /** Middle of the gate's foot on the perimeter line. */
  x: number;
  z: number;
  /** Turns +Z to face into the hall. */
  yaw: number;
  /** From the perimeter line to the middle of the zone. */
  depth: number;
}

/** A gate on the perimeter wall nearest to each exit. */
export function gatePlaces(exits: Float32Array): Gate[] {
  return Array.from({ length: EXIT_COUNT }, (_, i) => {
    const x = exits[i * 3] ?? 0;
    const z = exits[i * 3 + 2] ?? 0;
    if (HALF_X - Math.abs(x) < HALF_Z - Math.abs(z)) {
      const s = Math.sign(x);
      return { x: s * HALF_X, z, yaw: (-s * Math.PI) / 2, depth: HALF_X - Math.abs(x) };
    }
    const s = Math.sign(z);
    return { x, z: s * HALF_Z, yaw: s > 0 ? Math.PI : 0, depth: HALF_Z - Math.abs(z) };
  });
}

/** Mesh pieces of one gate in gate space: the wall line is z = 0, +z points into the hall. */
type Pieces = Map<MaterialId, Mesher>;
const piece = (pieces: Pieces, material: MaterialId): Mesher => {
  let m = pieces.get(material);
  if (!m) pieces.set(material, (m = new Mesher()));
  return m;
};

/** Slanted yellow stripes over a black ground, facing +z. */
function hazard(
  pieces: Pieces,
  mat: Materials,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z: number,
): void {
  quad(piece(pieces, mat.rubber), [x0, y0, z], [x1 - x0, 0, 0], [0, y1 - y0, 0]);
  const yellow = piece(pieces, mat.yellowPaint);
  const run = x1 - x0;
  for (let y = y0; y + run + 0.1 <= y1 + 1e-6; y += 0.22) {
    yellow.face(
      [
        [x0, y, z + 0.002],
        [x1, y + run, z + 0.002],
        [x1, y + run + 0.1, z + 0.002],
        [x0, y + 0.1, z + 0.002],
      ],
      [0, 0, 1],
    );
  }
}

/** Frame, motor housing, lettering and the night behind the shutter. */
function gateFrame(
  pieces: Pieces,
  mat: Materials,
  night: MaterialId,
  lamps: readonly MaterialId[],
  n: number,
): void {
  const steel = piece(pieces, mat.darkSteel);
  const zinc = piece(pieces, mat.galvanised);
  for (const s of [-1, 1]) {
    block(steel, [s * WIDE, 0, 0.02], [s * (WIDE + 0.24), HIGH, 0.4], 0.015);
    // Guide channel the slats run in.
    block(zinc, [s * (WIDE - 0.07), 0, 0.36], [s * (WIDE + 0.02), HIGH, 0.405], 0.008);
    hazard(pieces, mat, s * (WIDE + 0.06), s * (WIDE + 0.2), 0.04, 1.14, 0.402);
    for (const y of [0.04, 1.4, 2.35]) {
      block(zinc, [s * (WIDE + 0.08), y, 0.4], [s * (WIDE + 0.18), y + 0.05, 0.415], 0.006);
    }
  }
  block(steel, [-WIDE - 0.24, HIGH, 0.02], [WIDE + 0.24, 3.095, 0.4], 0.03);
  block(zinc, [-WIDE - 0.24, HIGH, 0.4], [WIDE + 0.24, HIGH + 0.035, 0.42], 0.006);
  for (let x = -2.4; x <= 2.41; x += 0.4) {
    block(zinc, [x - 0.012, 3.045, 0.4], [x + 0.012, 3.07, 0.41]);
  }
  // Housing of the light bar.
  block(steel, [-1.56, 2.555, 0.4], [1.56, 2.695, 0.422], 0.008);
  write(piece(pieces, mat.whitePaint), `EXIT ${n}`, 0.19, [0, 2.875, 0.402], RIGHT, UP);
  write(piece(pieces, mat.yellowPaint), "2.4 M", 0.11, [1.95, 2.87, 0.402], RIGHT, UP);

  // Behind the shutter: black night in front of the parapet, a few far lamps in it.
  quad(piece(pieces, night), [-WIDE, 0, 0.306], [WIDE * 2, 0, 0], [0, HIGH, 0]);
  const rnd = random(31 + n * 7);
  for (let i = 0; i < 34; i++) {
    const x = (rnd() - 0.5) * (WIDE * 2 - 0.3);
    const y = 0.85 + rnd() * rnd() * 0.9;
    const w = 0.008 + rnd() * 0.014;
    quad(
      piece(pieces, lamps[i % lamps.length]!),
      [x, y, 0.308],
      [w, 0, 0],
      [0, w * (1 + (i % 3)), 0],
    );
  }
}

/** One slat, its lower edge at y = 0: a shallow curve that catches the lamps. */
function slatMesh(): Mesher {
  const m = new Mesher();
  const h = SLAT - 0.01;
  m.prism(
    [
      [0.318, 0],
      [0.34, 0],
      [0.356, h * 0.35],
      [0.356, h * 0.65],
      [0.34, h],
      [0.318, h],
    ],
    [0, 0, 0],
    [0, 0, 1],
    UP,
    WIDE - 0.02,
  );
  return m;
}

/** A car-space matrix for `yaw` and a move, column-major. */
function place(
  out: Float32Array,
  slot: number,
  yaw: number,
  x: number,
  y: number,
  z: number,
): void {
  const o = slot * 16;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  out[o] = c;
  out[o + 2] = -s;
  out[o + 5] = 1;
  out[o + 8] = s;
  out[o + 10] = c;
  out[o + 12] = x;
  out[o + 13] = y;
  out[o + 14] = z;
  out[o + 15] = 1;
}

interface Shutters {
  update(open: Float32Array): void;
}

function shutters(engine: Engine, mat: Materials, gates: readonly Gate[]): Shutters {
  const slats = new Float32Array(EXIT_COUNT * SLATS * 16);
  const rails = new Float32Array(EXIT_COUNT * 16);
  const slatAt = engine.createTransforms(EXIT_COUNT * SLATS);
  const railAt = engine.createTransforms(EXIT_COUNT);
  const add = (mesh: Mesher, material: MaterialId, transforms: Transforms, count: number): void => {
    engine.addBatch({
      mesh: engine.addMesh(mesh.build(35)),
      material,
      transforms,
      instances: Uint32Array.from({ length: count }, (_, i) => i),
      castsShadow: false,
    });
  };
  add(slatMesh(), mat.galvanised, slatAt, EXIT_COUNT * SLATS);
  const rail: Pieces = new Map();
  block(piece(rail, mat.darkSteel), [-WIDE + 0.02, 0, 0.32], [WIDE - 0.02, 0.13, 0.362], 0.008);
  for (let x = -WIDE + 0.1; x < WIDE - 0.3; x += 0.36) {
    piece(rail, mat.yellowPaint).face(
      [
        [x, 0.01, 0.364],
        [x + 0.16, 0.01, 0.364],
        [x + 0.27, 0.12, 0.364],
        [x + 0.11, 0.12, 0.364],
      ],
      [0, 0, 1],
    );
  }
  for (const [material, mesh] of rail) add(mesh, material, railAt, EXIT_COUNT);

  return {
    update(open) {
      for (let g = 0; g < EXIT_COUNT; g++) {
        const { x, z, yaw } = gates[g]!;
        const t = open[g] ?? 0;
        const lift = t * t * (3 - 2 * t) * LIFT_MAX;
        place(rails, g, yaw, x, lift, z);
        for (let i = 0; i < SLATS; i++) {
          const y = i * SLAT + lift;
          const slot = g * SLATS + i;
          // What has gone into the housing is rolled away.
          if (y < HIGH - SLAT / 2) place(slats, slot, yaw, x, y, z);
          else slats.fill(0, slot * 16, slot * 16 + 16);
        }
      }
      slatAt.write(slats);
      railAt.write(rails);
    },
  };
}

interface Signal {
  readonly shut: readonly Batch[];
  readonly open: readonly Batch[];
}

/** The lens over the door. */
const lightBar = (m: Mesher): void => block(m, [-1.5, 2.575, 0.42], [1.5, 2.675, 0.432], 0.004);

/** Everything of the gates: static frame, the two looks of the light bar, the zone on the floor. */
function buildGates(engine: Engine, mat: Materials, gates: readonly Gate[]): Signal[] {
  const make = (material: Parameters<Engine["addMaterial"]>[0]): MaterialId =>
    engine.addMaterial(material);
  const glow = (emissive: Rgb): MaterialId =>
    make({ baseColor: [0.004, 0.004, 0.004], roughness: 1, emissive });
  const night = make({ baseColor: [0.001, 0.0015, 0.003], roughness: 1 });
  const far = [glow([1.4, 0.7, 0.2]), glow([0.5, 0.7, 1]), glow([0.9, 0.5, 0.2])];
  const red = glow([1.5, 0.035, 0.02]);
  const green = glow([0.7, 11, 3.6]);
  const paint = glow([0.06, 1.5, 0.5]);
  const whole: Pieces = new Map();
  const identity = engine.createTransforms(1);
  identity.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  const signal = (material: MaterialId, mesh: Mesher): Batch =>
    engine.addBatch({
      mesh: engine.addMesh(mesh.build(30)),
      material,
      transforms: identity,
      instances: new Uint32Array([0]),
      castsShadow: false,
    });

  const signals = gates.map((gate, g): Signal => {
    const at = { at: [gate.x, 0, gate.z] as V3, yaw: gate.yaw };
    const local: Pieces = new Map();
    gateFrame(local, mat, night, far, g + 1);
    for (const [material, mesh] of local) piece(whole, material).append(mesh, at);
    const world = (draw: (m: Mesher) => void): Mesher => {
      const m = new Mesher();
      draw(m);
      const out = new Mesher();
      out.append(m, at);
      return out;
    };
    const dim = signal(red, world(lightBar));
    const lit = signal(
      green,
      world((m) => {
        lightBar(m);
        for (const s of [-1, 1]) block(m, [s * 2.545, 0.05, 0.4], [s * 2.585, 2.45, 0.418]);
      }),
    );
    const outline = signal(
      paint,
      world((m) => {
        const [a, b] = [0.46, gate.depth + ZONE];
        const y = LIFT * 2;
        const line = (x0: number, z0: number, x1: number, z1: number): void =>
          quad(m, [x0, y, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1]);
        line(-ZONE, b - 0.1, ZONE, b);
        line(-ZONE, a, -ZONE + 0.1, b - 0.1);
        line(ZONE - 0.1, a, ZONE, b - 0.1);
        // Chevrons that point out through the gate.
        for (const z of [1.5, 2.6, 3.7]) {
          for (const s of [-1, 1]) {
            m.face(
              [
                [0, y, z],
                [s * 0.7, y, z + 0.55],
                [s * 0.7, y, z + 0.75],
                [0, y, z + 0.2],
              ],
              UP,
            );
          }
        }
      }),
    );
    lit.visible = outline.visible = false;
    return { shut: [dim], open: [lit, outline] };
  });
  identityBatch(
    engine,
    [...whole].map(([material, mesh]) => ({ material, data: mesh.build(30), shadow: false })),
  );
  return signals;
}

/** A hollow band from height y0 to y1. */
const ring = (m: Mesher, y0: number, y1: number, r0: number, r1: number): void =>
  m.lathe(
    [
      [y0, r0],
      [y0, r1],
      [y1, r1],
      [y1, r0],
      [y0, r0],
    ],
    40,
    [0, 0, 0],
    "y",
  );

const ball = (m: Mesher, x: number, y: number, z: number, r: number): void =>
  m.lathe(
    [-1, -0.7, 0, 0.7, 1].map((e) => [e * r, Math.sqrt(1 - e * e) * r] as const),
    10,
    [x, y, z],
    "y",
  );

function crownMeshes(): { gold: Mesher; bright: Mesher; gem: Mesher } {
  const gold = new Mesher();
  const bright = new Mesher();
  const gem = new Mesher();
  ring(gold, 0, 0.17, 0.39, 0.43);
  ring(bright, -0.025, 0.012, 0.385, 0.445);
  ring(bright, 0.16, 0.19, 0.385, 0.44);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const n: V3 = [Math.sin(a), 0, Math.cos(a)];
    const t: V3 = [n[2], 0, -n[0]];
    gold.prism(
      [
        [-0.16, 0.17],
        [0.16, 0.17],
        [0.075, 0.27],
        [0, 0.46],
        [-0.075, 0.27],
      ],
      [n[0] * 0.41, 0, n[2] * 0.41],
      t,
      UP,
      0.018,
    );
    ball(bright, n[0] * 0.41, 0.485, n[2] * 0.41, 0.045);
    const b = a + Math.PI / 6;
    ball(bright, Math.sin(b) * 0.412, 0.215, Math.cos(b) * 0.412, 0.028);
    gem.box([n[0] * 0.432, 0.085, n[2] * 0.432], [0.045, 0.052, 0.014], 0.012, a);
  }
  return { gold, bright, gem };
}

function crown(engine: Engine): { transforms: Transforms; batches: Batch[] } {
  const transforms = engine.createTransforms(1);
  const { gold, bright, gem } = crownMeshes();
  const parts = [
    [
      gold,
      { baseColor: [1, 0.68, 0.22], roughness: 0.24, metallic: 1, emissive: [0.36, 0.2, 0.028] },
      35,
    ],
    [
      bright,
      { baseColor: [1, 0.75, 0.3], roughness: 0.2, metallic: 1, emissive: [3.2, 1.9, 0.4] },
      45,
    ],
    [gem, { baseColor: [0.3, 0.005, 0.02], roughness: 0.08, emissive: [2.2, 0.03, 0.12] }, 0],
  ] as const;
  const batches = parts.map(([mesh, material, crease]) =>
    engine.addBatch({
      mesh: engine.addMesh(mesh.build(crease)),
      material: engine.addMaterial(material),
      transforms,
      instances: new Uint32Array([0]),
      castsShadow: false,
    }),
  );
  for (const b of batches) b.visible = false;
  return { transforms, batches };
}

interface Bars {
  readonly transforms: Transforms;
  /** Shown while the left half is red, and while it is blue. */
  readonly phases: readonly [readonly Batch[], readonly Batch[]];
  readonly base: Batch;
}

/** Roof bars in car space: a black foot and two lenses that swap red and blue. */
function roofBars(engine: Engine, mat: Materials): Bars {
  const transforms = engine.createTransforms(MAX_CARS);
  const instances = Uint32Array.from({ length: MAX_CARS }, (_, i) => i);
  const add = (material: MaterialId, m: Mesher): Batch =>
    engine.addBatch({
      mesh: engine.addMesh(m.build(30)),
      material,
      transforms,
      instances,
      castsShadow: false,
    });
  const foot = new Mesher();
  foot.box([0, BAR_Y - 0.035, BAR_Z], [0.5, 0.022, 0.13], 0.01);
  foot.box([0, BAR_Y + 0.02, BAR_Z], [0.07, 0.04, 0.1], 0.015);
  const half = (s: number): Mesher => {
    const m = new Mesher();
    m.box([s * BAR_X, BAR_Y + 0.025, BAR_Z], [0.21, 0.045, 0.105], 0.03);
    return m;
  };
  const lens = (color: Rgb, emissive: Rgb): MaterialId =>
    engine.addMaterial({ baseColor: color, roughness: 0.1, emissive });
  const redOn = lens([0.3, 0.01, 0.01], [14, 0.25, 0.15]);
  const redOff = lens([0.08, 0.004, 0.004], [0.35, 0.006, 0.004]);
  const blueOn = lens([0.01, 0.04, 0.3], [0.25, 1.2, 18]);
  const blueOff = lens([0.004, 0.012, 0.08], [0.006, 0.03, 0.45]);
  const base = add(mat.darkSteel, foot);
  const [left, right] = [half(-1), half(1)];
  const phases = [
    [add(redOn, left), add(blueOff, right)],
    [add(blueOn, left), add(redOff, right)],
  ] as const;
  for (const b of [base, ...phases[0], ...phases[1]]) b.visible = false;
  return { transforms, phases, base };
}

/** Writes position, range and colour of a light, allocating nothing. */
function lamp(
  data: Float32Array,
  index: number,
  x: number,
  y: number,
  z: number,
  range: number,
  c: Rgb,
  k: number,
): void {
  const o = index * LIGHT_FLOATS;
  data[o] = x;
  data[o + 1] = y;
  data[o + 2] = z;
  data[o + 3] = range;
  data[o + 4] = c[0] * k;
  data[o + 5] = c[1] * k;
  data[o + 6] = c[2] * k;
}

export function createGoals(engine: Engine, sim: Sim, materials: Materials): Part {
  const gates = gatePlaces(sim.exits);
  const signals = buildGates(engine, materials, gates);
  const roll = shutters(engine, materials, gates);
  const king = crown(engine);
  const bars = roofBars(engine, materials);

  const light = (): number =>
    addLight(engine.lights, {
      kind: LightKind.point,
      position: [0, 0, 0],
      direction: [0, -1, 0],
      color: [0, 0, 0],
      range: OFF,
    });
  const barLights = gates.map(light);
  const spill = light();
  const kingLight = light();
  const copLights = Array.from({ length: MAX_CARS }, light);
  const data = engine.lights.data;

  /** A point `d` metres in front of gate `g`. */
  const front = (
    g: number,
    index: number,
    d: number,
    y: number,
    range: number,
    c: Rgb,
    k: number,
  ): void => {
    const { x, z, yaw } = gates[g]!;
    lamp(data, index, x + Math.sin(yaw) * d, y, z + Math.cos(yaw) * d, range, c, k);
  };

  const open = new Float32Array(EXIT_COUNT);
  const crownMatrix = new Float32Array(16);
  const barMatrices = new Float32Array(MAX_CARS * 16);
  roll.update(open);

  return {
    update({ sim: now, dt, time }: GameFrame): void {
      const { match, telemetry, transforms } = now;
      const playing = match[Match.phase] === Phase.playing;
      const mode = match[Match.mode];
      const marked = playing ? (match[Match.marked] ?? 0) : 0;

      const exit = playing && mode === Mode.escape ? (match[Match.exit] ?? 0) - 1 : -1;
      let moved = false;
      for (let g = 0; g < EXIT_COUNT; g++) {
        const isOpen = g === exit;
        const before = open[g]!;
        const after = Math.max(0, Math.min(1, before + (isOpen ? dt : -dt) / ROLL));
        open[g] = after;
        moved ||= after !== before;
        const { shut, open: lit } = signals[g]!;
        for (let i = 0; i < shut.length; i++) shut[i]!.visible = !isOpen;
        for (let i = 0; i < lit.length; i++) lit[i]!.visible = isOpen;
        front(g, barLights[g]!, 0.8, 2.45, isOpen ? 11 : 4.5, isOpen ? GREEN : DARK_RED, 1);
      }
      if (moved) roll.update(open);
      // The wash over the wet floor, seen from across the deck.
      if (exit >= 0) front(exit, spill, 3.2, 1.9, 15, GREEN, 0.5 + open[exit]!);
      else lamp(data, spill, 0, 0, 0, OFF, GREEN, 0);

      const redSide = (time * FLASH_HZ) % 1 < 0.5;
      let cops = false;
      let crowned = false;
      for (let car = 0; car < MAX_CARS; car++) {
        const from = car * PARTS * 16;
        const marks =
          ((marked >> car) & 1) === 1 && (telemetry[car * TELEMETRY_STRIDE + Tel.active] ?? 0) > 0;
        const x = transforms[from + 12] ?? 0;
        const y = transforms[from + 13] ?? 0;
        const z = transforms[from + 14] ?? 0;

        if (marks && mode === Mode.king && !crowned) {
          crowned = true;
          const bob = Math.sin(time * 2) * 0.06;
          place(crownMatrix, 0, time * 0.9, x, y + CROWN_HEIGHT + bob, z);
          lamp(data, kingLight, x, y + 1.2, z, 8, GOLD, 1);
        }

        const cop = marks && mode === Mode.escape;
        const to = car * 16;
        for (let i = 0; i < 16; i++) barMatrices[to + i] = cop ? (transforms[from + i] ?? 0) : 0;
        if (!cop) {
          lamp(data, copLights[car]!, 0, 0, 0, OFF, RED, 0);
          continue;
        }
        cops = true;
        // The light sits over whichever half is red, then over it again in blue on the same side.
        const side = redSide ? -BAR_X : BAR_X;
        const high = BAR_Y + 0.45;
        lamp(
          data,
          copLights[car]!,
          x +
            side * transforms[from]! +
            high * transforms[from + 4]! +
            BAR_Z * transforms[from + 8]!,
          y +
            side * transforms[from + 1]! +
            high * transforms[from + 5]! +
            BAR_Z * transforms[from + 9]!,
          z +
            side * transforms[from + 2]! +
            high * transforms[from + 6]! +
            BAR_Z * transforms[from + 10]!,
          // Weak: the driver of a cop car looks at this for minutes.
          7,
          redSide ? RED : BLUE,
          0.14,
        );
      }

      for (let i = 0; i < king.batches.length; i++) king.batches[i]!.visible = crowned;
      if (crowned) king.transforms.write(crownMatrix);
      else lamp(data, kingLight, 0, 0, 0, OFF, GOLD, 0);

      bars.base.visible = cops;
      for (let p = 0; p < 2; p++) {
        const list = bars.phases[p]!;
        for (let i = 0; i < list.length; i++) list[i]!.visible = cops && (p === 0) === redSide;
      }
      if (cops) bars.transforms.write(barMatrices);
    },
  };
}
