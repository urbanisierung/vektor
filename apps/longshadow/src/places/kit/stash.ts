/**
 * Close shapes that come and go, for phones: all places together take more than a phone's page may hold. They are built
 * at the start as everywhere, then wait in the browser's storage, not in memory, until the camera comes near.
 */
import type { Batch, BatchDesc, Engine, MeshData, MeshId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";

/** Metres before `far` at which shapes are fetched, and by which they outstay it: four seconds of gliding. */
const AHEAD = 60;
const SLACK = 40;

export const wanted = (distance: number, far: number, held: boolean): boolean =>
  distance < far + AHEAD + (held ? SLACK : 0);

export interface Shelf {
  put(key: string, data: ArrayBuffer): Promise<void>;
  get(key: string): Promise<ArrayBuffer | undefined>;
}

const url = (key: string): string => `./shapes/${key}`;

/** The browser's storage for responses: not on the page's heap. Undefined where there is none, as on plain http. */
export async function openShelf(): Promise<Shelf | undefined> {
  try {
    const cache = await caches.open("longshadow-shapes");
    // Another build may have left more.
    for (const old of await cache.keys()) await cache.delete(old);
    return {
      put: (key, data) => cache.put(url(key), new Response(data)),
      get: async (key) => (await cache.match(url(key)))?.arrayBuffer(),
    };
  } catch {
    return undefined;
  }
}

export type Piece = Omit<BatchDesc, "mesh">;

interface Item {
  key: string;
  piece: Piece;
  /** Vertex floats; the indices follow. */
  split: number;
  /** Only while it is not stored. */
  data?: ArrayBuffer;
}
interface Group {
  at: V3;
  far: number;
  bytes: number;
  items: Item[];
  /** Far shapes shown close by while the near ones are missing. */
  standIns: Batch[];
  state: "away" | "coming" | "here";
  meshes: MeshId[];
  batches: Batch[];
}

/** Bytes in the engine: packed vertices, 16-bit indices, and the clusters' records. */
const packedBytes = ({ vertices, indices }: MeshData): number =>
  (vertices.length / 8) * 16 + indices.length * (vertices.length / 8 < 65_536 ? 2.4 : 4.4);

/** The most bytes that are there at once when the camera is at one of the groups. */
export function mostAtOnce(groups: readonly { at: V3; far: number; bytes: number }[]): number {
  return Math.max(
    0,
    ...groups.map((here) =>
      groups.reduce((sum, { at, far, bytes }) => {
        const d = Math.hypot(at[0] - here.at[0], at[1] - here.at[1], at[2] - here.at[2]);
        // From the group's edge it is nearer to the next one.
        return d < far + AHEAD + SLACK ? sum + bytes : sum;
      }, 0),
    ),
  );
}

export type Stash = ReturnType<typeof createStash>;

export function createStash(engine: Engine, shelf: Shelf) {
  const groups: Group[] = [];
  const storing: Promise<void>[] = [];
  let count = 0;
  let frame = 0;

  const near = ({ at, far, state }: Group): boolean => {
    const [x, y, z] = engine.camera.position as unknown as V3;
    return wanted(Math.hypot(at[0] - x, at[1] - y, at[2] - z), far, state === "here");
  };
  const fetch = async (group: Group): Promise<void> => {
    const buffers = await Promise.all(
      group.items.map(({ data, key }) => data ?? shelf.get(key).catch(() => undefined)),
    );
    // Lost, and tried again, or she is elsewhere by now, as after loading a game: the far shapes stay.
    if (buffers.some((b) => !b) || !near(group)) return void (group.state = "away");
    group.meshes = group.items.map(({ split }, i) =>
      engine.addMesh({
        vertices: new Float32Array(buffers[i]!, 0, split),
        indices: new Uint32Array(buffers[i]!, split * 4),
      }),
    );
    // All at once: each change of the scene draws the shadows of standing things anew.
    group.batches = group.items.map(({ piece }, i) =>
      engine.addBatch({ ...piece, mesh: group.meshes[i]! }),
    );
    for (const batch of group.standIns) batch.visible = false;
    group.state = "here";
  };
  const drop = (group: Group): void => {
    for (const batch of group.batches) engine.removeBatch(batch);
    for (const mesh of group.meshes) engine.removeMesh(mesh);
    group.meshes = [];
    group.batches = [];
    for (const batch of group.standIns) batch.visible = true;
    group.state = "away";
  };
  /** Fetches and drops; what is on its way. */
  const look = (): Promise<void>[] => {
    const coming: Promise<void>[] = [];
    for (const group of groups) {
      const wants = near(group);
      if (wants && group.state === "away") {
        group.state = "coming";
        coming.push(fetch(group));
      } else if (!wants && group.state === "here") drop(group);
    }
    return coming;
  };

  return {
    /** Takes the shapes of one site. `data` is not kept. */
    keep(
      at: V3,
      far: number,
      shapes: readonly { data: MeshData; piece: Piece }[],
      standIns: Batch[],
    ): void {
      let bytes = 0;
      const items = shapes.map(({ data, piece }): Item => {
        bytes += packedBytes(data);
        const joined = new Uint8Array(data.vertices.byteLength + data.indices.byteLength);
        const { vertices: v, indices: i } = data;
        joined.set(new Uint8Array(v.buffer, v.byteOffset, v.byteLength));
        joined.set(new Uint8Array(i.buffer, i.byteOffset, i.byteLength), v.byteLength);
        const item: Item = {
          key: String(count++),
          piece,
          split: v.length,
          data: joined.buffer,
        };
        // Refused, as with a full disk: then it stays on the heap.
        const put = shelf.put(item.key, joined.buffer).then(
          () => void delete item.data,
          () => {},
        );
        storing.push(put);
        return item;
      });
      groups.push({ at, far, bytes, items, standIns, state: "away", meshes: [], batches: [] });
    },
    /** Before the first frame, when all is built. `others`: bytes for what else comes and goes. */
    async ready(others = 0): Promise<void> {
      await Promise.all(storing);
      storing.length = 0;
      engine.reserveMeshes(mostAtOnce(groups) * 1.05 + others);
    },
    /** Once per frame. */
    update(): void {
      if (frame++ % 20 === 0) look();
    },
    /** Until everything near the camera is there. */
    async settle(): Promise<void> {
      await Promise.all(look());
    },
  };
}
