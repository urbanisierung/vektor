import { type Feature, LIGHT_FLOATS, LightKind, type Lights } from "../api";
import shader from "./lightgrid.wgsl?raw";

/** The world-space light grid; common.wgsl and lightgrid.wgsl declare the same numbers. */
export const GRID = [32, 8, 32] as const;
export const CELL_LIGHTS = 128;
const CELLS = GRID[0] * GRID[1] * GRID[2];
/** Per cell: a count, then the light indices. */
export const CELL_BYTES = CELLS * (CELL_LIGHTS + 1) * 4;

const low = new Float32Array(3);
const high = new Float32Array(3);

/**
 * The box around everything any lit light reaches, as the grid's origin at `out[offset]` and its
 * cell size at `out[offset + 4]`.
 */
export function gridBounds(out: Float32Array, offset: number, lights: Lights): void {
  const d = lights.data;
  low.fill(Infinity);
  high.fill(-Infinity);
  for (let l = 0, at = 0; l < lights.count; l++, at += LIGHT_FLOATS) {
    const range = d[at + 3]!;
    if (range <= 0 || Math.max(d[at + 4]!, d[at + 5]!, d[at + 6]!) <= 0) continue;
    const half = d[at + 7] === LightKind.tube ? d[at + 11]! : 0;
    for (let i = 0; i < 3; i++) {
      const reach = range + half * Math.abs(d[at + 8 + i]!);
      low[i] = Math.min(low[i]!, d[at + i]! - reach);
      high[i] = Math.max(high[i]!, d[at + i]! + reach);
    }
  }
  const empty = low[0] === Infinity;
  for (let i = 0; i < 3; i++) {
    out[offset + i] = empty ? 0 : low[i]!;
    out[offset + 4 + i] = (empty ? 1 : high[i]! - low[i]!) / GRID[i]!;
  }
}

/** Fills the cell lists each frame, before any pass that asks for lights. */
export function createLightGrid(
  device: GPUDevice,
  common: string,
  buffers: { uniforms: GPUBuffer; lights: GPUBuffer; cells: GPUBuffer },
): Feature {
  const visibility = GPUShaderStage.COMPUTE;
  // Not group 0: that one reads the cells this pass writes.
  const input = device.createBindGroupLayout({
    label: "light grid input",
    entries: [
      { binding: 0, visibility, buffer: { type: "uniform" } },
      { binding: 1, visibility, buffer: { type: "read-only-storage" } },
    ],
  });
  const output = device.createBindGroupLayout({
    label: "light grid output",
    entries: [{ binding: 0, visibility, buffer: { type: "storage" } }],
  });
  const inputGroup = device.createBindGroup({
    layout: input,
    entries: [
      { binding: 0, resource: { buffer: buffers.uniforms } },
      { binding: 1, resource: { buffer: buffers.lights } },
    ],
  });
  const outputGroup = device.createBindGroup({
    layout: output,
    entries: [{ binding: 0, resource: { buffer: buffers.cells } }],
  });
  const pipeline = device.createComputePipeline({
    label: "light grid",
    layout: device.createPipelineLayout({ bindGroupLayouts: [input, output] }),
    compute: { module: device.createShaderModule({ label: "light grid", code: common + shader }) },
  });
  return {
    name: "lightgrid",
    passes: {
      simulate(frame) {
        const pass = frame.encoder.beginComputePass(frame.timestamps("lightgrid"));
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, inputGroup);
        pass.setBindGroup(1, outputGroup);
        pass.dispatchWorkgroups(Math.ceil(CELLS / 64));
        pass.end();
      },
    },
  };
}
