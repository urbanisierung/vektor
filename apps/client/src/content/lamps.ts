import {
  addLight,
  type Batch,
  compose,
  type Engine,
  type Environment,
  type Light,
  LIGHT_FLOATS,
  LightKind,
  type MaterialId,
  type Rgb,
  type Transforms,
} from "@vektor/engine";
import type { Part } from "../frame";
import type { Materials } from "./materials";
import { add, Mesher, scale, type V3 } from "./mesh";
import { buildSigns } from "./signs";
import { FAR, FAR_Z } from "./street";

const STOREY = 3.4;
const UP: V3 = [0, 1, 0];
const SODIUM: Rgb = [1, 0.5, 0.12];

/** A separately drawn piece that the flicker can hide. */
export interface Switch {
  readonly mesher: Mesher;
  batch: Batch | null;
}

/** Collects static meshes per material and deck, switchable pieces and lights. */
export class Kit {
  private readonly statics = new Map<string, { m: Mesher; material: MaterialId }>();
  private readonly switches: (Switch & { material: MaterialId })[] = [];
  private readonly glows = new Map<string, MaterialId>();
  readonly flickers: Flicker[] = [];

  constructor(
    readonly engine: Engine,
    readonly materials: Materials,
  ) {}

  mesh(material: MaterialId, deck: number): Mesher {
    const key = `${material}:${deck}`;
    let entry = this.statics.get(key);
    if (!entry) this.statics.set(key, (entry = { m: new Mesher(), material }));
    return entry.m;
  }

  /** Emissive material, shared by colour. Nearly black so nearby lamps do not wash it out. */
  glow(emissive: Rgb): MaterialId {
    const key = emissive.join();
    let id = this.glows.get(key);
    if (id === undefined) {
      id = this.engine.addMaterial({ baseColor: [0.004, 0.004, 0.004], roughness: 1, emissive });
      this.glows.set(key, id);
    }
    return id;
  }

  switch(material: MaterialId): Switch {
    const s = { mesher: new Mesher(), batch: null, material };
    this.switches.push(s);
    return s;
  }

  light(light: Light): number {
    return addLight(this.engine.lights, light);
  }

  flush(): void {
    const identity: Transforms = this.engine.createTransforms(1);
    const matrix = new Float32Array(16);
    compose(matrix, 0, [0, 0, 0], [0, 0, 0, 1], [1, 1, 1]);
    identity.write(matrix);
    const instances = new Uint32Array([0]);
    const put = (m: Mesher, material: MaterialId): Batch =>
      this.engine.addBatch({
        mesh: this.engine.addMesh(m.build(40)),
        material,
        transforms: identity,
        instances,
        castsShadow: false,
      });
    for (const { m, material } of this.statics.values()) put(m, material);
    for (const s of this.switches) s.batch = put(s.mesher, s.material);
  }
}

/** 0 off (cathodes only), 1 weak, 2 on. */
export type Level = 0 | 1 | 2;

const hash = (n: number): number => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Irregular, from time alone: long steady spells, stutters, drop-outs, sudden returns. */
export function flickerLevel(time: number, seed: number, calm = 0.55): Level {
  const span = 1.3;
  const mood = hash(Math.floor(time / span) + seed * 31);
  if (mood < calm) return 2;
  const tick = hash(Math.floor(time * 17) + seed * 57);
  if (mood < calm + (1 - calm) * 0.6) return tick < 0.25 ? 0 : tick < 0.55 ? 1 : 2;
  return tick < 0.08 ? 1 : 0;
}

/** Keeps one light and its glowing meshes in step. */
export interface Flicker {
  readonly light: number;
  readonly seed: number;
  readonly calm: number;
  /** Light colour at each level. */
  readonly colors: readonly [Rgb, Rgb, Rgb];
  /** Pieces shown at each level. */
  readonly shown: readonly (readonly Switch[])[];
}

function applyFlicker(data: Float32Array, f: Flicker, level: Level): void {
  const color = f.colors[level];
  const o = f.light * LIGHT_FLOATS + 4;
  data[o] = color[0];
  data[o + 1] = color[1];
  data[o + 2] = color[2];
  for (let l = 0; l < f.shown.length; l++) {
    const list = f.shown[l] as readonly Switch[];
    for (let i = 0; i < list.length; i++) {
      const batch = (list[i] as Switch).batch;
      if (batch) batch.visible = l === level;
    }
  }
}

// --- hall tubes ---------------------------------------------------------------------------------

export type Mood = "on" | "dead" | "flicker" | "half";
export interface Fixture {
  x: number;
  z: number;
  deck: number;
  mood: Mood;
}

/** Under the ramp opening of the slab above deck d. */
export function overHole(deck: number, x: number, z: number): boolean {
  return Math.abs(x) < 14 && Math.abs(z - (deck % 2 === 0 ? 12 : -12)) < 4;
}

// Gaps in the rows, one string per z row, x = -24..24. Chosen by hand for rhythm.
const PLAN = [
  ["#.##.#.", "##.#.##", ".#.##.#", "#.#..##", ".##.##."],
  [".##.#.#", "#.#.##.", "##.#..#", ".#.##.#", "#.##.#."],
  ["##.#.#.", ".#.##.#", "#.##.#.", "##..#.#", ".#.#.##"],
];
const ROWS = [-17, -8.5, 0, 8.5, 17];
const SPECIAL: Record<string, Mood> = {
  "0,2,5": "flicker",
  "0,0,2": "dead",
  "0,3,0": "half",
  "1,2,3": "flicker",
  "1,0,4": "dead",
  "1,3,1": "half",
  "2,2,3": "flicker",
  "2,1,6": "dead",
  "2,0,1": "half",
};

export function hallFixtures(): Fixture[] {
  const out: Fixture[] = [];
  PLAN.forEach((rows, deck) =>
    rows.forEach((row, r) => {
      for (let i = 0; i < row.length; i++) {
        const [x, z] = [-24 + 8 * i, ROWS[r] as number];
        const mood = SPECIAL[`${deck},${r},${i}`];
        if ((row[i] !== "#" && !mood) || overHole(deck, x, z)) continue;
        out.push({ x, z, deck, mood: mood ?? "on" });
      }
    }),
  );
  return out;
}

const TUBE: Rgb = [5.5, 6.6, 7];
const TUBE_GLOW: Rgb = [4.6, 5.6, 5.4];
const TUBE_DIM: Rgb = [0.8, 0.98, 0.95];
const REFLECTOR: Rgb = [0.34, 0.41, 0.42];
const CATHODE: Rgb = [2.2, 0.7, 0.1];

function hallFixture(kit: Kit, f: Fixture, n: number): void {
  const { materials: mat } = kit;
  const { x, z, deck } = f;
  const floor = deck * STOREY;
  const ceiling = floor + 3.1;
  const y = floor + 2.78;
  const enamel = kit.mesh(mat.whiteEnamel, deck);
  const steel = kit.mesh(mat.darkSteel, deck);
  const zinc = kit.mesh(mat.galvanised, deck);
  // Tray, wings, end caps, sockets, rods.
  enamel.box([x, y + 0.085, z], [0.79, 0.03, 0.085], 0.012);
  for (const s of [-1, 1]) {
    enamel.prism(
      [
        [s * 0.08, 0.075],
        [s * 0.19, 0.0],
        [s * 0.2, 0.01],
        [s * 0.085, 0.092],
      ],
      [x, y, z],
      [0, 0, 1],
      UP,
      0.77,
    );
    steel.box([x + s * 0.795, y + 0.035, z], [0.022, 0.065, 0.11], 0.008);
    zinc.pipe(
      [
        [x + s * 0.55, y + 0.11, z],
        [x + s * 0.55, ceiling, z],
      ],
      0.008,
      5,
    );
    zinc.box([x + s * 0.55, ceiling - 0.008, z], [0.035, 0.008, 0.035]);
    for (const t of [-1, 1]) steel.box([x + s * 0.755, y, z + t * 0.065], [0.02, 0.028, 0.022]);
  }

  const glass = kit.mesh(mat.whiteEnamel, deck);
  const tube = (m: Mesher, side: number, radius: number): void =>
    m.pipe(
      [
        [x - 0.735, y, z + side * 0.065],
        [x + 0.735, y, z + side * 0.065],
      ],
      radius,
      8,
    );
  // Glowing underside of the reflector, faked: a real bounce would clip at this distance.
  const reflector = (m: Mesher): void => {
    m.face(
      [
        [x - 0.76, y + 0.054, z - 0.082],
        [x + 0.76, y + 0.054, z - 0.082],
        [x + 0.76, y + 0.054, z + 0.082],
        [x - 0.76, y + 0.054, z + 0.082],
      ],
      [0, -1, 0],
    );
    for (const s of [-1, 1]) {
      m.face(
        [
          [x - 0.76, y + 0.072, z + s * 0.084],
          [x + 0.76, y + 0.072, z + s * 0.084],
          [x + 0.76, y - 0.001, z + s * 0.188],
          [x - 0.76, y - 0.001, z + s * 0.188],
        ],
        [0, -1, -s * 0.5],
      );
    }
  };
  // Dark glass only where a tube can be out.
  for (const s of [-1, 1]) {
    if (f.mood === "on" || (f.mood === "half" && s === -1)) continue;
    tube(glass, s, 0.017);
  }
  if (f.mood === "dead") return;

  const light: Light = {
    kind: LightKind.tube,
    position: [x, floor + 2.22, z],
    direction: [1, 0, 0],
    color: f.mood === "half" ? scale3(TUBE, 0.5) : TUBE,
    range: 11,
    halfLength: 0.7,
  };
  if (f.mood !== "flicker") {
    const lit = kit.mesh(kit.glow(TUBE_GLOW), deck);
    for (const s of f.mood === "half" ? [-1] : [-1, 1]) tube(lit, s, 0.019);
    reflector(kit.mesh(kit.glow(f.mood === "half" ? scale3(REFLECTOR, 0.5) : REFLECTOR), deck));
    kit.light(light);
    return;
  }
  const bright = kit.switch(kit.glow(TUBE_GLOW));
  const brightShade = kit.switch(kit.glow(REFLECTOR));
  const weak = kit.switch(kit.glow(TUBE_DIM));
  const ends = kit.switch(kit.glow(CATHODE));
  for (const s of [-1, 1]) {
    tube(bright.mesher, s, 0.019);
    tube(weak.mesher, s, 0.019);
    for (const e of [-1, 1]) {
      ends.mesher.pipe(
        [
          [x + e * 0.73, y, z + s * 0.065],
          [x + e * 0.66, y, z + s * 0.065],
        ],
        0.0195,
        8,
      );
    }
  }
  reflector(brightShade.mesher);
  const flicker: Flicker = {
    light: kit.light(light),
    seed: n,
    calm: 0.5,
    colors: [[0.12, 0.05, 0.012], scale3(TUBE, 0.17), TUBE],
    shown: [[ends], [weak], [bright, brightShade]],
  };
  kit.flickers.push(flicker);
  applyFlicker(kit.engine.lights.data, flicker, 2);
}

const scale3 = (c: Rgb, s: number): Rgb => [c[0] * s, c[1] * s, c[2] * s];

// --- sodium bulkheads ---------------------------------------------------------------------------

/** Caged oval lamp on a wall; `out` is the wall normal (unit, along X or Z). Depth 0.115 m. */
function bulkhead(kit: Kit, deck: number, at: V3, out: V3, shadow: boolean, stem = 0.5): void {
  const right: V3 = [out[2], 0, -out[0]];
  const p = (u: number, v: number, w: number): V3 =>
    add(at, add(add(scale(right, u), scale(UP, v)), scale(out, w)));
  const ring = (ru: number, rv: number, w: number): V3[] =>
    Array.from({ length: 16 }, (_, k) => {
      const a = (k / 16) * Math.PI * 2;
      return p(Math.cos(a) * ru, Math.sin(a) * rv, w);
    });
  const body = kit.mesh(kit.materials.darkSteel, deck);
  body.grid([ring(0.2, 0.14, 0), ring(0.2, 0.14, 0.03), ring(0.165, 0.11, 0.045)], true);
  body.face(ring(0.165, 0.11, 0.045), out);
  const dome = kit.mesh(kit.glow([3.4, 1.25, 0.18]), deck);
  const rows = [0, 0.5, 1, 1.3].map((e) =>
    ring(0.145 * Math.cos(e), 0.09 * Math.cos(e), 0.046 + 0.05 * Math.sin(e)),
  );
  dome.grid(rows, true);
  dome.face(rows[3] as V3[], out);
  const bar = (points: V3[]): void => body.pipe(points, 0.007, 5);
  for (const v of [-0.045, 0.045]) {
    bar([p(-0.175, v, 0.04), p(-0.11, v, 0.104), p(0.11, v, 0.104), p(0.175, v, 0.04)]);
  }
  for (const u of [-0.06, 0.06]) {
    bar([p(u, -0.125, 0.04), p(u, -0.075, 0.108), p(u, 0.075, 0.108), p(u, 0.125, 0.04)]);
  }
  body.pipe([p(0, 0.14, 0.015), p(0, stem, 0.015)], 0.012, 6);
  const direction = scale(add(out, [0, -0.75, 0]), 0.8);
  kit.light({
    kind: shadow ? LightKind.spot : LightKind.point,
    position: p(0, -0.02, 0.28),
    direction,
    color: scale3(SODIUM, shadow ? 11 : 6),
    range: 10,
    inner: 0.8,
    outer: 1.45,
    castsShadow: shadow,
  });
}

function rampLamps(kit: Kit): void {
  for (let d = 0; d < 3; d++) {
    const s = d % 2 === 0 ? 1 : -1;
    const floor = d * STOREY;
    // Foot: the pillar faces that look into the ramp.
    bulkhead(kit, d, [-s * 12, floor + 2.1, s * 6 + s * 0.35], [0, 0, s], d < 2);
    bulkhead(kit, d, [-s * 12, floor + 2.1, s * 20 - s * 0.35], [0, 0, -s], false);
    // Head: the fences of the opening on the deck above.
    bulkhead(kit, d + 1, [s * 10, floor + STOREY + 0.72, s * 8], [0, 0, s], false, 0.34);
    bulkhead(kit, d + 1, [s * 10, floor + STOREY + 0.72, s * 16], [0, 0, -s], d < 2, 0.34);
  }
}

// --- lamp posts ---------------------------------------------------------------------------------

/** Pole with a curved arm towards `inward` and a flat LED or sodium head, light underneath. */
function lampPost(
  kit: Kit,
  deck: number,
  base: V3,
  top: number,
  inward: V3,
  reach: number,
  glow: Rgb,
): V3 {
  const steel = kit.mesh(kit.materials.galvanised, deck);
  const dark = kit.mesh(kit.materials.darkSteel, deck);
  const at = (w: number, y: number): V3 => add([base[0], y, base[2]], scale(inward, w));
  steel.pipe([base, at(0, top - 0.9)], 0.085, 10);
  dark.pipe([at(0, base[1]), at(0, base[1] + 0.5)], 0.13, 10);
  steel.pipe(
    [
      at(0, top - 0.9),
      at(0.12, top - 0.45),
      at(0.45, top - 0.12),
      at(0.95, top),
      at(reach, top + 0.04),
    ],
    0.055,
    8,
  );
  const head = at(reach + 0.25, top);
  const yaw = Math.atan2(-inward[2], inward[0]);
  dark.box(add(head, [0, 0.03, 0]), [0.36, 0.07, 0.19], 0.035, yaw);
  kit.mesh(kit.glow(glow), deck).box(add(head, [0, -0.055, 0]), [0.3, 0.022, 0.15], 0.01, yaw);
  return add(head, [0, -0.2, 0]);
}

const ROOF_POSTS: readonly (readonly [number, number, boolean])[] = [
  [-20, 22.7, false],
  [0, 22.7, true],
  [20, 22.7, false],
  [-18, -22.7, true],
  [-4, -22.7, false],
  [22, -22.7, false],
];

function roofPosts(kit: Kit): void {
  const floor = 3 * STOREY;
  for (const [x, z, warm] of ROOF_POSTS) {
    const inward: V3 = [0, 0, -Math.sign(z)];
    const color: Rgb = warm ? [1, 0.62, 0.28] : [0.82, 0.92, 1];
    const lamp = lampPost(kit, 3, [x, 9, z], floor + 5, inward, 2.4, scale3(color, 7));
    const steel = kit.mesh(kit.materials.darkSteel, 3);
    for (const y of [9.3, 10]) {
      steel.box([x, y, z - Math.sign(z) * 0.35], [0.06, 0.05, 0.36]);
    }
    kit.light({
      kind: LightKind.spot,
      position: lamp,
      direction: [0, -0.8, -Math.sign(z) * 0.6],
      color: scale3(color, 420),
      range: 32,
      inner: 0.35,
      outer: 1.05,
      castsShadow: true,
    });
  }
}

const STREET: readonly (readonly [number, number])[] = [
  [-22, 27],
  [8, 27],
  [-10, -27],
  [22, -27],
  [37, -12],
  [37, 14],
  [-37, -14],
  [-37, 12],
];

function streetLamps(kit: Kit): void {
  STREET.forEach(([x, z], i) => {
    const inward: V3 = Math.abs(x) > 36 ? [-Math.sign(x), 0, 0] : [0, 0, -Math.sign(z)];
    const flickers = i === 5;
    const color = scale3(SODIUM, 130);
    const lamp = lampPost(
      kit,
      0,
      [x, 0, z],
      7,
      inward,
      1.5,
      flickers ? [0.2, 0.1, 0.03] : [6, 3, 0.7],
    );
    const light = kit.light({
      kind: LightKind.spot,
      position: lamp,
      direction: [0, -1, 0],
      color,
      range: 20,
      inner: 0.7,
      outer: 1.45,
    });
    if (!flickers) return;
    const yaw = Math.atan2(-inward[2], inward[0]);
    const [lens, weak] = (
      [
        [6, 3, 0.7],
        [1.2, 0.6, 0.14],
      ] as const
    ).map((glow) => {
      const piece = kit.switch(kit.glow(glow));
      piece.mesher.box(add(lamp, [0, 0.14, 0]), [0.27, 0.008, 0.13], 0, yaw);
      return piece;
    }) as [Switch, Switch];
    kit.flickers.push({
      light,
      seed: 90,
      calm: 0.88,
      colors: [scale3(color, 0.04), scale3(color, 0.3), color],
      shown: [[], [weak], [lens]],
    });
  });
}

/** Shop-front lamps across the street: position along the wall, wall, colour. They give the city a face. */
const FRONTS: readonly (readonly [number, "north" | "south" | "east" | "west", Rgb])[] = [
  [-34, "south", [1, 0.55, 0.2]],
  [-14, "south", [0.35, 0.9, 1]],
  [3, "south", [1, 0.62, 0.3]],
  [22, "south", [1, 0.2, 0.4]],
  [38, "south", [1, 0.72, 0.42]],
  [-36, "north", [1, 0.62, 0.3]],
  [-18, "north", [0.45, 1, 0.6]],
  [0, "north", [1, 0.55, 0.2]],
  [17, "north", [1, 0.75, 0.5]],
  [36, "north", [0.4, 0.6, 1]],
  [-20, "east", [1, 0.55, 0.2]],
  [2, "east", [1, 0.3, 0.25]],
  [22, "east", [0.9, 0.95, 1]],
  [-22, "west", [0.4, 0.8, 1]],
  [0, "west", [1, 0.6, 0.28]],
  [20, "west", [1, 0.45, 0.15]],
];

function frontLamps(kit: Kit): void {
  for (const [along, wall, color] of FRONTS) {
    const alongX = wall === "north" || wall === "south";
    const s = wall === "south" || wall === "east" ? 1 : -1;
    const at = (off: number, y: number): V3 =>
      alongX ? [along, y, s * (FAR_Z - off)] : [s * (FAR - off), y, along];
    const steel = kit.mesh(kit.materials.darkSteel, 0);
    steel.pipe([at(0, 4.3), at(0.5, 4.5), at(0.95, 4.3)], 0.025, 6);
    const lamp = at(0.95, 4.2);
    steel.lathe(
      [
        [-0.02, 0.19],
        [0.05, 0.12],
        [0.14, 0.04],
        [0.16, 0],
      ],
      14,
      lamp,
      "y",
    );
    kit.mesh(kit.glow(scale3(color, 7)), 0).box(add(lamp, [0, -0.04, 0]), [0.09, 0.05, 0.09], 0.03);
    kit.light({
      kind: LightKind.point,
      position: at(1.15, 4),
      direction: [0, -1, 0],
      color: scale3(color, 11),
      range: 15,
    });
  }
}

// --- exit signs ---------------------------------------------------------------------------------

/** Running man and door, in sign units (metres): u right, v up. */
const RUNNER: readonly (readonly (readonly [number, number])[])[] = [
  [
    [-0.005, 0.085],
    [0.02, 0.095],
    [0.04, 0.08],
    [0.03, 0.06],
    [0.005, 0.062],
  ],
  [
    [-0.035, 0.05],
    [0.015, 0.052],
    [-0.005, -0.015],
    [-0.035, -0.008],
  ],
  [
    [0.005, 0.045],
    [0.06, 0.012],
    [0.052, -0.002],
    [0, 0.025],
  ],
  [
    [-0.03, 0.045],
    [-0.075, 0.015],
    [-0.065, 0.002],
    [-0.02, 0.025],
  ],
  [
    [-0.025, -0.005],
    [0.04, -0.045],
    [0.032, -0.095],
    [0.014, -0.095],
    [0.018, -0.055],
    [-0.035, -0.022],
  ],
  [
    [-0.035, -0.008],
    [-0.01, -0.025],
    [-0.05, -0.065],
    [-0.105, -0.075],
    [-0.108, -0.056],
    [-0.062, -0.047],
  ],
  [
    [0.1, -0.105],
    [0.125, -0.105],
    [0.125, 0.105],
    [0.1, 0.105],
  ],
  [
    [-0.215, -0.012],
    [-0.17, -0.012],
    [-0.17, 0.012],
    [-0.215, 0.012],
  ],
  [
    [-0.245, 0],
    [-0.205, -0.042],
    [-0.205, 0.042],
  ],
];

function exitSign(kit: Kit, deck: number, x: number, z: number): void {
  const floor = deck * STOREY;
  const y = floor + 2.75;
  // Faces look along X, down the driving aisle.
  const housing = kit.mesh(kit.materials.darkSteel, deck);
  housing.box([x, y, z], [0.04, 0.15, 0.31], 0.01);
  for (const t of [-0.22, 0.22]) {
    housing.pipe(
      [
        [x, y + 0.14, z + t],
        [x, floor + 3.1, z + t],
      ],
      0.009,
      5,
    );
  }
  const green = kit.mesh(kit.glow([0.015, 0.75, 0.22]), deck);
  const white = kit.mesh(kit.glow([1.3, 1.7, 1.4]), deck);
  for (const s of [-1, 1]) {
    green.box([x + s * 0.043, y, z], [0.003, 0.128, 0.285]);
    for (const shape of RUNNER) {
      white.prism(shape, [x + s * 0.048, y, z], [0, 0, -s], UP, 0.002);
    }
  }
  kit.light({
    kind: LightKind.point,
    position: [x + (x < 0 ? 0.3 : -0.3), y - 0.3, z],
    direction: [0, -1, 0],
    color: [0.08, 0.8, 0.28],
    range: 6,
  });
}

// --- assembly -----------------------------------------------------------------------------------

export function applyEnvironment(environment: Environment): void {
  environment.ambient = [0.0035, 0.0048, 0.0085];
  environment.fogColor = [0.008, 0.012, 0.022];
  environment.fogDensity = 0.012;
  environment.exposure = 1.25;
  environment.wetness = 0.88;
  environment.rain = 0.6;
}

export function createLamps(engine: Engine, materials: Materials): Part {
  const kit = new Kit(engine, materials);
  hallFixtures().forEach((f, i) => hallFixture(kit, f, i));
  rampLamps(kit);
  for (let d = 0; d < 3; d++) {
    exitSign(kit, d, -30, -12 + (d === 1 ? 24 : 0));
    exitSign(kit, d, 22, d === 1 ? -3 : 3);
  }
  roofPosts(kit);
  streetLamps(kit);
  frontLamps(kit);
  buildSigns(kit);
  kit.flush();

  const { flickers } = kit;
  const levels = new Int8Array(flickers.length).fill(-1);
  return {
    update({ time }) {
      for (let i = 0; i < flickers.length; i++) {
        const f = flickers[i] as Flicker;
        const level = flickerLevel(time, f.seed, f.calm);
        if (level === levels[i]) continue;
        levels[i] = level;
        applyFlicker(engine.lights.data, f, level);
      }
    },
  };
}
