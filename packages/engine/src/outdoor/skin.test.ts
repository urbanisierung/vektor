import { describe, expect, it, vi } from "vite-plus/test";
import type { BatchDesc, EngineContext, MaterialId } from "../api";
import type { Scene } from "./scene";
import { bendVertex, boneSpheres, createSkin, skinBounds } from "./skin";

let seed = 1;
const random = (min = -1, max = 1): number => {
  seed = (seed * 48271) % 2147483647;
  return min + (seed / 2147483647) * (max - min);
};

const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const vertex = new Float32Array([1, 2, 3, 0, 1, 0, 0.25, 0.75]);

describe("bending a vertex", () => {
  it("blends the bones by their weights", () => {
    const matrices = new Float32Array([...identity, ...identity]);
    matrices[16 + 12] = 10;
    const out = new Float32Array(8);
    const joints = new Uint8Array([0, 1, 0, 0]);
    bendVertex(vertex, joints, new Uint8Array([204, 51, 0, 0]), matrices, 0, out);
    expect(Array.from(out)).toEqual([3, 2, 3, 0, 1, 0, 0.25, 0.75]);
  });

  it("keeps the normal unit length", () => {
    const matrices = new Float32Array(identity);
    matrices[5] = 3;
    const out = new Float32Array(8);
    bendVertex(vertex, new Uint8Array(4), new Uint8Array([255, 0, 0, 0]), matrices, 0, out);
    expect(Array.from(out.subarray(0, 6))).toEqual([1, 6, 3, 0, 1, 0]);
  });
});

describe("bounds", () => {
  it("contain every bent vertex in random poses", () => {
    const bones = 5;
    const count = 200;
    const vertices = new Float32Array(count * 8).map(() => random(-2, 2));
    const joints = new Uint8Array(count * 4);
    const weights = new Uint8Array(count * 4);
    for (let i = 0; i < count; i++) {
      // The last bone moves nothing.
      for (let k = 0; k < 4; k++) joints[i * 4 + k] = Math.floor(random(0, bones - 1));
      const a = Math.floor(random(0, 256));
      const b = Math.floor(random(0, 256 - a));
      weights.set([a, b, 255 - a - b, 0], i * 4);
    }
    const spheres = boneSpheres(vertices, joints, weights, bones);
    expect(spheres[(bones - 1) * 4 + 3]).toBeLessThan(0);

    const matrices = new Float32Array(bones * 16);
    const sphere = new Float32Array(4);
    const out = new Float32Array(8);
    for (let pose = 0; pose < 100; pose++) {
      // Any affine matrix, shear included.
      for (let i = 0; i < matrices.length; i++) matrices[i] = i % 4 === 3 ? 0 : random(-2, 2);
      for (let i = 15; i < matrices.length; i += 16) matrices[i] = 1;
      skinBounds(spheres, matrices, 0, sphere);
      for (let v = 0; v < count; v++) {
        bendVertex(vertices, joints, weights, matrices, v, out);
        const away = Math.hypot(out[0]! - sphere[0]!, out[1]! - sphere[1]!, out[2]! - sphere[2]!);
        expect(away).toBeLessThanOrEqual(sphere[3]!);
      }
    }
  });
});

/** A scene that only counts what it holds. */
function counting() {
  const held = { meshes: 0, batches: 0, copies: 0, words: 0, transforms: 0 };
  const scene = {
    addMesh: () => held.meshes++,
    removeMesh: () => void held.meshes--,
    addBatch: (desc: BatchDesc) => (held.batches++, { visible: true, desc }),
    removeBatch: () => void held.batches--,
    createTransforms: () => (held.transforms++, { write() {} }),
    geometry: {
      allocMesh: (size: number) => ((held.words += size), 0),
      freeMesh: (_at: number, size: number) => void (held.words -= size),
      writeWords() {},
      addSkinnedCopy: () => (held.copies++, { mesh: 0 }),
      removeSkinnedCopy: () => void held.copies--,
    },
  } as unknown as Scene;
  const gpu = new Proxy({}, { get: () => () => ({}) });
  const skin = createSkin({ device: gpu, common: "" } as unknown as EngineContext, scene);
  return { held, skin };
}

describe("removing a skin", () => {
  it("takes its characters along and leaves nothing behind", () => {
    vi.stubGlobal("GPUShaderStage", { COMPUTE: 4 });
    const { held, skin } = counting();
    const mesh = { vertices: new Float32Array(24), indices: new Uint32Array([0, 1, 2]) };
    const dress = () => {
      const ids = [0, 1].map(() =>
        skin.addSkin({
          mesh,
          joints: new Uint8Array(12),
          weights: new Uint8Array(12).fill(64),
          bones: 2,
        }),
      );
      const first = skin.addCharacter(ids[0]!, 0 as MaterialId);
      skin.addCharacter(ids[0]!, 1 as MaterialId, first);
      skin.addCharacter(ids[1]!, 0 as MaterialId, first);
      return { ids, first };
    };
    const one = dress();
    const full = { ...held };
    for (const id of one.ids) skin.removeSkin(id);
    expect(held).toEqual({ meshes: 0, batches: 0, copies: 0, words: 0, transforms: 1 });
    expect(() => skin.addCharacter(one.ids[0]!, 0 as MaterialId)).toThrow("unknown skin");
    expect(() => skin.removeSkin(one.ids[0]!)).toThrow("unknown skin");
    // The next one takes the same transforms.
    dress();
    expect(held).toEqual(full);
    vi.unstubAllGlobals();
  });
});
