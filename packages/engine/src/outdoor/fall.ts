/**
 * Falling rain and snow around the camera of a flight (`Environment.air`) or in a stadium (`setFloods`). No buffers per drop: the vertex
 * shader hashes each one into cubes that wrap around the camera.
 */
import { type EngineContext, type Feature } from "../api";
import shader from "./fall.wgsl?raw";

/** Drops at full strength, of rain or of snow. */
const COUNTS = { phone: 3000, low: 3000, medium: 8000, high: 15_000, ultra: 24_000 } as const;
/** Metres a side of the three cubes, a third of the drops in each: fall.wgsl has a copy. */
export const BOXES = [12, 40, 130] as const;
/** Metres per second downwards, and seconds the shutter is open: rain, snow. */
const SPEEDS = [8, 1.2] as const;
const SHUTTERS = [1 / 60, 1 / 90] as const;
/** A camera that went further in one frame was put there. */
const JUMP = 20;
/** Two streaks and six offsets, a vec4 each. */
const WORDS = 32;
/** Where the offsets begin. */
const OFFSETS = 8;

const wrap = (v: number, size: number): number => v - size * Math.floor(v / size);

/**
 * Moves the drops of one kind on and writes what the shader needs into `out`: the streak, and per cube how far
 * the hashed places are shifted, in parts of its side. The drift is kept modulo each cube, in f64, so that far
 * from the origin and after hours nothing shakes. `drift` holds 9 numbers per kind.
 */
export function advance(
  out: Float32Array,
  drift: Float64Array,
  kind: 0 | 1,
  camera: ArrayLike<number>,
  cameraVelocity: ArrayLike<number>,
  wind: readonly [number, number],
  dt: number,
): void {
  for (let c = 0; c < 3; c++) {
    const v = c === 1 ? -SPEEDS[kind] : wind[c >> 1]!;
    out[kind * 4 + c] = (v - cameraVelocity[c]!) * SHUTTERS[kind];
    for (let b = 0; b < 3; b++) {
      const size = BOXES[b]!;
      const i = kind * 9 + b * 3 + c;
      drift[i] = wrap(drift[i]! + v * dt, size);
      out[OFFSETS + (kind * 3 + b) * 4 + c] = wrap(drift[i]! - camera[c]!, size) / size;
    }
  }
}

/** Metres per second since `last`, which is moved on; zero after a jump. */
export function velocityOf(
  out: Float64Array,
  last: Float64Array,
  position: ArrayLike<number>,
  dt: number,
): void {
  const moved = Math.hypot(
    position[0]! - last[0]!,
    position[1]! - last[1]!,
    position[2]! - last[2]!,
  );
  // NaN before the first frame.
  const steady = moved <= JUMP && dt > 0;
  for (let c = 0; c < 3; c++) {
    out[c] = steady ? (position[c]! - last[c]!) / dt : 0;
    last[c] = position[c]!;
  }
}

export function createFall(
  ctx: EngineContext,
  camera: { position: ArrayLike<number> },
  stadium: { readonly desc: unknown; readonly floods: { readonly snow: number } },
) {
  const { device, environment } = ctx;
  const count = COUNTS[ctx.quality.tier];
  const values = new Float32Array(WORDS);
  const drift = new Float64Array(18);
  const velocity = new Float64Array(3);
  const last = new Float64Array(3).fill(Number.NaN);
  let made: ReturnType<typeof create> | undefined;
  let depth: GPUTexture | undefined;
  let hdr: GPUTexture | undefined;
  let desc: GPURenderPassDescriptor | undefined;

  function create() {
    const module = device.createShaderModule({ label: "rain and snow", code: ctx.common + shader });
    const buffer = device.createBuffer({
      label: "rain and snow",
      size: WORDS * 4,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const layout = device.createBindGroupLayout({
      label: "rain and snow",
      entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX, buffer: {} }],
    });
    const pipeline = device.createRenderPipeline({
      label: "rain and snow",
      layout: device.createPipelineLayout({ bindGroupLayouts: [ctx.globalsLayout, layout] }),
      vertex: { module },
      fragment: {
        module,
        targets: [
          {
            format: "rgba16float",
            blend: {
              color: { srcFactor: "one", dstFactor: "one-minus-src-alpha" },
              alpha: { srcFactor: "zero", dstFactor: "one" },
            },
          },
        ],
      },
      primitive: { cullMode: "none" },
      depthStencil: {
        format: "depth32float",
        depthWriteEnabled: false,
        depthCompare: "greater-equal",
      },
    });
    const group = device.createBindGroup({
      label: "rain and snow",
      layout,
      entries: [{ binding: 0, resource: { buffer } }],
    });
    return { buffer, pipeline, group };
  }

  const feature: Feature = {
    name: "rain and snow",
    resize(targets) {
      depth = targets.depth;
      desc = undefined;
      hdr = targets.hdr;
    },
    passes: {
      // Over the glass, under the particles.
      transparent(frame) {
        const { air, wind } = environment;
        if ((!air && !stadium.desc) || !depth || !hdr) return;
        const rain = Math.round(count * Math.min(1, Math.max(0, environment.rain)));
        const snow = Math.round(
          count * Math.min(1, Math.max(0, air ? air.snow : stadium.floods.snow)),
        );
        if (rain === 0 && snow === 0) {
          last[0] = Number.NaN; // where the camera was is stale by the time it rains again
          return;
        }
        made ??= create();
        desc ??= {
          label: "rain and snow",
          colorAttachments: [{ view: hdr.createView(), loadOp: "load", storeOp: "store" }],
          depthStencilAttachment: { view: depth.createView(), depthReadOnly: true },
        };
        velocityOf(velocity, last, camera.position, frame.dt);
        advance(values, drift, 0, camera.position, velocity, wind, frame.dt);
        advance(values, drift, 1, camera.position, velocity, wind, frame.dt);
        device.queue.writeBuffer(made.buffer, 0, values);
        Object.assign(desc, frame.timestamps("rain and snow"));
        const pass = frame.encoder.beginRenderPass(desc);
        pass.setPipeline(made.pipeline);
        pass.setBindGroup(0, frame.globals);
        pass.setBindGroup(1, made.group);
        // The shader tells snow by the instance's upper half.
        if (rain > 0) pass.draw(6, rain);
        if (snow > 0) pass.draw(6, snow, 0, 0x10000);
        pass.end();
      },
    },
    destroy: () => made?.buffer.destroy(),
  };
  return feature;
}
