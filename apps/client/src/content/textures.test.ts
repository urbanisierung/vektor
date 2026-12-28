import { describe, expect, it } from "vite-plus/test";
import { Layer, LAYERS } from "./materials";
import { SIZES } from "./textures";
import shader from "./textures.wgsl?raw";

const constant = (name: string): number =>
  Number(new RegExp(`^const ${name} = (\\d+)u;`, "m").exec(shader)?.[1] ?? -1);

describe("textures.wgsl", () => {
  it("numbers its layers as materials.ts does", () => {
    for (const [name, layer] of Object.entries(Layer)) {
      expect(constant(name.replace(/[A-Z]/g, (c) => `_${c}`).toUpperCase()), name).toBe(layer);
    }
  });

  it("has one repeat size per layer", () => {
    expect(SIZES).toHaveLength(LAYERS);
  });
});
