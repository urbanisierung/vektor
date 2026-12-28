/**
 * The sun's shadows: two maps fitted to the view, snapped to texels, and one over the whole scene that
 * is drawn every other frame and also answers for what the camera does not see (probes, bounce light).
 *
 * With a terrain ("wide") the outer maps lie around the camera instead and are drawn in turns, and beyond
 * them the land's own shade counts (sunland.ts).
 */
import { type Camera, type EngineContext, type Feature, type Frame, type Stats } from "../api";
import { mat4 } from "../math";
import { type Ground } from "../outdoor/terrain";
import { Day, type Daylight } from "./daylight";
import { type DrawList } from "./cull";
import { type Drawer } from "./drawer";
import { BatchFlag } from "./geometry";
import { FLOOD_LAYERS, type FloodsFeature } from "./floods";
import { type createScene } from "./scene";
import { type Sky } from "./sky";
import shader from "./sun.wgsl?raw";
import { createSunCity, type SunCity } from "./suncity";
import { createSunLand, type SunLand } from "./sunland";
import { createTurns, extent, sliceSphere, snap, STRIPS, sunBasis } from "./sunplan";
import vertexShader from "./vertex.wgsl?raw";

/** View distance where each cascade but the last ends, map size, filter and blocker search taps. */
const TIERS = {
  phone: { ends: [16], size: 1024, taps: 6, search: 5 },
  low: { ends: [16], size: 1024, taps: 4, search: 0 },
  medium: { ends: [9, 30], size: 1536, taps: 6, search: 5 },
  high: { ends: [8, 28], size: 2048, taps: 10, search: 8 },
  ultra: { ends: [8, 28], size: 4096, taps: 16, search: 12 },
} as const;
/**
 * The same for a wide world: `ends` of the cascades fitted to the view, then `around` the camera to these
 * distances, each drawn anew after so many frames while nothing changes.
 */
const WIDE = {
  phone: { ends: [18], around: [90], every: [4], size: 1024 },
  low: { ends: [18], around: [90], every: [4], size: 1024 },
  medium: { ends: [14], around: [50, 190], every: [2, 8], size: 1536 },
  high: { ends: [9, 32], around: [110, 350], every: [4, 12], size: 2048 },
  ultra: { ends: [9, 32], around: [120, 400], every: [4, 12], size: 3072 },
} as const;
/** The same for a flight: the aircraft itself, then the city below it; beyond that suncity.ts. */
const FLIGHT = {
  phone: { ends: [26], around: [260, 1200], every: [4, 40], size: 1024 },
  low: { ends: [26], around: [260, 1200], every: [4, 40], size: 1024 },
  medium: { ends: [26], around: [130, 430, 1300], every: [2, 8, 40], size: 1536 },
  high: { ends: [26], around: [130, 430, 1300], every: [2, 8, 40], size: 2048 },
  ultra: { ends: [26], around: [130, 430, 1300], every: [2, 8, 40], size: 3072 },
} as const;
/** In a flight the maps lie around a point at most this high, and by this part of their reach ahead. */
const FLIGHT_HEIGHT = 60;
const AHEAD = 0.4;
const FORMAT = "depth16unorm";
const GLASS_FORMAT = "rgba16float";
/** Room around the static scene for what moves in it, metres. */
const MARGIN = 3;
/** The last cascade's half side is at most this; larger scenes get it centred on the camera. */
const FARTHEST = 90;
/** The land's shade is drawn once for every place: all trees are the far ones. */
const FAR_AWAY = [0, 1e6, 0] as const;
const VIEW_FLOATS = 12;
const CASTS = BatchFlag.visible | BatchFlag.castsShadow;

interface Wide {
  ends: readonly number[];
  around: readonly number[];
  every: readonly number[];
  size: number;
}

export function createSun(
  ctx: EngineContext,
  daylight: Daylight,
  scene: ReturnType<typeof createScene>,
  camera: Camera,
  stats: Stats,
  land: () => Ground | null,
  sky: Pick<Sky, "coverLand" | "cloudVersion">,
  floods: FloodsFeature,
) {
  const { device } = ctx;
  const tier = TIERS[ctx.quality.tier];
  let wideTier: Wide = WIDE[ctx.quality.tier];
  let reaches: readonly number[] = wideTier.around;
  // Of the maps that exist.
  let wide: { ground: Ground; shade?: SunLand; city?: SunCity } | undefined;
  let cascades = tier.ends.length + 1;
  let size: number = tier.size;
  const { environment } = ctx;
  const { data, words } = daylight;

  const basis = new Float32Array(9);
  const box = new Float32Array(6);
  const extents = new Float32Array(6); // of the scene: right, up, towards the sun
  const forward = new Float32Array(3);
  let viewLength = 1;
  const drawnFor = new Float32Array(3); // the sun's direction in the maps
  const viewProj = mat4();
  let turns = createTurns(wideTier.every);
  const focus = new Float32Array(3); // the middle of the maps around the camera
  let on = false;
  let aspect = 1;
  let builtBounds = -1; // the static version in `box`
  let maps: ReturnType<typeof create> | undefined;
  /** A stadium: one map of the pitch and one of everything, of what is built only, drawn when that changes. */
  let grounds = false;
  let glass: ReturnType<typeof createGlass> | undefined;
  let above: ReturnType<typeof createView> | undefined; // straight down on everything
  let squares: ReturnType<typeof createView>[] = []; // the same for the squares of suncity.ts
  let stacked = -1; // the static version in it
  let clouded = -1; // the clouds in the land's shade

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
  const target = (label: string, format: GPUTextureFormat, side: number, more = 0): GPUTexture =>
    device.createTexture({
      label,
      format,
      size: [side, side, cascades + more],
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT,
    });

  // Made with the first sun and the first glass: a scene without them pays nothing.
  function create() {
    const texture = target("sun shadows", FORMAT, size, grounds ? FLOOD_LAYERS : 0);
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
      cascades: layers(texture).map((view, i) => createView(view, `sun ${i}`, `sun shadow ${i}`)),
    };
  }
  function createView(view: GPUTextureView, listLabel: string, label: string) {
    const buffer = device.createBuffer({
      label: "sun view",
      size: VIEW_FLOATS * 4,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const desc: GPURenderPassDescriptor = {
      label,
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
      list: scene.createDrawList(listLabel, { maxViews: 1 }),
      values: new Float32Array(VIEW_FLOATS),
    };
  }
  let glassPipeline: GPURenderPipeline | undefined;
  const tint = (module: GPUShaderModule): GPURenderPipeline =>
    (glassPipeline ??= device.createRenderPipeline({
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
    }));
  function createGlass(module: GPUShaderModule) {
    const texture = target("sun through glass", GLASS_FORMAT, size / 2);
    return {
      texture,
      pipeline: tint(module),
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

  /** Points cascade `i` at a rectangle in the sun's right and up axes, with a range towards the sun. */
  const place = (
    i: number,
    x: number,
    y: number,
    halfX: number,
    halfY: number,
    low = extents[4]!,
    range = extents[5]! - low,
  ): void => {
    const { values } = maps!.cascades[i]!;
    for (let c = 0; c < 3; c++) {
      values[c] = basis[c]! / halfX;
      values[4 + c] = basis[3 + c]! / halfY;
      values[8 + c] = basis[6 + c]! / range;
    }
    values[3] = -x / halfX;
    values[7] = -y / halfY;
    values[11] = -low / range;
    const rows = Day.rows + i * 12;
    for (let c = 0; c < 4; c++) {
      data[rows + c] = 0.5 * values[c]!;
      data[rows + 4 + c] = -0.5 * values[4 + c]!;
      data[rows + 8 + c] = values[8 + c]!;
    }
    data[rows + 3]! += 0.5;
    data[rows + 7]! += 0.5;
    data[Day.scales + i * 4] = (2 * Math.max(halfX, halfY)) / size;
    data[Day.scales + i * 4 + 1] = range;
  };

  // For the cut list, made with the first cut-out or scattered batch.
  let cutPipeline: GPURenderPipeline | undefined;
  const cut = (): GPURenderPipeline =>
    (cutPipeline ??= device.createRenderPipeline({
      label: "sun shadows cut",
      layout: device.createPipelineLayout({
        bindGroupLayouts: [noneLayout, scene.drawLayout, viewLayout, scene.materialLayout],
      }),
      vertex: { module: maps!.module, entryPoint: "vs_cut", constants: { from_end: 1 } },
      fragment: { module: maps!.module, entryPoint: "fs_cut", targets: [] },
      primitive: { cullMode: "none" },
      depthStencil: { format: FORMAT, depthWriteEnabled: true, depthCompare: "greater" },
    }));
  const drawCut = (pass: GPURenderPassEncoder, list: DrawList): void => {
    pass.setPipeline(cut());
    pass.setBindGroup(3, scene.materialGroup);
    list.drawCut(pass);
    stats.drawCalls++;
  };

  const casts = (d: Drawer): boolean => !(wide && d.ground);
  /**
   * Everything opaque that casts over the rectangle in `values`. `at`: the drawers' view, one per cascade and
   * one for the picture from above; `eye`: where their levels of detail are measured from.
   */
  const drawView = (
    frame: Frame,
    { desc, buffer, group, list, values }: ReturnType<typeof createView>,
    at: number,
    eye: ArrayLike<number> = camera.position,
    /** Rows of the target to draw into, default all. */
    from = 0,
    rows = 0,
  ): void => {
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
    const required = CASTS | BatchFlag.opaque | (grounds ? BatchFlag.static : 0);
    list.setView(0, viewProj, camera.position, required, 0, false);
    list.record(frame.encoder, 1);
    for (const d of scene.drawers) if (casts(d)) d.sun?.cull(frame.encoder, at, values, eye);
    Object.assign(desc, frame.timestamps(desc.label!));
    const pass = frame.encoder.beginRenderPass(desc);
    if (rows > 0) pass.setViewport(0, from, wide!.city!.top, rows, 0, 1);
    pass.setPipeline(maps!.pipeline);
    pass.setBindGroup(0, none);
    pass.setBindGroup(2, group);
    list.draw(pass);
    stats.drawCalls++;
    if (scene.geometry.cuts) drawCut(pass, list);
    for (const d of scene.drawers) if (casts(d)) d.sun?.draw(pass, at);
    pass.end();
  };
  /** What touches the cascade, however far towards the sun. */
  const drawCascade = (frame: Frame, i: number, glazed: boolean): void => {
    drawView(frame, maps!.cascades[i]!, i);
    if (!glazed) return;
    const { group } = maps!.cascades[i]!;
    const panes = glass!.cascades[i]!;
    panes.list.setView(0, viewProj, camera.position, CASTS | BatchFlag.transparent, 0, false);
    panes.list.record(frame.encoder, 1);
    const tinted = frame.encoder.beginRenderPass(panes.desc);
    tinted.setPipeline(glass!.pipeline);
    tinted.setBindGroup(0, none);
    tinted.setBindGroup(2, group);
    panes.list.draw(tinted);
    tinted.end();
    stats.drawCalls++;
  };

  const pitchBox = new Float32Array(6);
  const pitchExtents = new Float32Array(4);
  const drawGrounds = (frame: Frame, glazed: boolean): void => {
    words[Day.glass] = glazed ? 1 : 0;
    const [x, z] = floods.pitch;
    pitchBox.set([-x - 6, 0, -z - 6, x + 6, 3, z + 6]);
    for (let i = 0; i < cascades; i++) {
      const e = i === 0 ? pitchExtents : extents;
      if (i === 0) for (let a = 0; a < 2; a++) extent(e, a * 2, pitchBox, basis, a);
      place(i, (e[0]! + e[1]!) / 2, (e[2]! + e[3]!) / 2, (e[1]! - e[0]!) / 2, (e[3]! - e[2]!) / 2);
      drawCascade(frame, i, glazed);
    }
  };

  /** The outer maps, at most one per frame unless the camera has jumped, and the land's shade. */
  const drawWide = (frame: Frame, moved: boolean): void => {
    const { shade, city } = wide!;
    focus.set(camera.position);
    if (city) focus[1] = Math.min(focus[1]!, FLIGHT_HEIGHT);
    if (on) turns.next(focus, moved, reaches, environment.sun.racing);
    else turns.reset();
    const first = wideTier.ends.length;
    for (let i = 0; i < reaches.length; i++) {
      if (!on || !turns.due[i]) continue;
      const half = reaches[i]! * (1 + 8 / size);
      const texel = (2 * half) / size;
      let x = 0;
      let y = 0;
      let z = 0;
      const ahead = city ? AHEAD * reaches[i]! : 0;
      for (let c = 0; c < 3; c++) {
        const at = focus[c]! + (c === 1 ? 0 : (ahead * forward[c]!) / viewLength);
        x += at * basis[c]!;
        y += at * basis[3 + c]!;
        z += at * basis[6 + c]!;
      }
      // Level ground runs deeper into the map the lower the sun stands.
      const [sx, sy, sz] = environment.sun.direction;
      const below = half * Math.min(4, 1 + Math.hypot(sx, sz) / Math.max(sy, 0.05));
      place(first + i, snap(x, texel), snap(y, texel), half, half, z - below, below + half);
      drawCascade(frame, first + i, false);
    }
    if (city) {
      city.plan(camera.position, scene.boundsVersion);
      for (let i = 0; i < city.squares.length; i++) {
        const square = city.squares[i]!;
        const { from, count } = square.strips;
        if (count === 0) continue;
        const view = (squares[i] ??= createView(
          square.picture,
          `sun square ${i}`,
          `city above ${i}`,
        ));
        city.rows(view.values, square);
        view.desc.depthStencilAttachment!.depthLoadOp = from === 0 ? "clear" : "load";
        const strip = city.top / STRIPS;
        drawView(frame, view, cascades + i, FAR_AWAY, from * strip, count * strip);
      }
      city.record(frame, environment.sun.direction);
      return;
    }
    if (!shade) return;
    const restack = stacked !== scene.boundsVersion;
    if (restack) {
      stacked = scene.boundsVersion;
      above ??= createView(shade.top, "sun above", "land above");
      shade.rows(above.values, box[1]!, box[4]!);
      drawView(frame, above, reaches.length + first, FAR_AWAY);
    }
    const clouds = clouded !== sky.cloudVersion;
    clouded = sky.cloudVersion;
    if (restack || clouds || turns.sweep)
      shade.record(
        frame.encoder,
        environment.sun.direction,
        restack,
        turns.sweep,
        clouds,
        frame.timestamps("land shade"),
      );
  };
  const dropMaps = (): void => {
    maps?.texture.destroy();
    glass?.texture.destroy();
    for (const c of [...(maps?.cascades ?? []), ...(above ? [above] : []), ...squares]) {
      c.buffer.destroy();
      c.list.destroy();
    }
    for (const c of glass?.cascades ?? []) c.list.destroy();
    wide?.shade?.destroy();
    wide?.city?.destroy();
    squares = [];
    maps = undefined;
    glass = undefined;
    above = undefined;
    wide = undefined;
    daylight.set("glass", null);
  };

  const feature: Feature = {
    name: "sun",
    // After `prepare`.
    warm() {
      if (!maps) return;
      const some = scene.geometry.survey();
      if (some.cut) cut();
      // The map itself comes with the frame after the first: probes and bounce light were made to that.
      if (some.glass && !wide && cascades > 0) tint(maps.module);
    },
    resize(targets) {
      aspect = targets.width / targets.height;
    },
    passes: {
      // After the scene's `simulate`: the geometry is this frame's.
      shadow(frame) {
        // A flight needs heights and openness by night too.
        if (!on && !wide?.city) return;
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

        if (grounds) {
          if (moved) drawGrounds(frame, geometry.glazed && glass !== undefined);
          return;
        }

        let length = 0;
        for (let c = 0; c < 3; c++) {
          forward[c] = camera.target[c]! - camera.position[c]!;
          length += forward[c]! ** 2;
        }
        length = Math.sqrt(length) || 1;
        viewLength = length;
        const tan = Math.tan(camera.fov / 2);
        const k2 = tan * tan * (1 + aspect * aspect);
        const glazed = geometry.glazed && glass !== undefined;
        words[Day.glass] = glazed ? 1 : 0;
        const ends = wide ? wideTier.ends : tier.ends;
        const count = on ? ends.length : 0;
        for (let i = 0; i < count; i++) {
          const near = i === 0 ? camera.near : ends[i - 1]!;
          const { distance, radius } = sliceSphere(near, ends[i]!, k2);
          // A texel spare on each side makes up for the snapping, and a few for the blend.
          const half = radius * (1 + 8 / size) * 1.03;
          const texel = (2 * half) / size;
          let x = 0;
          let y = 0;
          let z = 0;
          for (let c = 0; c < 3; c++) {
            const at = camera.position[c]! + (forward[c]! / length) * distance;
            x += at * basis[c]!;
            y += at * basis[3 + c]!;
            z += at * basis[6 + c]!;
          }
          if (wide) place(i, snap(x, texel), snap(y, texel), half, half, z - half, 2 * half);
          else place(i, snap(x, texel), snap(y, texel), half, half);
          drawCascade(frame, i, glazed);
        }
        if (wide) {
          drawWide(frame, moved);
          return;
        }
        if (moved || (frame.index & 1) === 0) {
          let [x, y] = [0.5 * (extents[0]! + extents[1]!), 0.5 * (extents[2]! + extents[3]!)];
          let halfX = 0.5 * (extents[1]! - extents[0]!);
          let halfY = 0.5 * (extents[3]! - extents[2]!);
          if (halfX > FARTHEST || halfY > FARTHEST) {
            halfX = halfY = FARTHEST;
            const texel = (2 * FARTHEST) / size;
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
    destroy: dropMaps,
  };

  return {
    feature,
    /** In a flight, once there are maps. */
    get city(): SunCity | undefined {
      return wide?.city;
    },
    /** Before the frame's bind groups are taken. */
    prepare(): void {
      const { sun } = environment;
      on = sun.color[0] > 0 || sun.color[1] > 0 || sun.color[2] > 0;
      data[Day.sunOn] = on ? 1 : 0;
      if (!on && !environment.air && !floods.on) return;
      const ground = land();
      if (maps && (grounds !== floods.on || (grounds && on && cascades === 0))) dropMaps();
      if (maps && ground?.heights !== wide?.ground.heights) dropMaps();
      if (!maps) {
        const { air } = environment;
        wideTier = (air ? FLIGHT : WIDE)[ctx.quality.tier];
        reaches = wideTier.around;
        turns = createTurns(wideTier.every);
        data[Day.nearSize] = 0;
        grounds = floods.on;
        data[Day.hills] = 0;
        cascades = ground ? wideTier.ends.length + reaches.length : tier.ends.length + 1;
        // By night the maps hold only what floods.ts draws.
        if (grounds) cascades = on ? 2 : 0;
        size = ground ? wideTier.size : tier.size;
        data[Day.landSize] = 0;
        if (ground) {
          wide = air
            ? { ground, city: createSunCity(ctx, daylight, ground) }
            : { ground, shade: createSunLand(ctx, daylight, ground, sky) };
          daylight.set("glass", (wide.city ?? wide.shade!).map);
          stacked = -1;
          turns.reset();
        }
        maps = create();
        daylight.set("maps", maps.texture.createView({ dimension: "2d-array" }));
        if (grounds) {
          floods.attach(maps.texture, cascades, size, on);
          builtBounds = -1;
        }
        words[Day.cascades] = cascades;
        words[Day.taps] = tier.taps;
        words[Day.search] = tier.search;
      }
      // A whole land has no glass that matters, only water. Glass becomes known in the frame that first draws it: its colour follows one frame later.
      if (scene.geometry.glazed && !glass && !wide && cascades > 0) {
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
