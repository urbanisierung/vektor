import { type Feature, LIGHT_FLOATS, LightKind, type Lights, MAX_LIGHTS } from "../api";
import shader from "./lightgrid.wgsl?raw";
import { type ShadowResources } from "./shadows";

/** The world-space light grid; common.wgsl and lightgrid.wgsl declare the same numbers. */
export const GRID = [32, 16, 32] as const;
export const CELL_LIGHTS = 128;
const CELLS = GRID[0] * GRID[1] * GRID[2];
/** Per cell: a word with the count, then the light indices, a byte each: MAX_LIGHTS is 256. */
export const CELL_BYTES = CELLS * (4 + CELL_LIGHTS);

/** The box snaps to this, so that the cells stay put while lights move about. */
const SNAP = 4;
/** Per cell, one bit per light: its static map shows that it cannot see into the cell. */
const HIDDEN_BYTES = (CELLS * MAX_LIGHTS) / 8;

const low = new Float32Array(3);
const high = new Float32Array(3);

/**
 * How far a cone of unit radius reaches along an axis: `toward` is the axis' share of the cone's
 * direction and `cos` that of its outer angle. All of it if the axis is inside the cone, else the
 * rim's best point, or the apex if the whole cone points away.
 */
function coneReach(toward: number, cos: number): number {
  if (toward >= cos) return 1;
  const rim = toward * cos + Math.sqrt(Math.max((1 - toward * toward) * (1 - cos * cos), 0));
  return Math.max(rim, 0);
}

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
    const kind = d[at + 7];
    const shape = d[at + 11]!;
    const half = kind === LightKind.tube ? shape : 0;
    for (let i = 0; i < 3; i++) {
      const along = d[at + 8 + i]!;
      let up = range + half * Math.abs(along);
      let down = up;
      if (kind === LightKind.spot) {
        up = range * coneReach(along, shape);
        down = range * coneReach(-along, shape);
      }
      low[i] = Math.min(low[i]!, d[at + i]! - down);
      high[i] = Math.max(high[i]!, d[at + i]! + up);
    }
  }
  const empty = low[0] === Infinity;
  for (let i = 0; i < 3; i++) {
    low[i] = Math.floor(low[i]! / SNAP) * SNAP;
    high[i] = Math.ceil(high[i]! / SNAP) * SNAP;
  }
  for (let i = 0; i < 3; i++) {
    out[offset + i] = empty ? 0 : low[i]!;
    out[offset + 4 + i] = (empty ? 1 : high[i]! - low[i]!) / GRID[i]!;
  }
}

/** A box larger than needed by more than this on some side is given up. */
const SLACK = 24;

/**
 * `gridBounds` that moves only when it has to, so that lights on the move do not reshuffle the cells.
 * Returns the origin at 0 and the cell size at 4, in an array of its own.
 */
export function createStickyBounds(): (lights: Lights) => Float32Array {
  const kept = new Float32Array(8);
  const next = new Float32Array(8);
  return (lights) => {
    gridBounds(next, 0, lights);
    for (let i = 0; i < 3; i++) {
      const under = next[i]! - kept[i]!;
      const over = kept[i]! + kept[4 + i]! * GRID[i]! - next[i]! - next[4 + i]! * GRID[i]!;
      if (under < -1e-3 || over < -1e-3 || under > SLACK || over > SLACK) {
        kept.set(next);
        break;
      }
    }
    return kept;
  };
}

/** Fills the cell lists each frame, before any pass that asks for lights. */
export function createLightGrid(
  device: GPUDevice,
  common: string,
  buffers: { uniforms: GPUBuffer; lights: GPUBuffer; cells: GPUBuffer },
  shadowMaps: ShadowResources,
  shadows: { readonly visibilityDirty: boolean },
): Feature {
  const visibility = GPUShaderStage.COMPUTE;
  // Not the global group, which reads the cells this pass writes: its bindings under their numbers.
  const input = device.createBindGroupLayout({
    label: "light grid input",
    entries: [
      { binding: 0, visibility, buffer: { type: "uniform" } },
      { binding: 1, visibility, buffer: { type: "read-only-storage" } },
      { binding: 4, visibility, buffer: { type: "uniform" } },
      { binding: 5, visibility, texture: { sampleType: "depth" } },
    ],
  });
  const output = device.createBindGroupLayout({
    label: "light grid output",
    entries: [
      { binding: 0, visibility, buffer: { type: "storage" } },
      { binding: 1, visibility, buffer: { type: "storage" } },
    ],
  });
  const inputGroup = device.createBindGroup({
    layout: input,
    entries: [
      { binding: 0, resource: { buffer: buffers.uniforms } },
      { binding: 1, resource: { buffer: buffers.lights } },
      { binding: 4, resource: { buffer: shadowMaps.slots } },
      { binding: 5, resource: shadowMaps.staticView },
    ],
  });
  const hidden = device.createBuffer({
    label: "lights hidden from cells",
    size: HIDDEN_BYTES,
    usage: GPUBufferUsage.STORAGE,
  });
  const outputGroup = device.createBindGroup({
    layout: output,
    entries: [
      { binding: 0, resource: { buffer: buffers.cells } },
      { binding: 1, resource: { buffer: hidden } },
    ],
  });
  const layout = device.createPipelineLayout({ bindGroupLayouts: [input, output] });
  const module = device.createShaderModule({ label: "light grid", code: common + shader });
  const create = (entryPoint: string): GPUComputePipeline =>
    device.createComputePipeline({
      label: `light grid ${entryPoint}`,
      layout,
      compute: { module, entryPoint },
    });
  const visibilityPipeline = create("visibility");
  const pipeline = create("main");
  return {
    name: "lightgrid",
    passes: {
      simulate(frame) {
        const pass = frame.encoder.beginComputePass(frame.timestamps("lightgrid"));
        pass.setBindGroup(0, inputGroup);
        pass.setBindGroup(1, outputGroup);
        if (shadows.visibilityDirty) {
          pass.setPipeline(visibilityPipeline);
          pass.dispatchWorkgroups(Math.ceil(CELLS / 64));
        }
        pass.setPipeline(pipeline);
        pass.dispatchWorkgroups(GRID[0] / 4, GRID[1] / 4, GRID[2] / 4);
        pass.end();
      },
    },
    destroy: () => hidden.destroy(),
  };
}
