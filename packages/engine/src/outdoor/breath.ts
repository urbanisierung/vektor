/** Breath that shows in the cold (`Floods.cold`): a few puffs in front of every tall caster near the camera, one draw. */
import { type EngineContext, type Feature, MAX_CASTERS } from "../api";
import { KEEP_DEPTH } from "../gpu/depth";
import shader from "./breath.wgsl?raw";

/** Of everybody at once: 32 people, a breath of some three seconds, puffs that live for `LIFE`. */
export const PUFFS = 96;
const LIFE = 1.5;
const FLOATS = 8;
/** Seconds between two breaths of somebody who stands, and what a sprint takes off. */
const PAUSE = 2.9;
const HASTE = 0.16;
/** Smaller casters are balls. */
const PERSON = 0.6;
const JUMP = 3;

/**
 * x, y, z, age and velocity, size of each puff, and when everybody breathes out next. The mouth is found from the ball around a
 * person: 0.7 m above its middle, a hand ahead in the direction of running.
 */
export function createPuffs() {
  const data = new Float32Array(PUFFS * FLOATS);
  for (let i = 0; i < PUFFS; i++) data[i * FLOATS + 3] = LIFE;
  const last = new Float32Array(MAX_CASTERS * 3).fill(Number.NaN);
  const next = Float32Array.from({ length: MAX_CASTERS }, (_, i) => ((i * 0.618) % 1) * PAUSE);
  const left = new Uint8Array(MAX_CASTERS);
  let at = 0;
  return {
    data,
    /** `true` while there is anything to see. */
    advance(casters: ArrayLike<number>, dt: number): boolean {
      let any = false;
      for (let i = 0; i < PUFFS; i++) {
        const o = i * FLOATS;
        if (data[o + 3]! >= LIFE) continue;
        any = true;
        const slow = Math.exp(-3.5 * dt);
        for (let c = 0; c < 3; c++) {
          data[o + c]! += data[o + 4 + c]! * dt;
          data[o + 4 + c]! *= slow;
        }
        data[o + 1]! += 0.12 * dt;
        data[o + 3]! += dt;
      }
      if (dt <= 0) return any;
      for (let i = 0; i < MAX_CASTERS; i++) {
        const k = i * 4;
        const l = i * 3;
        const dx = casters[k]! - last[l]!;
        const dz = casters[k + 2]! - last[l + 2]!;
        for (let c = 0; c < 3; c++) last[l + c] = casters[k + c]!;
        // NaN the first time.
        if (casters[k + 3]! < PERSON || !(Math.hypot(dx, dz) < JUMP)) continue;
        const vx = dx / dt;
        const vz = dz / dt;
        const speed = Math.hypot(vx, vz);
        next[i]! -= dt * (1 + HASTE * speed);
        if (next[i]! > 0) continue;
        // A breath is three puffs, one shortly after the other.
        left[i] = (left[i]! + 1) % 3;
        next[i] = left[i] === 0 ? PAUSE : 0.09;
        const ahead = speed > 0.3 ? 0.16 / speed : 0;
        const o = at * FLOATS;
        at = (at + 1) % PUFFS;
        data[o] = casters[k]! + vx * ahead;
        data[o + 1] = casters[k + 1]! + 0.7;
        data[o + 2] = casters[k + 2]! + vz * ahead;
        data[o + 3] = 0;
        // Breathed out ahead, and carried along by the run.
        data[o + 4] = vx * (0.7 + 4 * ahead);
        data[o + 5] = -0.15;
        data[o + 6] = vz * (0.7 + 4 * ahead);
        data[o + 7] = i;
        any = true;
      }
      return any;
    },
  };
}

/** `floods` and `desc` as in `createFall`. */
export function createBreath(
  ctx: EngineContext,
  stadium: {
    readonly desc: unknown;
    readonly floods: { readonly cold: number; readonly casters: ArrayLike<number> };
  },
): Feature {
  const { device } = ctx;
  let puffs: ReturnType<typeof createPuffs> | undefined;
  let made: ReturnType<typeof create> | undefined;
  let depth: GPUTexture | undefined;
  let hdr: GPUTexture | undefined;
  let desc: GPURenderPassDescriptor | undefined;

  function create() {
    const module = device.createShaderModule({ label: "breath", code: ctx.common + shader });
    const buffer = device.createBuffer({
      label: "breath",
      size: PUFFS * FLOATS * 4,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const layout = device.createBindGroupLayout({
      label: "breath",
      entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX, buffer: {} }],
    });
    const pipeline = device.createRenderPipeline({
      label: "breath",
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
      depthStencil: {
        format: "depth32float",
        depthWriteEnabled: false,
        depthCompare: "greater-equal",
      },
    });
    const group = device.createBindGroup({
      label: "breath",
      layout,
      entries: [{ binding: 0, resource: { buffer } }],
    });
    return { buffer, pipeline, group };
  }

  return {
    name: "breath",
    prepare() {
      made ??= create();
    },
    resize(targets) {
      depth = targets.depth;
      hdr = targets.hdr;
      desc = undefined;
    },
    passes: {
      transparent(frame) {
        const { cold, casters } = stadium.floods;
        if (!stadium.desc || cold <= 0 || !depth || !hdr) return;
        puffs ??= createPuffs();
        if (!puffs.advance(casters, frame.dt)) return;
        made ??= create();
        desc ??= {
          label: "breath",
          colorAttachments: [{ view: hdr.createView(), loadOp: "load", storeOp: "store" }],
          depthStencilAttachment: { view: depth.createView(), ...KEEP_DEPTH },
        };
        device.queue.writeBuffer(made.buffer, 0, puffs.data);
        Object.assign(desc, frame.timestamps("breath"));
        const pass = frame.encoder.beginRenderPass(desc);
        pass.setPipeline(made.pipeline);
        pass.setBindGroup(0, frame.globals);
        pass.setBindGroup(1, made.group);
        pass.draw(6, PUFFS);
        pass.end();
      },
    },
    destroy: () => made?.buffer.destroy(),
  };
}
