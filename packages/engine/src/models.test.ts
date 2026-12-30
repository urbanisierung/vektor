import { describe, expect, it, vi } from "vite-plus/test";
import type { Engine } from "./api";
import { meshProblem } from "./meshes";
import { planLayers } from "./model/layers";
import { createPlayer, sample } from "./model/play";
import { createModels, loadModel, type ModelData, type ModelTrack } from "./models";

type Json = Record<string, unknown>;
type Data = Float32Array | Uint16Array | Uint8Array | Uint32Array;

/** A .glb around `json`; accessor i holds `data[i]`. */
function glb(json: Json, data: readonly [Data, string, Json?][] = []): ArrayBuffer {
  let size = 0;
  const views: Json[] = [];
  const accessors = data.map(([d, type, more], i) => {
    const width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type]!;
    views.push({ buffer: 0, byteOffset: size, byteLength: d.byteLength });
    size += Math.ceil(d.byteLength / 4) * 4;
    const componentType =
      d instanceof Float32Array
        ? 5126
        : d instanceof Uint16Array
          ? 5123
          : d instanceof Uint8Array
            ? 5121
            : 5125;
    return { bufferView: i, componentType, count: d.length / width, type, ...more };
  });
  const text = new TextEncoder().encode(
    JSON.stringify({
      asset: { version: "2.0" },
      ...(data.length > 0 && { buffers: [{ byteLength: size }], bufferViews: views, accessors }),
      ...json,
    }),
  );
  const long = Math.ceil(text.length / 4) * 4;
  const file = new Uint8Array(28 + long + size).fill(32, 20, 20 + long);
  const view = new DataView(file.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, file.length, true);
  view.setUint32(12, long, true);
  view.setUint32(16, 0x4e4f534a, true);
  file.set(text, 20);
  view.setUint32(20 + long, size, true);
  view.setUint32(24 + long, 0x004e4942, true);
  let at = 28 + long;
  for (const [d] of data) {
    file.set(new Uint8Array(d.buffer, d.byteOffset, d.byteLength), at);
    at += Math.ceil(d.byteLength / 4) * 4;
  }
  return file.buffer;
}

const corners = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
const up = new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]);
const mesh = (attributes: Json, more: Json = {}): Json => ({
  meshes: [{ primitives: [{ attributes, ...more }] }],
});
const scene = (nodes: Json[], roots = [0]): Json => ({ nodes, scenes: [{ nodes: roots }] });
const positions = (d: ModelData, part = 0): number[][] => {
  const { vertices } = d.parts[part]!.mesh;
  return Array.from({ length: vertices.length / 8 }, (_, i) => [
    ...vertices.subarray(i * 8, i * 8 + 3),
  ]);
};

const at = (index: number) => ({ index });

const track = (more: Partial<ModelTrack>): ModelTrack => ({
  node: 0,
  at: 0,
  times: new Float32Array([0, 1, 2]),
  values: new Float32Array([0, 0, 0, 10, 0, 0, 10, 4, 0]),
  kind: "linear",
  ...more,
});

const rest = (x: number): Float32Array<ArrayBuffer> =>
  new Float32Array([x, 0, 0, 0, 0, 0, 1, 1, 1, 1]);

const placeOf = (p: ReturnType<typeof createPlayer>, node = 0): number => p.worlds[node * 16 + 12]!;

const fake = () => {
  let id = 0;
  const written: Float32Array[] = [];
  const characters: { visible: boolean; matrices: Float32Array }[] = [];
  const engine = {
    context: { quality: { tier: "high" } },
    setMaterialTextures: vi.fn(),
    addMaterial: vi.fn(() => id++),
    addMesh: vi.fn(() => id++),
    addSkin: vi.fn<(desc: { weights: Uint8Array }) => number>(() => id++),
    addBatch: vi.fn<(desc: { instances: Uint32Array }) => { visible: boolean }>(() => ({
      visible: true,
    })),
    removeBatch: vi.fn(),
    removeMesh: vi.fn(),
    removeSkin: vi.fn(),
    createTransforms: vi.fn(() => ({
      write: (m: Float32Array) => written.push(m.slice()),
    })),
    addCharacter: vi.fn((_skin: number, _material: number, like?: (typeof characters)[number]) => {
      const c = { visible: true, matrices: like?.matrices ?? new Float32Array(32) };
      characters.push(c);
      return c;
    }),
  };
  return { engine: engine as unknown as Engine, calls: engine, written, characters };
};

const moved = (x: number) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, 0, 1];

describe("reading a file", () => {
  it("makes flat normals and drops triangles without an area", async () => {
    const d = await loadModel(
      glb({ ...mesh({ POSITION: 0 }, { indices: 1 }), ...scene([{ mesh: 0 }]) }, [
        [corners, "VEC3"],
        [new Uint16Array([0, 1, 2, 0, 0, 1]), "SCALAR"],
      ]),
    );
    expect(positions(d)).toEqual([
      [0, 0, 0],
      [1, 0, 0],
      [0, 1, 0],
    ]);
    expect([...d.parts[0]!.mesh.vertices.subarray(3, 6)]).toEqual([0, 0, 1]);
    expect(d.parts[0]!.mesh.indices).toHaveLength(3);
    expect(meshProblem(d.parts[0]!.mesh)).toBeNull();
    expect([d.min, d.max]).toEqual([
      [0, 0, 0],
      [1, 1, 0],
    ]);
  });

  it("reads strips, fans, interleaved and sparse data and bytes as shares", async () => {
    const square = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0]);
    for (const [mode, order] of [
      [5, [0, 1, 2, 3]],
      [6, [0, 1, 3, 2]],
    ] as const) {
      const d = await loadModel(
        glb({ ...mesh({ POSITION: 0 }, { indices: 1, mode }), ...scene([{ mesh: 0 }]) }, [
          [square, "VEC3"],
          [new Uint16Array(order), "SCALAR"],
        ]),
      );
      expect(d.parts[0]!.mesh.indices).toHaveLength(6);
      const { vertices } = d.parts[0]!.mesh;
      for (let i = 5; i < vertices.length; i += 8) expect(vertices[i]).toBe(1);
    }
    // Position and uv in turn, uv as normalized bytes; the third corner replaced.
    const rows = new Uint8Array(3 * 16);
    const view = new DataView(rows.buffer);
    for (let i = 0; i < 3; i++) {
      for (let k = 0; k < 3; k++) view.setFloat32(i * 16 + k * 4, corners[i * 3 + k]!, true);
      rows[i * 16 + 12] = 255;
      rows[i * 16 + 13] = 51;
    }
    const d = await loadModel(
      glb(
        {
          ...mesh({ POSITION: 0, TEXCOORD_0: 1 }),
          ...scene([{ mesh: 0 }]),
          bufferViews: [
            { buffer: 0, byteOffset: 0, byteLength: 48, byteStride: 16 },
            { buffer: 0, byteOffset: 48, byteLength: 4 },
            { buffer: 0, byteOffset: 52, byteLength: 12 },
          ],
          accessors: [
            {
              bufferView: 0,
              componentType: 5126,
              count: 3,
              type: "VEC3",
              sparse: {
                count: 1,
                indices: { bufferView: 1, componentType: 5121 },
                values: { bufferView: 2 },
              },
            },
            {
              bufferView: 0,
              byteOffset: 12,
              componentType: 5121,
              normalized: true,
              count: 3,
              type: "VEC2",
            },
          ],
        },
        [
          [rows, "SCALAR"],
          [new Uint8Array([2]), "SCALAR"],
          [new Float32Array([0, 7, 0]), "VEC3"],
        ],
      ),
    );
    expect(positions(d)[2]).toEqual([0, 7, 0]);
    expect(d.parts[0]!.mesh.vertices[6]).toBe(1);
    expect(d.parts[0]!.mesh.vertices[7]).toBeCloseTo(0.2);
  });

  it("puts parents before children and turns mirrored parts the right way round", async () => {
    const d = await loadModel(
      glb(
        {
          ...mesh({ POSITION: 0, NORMAL: 1 }),
          ...scene(
            [
              { name: "child", mesh: 0, scale: [-1, 1, 1] },
              {
                name: "root",
                children: [0],
                matrix: [0, 0, -2, 0, 0, 2, 0, 0, 2, 0, 0, 0, 5, 6, 7, 1],
              },
            ],
            [1],
          ),
        },
        [
          [corners, "VEC3"],
          [up, "VEC3"],
        ],
      ),
    );
    expect(d.nodes.map((n) => [n.name, n.parent])).toEqual([
      ["root", -1],
      ["child", 0],
    ]);
    // A quarter turn about y, twice as large.
    const [x, y, z, , qy, , qw, sx] = [...d.nodes[0]!.rest];
    expect([x, y, z, sx]).toEqual([5, 6, 7, 2]);
    expect([qy, qw]).toEqual([expect.closeTo(Math.SQRT1_2), expect.closeTo(Math.SQRT1_2)]);
    // A mirror turns the winding, so the indices are turned before.
    expect(meshProblem(d.parts[0]!.mesh)).toBe("triangle 0 faces inward");
    expect(d.min).toEqual([expect.closeTo(5), 6, expect.closeTo(7)]);
    expect(d.max).toEqual([expect.closeTo(5), 8, expect.closeTo(9)]);
  });

  it("gives both sides to what has two, and moves uv", async () => {
    const d = await loadModel(
      glb(
        {
          ...mesh({ POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, { material: 0 }),
          ...scene([{ mesh: 0 }]),
          materials: [
            {
              doubleSided: true,
              pbrMetallicRoughness: {
                baseColorTexture: {
                  index: 0,
                  extensions: { KHR_texture_transform: { offset: [0.5, 0], scale: [2, 3] } },
                },
              },
            },
          ],
          textures: [{ source: 0 }],
          images: [{ uri: "data:image/png;base64,AAAA" }],
        },
        [
          [corners, "VEC3"],
          [up, "VEC3"],
          [new Float32Array([1, 1, 1, 1, 1, 1]), "VEC2"],
        ],
      ),
    );
    const { mesh: m } = d.parts[0]!;
    expect(m.vertices).toHaveLength(6 * 8);
    expect(m.vertices[3 * 8 + 5]).toBe(-1);
    expect(meshProblem(m)).toBeNull();
    expect([m.vertices[6], m.vertices[7]]).toEqual([2.5, 3]);
    expect(d.images[0]!.size).toBe(3);
  });

  it("says what is wrong", async () => {
    await expect(loadModel(new TextEncoder().encode("hello").buffer)).rejects.toThrow("no .glb");
    await expect(
      loadModel(glb({ extensionsRequired: ["KHR_draco_mesh_compression"] })),
    ).rejects.toThrow("without Draco");
    await expect(loadModel(glb({ asset: { version: "1.0" } }))).rejects.toThrow("version 2");
    await expect(
      loadModel(
        glb({ ...mesh({ POSITION: 0 }, { indices: 1 }), ...scene([{ mesh: 0 }]) }, [
          [corners, "VEC3"],
          [new Uint16Array([0, 1, 9]), "SCALAR"],
        ]),
      ),
    ).rejects.toThrow("beyond the vertices");
    const cut = glb(mesh({ POSITION: 0 }), [[corners, "VEC3"]]);
    await expect(loadModel(cut.slice(0, cut.byteLength - 8))).rejects.toThrow("cut off");
    const beside = {
      buffers: [{ uri: "a.bin", byteLength: 4 }],
      bufferViews: [{ buffer: 0, byteLength: 4 }],
    };
    await expect(loadModel(glb(beside))).rejects.toThrow("lies beside the file");
  });

  it("reads an empty file, and notes what it leaves out", async () => {
    expect((await loadModel(glb({}))).parts).toEqual([]);
    const d = await loadModel(
      glb({ ...mesh({ POSITION: 0 }, { mode: 1 }), ...scene([{ mesh: 0 }]) }, [[corners, "VEC3"]]),
    );
    expect(d.notes).toEqual(["points and lines"]);
    expect(d.min).toEqual([0, 0, 0]);
  });
});

describe("materials", () => {
  const png = { uri: "data:image/png;base64,AAAA" };
  const load = (materials: Json[]) =>
    loadModel(
      glb({
        materials,
        images: [png, png, png],
        textures: [{ source: 0 }, { source: 1 }, { source: 2 }],
      }),
    );

  it("share a layer when their images are the same", async () => {
    const pbr = { baseColorTexture: at(0), metallicRoughnessTexture: at(1) };
    const d = await load([
      { pbrMetallicRoughness: pbr },
      { pbrMetallicRoughness: { ...pbr, baseColorFactor: [1, 0, 0, 1] } },
      { emissiveTexture: at(2), emissiveFactor: [1, 1, 1] },
      { pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 0.3] }, alphaMode: "BLEND" },
      { pbrMetallicRoughness: pbr, alphaMode: "MASK", alphaCutoff: 0.3 },
    ]);
    const { layers, places } = planLayers([d, d]);
    expect(layers).toHaveLength(6);
    expect(places[0]).toEqual([
      { layer: 0, metalMap: true },
      { layer: 0, metalMap: true },
      { glow: 1, metalMap: false },
      { metalMap: false },
      { layer: 2, metalMap: false },
    ]);
    expect(places[1]![0]!.layer).toBe(3);
    expect(layers.map((l) => l.alpha)).toEqual([2, 0, 1, 2, 0, 1]);
    expect(d.materials[4]!.cutoff).toBe(0.3);
    expect(d.materials[3]!.alpha).toBe("glass");
  });

  it("glow as strong as the file says", async () => {
    const d = await load([
      {
        emissiveFactor: [1, 0.5, 0],
        extensions: { KHR_materials_emissive_strength: { emissiveStrength: 4 } },
      },
    ]);
    expect(d.materials[0]!.emissive).toEqual([4, 2, 0]);
  });
});

describe("clips", () => {
  const out = new Float32Array(4);
  const xyz = (t: ModelTrack, time: number, hint = 0): number[] => {
    sample(t, time, hint, out);
    return [...out.subarray(0, 3)];
  };

  it("are read between their times, in any order", () => {
    expect(xyz(track({}), 0.25)).toEqual([2.5, 0, 0]);
    expect(xyz(track({}), 1.5)).toEqual([10, 2, 0]);
    expect(xyz(track({}), 0.5, 2)).toEqual([5, 0, 0]);
    expect(xyz(track({}), 9)).toEqual([10, 4, 0]);
    expect(xyz(track({}), -1)).toEqual([0, 0, 0]);
    expect(xyz(track({ kind: "step" }), 0.9)).toEqual([0, 0, 0]);
    expect(xyz(track({ kind: "step" }), 1)).toEqual([10, 0, 0]);
  });

  it("follow a cubic curve with its tangents", () => {
    // x = t squared: slopes 0 and 2 over a second, 4 at the end of the next.
    const values = new Float32Array(27);
    [0, 0, 0, 2, 1, 2, 4, 4, 4].forEach((v, i) => (values[i * 3] = v));
    const t = track({ kind: "cubic", values });
    expect(xyz(t, 0.5)[0]).toBeCloseTo(0.25);
    expect(xyz(t, 1.5)[0]).toBeCloseTo(2.25);
  });

  it("turn the short way round", () => {
    const h = Math.SQRT1_2;
    const values = new Float32Array([0, 0, 0, 1, 0, -h, 0, -h]);
    sample(track({ at: 3, times: new Float32Array([0, 1]), values }), 0.5, 0, out);
    expect(Math.abs(out[1]!)).toBeCloseTo(Math.sin(Math.PI / 8));
    expect(Math.abs(out[3]!)).toBeCloseTo(Math.cos(Math.PI / 8));
  });

  const held = (name: string, x: number, node = 0) => ({
    name,
    length: 2,
    tracks: [track({ node, times: new Float32Array([0]), values: new Float32Array([x, 0, 0]) })],
  });
  const nodes = [
    { name: "a", parent: -1, rest: rest(1) },
    { name: "b", parent: 0, rest: rest(2) },
  ];
  const clips = [
    held("four", 4),
    held("eight", 8),
    held("child", 6, 1),
    { name: "walk", length: 2, tracks: [track({})] },
  ];
  it("fade from the rest pose and into each other", () => {
    const p = createPlayer({ nodes, clips });
    p.update(0);
    expect([placeOf(p), placeOf(p, 1)]).toEqual([1, 3]);
    p.play("four", { fade: 1 });
    p.update(0.5);
    expect(placeOf(p)).toBeCloseTo(2.5);
    p.update(0.5);
    expect(placeOf(p)).toBeCloseTo(4);
    p.play("eight", { fade: 1 });
    p.update(0.25);
    expect(placeOf(p)).toBeCloseTo(5);
    p.update(1);
    expect(p.playing.map((r) => r.clip.name)).toEqual(["eight"]);
    p.stop(0);
    p.update(0);
    expect([placeOf(p), p.playing.length]).toEqual([1, 0]);
  });

  it("leave what they do not move at rest, also half way", () => {
    const p = createPlayer({ nodes, clips });
    p.play("four", { fade: 0 });
    p.update(0);
    p.play("child", { fade: 1 });
    p.update(0.5);
    // a between 4 and its rest 1; b between its rest 2 and 6.
    expect(placeOf(p)).toBeCloseTo(2.5);
    expect(placeOf(p, 1)).toBeCloseTo(6.5);
  });

  it("come round, or stay at their end", () => {
    const p = createPlayer({ nodes, clips });
    const round = p.play("walk", { fade: 0 });
    p.update(2.5);
    expect(round.time).toBeCloseTo(0.5);
    const once = p.play("walk", { fade: 0, loop: false });
    p.update(5);
    expect([once.time, once.over]).toEqual([2, true]);
    const back = p.play("walk", { fade: 0, loop: false, speed: -1 });
    p.update(0.5);
    expect(back.time).toBe(1.5);
    expect(() => p.play("fly")).toThrow("there are: four, eight, child, walk");
  });
});

describe("models in a scene", () => {
  const twice = glb(
    {
      ...mesh({ POSITION: 0 }),
      ...scene([{ mesh: 0 }, { mesh: 0, translation: [0, 3, 0] }], [0, 1]),
    },
    [[corners, "VEC3"]],
  );

  it("draws what is there twice in one batch, and writes only when something moves", async () => {
    const { engine, calls, written } = fake();
    const [model] = await createModels(engine, [await loadModel(twice)]);
    expect(calls.setMaterialTextures).not.toHaveBeenCalled();
    const placed = model!.place(moved(10));
    expect(calls.addBatch).toHaveBeenCalledTimes(1);
    expect([...calls.addBatch.mock.calls[0]![0].instances]).toEqual([0, 1]);
    expect(written).toHaveLength(1);
    expect([...written[0]!.subarray(28, 31)]).toEqual([10, 3, 0]);
    placed.update(0.1);
    placed.update(0.1);
    expect(written.length).toBeLessThanOrEqual(2);
    const before = written.length;
    placed.matrix[12] = 11;
    placed.update(0.1);
    expect(written).toHaveLength(before + 1);
    expect(written.at(-1)![12]).toBe(11);
  });

  it("uses again what was removed, and frees all in the end", async () => {
    const { engine, calls } = fake();
    const [model] = await createModels(engine, [await loadModel(twice)]);
    const first = model!.place();
    first.remove();
    expect(first.visible).toBe(false);
    first.remove();
    const second = model!.place();
    expect(second.visible).toBe(true);
    model!.place();
    expect(calls.addBatch).toHaveBeenCalledTimes(2);
    expect(calls.addMesh).toHaveBeenCalledTimes(1);
    model!.destroy();
    expect(calls.removeBatch).toHaveBeenCalledTimes(2);
    expect(calls.removeMesh).toHaveBeenCalledTimes(1);
    expect(() => model!.place()).toThrow("destroyed");
  });

  it("scatters many copies", async () => {
    const { engine, calls, written } = fake();
    const [model] = await createModels(engine, [await loadModel(twice)]);
    model!.scatter([...moved(1), ...moved(2)]).remove();
    expect([...calls.addBatch.mock.calls[0]![0].instances]).toEqual([0, 1, 2, 3]);
    expect([12, 28, 44, 60].map((i) => written[0]![i])).toEqual([1, 1, 2, 2]);
    expect(calls.removeBatch).toHaveBeenCalledTimes(1);
  });

  it("bends a skin by its joints, wherever the mesh's own node is", async () => {
    const inverse = new Float32Array([...moved(0), ...moved(-1)]);
    const file = glb(
      {
        ...mesh({ POSITION: 0, JOINTS_0: 1, WEIGHTS_0: 2 }),
        ...scene(
          [
            { mesh: 0, skin: 0, translation: [100, 0, 0] },
            { name: "hip", children: [2] },
            { name: "knee", translation: [1, 0, 0] },
          ],
          [0, 1],
        ),
        skins: [{ joints: [1, 2], inverseBindMatrices: 3 }],
        animations: [
          {
            name: "kick",
            channels: [{ sampler: 0, target: { node: 2, path: "translation" } }],
            samplers: [{ input: 4, output: 5 }],
          },
        ],
      },
      [
        [corners, "VEC3"],
        [new Uint8Array([0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0]), "VEC4"],
        [new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 0.5, 0.5, 0, 0]), "VEC4"],
        [inverse, "MAT4"],
        [new Float32Array([0, 1]), "SCALAR"],
        [new Float32Array([1, 0, 0, 1, 4, 0]), "VEC3"],
      ],
    );
    const data = await loadModel(file);
    expect(data.max[0]).toBe(1);
    const { engine, calls, characters } = fake();
    const [model] = await createModels(engine, [data]);
    expect(() => model!.scatter(moved(0))).toThrow("bones");
    const placed = model!.place(moved(10));
    const { weights } = calls.addSkin.mock.calls[0]![0];
    for (let v = 0; v < 12; v += 4)
      expect(weights[v]! + weights[v + 1]! + weights[v + 2]! + weights[v + 3]!).toBe(255);
    const { matrices } = characters[0]!;
    expect([matrices[12], matrices[28], matrices[29]]).toEqual([10, 10, 0]);
    placed.play("kick", { fade: 0 });
    placed.update(0.5);
    expect([matrices[28], matrices[29]]).toEqual([10, 2]);
    const hand = new Float32Array(16);
    placed.nodeMatrix("knee", hand);
    expect([...hand.subarray(12, 15)]).toEqual([11, 2, 0]);
  });
});
