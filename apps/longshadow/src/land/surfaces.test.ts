import { describe, expect, it, vi } from "vite-plus/test";
import ground from "./ground.wgsl?raw";
import plants from "./plants/plants.wgsl?raw";
import { createSurfaces, Layer, SIZES, surfacePaint } from "./surfaces";

const fill = vi.hoisted(() => vi.fn(() => ({})));
vi.mock("@vektor/shell", () => ({ createSurfaceTextures: fill }));

describe("surfaces", () => {
  it("numbers ground 0..9 and plants from 10", () => {
    expect(Object.values(Layer)).toEqual([...Array(19).keys()]);
    expect([Layer.turf, Layer.gravel, Layer.leavesA, Layer.impostor0]).toEqual([0, 9, 10, 14]);
    expect(SIZES).toHaveLength(19);
  });

  it("joins the painters into one paint function", () => {
    expect(ground).toContain("fn paint_ground(layer: u32, uv: vec2f, px: f32) -> Surf");
    expect(plants).toContain("fn paint_plants(layer: u32, uv: vec2f, px: f32) -> Surf");
    expect(surfacePaint).toContain("fn paint(layer: u32, uv: vec2f, px: f32) -> Surf");
    expect(surfacePaint).toContain(ground);
    expect(surfacePaint).toContain(plants);
  });

  it("paints 1024 texels on high and ultra, 512 below", () => {
    const device = {} as GPUDevice;
    for (const tier of ["low", "medium", "high", "ultra"] as const) createSurfaces(device, tier);
    const sizes = fill.mock.calls.map((c) => (c as unknown[])[3]);
    expect(sizes).toEqual([512, 512, 1024, 1024]);
    expect(fill).toHaveBeenLastCalledWith(device, surfacePaint, SIZES, 1024);
  });
});
