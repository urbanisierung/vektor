/**
 * The sun's shadows: two maps fitted to the view, snapped to texels, and one over the whole scene that
 * is drawn every other frame and also answers for what the camera does not see (probes, bounce light).
 */
import { type Camera, type EngineContext, type Feature, type Frame, type Stats } from "../api";
import { mat4 } from "../math";
import { Day, type Daylight } from "./daylight";
import { type DrawList } from "./cull";
import { BatchFlag } from "./geometry";
import { type createScene } from "./scene";
import shader from "./sun.wgsl?raw";
import { extent, sliceSphere, snap, sunBasis } from "./sunplan";
import vertexShader from "./vertex.wgsl?raw";

/** View distance where each cascade but the last ends, map size, filter and blocker search taps. */
const TIERS = {
  low: { ends: [16], size: 1024, taps: 4, search: 0 },
  medium: { ends: [9, 30], size: 1536, taps: 6, search: 5 },
  high: { ends: [8, 28], size: 2048, taps: 10, search: 8 },
  ultra: { ends: [8, 28], size: 4096, taps: 16, search: 12 },
} as const;
const FORMAT = "depth16unorm";
const GLASS_FORMAT = "rgba16float";
/** Room around the static scene for what moves in it, metres. */
const MARGIN = 3;
/** The last cascade's half side is at most this; larger scenes get it centred on the camera. */
const FARTHEST = 90;
const VIEW_FLOATS = 12;

export function createSun(
  ctx: EngineContext,
  daylight: Daylight,
  scene: ReturnType<typeof createScene>,
  camera: Camera,
  stats: Stats,
) {
  const { device } = ctx;
  const tier = TIERS[ctx.quality.tier];
  const cascades = tier.ends.length + 1;
  const glassSize = tier.size / 2;
  const { environment } = ctx;
  const { data, words } = daylight;

  const basis = new Float32Array(9);
  const box = new Float32Array(6);
  const extents = new Float32Array(6); // of the scene: right, up, towards the sun
  const forward = new Float32Array(3);
  const drawnFor = new Float32Array(3); // the sun's direction in the maps
  const viewProj = mat4();
  let on = false;
  let aspect = 1;
  let builtBounds = -1; // the static version in `box`
  let maps: ReturnType<typeof create> | undefined;
  let glass: ReturnType<typeof createGlass> | undefined;

  const noneLayout = device.createBindGroupLayout({ label: "none", entries: [] });
  const none = device.createBindGroup({ label: "none", layout: noneLayout, entries: [] });
  const viewLayout = device.createBindGroupLayout({
    label: "sun view",
    entries: [
      {
        binding: 0,
        visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
        buffer: { type: "uniform" },
      },
    ],
  });
  const layout = device.createPipelineLayout({
    bindGroupLayouts: [noneLayout, scene.drawLayout, viewLayout],
  });
  const layers = (texture: GPUTexture): GPUTextureView[] =>
    Array.from({ length: cascades }, (_, i) =>
      texture.createView({ dimension: "2d", baseArrayLayer: i, arrayLayerCount: 1 }),
    );
  const target = (label: string, format: GPUTextureFormat, size: number): GPUTexture =>
    device.createTexture({
      label,
      format,
      size: [size, size, cascades],
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT,
    });

  // Made with the first sun and the first glass: a scene without them pays nothing.
  function create() {
    const texture = target("sun shadows", FORMAT, tier.size);
    const module = device.createShaderModule({
      label: "sun shadows",
      code: ctx.common + vertexShader + shader,
    });
    return {
      texture,
      module,
      pipeline: device.createRenderPipeline({
        label: "sun shadows",
        layout,
        vertex: { module, entryPoint: "vs" },
        primitive: { cullMode: "none" }, // single sheets cast from both sides
        depthStencil: { format: FORMAT, depthWriteEnabled: true, depthCompare: "greater" },
      }),
      cascades: layers(texture).map((view, i) => {
        const buffer = device.createBuffer({
          label: "sun view",
          size: VIEW_FLOATS * 4,
          usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        });
        const desc: GPURenderPassDescriptor = {
          label: `sun shadow ${i}`,
          colorAttachments: [],
          depthStencilAttachment: {
            view,
            depthClearValue: 0,
            depthLoadOp: "clear",
            depthStoreOp: "store",
          },
        };
        return {
          desc,
          buffer,
          group: device.createBindGroup({
            label: "sun view",
            layout: viewLayout,
            entries: [{ binding: 0, resource: { buffer } }],
          }),
          list: scene.createDrawList(`sun ${i}`, { maxViews: 1 }),
          values: new Float32Array(VIEW_FLOATS),
        };
      }),
    };
  }
  function createGlass(module: GPUShaderModule) {
    const texture = target("sun through glass", GLASS_FORMAT, glassSize);
    return {
      texture,
      pipeline: device.createRenderPipeline({
        label: "sun through glass",
        layout,
        vertex: { module, entryPoint: "vs_glass" },
        fragment: {
          module,
          entryPoint: "fs_glass",
          targets: [
            {
              format: GLASS_FORMAT,
              blend: {
                color: { srcFactor: "zero", dstFactor: "src" },
                alpha: { srcFactor: "one", dstFactor: "one", operation: "max" },
              },
            },
          ],
        },
        // The maps are seen with y up, so what faces the sun winds as it does for a camera.
        primitive: { cullMode: "back" },
      }),
      cascades: layers(texture).map((view, i) => {
        const attachment: GPURenderPassColorAttachment = {
          view,
          clearValue: [1, 1, 1, 0],
          loadOp: "clear",
          storeOp: "store",
        };
        const desc: GPURenderPassDescriptor = {
          label: `sun glass ${i}`,
          colorAttachments: [attachment],
        };
        return { desc, list: scene.createDrawList(`sun glass ${i}`, { maxViews: 1 }) };
      }),
    };
  }

  /** Points cascade `i` at a rectangle in the sun's right and up axes. */
  const place = (i: number, x: number, y: number, halfX: number, halfY: number): void => {
    const { values } = maps!.cascades[i]!;
    const low = extents[4]!;
    const range = extents[5]! - low;
    for (let c = 0; c < 3; c++) {
      values[c] = basis[c]! / halfX;
      values[4 + c] = basis[3 + c]! / halfY;
      values[8 + c] = basis[6 + c]! / range;
    }
    values[3] = -x / halfX;
    values[7] = -y / halfY;
    values[11] = -low / range;
    const rows = Day.rows + i * 8;
    for (let c = 0; c < 4; c++) {
      data[rows + c] = 0.5 * values[c]!;
      data[rows + 4 + c] = -0.5 * values[4 + c]!;
      data[Day.depthRow + c] = values[8 + c]!;
    }
    data[rows + 3]! += 0.5;
    data[rows + 7]! += 0.5;
    data[Day.texel + i] = (2 * Math.max(halfX, halfY)) / tier.size;
    data[Day.depthRange] = range;
  };

  // For the cut list, made with the first cut-out or scattered batch.
  let cutPipeline: GPURenderPipeline | undefined;
  const drawCut = (pass: GPURenderPassEncoder, list: DrawList): void => {
    cutPipeline ??= device.createRenderPipeline({
      label: "sun shadows cut",
      layout: device.createPipelineLayout({
        bindGroupLayouts: [noneLayout, scene.drawLayout, viewLayout, scene.materialLayout],
      }),
      vertex: { module: maps!.module, entryPoint: "vs_cut", constants: { from_end: 1 } },
      fragment: { module: maps!.module, entryPoint: "fs_cut", targets: [] },
      primitive: { cullMode: "none" },
      depthStencil: { format: FORMAT, depthWriteEnabled: true, depthCompare: "greater" },
    });
    pass.setPipeline(cutPipeline);
    pass.setBindGroup(3, scene.materialGroup);
    list.drawCut(pass);
    stats.drawCalls++;
  };

  /** Everything opaque that casts and touches the cascade, however far towards the sun. */
  const drawCascade = (frame: Frame, i: number, glazed: boolean): void => {
    const { desc, buffer, group, list, values } = maps!.cascades[i]!;
    device.queue.writeBuffer(buffer, 0, values);
    for (let c = 0; c < 4; c++) {
      viewProj[c * 4] = values[c]!;
      viewProj[c * 4 + 1] = values[4 + c]!;
      viewProj[c * 4 + 2] = 0;
      viewProj[c * 4 + 3] = 0;
    }
    // Depth does not cull: 0.5 for every point.
    viewProj[14] = 0.5;
    viewProj[15] = 1;
    const casts = BatchFlag.visible | BatchFlag.castsShadow;
    list.setView(0, viewProj, camera.position, casts | BatchFlag.opaque, 0, false);
    list.record(frame.encoder, 1);
    for (const d of scene.drawers) d.sun?.cull(frame.encoder, i, values, camera.position);
    Object.assign(desc, frame.timestamps(desc.label!));
    const pass = frame.encoder.beginRenderPass(desc);
    pass.setPipeline(maps!.pipeline);
    pass.setBindGroup(0, none);
    pass.setBindGroup(2, group);
    list.draw(pass);
    stats.drawCalls++;
    if (scene.geometry.cuts) drawCut(pass, list);
    for (const d of scene.drawers) d.sun?.draw(pass, i);
    pass.end();
    if (!glazed) return;
    const panes = glass!.cascades[i]!;
    panes.list.setView(0, viewProj, camera.position, casts | BatchFlag.transparent, 0, false);
    panes.list.record(frame.encoder, 1);
    const tint = frame.encoder.beginRenderPass(panes.desc);
    tint.setPipeline(glass!.pipeline);
    tint.setBindGroup(0, none);
    tint.setBindGroup(2, group);
    panes.list.draw(tint);
    tint.end();
    stats.drawCalls++;
  };

  const feature: Feature = {
    name: "sun",
    resize(targets) {
      aspect = targets.width / targets.height;
    },
    passes: {
      // After the scene's `simulate`: the geometry is this frame's.
      shadow(frame) {
        if (!on) return;
        const { geometry } = scene;
        const { sun } = environment;
        let moved = false;
        if (builtBounds !== scene.boundsVersion) {
          builtBounds = scene.boundsVersion;
          scene.staticBounds(box);
          if (box[0]! > box[3]!) box.fill(0);
          for (let c = 0; c < 3; c++) {
            box[c]! -= MARGIN;
            box[c + 3]! += MARGIN;
          }
          moved = true;
        }
        for (let c = 0; c < 3; c++) {
          if (drawnFor[c] !== sun.direction[c]) moved = true;
          drawnFor[c] = sun.direction[c]!;
        }
        if (moved) {
          sunBasis(basis, sun.direction);
          for (let axis = 0; axis < 3; axis++) extent(extents, axis * 2, box, basis, axis);
        }

        let length = 0;
        for (let c = 0; c < 3; c++) {
          forward[c] = camera.target[c]! - camera.position[c]!;
          length += forward[c]! ** 2;
        }
        length = Math.sqrt(length) || 1;
        const tan = Math.tan(camera.fov / 2);
        const k2 = tan * tan * (1 + aspect * aspect);
        const glazed = geometry.glazed && glass !== undefined;
        words[Day.glass] = glazed ? 1 : 0;
        for (let i = 0; i < cascades - 1; i++) {
          const near = i === 0 ? camera.near : tier.ends[i - 1]!;
          const { distance, radius } = sliceSphere(near, tier.ends[i]!, k2);
          // A texel spare on each side makes up for the snapping, and a few for the blend.
          const half = radius * (1 + 8 / tier.size) * 1.03;
          const texel = (2 * half) / tier.size;
          let x = 0;
          let y = 0;
          for (let c = 0; c < 3; c++) {
            const at = camera.position[c]! + (forward[c]! / length) * distance;
            x += at * basis[c]!;
            y += at * basis[3 + c]!;
          }
          place(i, snap(x, texel), snap(y, texel), half, half);
          drawCascade(frame, i, glazed);
        }
        if (moved || (frame.index & 1) === 0) {
          let [x, y] = [0.5 * (extents[0]! + extents[1]!), 0.5 * (extents[2]! + extents[3]!)];
          let halfX = 0.5 * (extents[1]! - extents[0]!);
          let halfY = 0.5 * (extents[3]! - extents[2]!);
          if (halfX > FARTHEST || halfY > FARTHEST) {
            halfX = halfY = FARTHEST;
            const texel = (2 * FARTHEST) / tier.size;
            x = y = 0;
            for (let c = 0; c < 3; c++) {
              x += camera.position[c]! * basis[c]!;
              y += camera.position[c]! * basis[3 + c]!;
            }
            x = snap(x, texel);
            y = snap(y, texel);
          }
          place(cascades - 1, x, y, halfX, halfY);
          drawCascade(frame, cascades - 1, glazed);
        }
      },
    },
    destroy() {
      maps?.texture.destroy();
      glass?.texture.destroy();
      for (const c of maps?.cascades ?? []) {
        c.buffer.destroy();
        c.list.destroy();
      }
      for (const c of glass?.cascades ?? []) c.list.destroy();
    },
  };

  return {
    feature,
    /** Before the frame's bind groups are taken. */
    prepare(): void {
      const { sun } = environment;
      on = sun.color[0] > 0 || sun.color[1] > 0 || sun.color[2] > 0;
      data[Day.sunOn] = on ? 1 : 0;
      if (!on) return;
      if (!maps) {
        maps = create();
        daylight.set("maps", maps.texture.createView({ dimension: "2d-array" }));
        words[Day.cascades] = cascades;
        words[Day.taps] = tier.taps;
        words[Day.search] = tier.search;
      }
      // Glass becomes known in the frame that first draws it: its colour follows one frame later.
      if (scene.geometry.glazed && !glass) {
        glass = createGlass(maps.module);
        daylight.set("glass", glass.texture.createView({ dimension: "2d-array" }));
      }
      const length = Math.hypot(sun.direction[0], sun.direction[1], sun.direction[2]) || 1;
      for (let c = 0; c < 3; c++) {
        data[Day.sunDirection + c] = sun.direction[c]! / length;
        data[Day.sunColor + c] = sun.color[c]!;
      }
    },
  };
}
