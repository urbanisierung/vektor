/** Reads back how much sun the picture lets through to points, to compare it with a game's own rules. */
import { type EngineContext } from "../api";

const shader = `
@group(1) @binding(0) var<storage, read> points: array<vec4f>;
@group(1) @binding(1) var<storage, read_write> results: array<f32>;
@compute @workgroup_size(16)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if id.x < arrayLength(&points) {
    results[id.x] = sun_shadow(points[id.x].xyz, vec3f(0.0, 1.0, 0.0)).g;
  }
}`;

/** `points`: x, y, z and an unused fourth each. 0..1 per point, as the last frame had it. */
export async function measureSun(
  ctx: EngineContext,
  globals: GPUBindGroup,
  points: Float32Array<ArrayBuffer>,
): Promise<Float32Array> {
  const { device } = ctx;
  const buffer = (size: number, usage: number): GPUBuffer => device.createBuffer({ size, usage });
  const { STORAGE, COPY_DST, COPY_SRC, MAP_READ } = GPUBufferUsage;
  const input = buffer(points.byteLength, STORAGE | COPY_DST);
  const output = buffer(points.byteLength / 4, STORAGE | COPY_SRC);
  const read = buffer(points.byteLength / 4, MAP_READ | COPY_DST);
  device.queue.writeBuffer(input, 0, points);
  const entries = (["read-only-storage", "storage"] as const).map((type, binding) => ({
    binding,
    visibility: GPUShaderStage.COMPUTE,
    buffer: { type },
  }));
  const layout = device.createBindGroupLayout({ entries });
  const pipeline = device.createComputePipeline({
    label: "measure sun",
    layout: device.createPipelineLayout({ bindGroupLayouts: [ctx.globalsLayout, layout] }),
    compute: { module: device.createShaderModule({ code: ctx.common + shader }) },
  });
  const group = device.createBindGroup({
    layout,
    entries: [input, output].map((b, binding) => ({ binding, resource: { buffer: b } })),
  });
  const encoder = device.createCommandEncoder();
  const pass = encoder.beginComputePass();
  pass.setPipeline(pipeline);
  pass.setBindGroup(0, globals);
  pass.setBindGroup(1, group);
  pass.dispatchWorkgroups(Math.ceil(points.length / 64));
  pass.end();
  encoder.copyBufferToBuffer(output, 0, read, 0, read.size);
  device.queue.submit([encoder.finish()]);
  await read.mapAsync(GPUMapMode.READ);
  const result = new Float32Array(read.getMappedRange().slice(0));
  for (const b of [input, output, read]) b.destroy();
  return result;
}
