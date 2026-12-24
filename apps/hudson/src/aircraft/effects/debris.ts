/**
 * Small flakes that are thrown and fall: a ring of them. Leaves and grit flutter and settle; water flies in an arc,
 * drawn out along its way like drops in a photograph, and is gone where it lands.
 */
import type { Engine, Material, MaterialId, MeshData } from "@vektor/engine";

const FIELDS = 12;
const [X, Y, Z, VX, VY, VZ, TURN, RATE, AGE, LIFE, GROUND, SIZE] = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
];

export const debrisMaterials: readonly Material[] = [
  { baseColor: [0.46, 0.35, 0.16], roughness: 0.9 },
  { baseColor: [0.2, 0.23, 0.07], roughness: 0.85 },
];
export const dropMaterials: readonly Material[] = [
  { baseColor: [0.85, 0.88, 0.9], roughness: 0.6 },
  { baseColor: [0.7, 0.76, 0.8], roughness: 0.4 },
];

/** A leaf of one metre, both sides. */
function leaf(): MeshData {
  const points = [
    [0.5, 0],
    [0.05, 0.3],
    [-0.45, 0.05],
    [0, -0.28],
  ] as const;
  const vertices: number[] = [];
  const indices: number[] = [];
  for (const up of [1, -1]) {
    const at = vertices.length / 8;
    for (const [x, z] of points) vertices.push(x, 0, z, 0, up, 0, x, z);
    for (let k = 1; k < 3; k++)
      indices.push(at, at + (up > 0 ? k + 1 : k), at + (up > 0 ? k : k + 1));
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

export function createDebris(engine: Engine, room: number, random: () => number, water = false) {
  const kinds = water ? dropMaterials : debrisMaterials;
  const materials: MaterialId[] = kinds.map((m) => engine.addMaterial(m));
  const transforms = engine.createTransforms(room);
  const data = new Float32Array(room * 16);
  const records = new Float64Array(room * FIELDS);
  const live = new Uint8Array(room);
  const mesh = engine.addMesh(leaf());
  const batches = materials.map((material, kind) => {
    const instances: number[] = [];
    for (let i = kind; i < room; i += materials.length) instances.push(i);
    const batch = engine.addBatch({
      mesh,
      material,
      transforms,
      instances: new Uint32Array(instances),
      castsShadow: false,
    });
    batch.visible = false;
    return batch;
  });
  let head = 0;
  let alive = 0;
  const show = (on: boolean): void => {
    for (let i = 0; i < batches.length; i++) batches[i]!.visible = on;
  };

  /** A drop: long along its way, by the time a shutter is open. */
  function drawn(m: number, o: number): void {
    const size = records[o + SIZE]!;
    const vx = records[o + VX]!;
    const vy = records[o + VY]!;
    const vz = records[o + VZ]!;
    const speed = Math.sqrt(vx * vx + vy * vy + vz * vz) + 1e-6;
    const long = (size + speed * 0.014) / speed;
    data[m] = vx * long;
    data[m + 1] = vy * long;
    data[m + 2] = vz * long;
    // Across: level, and square to the way.
    const flat = Math.sqrt(vx * vx + vz * vz) + 1e-6;
    const wide = (size * 0.8) / flat;
    data[m + 8] = -vz * wide;
    data[m + 9] = 0;
    data[m + 10] = vx * wide;
    data[m + 4] = (-vx * vy * size) / (flat * speed);
    data[m + 5] = (flat * size) / speed;
    data[m + 6] = (-vz * vy * size) / (flat * speed);
    data[m + 12] = records[o + X]!;
    data[m + 13] = records[o + Y]!;
    data[m + 14] = records[o + Z]!;
    data[m + 15] = 1;
  }

  return {
    get alive(): number {
      return alive;
    },
    throw(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number): void {
      const o = head * FIELDS;
      if (!live[head]) alive++;
      live[head] = 1;
      head = (head + 1) % room;
      records[o + X] = x;
      records[o + Y] = records[o + GROUND] = y;
      records[o + Z] = z;
      records[o + VX] = vx;
      records[o + VY] = vy;
      records[o + VZ] = vz;
      records[o + TURN] = random() * 6.28;
      records[o + RATE] = 5 + random() * 14;
      records[o + AGE] = 0;
      records[o + LIFE] = water ? 0.5 + random() : 1.2 + random() * 1.8;
      records[o + SIZE] = size;
    },
    clear(): void {
      if (alive === 0) return;
      live.fill(0);
      data.fill(0);
      alive = 0;
      transforms.write(data);
      show(false);
    },
    step(dt: number): void {
      if (alive === 0 || dt <= 0) return;
      const drag = Math.exp((water ? -0.9 : -1.3) * dt);
      for (let i = 0; i < room; i++) {
        if (!live[i]) continue;
        const o = i * FIELDS;
        const m = i * 16;
        const age = records[o + AGE]! + dt;
        records[o + AGE] = age;
        const sunk = water && records[o + Y]! < records[o + GROUND]! - 0.05;
        if (age >= records[o + LIFE]! || sunk) {
          live[i] = 0;
          alive--;
          data.fill(0, m, m + 16);
          continue;
        }
        const turn = records[o + TURN]! + records[o + RATE]! * dt;
        records[o + TURN] = turn;
        records[o + VX]! *= drag;
        records[o + VZ]! *= drag;
        // Light things flutter.
        const pull = water ? -9 : Math.sin(turn * 0.7) * 2.5 - 3;
        records[o + VY] = records[o + VY]! * drag + pull * dt;
        records[o + X]! += records[o + VX]! * dt;
        records[o + Y]! += records[o + VY]! * dt;
        records[o + Z]! += records[o + VZ]! * dt;
        if (water) {
          drawn(m, o);
          continue;
        }
        const down = records[o + Y]! <= records[o + GROUND]!;
        if (down) records[o + Y] = records[o + GROUND]!;
        // Turned about x, then about y; flat once it lies.
        const size = records[o + SIZE]!;
        const a = down ? 0 : turn;
        const b = i * 2.4 + (down ? 0 : turn * 0.3);
        const c = Math.cos(b) * size;
        const s = Math.sin(b) * size;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        data[m] = c;
        data[m + 2] = -s;
        data[m + 4] = s * sa;
        data[m + 5] = ca * size;
        data[m + 6] = c * sa;
        data[m + 8] = s * ca;
        data[m + 9] = -sa * size;
        data[m + 10] = c * ca;
        data[m + 12] = records[o + X]!;
        data[m + 13] = records[o + Y]! + 0.02;
        data[m + 14] = records[o + Z]!;
        data[m + 15] = 1;
      }
      transforms.write(data);
      show(alive > 0);
    },
  };
}
export type Debris = ReturnType<typeof createDebris>;
