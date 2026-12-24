/** All buildings of one kind: their meshes once, a matrix for each that stands and each of its moving parts. */
import type { Batch, Engine, MaterialId, MeshId, Transforms } from "@vektor/engine";
import type { Level, Moving, Now } from "./kit/model";
import type { StuffName } from "./kit/stuffs";
import type { Made } from "./worker";

/** Metres from the camera where a finer level ends and the next begins; phones: closer. */
const FINE = 140;
const NEAR = 450;
const LEAN = 0.5;

/** One that stands: place, way back from the road, and what its moving parts need. */
export interface Standing {
  id: number;
  item: number;
  x: number;
  y: number;
  z: number;
  bx: number;
  bz: number;
  /** 0..1 */
  built: number;
  seed: number;
  open: number;
  /** Until when its gates stay open, seconds. */
  until: number;
}

interface Part {
  move: Moving["move"] | null;
  transforms: Transforms;
  data: Float32Array<ArrayBuffer>;
  batches: Batch[];
}

const local = new Float32Array(16);

export function createCrew(
  engine: Engine,
  moving: readonly Moving[],
  material: (stuff: StuffName) => MaterialId,
  lean: boolean,
) {
  const reach = lean ? LEAN : 1;
  /** Meshes that are not on the GPU yet, and those that are. */
  let waiting: {
    part: number;
    stuff: StuffName;
    level: Level;
    mesh: MeshId | null;
    make(): MeshId;
  }[] = [];
  const pieces: { part: number; stuff: StuffName; level: Level; mesh: MeshId }[] = [];
  let parts: Part[] = [];
  let capacity = 0;
  let count = 0;
  let list: readonly Standing[] = [];
  let ready = false;
  let stale = false;

  const add = ({ part, stuff, level, mesh }: (typeof pieces)[number]): void => {
    const to = parts[part]!;
    to.batches.push(
      engine.addBatch({
        mesh,
        material: material(stuff),
        transforms: to.transforms,
        instances: Uint32Array.from({ length: capacity }, (_, i) => i),
        castsShadow: level !== "fine",
        ...(level === "fine" && { far: FINE * reach }),
        ...(level === "near" && { far: NEAR * reach }),
        ...(level === "far" && { near: NEAR * reach }),
      }),
    );
  };
  /** Room for more: new matrices, and new batches of the same meshes. What was there draws nothing from now on. */
  const grow = (wanted: number): void => {
    capacity = Math.max(2, capacity);
    while (capacity < wanted) capacity *= 4;
    for (const part of parts) for (const batch of part.batches) batch.visible = false;
    parts = [null, ...moving].map((m) => ({
      move: m && m.move,
      transforms: engine.createTransforms(capacity),
      data: new Float32Array(capacity * 16),
      batches: [],
    }));
    for (const piece of pieces) add(piece);
  };
  const write = (
    k: number,
    now: Now | null,
    set: ((now: Now, s: Standing) => void) | null,
  ): void => {
    const part = parts[k]!;
    const { data, move } = part;
    for (let i = 0; i < count; i++) {
      const s = list[i]!;
      local.fill(0);
      local[0] = local[5] = local[10] = local[15] = 1;
      if (move && now && set) {
        set(now, s);
        move(local, now);
      }
      const o = i * 16;
      // The model's axes in the world: x is (bz, -bx), z is (bx, bz).
      for (let c = 0; c < 16; c += 4) {
        const [x, z] = [local[c]!, local[c + 2]!];
        data[o + c] = s.bz * x + s.bx * z;
        data[o + c + 1] = local[c + 1]!;
        data[o + c + 2] = s.bz * z - s.bx * x;
        data[o + c + 3] = 0;
      }
      data[o + 12] = data[o + 12]! + s.x;
      data[o + 13] = data[o + 13]! + s.y;
      data[o + 14] = data[o + 14]! + s.z;
      data[o + 15] = 1;
    }
    data.fill(0, count * 16);
    part.transforms.write(data);
  };

  return {
    /** Whether all of it is on the GPU. */
    get ready(): boolean {
      return ready;
    },
    get waits(): boolean {
      return waiting.length > 0;
    },
    get list(): readonly Standing[] {
      return list;
    },
    deliver(made: Made): void {
      waiting = made.parts.flatMap((some, part) =>
        some.map(({ stuff, level, vertices, indices }) => ({
          part,
          stuff,
          level,
          mesh: null,
          make: () => engine.addMesh({ vertices, indices }),
        })),
      );
    },
    /** One mesh to the GPU: never more in a frame. Nothing is shown before the last. */
    take(): void {
      const next = waiting.pop();
      if (next)
        pieces.push({ part: next.part, stuff: next.stuff, level: next.level, mesh: next.make() });
      if (waiting.length > 0) return;
      ready = true;
      stale = true;
    },
    stand(standing: readonly Standing[]): void {
      list = standing;
      stale = true;
    },
    /** `sink`: how far what is not yet built is still in the ground is in `y` of the list already. */
    update(now: Now, set: (now: Now, s: Standing) => void): void {
      if (!ready) return;
      if (stale) {
        stale = false;
        count = list.length;
        if (count > capacity) grow(count);
        if (capacity > 0) write(0, null, null);
      }
      if (count === 0 && capacity === 0) return;
      for (let k = 1; k < parts.length; k++) write(k, now, set);
    },
  };
}
export type Crew = ReturnType<typeof createCrew>;
