import { type Camera, type Environment, type Lights, MAX_LIGHTS, LIGHT_FLOATS } from "../api";
import { invert, lookAt, mat4, multiply, perspective } from "../math";
import commonShader from "./common.wgsl?raw";
import { type Daylight, daylightLayoutEntries } from "./daylight";
import daylightShader from "./daylight.wgsl?raw";
import floodsShader from "./floods.wgsl?raw";
import { jitterProjection, jitterSamples, jitterUv } from "./jitter";
import { CELL_BYTES, createStickyBounds } from "./lightgrid";
import { type ShadowResources } from "./shadows";
import { type Sight } from "./sight";
import { FLIGHT_FOG } from "./sky";

const shared = commonShader + daylightShader + floodsShader;
/** `packed`: whether meshes may be packed (packmesh.ts). */
export const commonFor = (packed: boolean): string => `const PACKED_MESHES = ${packed};\n${shared}`;

const BYTES = 480;

/** Group 0 for a camera of its own (probe faces): this frame's globals with another view_proj. */
export interface GlobalsView {
  readonly group: GPUBindGroup;
  /** After the frame's `write`. An unjittered target, square by default; `view`, `proj` stay the camera's. */
  write(
    viewProj: Float32Array<ArrayBuffer>,
    eye: ArrayLike<number>,
    width: number,
    height?: number,
  ): void;
  destroy(): void;
}

/** Owns group 0, the bindings in common.wgsl; the shadow ones are made by shadows.ts. */
export function createGlobals(device: GPUDevice, shadows: ShadowResources, daylight: Daylight) {
  const visibility = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT | GPUShaderStage.COMPUTE;
  const layout = device.createBindGroupLayout({
    label: "globals",
    entries: [
      { binding: 0, visibility, buffer: { type: "uniform" } },
      { binding: 1, visibility, buffer: { type: "read-only-storage" } },
      { binding: 2, visibility, sampler: {} },
      { binding: 3, visibility, buffer: { type: "read-only-storage" } },
      { binding: 4, visibility, buffer: { type: "uniform" } },
      { binding: 5, visibility, texture: { sampleType: "depth" } },
      { binding: 6, visibility, texture: { sampleType: "depth" } },
      { binding: 7, visibility, sampler: { type: "comparison" } },
      { binding: 8, visibility, texture: { sampleType: "depth" } },
      { binding: 9, visibility, texture: { sampleType: "unfilterable-float" } },
      ...daylightLayoutEntries(visibility),
    ],
  });
  const uniforms = device.createBuffer({
    label: "globals",
    size: BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const lightBuffer = device.createBuffer({
    label: "lights",
    size: MAX_LIGHTS * LIGHT_FLOATS * 4,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
  });
  const cells = device.createBuffer({
    label: "light cells",
    size: CELL_BYTES,
    usage: GPUBufferUsage.STORAGE,
  });
  const sampler = device.createSampler({ magFilter: "linear", minFilter: "linear" });
  const bind = (uniform: GPUBuffer): GPUBindGroup =>
    device.createBindGroup({
      label: "globals",
      layout,
      entries: [
        { binding: 0, resource: { buffer: uniform } },
        { binding: 1, resource: { buffer: lightBuffer } },
        { binding: 2, resource: sampler },
        { binding: 3, resource: { buffer: cells } },
        { binding: 4, resource: { buffer: shadows.slots } },
        { binding: 5, resource: shadows.staticView },
        { binding: 6, resource: shadows.dynamicView },
        { binding: 7, resource: shadows.sampler },
        { binding: 8, resource: shadows.coverView },
        { binding: 9, resource: shadows.nearestView },
        ...daylight.entries,
      ],
    });
  /** The group for `uniform`, made again when the daylight textures change. */
  const createGroup = (uniform: GPUBuffer): (() => GPUBindGroup) => {
    let version = daylight.version;
    let group = bind(uniform);
    return () => {
      if (version !== daylight.version) {
        version = daylight.version;
        group = bind(uniform);
      }
      return group;
    };
  };
  const group = createGroup(uniforms);

  const data = new ArrayBuffer(BYTES);
  const f = new Float32Array(data);
  const u = new Uint32Array(data);
  const view = mat4();
  const proj = mat4();
  const viewProj = mat4();
  const inverse = mat4();
  const unjittered = mat4();
  const jitter = new Float32Array(2);
  const bounds = createStickyBounds();
  const box = new Float32Array(8);
  const marked = new Float32Array(MAX_LIGHTS * LIGHT_FLOATS);

  function createView(): GlobalsView {
    const buffer = device.createBuffer({
      label: "globals view",
      size: BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const values = new Float32Array(BYTES / 4);
    const own = createGroup(buffer);
    return {
      get group() {
        return own();
      },
      write(faceViewProj, eye, width, height = width) {
        values.set(f);
        values.set(faceViewProj, 32);
        values.set(invert(inverse, faceViewProj), 48);
        values.set(eye, 80);
        values[84] = width;
        values[85] = height;
        values[86] = values[87] = 0;
        device.queue.writeBuffer(buffer, 0, values);
      },
      destroy: () => buffer.destroy(),
    };
  }

  return {
    layout,
    get group(): GPUBindGroup {
      return group();
    },
    createView,
    /** The light grid's origin at 0 and cell size at 4, as of the last `write`. */
    box,
    /** With the jitter, as of the last `write`. */
    viewProj,
    /** For the pass that fills the light grid. */
    buffers: { uniforms, lights: lightBuffer, cells },
    write(
      camera: Camera,
      env: Environment,
      lights: Lights,
      size: { width: number; height: number; outputWidth?: number },
      frame: { index: number; time: number; dt: number },
      taa: boolean,
      sight: Sight,
    ): void {
      lookAt(view, camera.position, camera.target, camera.roll, camera.up);
      perspective(proj, camera.fov, size.width / size.height, camera.near);
      if (frame.index > 0) f.set(unjittered, 64); // last frame's
      multiply(unjittered, proj, view);
      if (frame.index === 0) f.set(unjittered, 64);
      const { width, height, outputWidth = width } = size;
      if (taa) jitterUv(jitter, frame.index, width, height, jitterSamples(outputWidth / width));
      else jitter.fill(0);
      jitterProjection(proj, jitter);
      multiply(viewProj, proj, view);
      f.set(view, 0);
      f.set(proj, 16);
      f.set(viewProj, 32);
      f.set(invert(inverse, viewProj), 48);
      f.set(camera.position, 80);
      f[83] = frame.time;
      f[84] = size.width;
      f[85] = size.height;
      f.set(jitter, 86);
      f.set(env.ambient, 88);
      f[91] = env.exposure;
      f.set(env.fogColor, 92);
      f[95] = env.fogDensity;
      u[96] = lights.count;
      u[97] = frame.index;
      f[98] = env.wetness;
      f[99] = env.rain;
      f[100] = camera.near;
      f[101] = frame.dt;
      box.set(bounds(lights));
      f.set(box, 104);
      const { mirror } = sight;
      if (mirror) {
        f.set(mirror.min, 112);
        f.set(mirror.max, 114);
        f[116] = mirror.height;
      }
      f[117] = mirror && sight.mirrored ? 1 : 0;
      f[118] = sight.fogFar || (env.air ? FLIGHT_FOG : 0);
      f[119] = env.lamps;
      device.queue.writeBuffer(uniforms, 0, data);
      let uploaded = lights.data;
      if (sight.active) {
        // Marked, not left out: maps and cells know a light by its index.
        uploaded = marked;
        marked.set(lights.data);
        for (let l = 0; l < lights.count; l++) marked[l * LIGHT_FLOATS + 14] = sight.lit[l] ? 0 : 1;
      }
      device.queue.writeBuffer(lightBuffer, 0, uploaded, 0, lights.count * LIGHT_FLOATS);
    },
    destroy(): void {
      uniforms.destroy();
      lightBuffer.destroy();
      cells.destroy();
    },
  };
}
