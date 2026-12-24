/** The air of a stadium in one pass over the picture, on every tier, in place of the fog volume; and the glare of its lamps. */
import { type EngineContext, type Feature, MAX_FLOODS } from "../api";
import shader from "./floodair.wgsl?raw";
import { type FloodLight } from "./floods";

/** Samples along the ray: of the sun, of each lamp. */
const STEPS = {
  phone: [2, 2],
  low: [2, 2],
  medium: [4, 3],
  high: [6, 4],
  ultra: [10, 6],
} as const;
const STARS = 6; // floodair.wgsl has a copy

export function createFloodAir(ctx: EngineContext, light: FloodLight): Feature[] {
  const { device } = ctx;
  const [sun, lamp] = STEPS[ctx.quality.tier];
  let gpu: ReturnType<typeof create> | undefined;
  let depth: GPUTexture | undefined;
  let hdr: GPUTextureView | undefined;
  let group: GPUBindGroup | undefined;

  function create() {
    const module = device.createShaderModule({
      label: "stadium air",
      code: `${ctx.common}const SUN_STEPS = ${sun}u;\nconst LAMP_STEPS = ${lamp}u;\n${shader}`,
    });
    const layout = device.createBindGroupLayout({
      label: "stadium air",
      entries: [
        {
          binding: 0,
          visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
          texture: { sampleType: "depth" },
        },
      ],
    });
    const pipeline = (name: string, dstFactor: GPUBlendFactor): GPURenderPipeline =>
      device.createRenderPipeline({
        label: `stadium ${name}`,
        layout: device.createPipelineLayout({ bindGroupLayouts: [ctx.globalsLayout, layout] }),
        vertex: { module, entryPoint: `vs_${name}` },
        fragment: {
          module,
          entryPoint: `fs_${name}`,
          targets: [
            {
              format: "rgba16float",
              blend: {
                color: { srcFactor: "one", dstFactor },
                alpha: { srcFactor: "zero", dstFactor: "one" },
              },
            },
          ],
        },
      });
    return {
      layout,
      air: pipeline("air", "one-minus-src-alpha"),
      glare: pipeline("glare", "one"),
    };
  }
  const attachment: GPURenderPassColorAttachment = {
    view: undefined as unknown as GPUTextureView,
    loadOp: "load",
    storeOp: "store",
  };
  const airDesc: GPURenderPassDescriptor = { label: "stadium air", colorAttachments: [attachment] };
  const glareDesc: GPURenderPassDescriptor = { label: "glare", colorAttachments: [attachment] };
  const bind = (): GPUBindGroup => {
    gpu ??= create();
    return (group ??= device.createBindGroup({
      label: "stadium air",
      layout: gpu.layout,
      entries: [{ binding: 0, resource: depth!.createView() }],
    }));
  };

  return [
    {
      name: "stadium air",
      prepare() {
        gpu ??= create();
      },
      resize(targets) {
        depth = targets.depth;
        hdr = targets.hdr.createView();
        attachment.view = hdr;
        group = undefined;
      },
      passes: {
        composite(frame) {
          if (!light.desc) return;
          const own = bind();
          Object.assign(airDesc, frame.timestamps("stadium air"));
          const pass = frame.encoder.beginRenderPass(airDesc);
          pass.setPipeline(gpu!.air);
          pass.setBindGroup(0, frame.globals);
          pass.setBindGroup(1, own);
          pass.draw(3);
          pass.end();
        },
      },
    },
    {
      name: "glare",
      passes: {
        // Over everything: it is in the lens.
        transparent(frame) {
          if (!light.desc || light.floods.glare <= 0 || light.desc.lamps.length === 0) return;
          const own = bind();
          Object.assign(glareDesc, frame.timestamps("glare"));
          const pass = frame.encoder.beginRenderPass(glareDesc);
          pass.setPipeline(gpu!.glare);
          pass.setBindGroup(0, frame.globals);
          pass.setBindGroup(1, own);
          pass.draw(6, Math.min(light.desc.lamps.length, MAX_FLOODS) * STARS);
          pass.end();
        },
      },
    },
  ];
}
