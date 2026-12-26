/**
 * People close enough to look in the face. They are characters (skin.ts) whose surface is painted by WGSL of the game: one mesh and
 * one material a person, all in one draw. In the shadow maps they are like any other batch.
 */
import type { EngineContext, Figures, FiguresDesc, MaterialId } from "../api";
import { BatchFlag } from "../renderer/geometry";
import brdfShader from "../renderer/brdf.wgsl?raw";
import type { Drawer } from "../renderer/drawer";
import mirrorLookup from "../renderer/mirror_lookup.wgsl?raw";
import opaqueShader from "../renderer/opaque.wgsl?raw";
import { SURFACE } from "../renderer/pictures";
import prepassShader from "../renderer/prepass.wgsl?raw";
import { probeLookup } from "../renderer/probes";
import surfaceShader from "../renderer/surface.wgsl?raw";
import vertexShader from "../renderer/vertex.wgsl?raw";
import shader from "./figures.wgsl?raw";
import type { Scene } from "./scene";

/** Where the shading of opaque.wgsl asks how much light a surface takes. */
const SWAPS: readonly (readonly [string, string])[] = [
  ["max(nl, 0.0) / PI", "lit_from(nl) / PI"],
  ["max(dot(n, light.to_light), 0.0) / PI", "lit_from(dot(n, light.to_light)) / PI"],
  ["if facing <= 0.0 && !leaf {", "if facing <= -0.25 * flesh {"],
  ["return shaded * saturate(8.0 * facing)", "return shaded * terminator(facing)"],
  [
    "light.radiance * shaded * saturate(8.0 * facing)",
    "light.radiance * shaded * terminator(facing)",
  ],
  // The same for the floodlights.
  ["max(dot(s.normal, l), 0.0) / PI", "lit_from(dot(s.normal, l)) / PI"],
  ["if (facing <= 0.0 && !leaf) ||", "if facing <= -0.25 * flesh ||"],
  ["shaded *= saturate(8.0 * facing)", "shaded *= terminator(facing)"],
  ["if !leaf && lamp_behind(", "if flesh == 0.0 && lamp_behind("],
];
export function fleshly(opaque: string): string {
  let code = opaque;
  for (const [from, to] of SWAPS) {
    if (code.split(from).length !== 2) throw new Error(`opaque.wgsl has no single "${from}"`);
    code = code.replace(from, to);
  }
  return code;
}

export function createFigures(ctx: EngineContext, scene: Scene) {
  const { device } = ctx;
  let list: ReturnType<Scene["createDrawList"]> | undefined;
  let buffer: GPUBuffer | undefined;
  let made = false;

  function add({ paint, textures, prints, count, rows }: FiguresDesc): Figures {
    if (made) throw new Error("figures are set already");
    made = true;
    const { FRAGMENT } = GPUShaderStage;
    const array: GPUTextureBindingLayout = { viewDimension: "2d-array" };
    const layout = device.createBindGroupLayout({
      label: "figures",
      entries: [
        { binding: 0, visibility: FRAGMENT, texture: array },
        { binding: 1, visibility: FRAGMENT, texture: array },
        { binding: 2, visibility: FRAGMENT, sampler: {} },
        { binding: 3, visibility: FRAGMENT, texture: {} },
        { binding: 4, visibility: FRAGMENT, buffer: {} },
      ],
    });
    const data = new Float32Array(count * rows * 4);
    const rowsBuffer = (buffer = device.createBuffer({
      label: "figures",
      size: data.byteLength,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }));
    const sampler = device.createSampler({
      addressModeU: "repeat",
      addressModeV: "repeat",
      magFilter: "linear",
      minFilter: "linear",
      mipmapFilter: "linear",
      maxAnisotropy: 8,
    });
    const group = device.createBindGroup({
      label: "figures",
      layout,
      entries: [
        { binding: 0, resource: textures.albedo.createView({ dimension: "2d-array" }) },
        { binding: 1, resource: textures.surface.createView({ dimension: "2d-array" }) },
        { binding: 2, resource: sampler },
        { binding: 3, resource: prints.createView() },
        { binding: 4, resource: { buffer: rowsBuffer } },
      ],
    });
    const mine = (list = scene.createDrawList("figures", { maxViews: 1 }));
    const noneLayout = device.createBindGroupLayout({ label: "none", entries: [] });
    const none = device.createBindGroup({ label: "none", layout: noneLayout, entries: [] });
    const painted =
      ctx.common +
      vertexShader +
      surfaceShader.replace(SURFACE, "fn plain_surface(") +
      `const FIGURE_STRIDE = ${rows}u;\nconst FIGURE_ROWS = ${count * rows}u;\n` +
      shader +
      paint;
    const pipeline = (prepass: boolean): GPURenderPipeline => {
      const label = prepass ? "figures prepass" : "figures";
      const module = device.createShaderModule({
        label,
        code:
          painted +
          (prepass
            ? prepassShader
            : brdfShader + probeLookup + mirrorLookup + fleshly(opaqueShader)),
      });
      const targets: GPUTextureFormat[] = prepass ? ["rgba16float", "rg16float"] : ["rgba16float"];
      return device.createRenderPipeline({
        label,
        layout: device.createPipelineLayout({
          bindGroupLayouts: [
            ctx.globalsLayout,
            scene.drawLayout,
            prepass ? noneLayout : scene.screenLayout,
            layout,
          ],
        }),
        vertex: { module },
        fragment: {
          module,
          targets: targets.map((format) => ({ format })),
          ...(prepass && { constants: { figure_discard: 1 } }),
        },
        // One sees into sleeves, and hair has two sides.
        primitive: { cullMode: "none" },
        depthStencil: {
          format: "depth32float",
          depthWriteEnabled: prepass,
          depthCompare: prepass ? "greater" : "equal",
        },
      });
    };
    const [early, late] = [pipeline(true), pipeline(false)];
    const drawer: Drawer = {
      cull(frame, view) {
        const wanted = BatchFlag.visible | BatchFlag.figure;
        mine.setView(0, view.viewProj, view.eye, wanted, 0, false);
        mine.record(frame.encoder, 1, frame.timestamps("cull figures"));
      },
      prepass(pass) {
        pass.setPipeline(early);
        pass.setBindGroup(2, none);
        pass.setBindGroup(3, group);
        mine.draw(pass);
      },
      opaque(pass) {
        pass.setPipeline(late);
        pass.setBindGroup(3, group);
        mine.draw(pass);
      },
    };
    scene.drawers.push(drawer);
    return {
      data,
      materials: Array.from({ length: count }, (_, figure): MaterialId =>
        scene.addMaterial({ baseColor: [0.3, 0.3, 0.3], figure }),
      ),
      write: () => device.queue.writeBuffer(rowsBuffer, 0, data),
    };
  }
  return {
    add,
    destroy(): void {
      list?.destroy();
      buffer?.destroy();
    },
  };
}
