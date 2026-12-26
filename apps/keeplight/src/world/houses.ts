/** White cottages. Their windows light up as the island around them is remembered. */
import type { Engine, MeshData } from "@vektor/engine";
import { GROUND } from "@vektor/plants";
import { Mesher, type V3 } from "@vektor/shell";
import type { Land } from "./sites";
import { createSlots } from "./slots";
import { layer } from "./surfaces";

const PER_LAND = 4;
const [LONG, WIDE, EAVES, RIDGE] = [3.7, 2.5, 2.7, 5.1];

/** Middle of each window, and the way it faces: 0 is +z. */
const WINDOWS: readonly (readonly [number, number, number, number])[] = [
  [-2.2, 1.5, WIDE, 0],
  [2.2, 1.5, WIDE, 0],
  [-2.2, 1.5, -WIDE, Math.PI],
  [0.4, 1.5, -WIDE, Math.PI],
  [LONG, 1.5, 0.2, Math.PI / 2],
  [-LONG, 3.6, 0, -Math.PI / 2],
  [LONG, 3.6, 0, Math.PI / 2],
];

function walls(): MeshData {
  const m = new Mesher();
  const gable: (readonly [number, number])[] = [
    [-WIDE, -1.4],
    [WIDE, -1.4],
    [WIDE, EAVES],
    [0, RIDGE - 0.12],
    [-WIDE, EAVES],
  ];
  m.prism(gable, [0, 0, 0], [0, 0, 1], [0, 1, 0], LONG);
  for (const x of [-LONG + 0.5, LONG - 0.5]) m.box([x, RIDGE + 0.15, 0], [0.42, 0.85, 0.36], 0.04);
  // A porch around the door.
  m.box([-0.72, 1, WIDE + 0.45], [0.1, 1.1, 0.45], 0.02);
  m.box([0.72, 1, WIDE + 0.45], [0.1, 1.1, 0.45], 0.02);
  return m.build(20);
}

const put = (p: V3, x: number, y = 0): V3 => [x, p[1] + y, p[2]];

function roof(): MeshData {
  const m = new Mesher();
  const over = 0.32;
  const drop = ((RIDGE - EAVES) / WIDE) * over;
  for (const side of [-1, 1]) {
    // Rows of slates: each lies a little over the next one.
    const rows = 9;
    for (let r = 0; r < rows; r++) {
      const at = (t: number, up: number): V3 => {
        const z = side * (WIDE + over) * t;
        return [0, RIDGE + (EAVES - drop - RIDGE) * t + up, z];
      };
      const [a, b] = [at(r / rows, 0.06), at((r + 1) / rows, 0.11)];
      const x = LONG + 0.12;
      m.face([put(a, -x), put(a, x), put(b, x), put(b, -x)], [0, 1, side]);
      m.face([put(b, -x), put(b, x), put(b, x, -0.09), put(b, -x, -0.09)], [0, -0.2, side]);
      for (const e of [-1, 1])
        m.face(
          [put(a, e * x), put(b, e * x), put(b, e * x, -0.12), put(a, e * x, -0.12)],
          [e, 0, 0],
        );
    }
  }
  m.pipe(
    [
      [-LONG - 0.12, RIDGE + 0.08, 0],
      [LONG + 0.12, RIDGE + 0.08, 0],
    ],
    0.1,
    6,
  );
  m.face(
    [
      [-0.95, 2.28, WIDE - 0.1],
      [0.95, 2.28, WIDE - 0.1],
      [0.95, 2.02, WIDE + 1.05],
      [-0.95, 2.02, WIDE + 1.05],
    ],
    [0, 1, 0.2],
  );
  m.face(
    [
      [-0.95, 2.26, WIDE - 0.1],
      [0.95, 2.26, WIDE - 0.1],
      [0.95, 2, WIDE + 1.05],
      [-0.95, 2, WIDE + 1.05],
    ],
    [0, -1, 0],
  );
  return m.build(15);
}

/** Frames and the door, painted. */
function wood(): MeshData {
  const m = new Mesher();
  m.box([0, 0.95, WIDE + 0.03], [0.5, 1, 0.04], 0.02);
  for (const [x, y, z, yaw] of WINDOWS) {
    const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
    const bar = (u: number, v: number, half: V3): void =>
      m.box([x + c * u + s * 0.05, y + v, z - s * u + c * 0.05], half, 0, yaw);
    for (const e of [-1, 1]) {
      bar(e * 0.46, 0, [0.05, 0.6, 0.06]);
      bar(0, e * 0.58, [0.51, 0.05, e < 0 ? 0.1 : 0.06]);
    }
    bar(0, 0, [0.025, 0.55, 0.04]);
    bar(0, 0.1, [0.45, 0.025, 0.04]);
  }
  return m.build(0);
}

const panes = (which: readonly number[]): MeshData => {
  const m = new Mesher();
  for (const i of which) {
    const [x, y, z, yaw] = WINDOWS[i]!;
    const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
    const p = (u: number, v: number): V3 => [x + c * u + s * 0.03, y + v, z - s * u + c * 0.03];
    m.face([p(-0.44, -0.55), p(0.44, -0.55), p(0.44, 0.55), p(-0.44, 0.55)], [s, 0, c]);
  }
  return m.build(0);
};
/** Two groups light up one after the other. */
const GROUPS = [
  [0, 4, 6],
  [1, 2, 3, 5],
] as const;

export interface Houses {
  /** `glow`: the island's mean brightness, 0..1. */
  put(slot: number, land: Land, sunk: number, glow: number): void;
  clear(slot: number): void;
  flush(): void;
  /** Smoke over the houses near the camera in which somebody sits. */
  update(dt: number): void;
}

export function createHouses(engine: Engine, lands: number): Houses {
  const all = createSlots(engine, lands * PER_LAND);
  const lit = GROUPS.map(() => createSlots(engine, lands * PER_LAND));
  const dark = GROUPS.map(() => createSlots(engine, lands * PER_LAND));
  const plaster = engine.addMaterial({
    baseColor: [1.5, 1.48, 1.42],
    roughness: 1,
    layer: layer("chalk"),
    tiling: 1 / GROUND.layers["chalk"]!,
  });
  const slate = engine.addMaterial({
    baseColor: [0.2, 0.22, 0.27],
    roughness: 0.75,
    layer: layer("limestone"),
    tiling: 1.6 / GROUND.layers["limestone"]!,
  });
  const paint = engine.addMaterial({ baseColor: [0.09, 0.2, 0.26], roughness: 0.5 });
  const warm = engine.addMaterial({
    baseColor: [0.3, 0.2, 0.1],
    roughness: 0.4,
    emissive: [4.4, 2.2, 0.75],
  });
  const cold = engine.addMaterial({ baseColor: [0.02, 0.026, 0.035], roughness: 0.08 });
  const batch = (
    slots: typeof all,
    mesh: MeshData,
    material: typeof paint,
    far: number,
    castsShadow = true,
  ): void => {
    engine.addBatch({
      mesh: engine.addMesh(mesh),
      material,
      transforms: slots.transforms,
      instances: slots.all,
      far,
      castsShadow,
    });
  };
  batch(all, walls(), plaster, 3000);
  batch(all, roof(), slate, 3000);
  batch(all, wood(), paint, 160, false);
  GROUPS.forEach((which, g) => {
    batch(lit[g]!, panes(which), warm, 3000, false);
    batch(dark[g]!, panes(which), cold, 300, false);
  });
  const chimneys = new Float32Array(lands * PER_LAND * 3);
  const smokes = new Uint8Array(lands * PER_LAND);
  const every = [...lit, ...dark, all];
  return {
    put(slot, land, sunk, glow) {
      for (let k = 0; k < PER_LAND; k++) {
        const i = slot * PER_LAND + k;
        const h = land.houses[k];
        for (const slots of every) slots.clear(i);
        smokes[i] = 0;
        if (!h) continue;
        all.put(i, h.x, h.y - sunk, h.z, h.yaw, 1);
        GROUPS.forEach((_, g) => {
          // The first room at a tenth of the light, the last one when all is remembered.
          const at = 0.08 + (0.8 * (k + g * PER_LAND)) / (GROUPS.length * PER_LAND);
          const on = glow >= at;
          if (on) smokes[i] = 1;
          (on ? lit : dark)[g]!.put(i, h.x, h.y - sunk, h.z, h.yaw, 1);
        });
        const side = LONG - 0.5;
        chimneys[i * 3] = h.x + Math.cos(h.yaw) * side;
        chimneys[i * 3 + 1] = h.y - sunk + RIDGE + 1.1;
        chimneys[i * 3 + 2] = h.z - Math.sin(h.yaw) * side;
      }
    },
    clear(slot) {
      for (let k = 0; k < PER_LAND; k++) {
        const i = slot * PER_LAND + k;
        smokes[i] = 0;
        for (const slots of every) slots.clear(i);
      }
    },
    flush() {
      for (const slots of every) slots.flush();
    },
    update(dt) {
      const { position } = engine.camera;
      for (let i = 0; i < smokes.length; i++) {
        if (!smokes[i]) continue;
        const [x, y, z] = [chimneys[i * 3]!, chimneys[i * 3 + 1]!, chimneys[i * 3 + 2]!];
        if ((x - position[0]!) ** 2 + (z - position[2]!) ** 2 > 90 * 90) continue;
        engine.effects.emit(0, x, y, z, 0.25, 0.9, 0.15, 3 * dt);
      }
    },
  };
}
