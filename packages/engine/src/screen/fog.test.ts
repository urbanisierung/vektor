import { beforeAll, expect, test, vi } from "vite-plus/test";
import type { EngineContext, Frame } from "../api";
import { createFog } from "./fog";

/** Anything the graphics card may be asked for. */
const flags = new Proxy({}, { get: () => 1 });
beforeAll(() => {
  for (const name of ["GPUTextureUsage", "GPUShaderStage"]) vi.stubGlobal(name, flags);
});

test("after a cut the haze of the scene before is not read", () => {
  const written = new Set<unknown>();
  const read: unknown[] = [];
  const device = new Proxy({} as Record<string, unknown>, {
    get: (_, name) => (desc: { label?: string; entries?: { resource: unknown }[] }) => {
      if (name === "createTexture") return { createView: () => ({ of: desc }), destroy() {} };
      if (name === "createBindGroup") return { views: desc.entries!.map((e) => e.resource) };
      return {};
    },
  });
  const lens = { cut: false };
  const quality = { taa: true };
  const fog = createFog({ device, quality } as unknown as EngineContext, lens, () => false);
  const target = { createView: () => ({}) };
  fog.resize!({ fog: target, depth: target, hdr: target } as never);
  let group: { views: unknown[] } | undefined;
  let first = true;
  const pass = {
    setBindGroup: (at: number, g: { views: unknown[] }) => void (at === 1 && (group = g)),
    setPipeline() {},
    end() {},
    dispatchWorkgroups() {
      if (first) {
        written.add(group!.views[0]);
        read.push(group!.views[1]);
      }
      first = false;
    },
  };
  const draw = (index: number, cut: boolean) => {
    lens.cut = cut;
    first = true;
    const encoder = { beginComputePass: () => pass };
    fog.passes!.screen!({ index, encoder, timestamps: () => ({}) } as unknown as Frame);
  };
  for (const index of [0, 1, 2]) draw(index, false);
  expect(written.has(read[2])).toBe(true);
  draw(3, true);
  expect(written.has(read[3])).toBe(false);
  draw(4, false);
  expect(written.has(read[4])).toBe(true);
});
