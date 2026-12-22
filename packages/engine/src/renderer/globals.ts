import { type Camera, type Environment, type Lights, MAX_LIGHTS, LIGHT_FLOATS } from "../api";
import { invert, lookAt, mat4, multiply, perspective } from "../math";
import common from "./common.wgsl?raw";
import { jitterProjection, jitterUv } from "./jitter";
import { CELL_BYTES, gridBounds } from "./lightgrid";

export { common };

const BYTES = 448;

/** Owns group 0: the uniforms in common.wgsl, the light list, the light grid and the shared sampler. */
export function createGlobals(device: GPUDevice) {
  const visibility = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT | GPUShaderStage.COMPUTE;
  const layout = device.createBindGroupLayout({
    label: "globals",
    entries: [
      { binding: 0, visibility, buffer: { type: "uniform" } },
      { binding: 1, visibility, buffer: { type: "read-only-storage" } },
      { binding: 2, visibility, sampler: {} },
      { binding: 3, visibility, buffer: { type: "read-only-storage" } },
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
  const group = device.createBindGroup({
    label: "globals",
    layout,
    entries: [
      { binding: 0, resource: { buffer: uniforms } },
      { binding: 1, resource: { buffer: lightBuffer } },
      { binding: 2, resource: device.createSampler({ magFilter: "linear", minFilter: "linear" }) },
      { binding: 3, resource: { buffer: cells } },
    ],
  });

  const data = new ArrayBuffer(BYTES);
  const f = new Float32Array(data);
  const u = new Uint32Array(data);
  const view = mat4();
  const proj = mat4();
  const viewProj = mat4();
  const inverse = mat4();
  const unjittered = mat4();
  const jitter = new Float32Array(2);

  return {
    layout,
    group,
    /** For the pass that fills the light grid. */
    buffers: { uniforms, lights: lightBuffer, cells },
    write(
      camera: Camera,
      env: Environment,
      lights: Lights,
      size: { width: number; height: number },
      frame: { index: number; time: number; dt: number },
      taa: boolean,
    ): void {
      lookAt(view, camera.position, camera.target, camera.roll);
      perspective(proj, camera.fov, size.width / size.height, camera.near);
      if (frame.index > 0) f.set(unjittered, 64); // last frame's
      multiply(unjittered, proj, view);
      if (frame.index === 0) f.set(unjittered, 64);
      if (taa) jitterUv(jitter, frame.index, size.width, size.height);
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
      gridBounds(f, 104, lights);
      device.queue.writeBuffer(uniforms, 0, data);
      device.queue.writeBuffer(lightBuffer, 0, lights.data, 0, lights.count * LIGHT_FLOATS);
    },
    destroy(): void {
      uniforms.destroy();
      lightBuffer.destroy();
      cells.destroy();
    },
  };
}
