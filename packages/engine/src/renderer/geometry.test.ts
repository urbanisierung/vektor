import { describe, expect, it } from "vite-plus/test";
import {
  BatchFlag,
  batchFlags,
  createArena,
  createGeometry,
  createParcel,
  createPool,
  CUT_BIT,
  ditherKeeps,
  HEADER_WORDS,
  levelFade,
  MOVES_BIT,
  PARCEL,
  SCATTER_CAPACITY,
  SCATTERED_BIT,
  STATIC_BIT,
  writePieces,
  writeScatter,
} from "./geometry";
import { type Transforms } from "../api";

describe("arena", () => {
  it("hands out consecutive ranges", () => {
    const arena = createArena(8);
    expect([arena.alloc(3), arena.alloc(5)]).toEqual([0, 3]);
    expect([arena.used, arena.capacity]).toEqual([8, 8]);
  });

  it("doubles until the request fits", () => {
    const arena = createArena(8);
    arena.alloc(6);
    expect(arena.alloc(40)).toBe(6);
    expect(arena.capacity).toBe(64);
  });

  it("a large one grows in steps instead of doubling", () => {
    const arena = createArena(1 << 24);
    arena.alloc((1 << 24) + 1);
    expect(arena.capacity).toBe((1 << 24) + (1 << 21));
  });

  it("allows empty ranges", () => {
    const arena = createArena(4);
    expect([arena.alloc(0), arena.used, arena.capacity]).toEqual([0, 0, 4]);
  });
});

const source = (over: Partial<Parameters<typeof writePieces>[0][number]> = {}) => ({
  clusterAt: 100,
  clusterCount: 2,
  transformAt: 10,
  instances: new Uint32Array([0, 3]),
  material: 5,
  isStatic: false,
  ...over,
});

describe("pieces", () => {
  it("pairs every cluster with every instance", () => {
    const { data, count } = writePieces([source()], new Uint32Array(0));
    expect(count).toBe(4);
    expect(Array.from(data.subarray(0, 16))).toEqual([
      100, 10, 5, 0, 112, 10, 5, 0, 100, 13, 5, 0, 112, 13, 5, 0,
    ]);
  });

  it("numbers batches, marks static ones and skips empty meshes", () => {
    const { data, count } = writePieces(
      [source({ clusterCount: 0 }), source({ clusterCount: 1, isStatic: true })],
      new Uint32Array(64),
    );
    expect(count).toBe(2);
    expect([data[2], data[3]]).toEqual([(5 | STATIC_BIT) >>> 0, 1]);
  });

  it("reuses an array that is large enough", () => {
    const out = new Uint32Array(64);
    expect(writePieces([source()], out).data).toBe(out);
    expect(writePieces([], out).count).toBe(0);
  });
});

describe("batch flags", () => {
  it("separates opaque from transparent", () => {
    const { visible, opaque, transparent, castsShadow } = BatchFlag;
    expect(batchFlags(true, 1, true, false)).toBe(visible | opaque | castsShadow);
    expect(batchFlags(true, 0.5, false, false)).toBe(visible | transparent);
    expect(batchFlags(false, 1, false, true)).toBe(opaque | BatchFlag.static);
    // The room sits above the flags, plus one: 0 is no room.
    expect(batchFlags(true, 1, false, false, 31)).toBe((32 << 8) | visible | opaque);
  });
});

// What cull.wgsl and vertex.wgsl do, mirrored.
const drawn = (distance: number, noise: number, near: number, far: number): boolean => {
  const word = levelFade(distance, near, far);
  return word !== null && ditherKeeps(noise, word);
};

describe("levels of detail", () => {
  it("leaves scattered batches out of the fixed pieces", () => {
    const { count } = writePieces([source({ far: 20 }), source({ near: 5 })], new Uint32Array(0));
    expect(count).toBe(0);
  });

  it("lists every instance of a scattered batch once, with what a piece of it needs", () => {
    const { data, count, pieces } = writeScatter(
      [source(), source({ far: 20, isStatic: true, material: 5 | CUT_BIT })],
      new Uint32Array(0),
    );
    expect([count, pieces]).toEqual([2, 4]);
    const word = (5 | CUT_BIT | STATIC_BIT | SCATTERED_BIT) >>> 0;
    expect(Array.from(data.subarray(0, 10))).toEqual([1, 10, 100, 2, word, 1, 13, 100, 2, word]);
  });

  it("bounds the scattered pieces", () => {
    const instances = new Uint32Array(SCATTER_CAPACITY);
    expect(writeScatter([source({ far: 9, instances })], new Uint32Array(0)).pieces).toBe(
      SCATTER_CAPACITY,
    );
  });

  it("hands every pixel to exactly one of two levels around their limit", () => {
    // Collected and compared once: 116,000 calls of `expect` take seconds.
    const wrong: [number, number][] = [];
    for (let d = 20; d < 32; d += 0.01) {
      for (let noise = 0; noise < 1; noise += 1 / 97) {
        if (drawn(d, noise, 0, 25) === drawn(d, noise, 25, 0)) wrong.push([d, noise]);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("needs no discard outside the bands, and the last level fades away", () => {
    expect(levelFade(10, 0, 25)).toBe(0);
    expect(levelFade(30, 25, 0)).toBe(0);
    expect(levelFade(24, 25, 0)).toBeNull();
    expect(levelFade(28, 0, 25)).toBeNull();
    expect(levelFade(26, 0, 25)).not.toBe(0);
    expect(drawn(26, 0.999, 0, 25)).toBe(true);
    expect(drawn(26, 0, 0, 25)).toBe(false);
  });
});

const fakeDevice = (): GPUDevice => {
  Object.assign(globalThis, {
    GPUBufferUsage: { STORAGE: 1, COPY_SRC: 2, COPY_DST: 4 },
  });
  return {
    createBuffer: ({ label, size }: GPUBufferDescriptor) => ({ label, size, destroy() {} }),
    createCommandEncoder: () => ({ copyBufferToBuffer() {}, finish: () => ({}) }),
    queue: { writeBuffer() {}, submit() {} },
  } as unknown as GPUDevice;
};
const triangle = {
  vertices: new Float32Array([
    0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1,
  ]),
  indices: new Uint32Array([0, 1, 2]),
};
const sceneWith = (
  material: { cutout?: number; sway?: number; translucency?: number } = {},
  levels: { near?: number; far?: number } = {},
) => {
  const geometry = createGeometry(fakeDevice());
  const transforms: Transforms = geometry.createTransforms(1);
  const batch = geometry.addBatch({
    mesh: geometry.addMesh(triangle),
    material: geometry.addMaterial({ baseColor: [1, 1, 1], ...material }),
    transforms,
    instances: new Uint32Array([0]),
    ...levels,
  });
  geometry.update();
  return { geometry, batch };
};

describe("what a scene needs", () => {
  it("asks nothing extra of a plain scene", () => {
    const { geometry } = sceneWith();
    expect([geometry.cuts, geometry.plants, geometry.scatterCount]).toEqual([false, false, 0]);
    expect(geometry.pieceBound).toBe(geometry.pieceCount);
  });

  it("cuts for a visible cut-out or scattered batch", () => {
    const { geometry, batch } = sceneWith({ cutout: 0.5 });
    expect([geometry.cuts, geometry.plants]).toEqual([true, true]);
    batch.visible = false;
    geometry.update();
    expect(geometry.cuts).toBe(false);
    const far = sceneWith({}, { far: 10 }).geometry;
    expect([far.cuts, far.pieceCount, far.pieceBound, far.scatterCount]).toEqual([true, 0, 1, 1]);
  });

  it("needs the frame's words for what sways, without cutting", () => {
    const { geometry } = sceneWith({ sway: 0.3 });
    expect([geometry.cuts, geometry.plants]).toEqual([false, true]);
  });

  it("keeps the header free for the frame, and materials within 16 bits", () => {
    expect([HEADER_WORDS, MOVES_BIT, CUT_BIT]).toEqual([32, 1 << 30, 1 << 28]);
    const geometry = createGeometry(fakeDevice());
    for (let i = 0; i < 65536; i++) geometry.addMaterial({ baseColor: [1, 1, 1] });
    expect(() => geometry.addMaterial({ baseColor: [1, 1, 1] })).toThrow(RangeError);
  });
});

const pooled = (chunk: number) => {
  const arena = createArena(1024);
  return { arena, pool: createPool((size) => arena.alloc(size), chunk) };
};

describe("pool", () => {
  it("takes a chunk and hands out what was given back before taking another", () => {
    const { arena, pool } = pooled(100);
    const [a, b] = [pool.alloc(40), pool.alloc(40)];
    pool.free(a, 40);
    expect(pool.alloc(40)).toBe(a);
    expect([b, arena.used]).toEqual([40, 100]);
  });

  it("joins neighbours, also across chunks", () => {
    const { arena, pool } = pooled(100);
    const [a, b, c] = [pool.alloc(60), pool.alloc(60), pool.alloc(60)];
    for (const at of [a, c, b]) pool.free(at, 60);
    expect(pool.alloc(180)).toBe(a);
    expect(arena.used).toBeLessThanOrEqual(220);
  });
});

/** Adds one mesh with its batch at a time. */
const added = (packed: boolean) => {
  const geometry = createGeometry(fakeDevice(), packed);
  const material = geometry.addMaterial({ baseColor: [1, 1, 1] });
  const transforms = geometry.createTransforms(1);
  const add = () => {
    const mesh = geometry.addMesh(triangle);
    const batch = geometry.addBatch({
      mesh,
      material,
      transforms,
      instances: new Uint32Array([0]),
    });
    return { mesh, batch };
  };
  return { geometry, add };
};

describe("removed meshes", () => {
  it.each([false, true])("give their words to the next ones (packed: %s)", (packed) => {
    const { geometry, add } = added(packed);
    const [first, second] = [add(), add()];
    geometry.update();
    const end = geometry.allocWords(0);
    geometry.removeBatch(first.batch);
    geometry.removeMesh(first.mesh);
    geometry.update();
    expect(geometry.pieceCount).toBe(1);
    add();
    geometry.update();
    expect([geometry.pieceCount, geometry.allocWords(0)]).toEqual([2, end]);
    expect(() => geometry.removeMesh(first.mesh)).toThrow("unknown mesh");
    expect(() => geometry.removeMesh(second.mesh)).toThrow("still shows");
    expect(() => geometry.removeBatch(first.batch)).toThrow("not a batch");
  });

  it("puts meshes into the room kept for them", () => {
    const geometry = createGeometry(fakeDevice());
    geometry.reserveMeshes(4096);
    const end = geometry.allocWords(0);
    geometry.addMesh(triangle);
    expect(geometry.allocWords(0)).toBe(end);
  });
});

describe("skinned copies", () => {
  it("give all their words back when they are removed", () => {
    const geometry = createGeometry(fakeDevice(), true);
    geometry.reserveMeshes(1 << 22);
    const mesh = geometry.addMesh(triangle);
    const skinAt = geometry.allocMesh(6);
    const copy = geometry.addSkinnedCopy(mesh);
    copy.hold();
    const end = geometry.allocWords(0);
    geometry.removeSkinnedCopy(copy);
    geometry.freeMesh(skinAt, 6);
    geometry.removeMesh(mesh);
    const next = geometry.addMesh(triangle);
    expect(geometry.allocMesh(6)).toBe(skinAt);
    const again = geometry.addSkinnedCopy(next);
    again.hold();
    expect([again.clusterAt, again.vertexAt]).toEqual([copy.clusterAt, copy.vertexAt]);
    expect(geometry.allocWords(0)).toBe(end);
    expect(() => geometry.removeMesh(copy.mesh)).toThrow("unknown mesh");
  });

  it("hold vertices only while asked, and give them back", () => {
    const geometry = createGeometry(fakeDevice());
    const mesh = geometry.addMesh(triangle);
    const [a, b, c] = [0, 1, 2].map(() => geometry.addSkinnedCopy(mesh));
    expect(a!.held).toBe(false);
    a!.hold();
    b!.hold();
    const at = a!.vertexAt;
    expect([a!.previousAt, b!.vertexAt === at]).toEqual([at + 24, false]);
    a!.release();
    c!.hold();
    expect([a!.held, c!.vertexAt]).toEqual([false, at]);
  });
});

const written = () => {
  const writes: [number, number[]][] = [];
  const parcel = createParcel((at, data, size = data.length) => {
    writes.push([at, Array.from(data.subarray(0, size))]);
  });
  return { writes, parcel };
};

describe("parcels", () => {
  it("puts writes that follow one another together", () => {
    const { writes, parcel } = written();
    parcel.add(4, new Uint32Array([1, 2]));
    parcel.add(6, new Uint8Array([3, 0, 0, 0]));
    parcel.add(9, new Uint32Array([5]));
    expect(writes).toEqual([[4, [1, 2, 3]]]);
    parcel.send();
    parcel.send();
    expect(writes.slice(1)).toEqual([[9, [5]]]);
  });

  it("keeps the order when a place is written again, or a large one comes between", () => {
    const { writes, parcel } = written();
    parcel.add(4, new Uint32Array([1]));
    parcel.add(4, new Uint32Array([2]));
    parcel.add(5, new Uint32Array(PARCEL).fill(7));
    parcel.add(5, new Uint32Array([3]));
    parcel.send();
    expect(writes.map(([at, data]) => [at, data.length, data[0]])).toEqual([
      [4, 1, 1],
      [4, 1, 2],
      [5, PARCEL, 7],
      [5, 1, 3],
    ]);
  });
});

describe("the box around the static world", () => {
  it("follows what is added, hidden and written later", () => {
    const { geometry, batch } = sceneWith();
    const box = new Float32Array(6);
    const transforms = geometry.createTransforms(1);
    const matrix = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 5, 0, 0, 1]);
    geometry.addBatch({
      mesh: geometry.addMesh(triangle),
      material: geometry.addMaterial({ baseColor: [1, 1, 1] }),
      transforms,
      instances: new Uint32Array([0]),
    });
    geometry.staticBounds(box);
    expect(box[0]).toBe(Infinity); // nobody has written where it stands
    transforms.write(matrix);
    geometry.staticBounds(box);
    expect([...box]).toEqual([5, 0, 0, 6, 1, 0]);
    transforms.write(matrix); // it moves: no part of the static world
    geometry.staticBounds(box);
    expect(box[0]).toBe(Infinity);
    batch.visible = false;
    geometry.staticBounds(box);
    expect(box[0]).toBe(Infinity);
  });
});

it("a survey finds glass and cut-outs before the first frame", () => {
  const geometry = createGeometry(fakeDevice());
  const add = (material: { opacity?: number; cutout?: number }) =>
    geometry.addBatch({
      mesh: geometry.addMesh(triangle),
      material: geometry.addMaterial({ baseColor: [1, 1, 1], ...material }),
      transforms: geometry.createTransforms(1),
      instances: new Uint32Array([0]),
    });
  add({ opacity: 0.4 });
  expect(geometry.survey()).toEqual({ cut: false, glass: true });
  add({ cutout: 0.5 });
  expect(geometry.survey()).toEqual({ cut: true, glass: true });
});
