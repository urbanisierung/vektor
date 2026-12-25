/**
 * Falling rain and snow around the camera of a flight (`Environment.air`) or in a stadium (`setFloods`). No buffers per drop: the vertex
 * shader hashes each one into cubes that wrap around the camera.
 */
import { KEEP_DEPTH } from "../gpu/depth";
import { type EngineContext, type Feature } from "../api";
import shader from "./fall.wgsl?raw";

/** Drops at full strength, of rain or of snow. */
const COUNTS = { phone: 3000, low: 3000, medium: 8000, high: 15_000, ultra: 24_000 } as const;
/** Metres a side of the three cubes, a third of the drops in each, and metres across of a drop of rain and of snow. */
export const BOXES = [12, 40, 130] as const;
/** A drop of a farther cube stands for many, or nothing of the veil would be left. */
const RADII = [0.005, 0.016, 0.048, 0, 0.012, 0.028, 0.075, 0] as const;
/** Metres per second downwards, and seconds the shutter is open: rain, snow. */
const SPEEDS = [8, 1.2] as const;
const SHUTTERS = [1 / 60, 1 / 90] as const;
/** A camera that went further in one frame was put there. */
const JUMP = 20;
/** Two streaks, six offsets, three cubes and two rows of radii, a vec4 each. */
const WORDS = 52;
/** Where the offsets begin. */
const OFFSETS = 8;
const CUBES = 32;
const RADIUS = 44;

/** Where the cubes of a flight are: around the camera. */
const around = (): Float32Array =>
  Float32Array.from({ length: 12 }, (_, i) => (i % 4 === 3 ? BOXES[i >> 2]! : 0));

/**
 * A stadium is seen through long lenses, which would see a dozen drops of cubes around the camera. So these stand in the way of
 * the view, each as wide as the picture is there: `cubes` gets middles from the camera and sides, `radii` drops of a pixel or so.
 */
export function stretchCubes(
  cubes: Float32Array,
  radii: Float32Array,
  camera: { position: ArrayLike<number>; target: ArrayLike<number>; fov: number },
  aspect: number,
): void {
  let length = 0;
  for (let c = 0; c < 3; c++) length += (camera.target[c]! - camera.position[c]!) ** 2;
  length = Math.sqrt(length) || 1;
  const depth = Math.min(100, Math.max(14, length));
  const tan = Math.tan(camera.fov / 2);
  for (let b = 0; b < 3; b++) {
    const away = depth * PLACES[b]!;
    const wide = 2.5 * tan * Math.hypot(1, aspect) * away;
    // In steps: while the lens zooms, the drops of a cube must keep their places.
    const side = Math.max(6, 1.5 ** Math.ceil(Math.log(wide) / Math.log(1.5)));
    for (let c = 0; c < 3; c++)
      cubes[b * 4 + c] = ((camera.target[c]! - camera.position[c]!) / length) * away;
    cubes[b * 4 + 3] = side;
    const pixel = (2 * tan * away) / 1080;
    radii[b] = Math.max(0.004, 0.9 * pixel);
    radii[4 + b] = Math.max(0.009, 2.2 * pixel);
  }
}
/** Parts of the way to what the camera looks at. */
const PLACES = [0.25, 0.55, 0.95] as const;

const AROUND = around();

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
  cubes: ArrayLike<number> = AROUND,
): void {
  for (let c = 0; c < 3; c++) {
    const v = c === 1 ? -SPEEDS[kind] : wind[c >> 1]!;
    out[kind * 4 + c] = (v - cameraVelocity[c]!) * SHUTTERS[kind];
    for (let b = 0; b < 3; b++) {
      const size = cubes[b * 4 + 3]!;
      const i = kind * 9 + b * 3 + c;
      drift[i] = wrap(drift[i]! + v * dt, size);
      out[OFFSETS + (kind * 3 + b) * 4 + c] =
        wrap(drift[i]! - camera[c]! - cubes[b * 4 + c]!, size) / size;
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
  camera: { position: ArrayLike<number>; target: ArrayLike<number>; fov: number },
  stadium: { readonly desc: unknown; readonly floods: { readonly snow: number } },
) {
  const { device, environment } = ctx;
  const count = COUNTS[ctx.quality.tier];
  const values = new Float32Array(WORDS);
  const cubes = values.subarray(CUBES, CUBES + 12);
  const radii = values.subarray(RADIUS, RADIUS + 8);
  let aspect = 1;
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
    prepare() {
      made ??= create();
    },
    resize(targets) {
      depth = targets.depth;
      aspect = targets.width / targets.height;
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
          depthStencilAttachment: { view: depth.createView(), ...KEEP_DEPTH },
        };
        velocityOf(velocity, last, camera.position, frame.dt);
        if (stadium.desc) stretchCubes(cubes, radii, camera, aspect);
        else {
          cubes.set(AROUND);
          radii.set(RADII);
        }
        advance(values, drift, 0, camera.position, velocity, wind, frame.dt, cubes);
        advance(values, drift, 1, camera.position, velocity, wind, frame.dt, cubes);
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
