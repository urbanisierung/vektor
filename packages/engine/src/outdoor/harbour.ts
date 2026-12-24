/**
 * Rivers and bay of a city: one sheet at height 0, drawn inside the scene's passes as the ground is, so that the screen's
 * reflections, the sun, lamps and haze work on it. The streets' pages say where land is not (streets.wgsl leaves a hole).
 */
import {
  type EngineContext,
  type NaturalLand,
  type Stats,
  type StreetTileDesc,
  STREET_TOPS,
  type Tier,
} from "../api";
import brdfShader from "../renderer/brdf.wgsl?raw";
import { type Drawer } from "../renderer/drawer";
import mirrorLookup from "../renderer/mirror_lookup.wgsl?raw";
import opaqueShader from "../renderer/opaque.wgsl?raw";
import { probeLookup } from "../renderer/probes";
import surfaceShader from "../renderer/surface.wgsl?raw";
import vertexShader from "../renderer/vertex.wgsl?raw";
import harbourShader from "./harbour.wgsl?raw";
import shadeShader from "./harbour_shade.wgsl?raw";
import { type Scene } from "./scene";
import { type createStreets } from "./streets";
import pagesShader from "./streets_pages.wgsl?raw";
import { before, structOf } from "./terrain";
import groundPasses from "./terrain_passes.wgsl?raw";
import { paintWaves } from "./water";

/** Rings and spokes of the sheet, and steps through the skyline for what it mirrors. */
const TIERS: Record<Tier, readonly [number, number, number]> = {
  phone: [56, 72, 7],
  low: [56, 72, 7],
  medium: [72, 96, 10],
  high: [88, 128, 12],
  ultra: [104, 160, 14],
};
/** Metres a sample of the whole map's roofs. */
const SAMPLE = 16;
const MIPS = Math.log2(STREET_TOPS) + 1;

/** On phones the finest picture is left out: 7 MB. */
const skipped = (tier: Tier): number => (tier === "phone" ? 1 : 0);

/** The next smaller picture of the mean of four, into `out`. */
export function halve(from: Uint8Array, side: number, out: Uint8Array): void {
  for (let j = 0; j < side / 2; j++) {
    for (let i = 0; i < side / 2; i++) {
      const at = 2 * j * side + 2 * i;
      out[(j * side) / 2 + i] =
        (from[at]! + from[at + 1]! + from[at + side]! + from[at + side + 1]! + 2) >> 2;
    }
  }
}

/** Pairs of numbers, `from` a side, as fours for a picture of `to` a side whose corners lie on the same places. */
export function spread(pairs: Int8Array, from: number, to: number): Int8Array<ArrayBuffer> {
  const out = new Int8Array(to * to * 4);
  const scale = to > 1 ? (from - 1) / (to - 1) : 0;
  for (let j = 0; j < to; j++) {
    const z = Math.min(Math.floor(j * scale), Math.max(from - 2, 0));
    const v = j * scale - z;
    const below = from > 1 ? from * 2 : 0;
    for (let i = 0; i < to; i++) {
      const x = Math.min(Math.floor(i * scale), Math.max(from - 2, 0));
      const u = i * scale - x;
      const right = from > 1 ? 2 : 0;
      for (let c = 0; c < 2; c++) {
        const at = (z * from + x) * 2 + c;
        const top = pairs[at]! * (1 - u) + pairs[at + right]! * u;
        const low = pairs[at + below]! * (1 - u) + pairs[at + below + right]! * u;
        out[(j * to + i) * 4 + c] = Math.round(top * (1 - v) + low * v);
      }
    }
  }
  return out;
}

export function createHarbour(
  ctx: EngineContext,
  scene: Scene,
  stats: Stats,
  streets: ReturnType<typeof createStreets>,
) {
  const { device } = ctx;
  const [rings, spokes, steps] = TIERS[ctx.quality.tier];
  const skip = skipped(ctx.quality.tier);
  const vertices = rings * spokes * 6;
  let made: ReturnType<typeof create> | undefined;
  const data = new Float32Array(8);
  const words = new Uint32Array(data.buffer);
  let level = 0;

  function create(half: number, flow: NaturalLand["flow"]) {
    const { VERTEX, FRAGMENT } = GPUShaderStage;
    const { TEXTURE_BINDING, COPY_DST } = GPUTextureUsage;
    const layout = device.createBindGroupLayout({
      label: "harbour",
      entries: [
        { binding: 0, visibility: VERTEX | FRAGMENT, buffer: {} },
        { binding: 1, visibility: FRAGMENT, texture: {} },
        { binding: 2, visibility: FRAGMENT, sampler: {} },
        { binding: 3, visibility: FRAGMENT, texture: {} },
        { binding: 4, visibility: FRAGMENT, texture: {} },
      ],
    });
    const noneLayout = device.createBindGroupLayout({ label: "none", entries: [] });
    const main =
      ctx.common +
      harbourShader +
      structOf(vertexShader, "MaterialData") +
      before(surfaceShader, "surface") +
      pagesShader;
    const shade = shadeShader.slice(0, shadeShader.indexOf("// What the water mirrors where"));
    const fragment = groundPasses.slice(groundPasses.indexOf("struct Prepass"));
    const prepassModule = device.createShaderModule({
      label: "harbour prepass",
      code: main + shade.replace(/override SKYLINE_STEPS.*\n/, "") + fragment,
    });
    const lit = opaqueShader
      .replace(/@vertex\s+fn vs\([\s\S]*?\n}\n/, "")
      .replace("around = environment_radiance(", "around = skyline(");
    const opaqueModule = device.createShaderModule({
      label: "harbour",
      code: main + brdfShader + probeLookup + mirrorLookup + shadeShader + lit,
    });
    const pipeline = (write: boolean): GPURenderPipeline =>
      device.createRenderPipeline({
        label: write ? "harbour prepass" : "harbour",
        layout: device.createPipelineLayout({
          bindGroupLayouts: [
            ctx.globalsLayout,
            layout,
            write ? noneLayout : scene.screenLayout,
            streets.paint.layout,
          ],
        }),
        vertex: {
          module: write ? prepassModule : opaqueModule,
          entryPoint: write ? "vs_water_prepass" : "vs_water",
        },
        fragment: write
          ? {
              module: prepassModule,
              entryPoint: "fs_prepass",
              targets: [{ format: "rgba16float" }, { format: "rg16float" }],
            }
          : {
              module: opaqueModule,
              entryPoint: "fs",
              constants: { SKYLINE_STEPS: steps },
              targets: [{ format: "rgba16float" }],
            },
        primitive: { cullMode: "none" },
        depthStencil: {
          format: "depth32float",
          depthWriteEnabled: write,
          depthCompare: write ? "greater" : "equal",
        },
      });
    const info = device.createBuffer({
      label: "harbour",
      size: data.byteLength,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const waves = paintWaves(device);
    const roofs = device.createTexture({
      label: "skyline",
      format: "r8unorm",
      size: [((2 * half) / SAMPLE) >> skip, ((2 * half) / SAMPLE) >> skip],
      mipLevelCount: MIPS - skip,
      usage: TEXTURE_BINDING | COPY_DST,
    });
    /** Pictures for `flow_map`: four numbers a place, the first two the flow, the third the flood. */
    const picture = (side: number, texels: Int8Array<ArrayBuffer>): GPUTexture => {
      const texture = device.createTexture({
        label: "flow",
        format: "rgba8snorm",
        size: [side, side],
        usage: TEXTURE_BINDING | COPY_DST,
      });
      device.queue.writeTexture({ texture }, texels, { bytesPerRow: side * 4 }, [side, side]);
      return texture;
    };
    const stream = flow
      ? picture(flow.side, spread(flow.data, flow.side, flow.side))
      : picture(1, new Int8Array(4));
    const groupWith = (map: GPUTexture): GPUBindGroup =>
      device.createBindGroup({
        label: "harbour",
        layout,
        entries: [
          { binding: 0, resource: { buffer: info } },
          { binding: 1, resource: waves.createView() },
          {
            binding: 2,
            resource: device.createSampler({
              addressModeU: "repeat",
              addressModeV: "repeat",
              magFilter: "linear",
              minFilter: "linear",
              mipmapFilter: "linear",
              maxAnisotropy: 8,
            }),
          },
          { binding: 3, resource: roofs.createView() },
          { binding: 4, resource: map.createView() },
        ],
      });
    return {
      half,
      flow,
      info,
      waves,
      roofs,
      stream,
      prepass: pipeline(true),
      opaque: pipeline(false),
      group: groupWith(stream),
      flood: undefined as GPUTexture | undefined,
      /** Where a flood gets to, a byte per sample. */
      soak(wet: Uint8Array<ArrayBuffer>): void {
        this.flood?.destroy();
        const side = Math.sqrt(wet.length);
        const texels = spread(flow?.data ?? new Int8Array(2), flow?.side ?? 1, side);
        for (let k = 0; k < wet.length; k++) texels[k * 4 + 2] = wet[k]! >> 1;
        this.flood = picture(side, texels);
        this.group = groupWith(this.flood);
      },
    };
  }

  const draw = (pass: GPURenderPassEncoder, pipeline: GPURenderPipeline): void => {
    pass.setPipeline(pipeline);
    pass.setBindGroup(1, made!.group);
    pass.setBindGroup(3, streets.paint.group());
    pass.draw(vertices);
    pass.setBindGroup(3, scene.materialGroup);
    stats.drawCalls++;
  };
  const drawer: Drawer = {
    triangles: vertices / 3,
    cull(_frame, view) {
      if (!made) return;
      data.set(ctx.environment.wind);
      words[2] = rings;
      words[3] = spokes;
      // From high above no single wave is seen: the rings may begin further out.
      data[4] = Math.max(1.2, view.eye[1]! * 0.05);
      data[5] = level;
      data[6] = made.flow ? made.flow.unit * 127 : 0;
      device.queue.writeBuffer(made.info, 0, data);
    },
    prepass(pass) {
      if (made) draw(pass, made.prepass);
    },
    opaque(pass) {
      if (made) draw(pass, made.opaque);
    },
  };

  const destroy = (): void => {
    for (const it of [made?.info, made?.waves, made?.roofs, made?.stream, made?.flood])
      it?.destroy();
    made = undefined;
    level = 0;
  };

  const mips = Array.from({ length: MIPS }, (_, i) => new Uint8Array((STREET_TOPS >> i) ** 2));
  return {
    /** With a city's ground of `half` metres, and gone with null. */
    set(half: number | null, flow?: NaturalLand["flow"]): void {
      const at = scene.drawers.indexOf(drawer);
      if (half !== null) {
        if (made && (made.half !== half || made.flow !== flow)) destroy();
        made ??= create(half, flow);
        if (at < 0) scene.drawers.push(drawer);
      } else if (at >= 0) scene.drawers.splice(at, 1);
    },
    /** See `Engine.raiseWater`. */
    raise(to: number, wet?: Uint8Array<ArrayBuffer>): void {
      if (!made) throw new Error("no water without a town's ground");
      level = to;
      if (wet) made.soak(wet);
    },
    /** The roofs of one tile, for the reflections. */
    add({ origin, size, tops }: StreetTileDesc): void {
      if (!made) return;
      mips[0]!.set(tops);
      // Small tiles have finer tops than the map: their first pictures are not written.
      const fine = Math.log2((SAMPLE * STREET_TOPS) / size);
      for (let mip = 0; mip < MIPS; mip++) {
        const side = STREET_TOPS >> mip;
        if (mip > 0) halve(mips[mip - 1]!, side * 2, mips[mip]!);
        const level = mip - fine;
        if (level < skip) continue;
        const scale = SAMPLE << level;
        device.queue.writeTexture(
          {
            texture: made.roofs,
            mipLevel: level - skip,
            origin: [(origin[0] + made.half) / scale, (origin[1] + made.half) / scale],
          },
          mips[mip]!,
          { bytesPerRow: side },
          [side, side],
        );
      }
    },
    destroy,
  };
}
