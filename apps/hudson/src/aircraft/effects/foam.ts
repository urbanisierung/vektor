/**
 * Strips of foam lying on the water: a ring of records, written as matrices once a frame. A strip's age chooses
 * among meshes with ever fewer flakes, by having its matrix in that stage's place and zeros in the others.
 */
import type { Engine, Material, MaterialId } from "@vektor/engine";
import { flecks, STAGES } from "./flecks";

/** Meshes per stage, so that neighbours differ. */
const VARIANTS = 3;
const FIELDS = 11;
const [X, Z, EX, EZ, WIDTH, SPREAD, BORN, STRENGTH, VX, VZ, LIFT] = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
];

/** White water, greying into the sea as it goes. Lit like the boats' wakes: flat, rough, no glow. */
export const foamMaterial = (stage: number): Material => {
  const k = stage / (STAGES - 1);
  return {
    baseColor: [0.62 - 0.34 * k, 0.68 - 0.32 * k, 0.7 - 0.29 * k],
    roughness: 0.75,
  };
};

/** The same strips in dry earth: dust driven along the ground. */
export const dustMaterial = (stage: number): Material => {
  const k = stage / (STAGES - 1);
  return { baseColor: [0.24 - 0.1 * k, 0.21 - 0.05 * k, 0.1 - 0.05 * k], roughness: 0.95 };
};

export interface FoamOptions {
  /** Strips at most. */
  room: number;
  /** Seconds a strip of full strength lasts. */
  life: number;
  flakes: number;
  size: readonly [number, number];
}

export function createFoam(
  engine: Engine,
  materials: readonly MaterialId[],
  { room, life, flakes, size }: FoamOptions,
) {
  const records = new Float64Array(room * FIELDS);
  const live = new Uint8Array(room);
  const transforms = engine.createTransforms(room * STAGES);
  const data = new Float32Array(room * STAGES * 16);
  /** The stage a strip's matrix stands in, or -1. */
  const placed = new Int8Array(room).fill(-1);
  const batches: { visible: boolean }[] = [];
  for (let variant = 0; variant < VARIANTS; variant++)
    for (let stage = 0; stage < STAGES; stage++) {
      const mesh = engine.addMesh(flecks(11 + variant * 7, flakes, stage, size));
      const instances: number[] = [];
      for (let i = variant; i < room; i += VARIANTS) instances.push(stage * room + i);
      const batch = engine.addBatch({
        mesh,
        material: materials[stage]!,
        transforms,
        instances: new Uint32Array(instances),
        castsShadow: false,
      });
      batch.visible = false;
      batches.push(batch);
    }
  let head = 0;
  let alive = 0;

  const show = (on: boolean): void => {
    for (let i = 0; i < batches.length; i++) batches[i]!.visible = on;
  };
  const erase = (i: number): void => {
    const stage = placed[i]!;
    if (stage >= 0) data.fill(0, (stage * room + i) * 16, (stage * room + i + 1) * 16);
    placed[i] = -1;
  };

  return {
    get alive(): number {
      return alive;
    },
    /** A new strip in place of the oldest; returns its number. `strength` 0..1: weak ones start thinner. `level`: of the water or ground. */
    add(
      x: number,
      z: number,
      width: number,
      spread: number,
      strength: number,
      now: number,
      vx = 0,
      vz = 0,
      level = 0,
    ): number {
      const i = head;
      head = (head + 1) % room;
      if (!live[i]) alive++;
      live[i] = 1;
      erase(i);
      const o = i * FIELDS;
      records[o + X] = records[o + EX] = x;
      records[o + Z] = records[o + EZ] = z;
      records[o + WIDTH] = width;
      records[o + SPREAD] = spread;
      records[o + BORN] = now;
      records[o + STRENGTH] = strength;
      records[o + VX] = vx;
      records[o + VZ] = vz;
      records[o + LIFT] = level + 0.05 + (i % 7) * 0.003;
      return i;
    },
    /** Where strip `i` now ends. */
    stretch(i: number, x: number, z: number): void {
      records[i * FIELDS + EX] = x;
      records[i * FIELDS + EZ] = z;
    },
    clear(): void {
      if (alive === 0) return;
      live.fill(0);
      placed.fill(-1);
      data.fill(0);
      alive = 0;
      transforms.write(data);
      show(false);
    },
    /** Once a frame. */
    write(now: number): void {
      if (alive === 0) return;
      for (let i = 0; i < room; i++) {
        if (!live[i]) continue;
        const o = i * FIELDS;
        const age = now - records[o + BORN]!;
        const stage = Math.floor((age / life + (1 - records[o + STRENGTH]!) * 0.6) * STAGES);
        if (stage >= STAGES) {
          erase(i);
          live[i] = 0;
          alive--;
          continue;
        }
        const x = records[o + X]!;
        const z = records[o + Z]!;
        let dx = records[o + EX]! - x;
        let dz = records[o + EZ]! - z;
        const long = Math.sqrt(dx * dx + dz * dz);
        if (long < 1e-3) continue;
        const width = records[o + WIDTH]! + records[o + SPREAD]! * age;
        if (placed[i] !== stage) erase(i);
        placed[i] = stage;
        const m = (stage * room + i) * 16;
        const wide = width / long;
        data[m] = dx;
        data[m + 2] = dz;
        data[m + 5] = 1;
        // Across: a quarter turn from along, seen from above.
        data[m + 8] = -dz * wide;
        data[m + 10] = dx * wide;
        dx = records[o + VX]! * age;
        dz = records[o + VZ]! * age;
        data[m + 12] = x + dx;
        data[m + 13] = records[o + LIFT]!;
        data[m + 14] = z + dz;
        data[m + 15] = 1;
      }
      transforms.write(data);
      show(alive > 0);
    },
  };
}
export type Foam = ReturnType<typeof createFoam>;
