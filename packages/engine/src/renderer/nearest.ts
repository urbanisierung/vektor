/** The nearest-caster map of the dynamic shadow atlas (binding 9 of group 0). */
import { type Frame } from "../api";
import shader from "./nearest.wgsl?raw";

/** NEAREST_BLOCK in common.wgsl. */
const BLOCK = 16;

export function createNearestMap(device: GPUDevice, atlasSide: number): GPUTexture {
  return device.createTexture({
    label: "nearest casters",
    format: "r32float",
    size: [atlasSide / BLOCK, atlasSide / BLOCK],
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING,
  });
}

/** Fills `target` from the atlas; record after the atlas is drawn. */
export function createNearest(
  device: GPUDevice,
  atlasSide: number,
  atlas: GPUTextureView,
  target: GPUTextureView,
) {
  const blocks = createNearestMap(device, atlasSide);
  const module = device.createShaderModule({ label: "nearest casters", code: shader });
  const create = (entryPoint: string): GPUComputePipeline =>
    device.createComputePipeline({
      label: `nearest casters ${entryPoint}`,
      layout: "auto",
      compute: { module, entryPoint },
    });
  const reduce = create("reduce");
  const dilate = create("dilate");
  const reduceGroup = device.createBindGroup({
    layout: reduce.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: atlas },
      { binding: 1, resource: device.createSampler() },
      { binding: 3, resource: blocks.createView() },
    ],
  });
  const dilateGroup = device.createBindGroup({
    layout: dilate.getBindGroupLayout(0),
    entries: [
      { binding: 2, resource: blocks.createView() },
      { binding: 3, resource: target },
    ],
  });
  const groups = Math.ceil(atlasSide / BLOCK / 8);
  return {
    record(frame: Frame): void {
      const pass = frame.encoder.beginComputePass(frame.timestamps("shadowmap"));
      pass.setPipeline(reduce);
      pass.setBindGroup(0, reduceGroup);
      pass.dispatchWorkgroups(groups, groups);
      pass.setPipeline(dilate);
      pass.setBindGroup(0, dilateGroup);
      pass.dispatchWorkgroups(groups, groups);
      pass.end();
    },
    destroy: () => blocks.destroy(),
  };
}
