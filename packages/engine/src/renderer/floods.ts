/**
 * A stadium's floodlights and the fine shadows of who is on the pitch, floods.wgsl. All maps are layers behind the sun's
 * (`sun_maps`), because no shader has room for another texture:
 * - one with a small map per caster and light, drawn every frame
 * - one with a map of everything built per lamp, a quarter each, drawn when that changes
 */
import {
  type EngineContext,
  type Feature,
  type Floods,
  type FloodsDesc,
  MAX_CASTERS,
  MAX_FLOODS,
  type Stats,
  type Tier,
} from "../api";
import { mat4 } from "../math";
import { type DrawList } from "./cull";
import { type Daylight } from "./daylight";
import { CELLS, lightBasis, markCells, tileRows, tilesFor } from "./floodplan";
import { BatchFlag } from "./geometry";
import { type createScene } from "./scene";
import shader from "./shadow.wgsl?raw";
import clipShader from "./shadow_clip.wgsl?raw";
import vertexShader from "./vertex.wgsl?raw";

/** Lamps with maps of their own (the sun's come on top), taps of the filter and of the search for what casts. */
const TIERS: Readonly<Record<Tier, { lamps: number; taps: number; search: number }>> = {
  phone: { lamps: 1, taps: 4, search: 0 },
  low: { lamps: 1, taps: 4, search: 0 },
  medium: { lamps: 2, taps: 5, search: 4 },
  high: { lamps: 4, taps: 7, search: 6 },
  ultra: { lamps: 4, taps: 12, search: 8 },
};
/** Layers of `sun_maps`. */
export const FLOOD_LAYERS = 2;
const NO_TILE = 0xff;
const FORMAT = "depth16unorm";
/** Tangent of half the angle that a lamp's map of the stadium covers. */
const WIDE = 2;
const STATIC_NEAR = 6; // floods.wgsl has a copy
/** Pieces of all casters in all their maps. */
const CAPACITY = 65_536;
const VIEW_FLOATS = 20; // `ShadowView` in shadow.wgsl

// Words of `Floods` in floods.wgsl.
const LAMP = 24;
const HEAD = LAMP * MAX_FLOODS;
const W = {
  pitch: HEAD,
  on: HEAD + 2,
  count: HEAD + 3,
  ground: HEAD + 4,
  layer: HEAD + 7,
  tiles: HEAD + 8,
  sunTile: HEAD + 9,
  taps: HEAD + 10,
  search: HEAD + 11,
  haze: HEAD + 12,
  staticOn: HEAD + 13,
  mapped: HEAD + 14,
  glare: HEAD + 15,
  casters: HEAD + 16,
  rows: HEAD + 16 + MAX_CASTERS * 4,
  cells: HEAD + 16 + MAX_CASTERS * 4 + 1920,
} as const;
const CELL_COUNT = CELLS[0] * CELLS[1];
const FEET = W.cells + CELL_COUNT;
const WORDS = FEET + MAX_CASTERS * 8;

export type FloodLight = ReturnType<typeof createFloodLight>;

const inert = (): Floods => ({
  power: new Float32Array(MAX_FLOODS).fill(1),
  casters: new Float32Array(MAX_CASTERS * 4),
  feet: new Float32Array(MAX_CASTERS * 8),
  haze: 0,
  glare: 0,
  glow: 0,
  snow: 0,
  cold: 0,
});

/** What group 0 binds, and what `setFloods` was given. */
export function createFloodLight(device: GPUDevice, daylight: Daylight) {
  const data = new Float32Array(WORDS);
  const buffer = device.createBuffer({
    label: "floods",
    size: data.byteLength,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  daylight.floods = buffer;
  const light = {
    data,
    words: new Uint32Array(data.buffer),
    buffer,
    desc: null as FloodsDesc | null,
    floods: inert(),
    set(desc: FloodsDesc | null): Floods {
      if (desc && desc.lamps.length > MAX_FLOODS) throw new RangeError("too many floodlights");
      this.desc = desc;
      this.floods = inert();
      if (!desc) {
        data.fill(0);
        device.queue.writeBuffer(buffer, 0, data);
      }
      return this.floods;
    },
    destroy: () => buffer.destroy(),
  };
  daylight.glow = () => light.floods.glow;
  return light;
}

export function createFloods(
  ctx: EngineContext,
  light: FloodLight,
  scene: ReturnType<typeof createScene>,
  stats: Stats,
) {
  const { device, environment } = ctx;
  const tier = TIERS[ctx.quality.tier];
  const { data, words } = light;
  let maps: { texture: GPUTexture; layer: number; size: number } | undefined;
  let gpu: ReturnType<typeof create> | undefined;
  let drawn = -1; // the static version in the maps of the stadium
  let sunny = false;
  let version = 0;
  const lit = new Float32Array(MAX_FLOODS);

  let shaders: ReturnType<typeof compile> | undefined;
  /** Needs no maps, so it can be done while the page loads. */
  function compile() {
    const clips = device.features.has("clip-distances");
    const noneLayout = device.createBindGroupLayout({ label: "none", entries: [] });
    const viewLayout = device.createBindGroupLayout({
      label: "flood views",
      entries: [
        { binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: "read-only-storage" } },
      ],
    });
    const module = device.createShaderModule({
      label: "flood shadows",
      code:
        (clips ? "enable clip_distances;\n" : "") +
        ctx.common +
        vertexShader +
        shader +
        (clips ? clipShader : ""),
    });
    const pipelineOf = (cut: boolean, cullMode: GPUCullMode): GPURenderPipeline => {
      const desc: GPURenderPipelineDescriptor = {
        label: "flood shadows",
        layout: device.createPipelineLayout({
          bindGroupLayouts: [
            noneLayout,
            scene.drawLayout,
            viewLayout,
            ...(cut ? [scene.materialLayout] : []),
          ],
        }),
        vertex: {
          module,
          entryPoint: cut ? "vs_cut" : clips ? "vs_clipped" : "vs_discard",
          ...(cut && { constants: { from_end: 1 } }),
        },
        primitive: { cullMode },
        depthStencil: { format: FORMAT, depthWriteEnabled: true, depthCompare: "greater" },
      };
      if (cut || !clips)
        desc.fragment = { module, entryPoint: cut ? "fs_cut" : "fs_discard", targets: [] };
      return device.createRenderPipeline(desc);
    };
    let cut: GPURenderPipeline | undefined;
    return {
      viewLayout,
      none: device.createBindGroup({ label: "none", layout: noneLayout, entries: [] }),
      // The backs of bodies: a lit surface never shades itself.
      bodies: pipelineOf(false, "front"),
      // Stands are thin and open here and there.
      walls: pipelineOf(false, "none"),
      cut: () => (cut ??= pipelineOf(true, "none")),
    };
  }

  function create({ texture, layer, size }: NonNullable<typeof maps>) {
    shaders ??= compile();
    const { viewLayout } = shaders;
    const views = (label: string, count: number, at: number, capacity?: number) => {
      const values = new Float32Array(count * VIEW_FLOATS);
      const buffer = device.createBuffer({
        label,
        size: values.byteLength,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      });
      const desc: GPURenderPassDescriptor = {
        label,
        colorAttachments: [],
        depthStencilAttachment: {
          view: texture.createView({ dimension: "2d", baseArrayLayer: at, arrayLayerCount: 1 }),
          depthClearValue: 0,
          depthLoadOp: "clear",
          depthStoreOp: "store",
        },
      };
      return {
        values,
        buffer,
        desc,
        group: device.createBindGroup({
          label,
          layout: viewLayout,
          entries: [{ binding: 0, resource: { buffer } }],
        }),
        list: scene.createDrawList(label, {
          maxViews: count,
          ...(capacity !== undefined && { capacity }),
        }),
      };
    };
    return {
      ...shaders,
      moving: views("pitch shadows", MAX_CASTERS * (MAX_FLOODS + 1), layer, CAPACITY),
      still: views("stadium shadows", MAX_FLOODS, layer + 1),
      size,
    };
  }

  const basis = new Float32Array(9);
  const viewProj = mat4();
  const eye = [0, 0, 0];

  /** A ball's map along the light: view `v`, tile `v`, and its rows for the shader. */
  const addTile = (v: number, x: number, y: number, z: number, r: number, side: number): void => {
    const rows = W.rows + v * 12;
    tileRows(data, rows, basis, x, y, z, r);
    const { values, list } = gpu!.moving;
    const at = v * VIEW_FLOATS;
    const size = Math.floor(gpu!.size / side);
    for (let c = 0; c < 3; c++) {
      eye[c] = (c === 0 ? x : c === 1 ? y : z) - basis[6 + c]! * r;
      values[at + c] = eye[c]!;
      values[at + 4 + c] = data[rows + c]!;
      values[at + 8 + c] = data[rows + 4 + c]!;
      values[at + 12 + c] = data[rows + 8 + c]! / 2;
    }
    for (let c = 0; c < 4; c++) {
      viewProj[c * 4] = data[rows + c]!;
      viewProj[c * 4 + 1] = data[rows + 4 + c]!;
      viewProj[c * 4 + 2] = data[rows + 8 + c]! / 2 + (c === 3 ? 0.5 : 0);
      viewProj[c * 4 + 3] = c === 3 ? 1 : 0;
    }
    values[at + 7] = 1; // orthographic
    values[at + 16] = (v % side) * size;
    values[at + 17] = Math.floor(v / side) * size;
    values[at + 18] = size;
    values[at + 19] = gpu!.size;
    list.setView(
      v,
      viewProj,
      eye,
      BatchFlag.visible | BatchFlag.castsShadow,
      BatchFlag.static,
      false,
    );
  };

  /** Lamp `i`'s picture of the stadium. */
  const addStill = (i: number): void => {
    const { position } = light.desc!.lamps[i]!;
    const half = gpu!.size / 2;
    // Along the way the light goes.
    lightBasis(basis, position[0], position[1], position[2]);
    const { values, list } = gpu!.still;
    const at = i * VIEW_FLOATS;
    const rows = i * LAMP + 12;
    viewProj.fill(0);
    for (let c = 0; c < 3; c++) {
      const [right, up, forward] = [basis[c]! / WIDE, basis[3 + c]! / WIDE, -basis[6 + c]!];
      values[at + c] = position[c]!;
      values[at + 4 + c] = data[rows + c] = right;
      values[at + 8 + c] = data[rows + 4 + c] = up;
      values[at + 12 + c] = data[rows + 8 + c] = forward;
      viewProj[c * 4] = right;
      viewProj[c * 4 + 1] = up;
      viewProj[c * 4 + 3] = forward;
    }
    for (let row = 0; row < 3; row++) {
      let sum = 0;
      for (let c = 0; c < 3; c++) sum -= data[rows + row * 4 + c]! * position[c]!;
      data[rows + row * 4 + 3] = sum;
    }
    viewProj[12] = data[rows + 3]!;
    viewProj[13] = data[rows + 7]!;
    viewProj[14] = STATIC_NEAR;
    viewProj[15] = data[rows + 11]!;
    values[at + 3] = STATIC_NEAR;
    values[at + 7] = 0;
    values[at + 16] = (i & 1) * half;
    values[at + 17] = (i >> 1) * half;
    values[at + 18] = half;
    values[at + 19] = gpu!.size;
    const required = BatchFlag.visible | BatchFlag.castsShadow | BatchFlag.static;
    list.setView(i, viewProj, position, required, 0, false);
  };

  const cells = words.subarray(W.cells, W.cells + CELL_COUNT);

  /** Everything the shaders need this frame. */
  const plan = (): number => {
    const { lamps } = light.desc!;
    const { casters, power } = light.floods;
    const mappedLamps = Math.min(tier.lamps, lamps.length);
    const mapped = mappedLamps + (sunny ? 1 : 0);
    let count = 0;
    cells.fill(0);
    for (let i = 0; i < MAX_CASTERS; i++) if (casters[i * 4 + 3]! > 0) count = i + 1;
    const side = tilesFor(count * mapped);
    data[W.tiles] = side;
    words[W.sunTile] = sunny ? mappedLamps : NO_TILE;
    words[W.mapped] = mapped;
    for (let i = 0; i < lamps.length; i++) {
      const lamp = lamps[i]!;
      const o = i * LAMP;
      for (let c = 0; c < 3; c++) data[o + 8 + c] = lamp.color[c]! * power[i]!;
      words[o + 11] = i < mappedLamps ? i : NO_TILE;
    }
    data.set(casters, W.casters);
    data.set(light.floods.feet, FEET);
    for (let i = 0; i < count; i++) {
      const x = casters[i * 4]!;
      const y = casters[i * 4 + 1]!;
      const z = casters[i * 4 + 2]!;
      const r = casters[i * 4 + 3]!;
      const bit = 1 << i;
      for (let s = 0; s < lamps.length + (sunny ? 1 : 0); s++) {
        const sun = s === lamps.length;
        const from = sun ? environment.sun.direction : lamps[s]!.position;
        lightBasis(
          basis,
          from[0]! - (sun ? 0 : x),
          from[1]! - (sun ? 0 : y),
          from[2]! - (sun ? 0 : z),
        );
        if (r > 0) markCells(cells, bit, x, y, z, r, basis[6]!, basis[7]!, basis[8]!);
        const tile = sun ? mappedLamps : s;
        // Lamps that are out cast nothing: an empty tile.
        const casts = r > 0 && (sun || power[s]! > 0);
        if (sun || s < mappedLamps) addTile(i * mapped + tile, x, y, z, casts ? r : 0.01, side);
      }
    }
    return count * mapped;
  };

  const writeStatic = (): void => {
    const desc = light.desc!;
    desc.lamps.forEach((lamp, i) => {
      const o = i * LAMP;
      data.set(lamp.position, o);
      data[o + 3] = lamp.halfLength;
      data.set(lamp.axis, o + 4);
      data[o + 7] = lamp.halfHeight;
    });
    data.set(desc.pitch, W.pitch);
    data.set(desc.ground, W.ground);
    words[W.on] = 1;
    words[W.count] = desc.lamps.length;
    words[W.layer] = maps!.layer;
    words[W.taps] = tier.taps;
    words[W.search] = tier.search;
  };

  const draw = (
    pass: GPURenderPassEncoder,
    pipeline: GPURenderPipeline,
    { list, group }: { list: DrawList; group: GPUBindGroup },
  ): void => {
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, gpu!.none);
    pass.setBindGroup(2, group);
    list.draw(pass);
    stats.drawCalls++;
    if (scene.geometry.cuts) {
      pass.setPipeline(gpu!.cut());
      pass.setBindGroup(3, scene.materialGroup);
      list.drawCut(pass);
      stats.drawCalls++;
    }
  };

  const feature: Feature = {
    name: "floods",
    prepare() {
      shaders ??= compile();
      shaders.cut();
    },
    passes: {
      // After the scene's `simulate`: the geometry is this frame's.
      shadow(frame) {
        if (!light.desc || !maps) return;
        gpu ??= create(maps);
        const { lamps } = light.desc;
        words[W.staticOn] = lamps.length > 0 ? 1 : 0;
        writeStatic();
        data[W.haze] = light.floods.haze;
        data[W.glare] = light.floods.glare;
        const count = plan();
        if (drawn !== scene.geometry.staticVersion && lamps.length > 0) {
          drawn = scene.geometry.staticVersion;
          for (let i = 0; i < lamps.length; i++) addStill(i);
          const { still } = gpu;
          device.queue.writeBuffer(still.buffer, 0, still.values);
          still.list.record(frame.encoder, lamps.length);
          const pass = frame.encoder.beginRenderPass(still.desc);
          draw(pass, gpu.walls, still);
          pass.end();
        }
        device.queue.writeBuffer(light.buffer, 0, data);
        const { moving } = gpu;
        if (count > 0) {
          device.queue.writeBuffer(moving.buffer, 0, moving.values, 0, count * VIEW_FLOATS);
          moving.list.record(frame.encoder, count);
        }
        Object.assign(moving.desc, frame.timestamps("pitch shadows"));
        const pass = frame.encoder.beginRenderPass(moving.desc);
        if (count > 0) draw(pass, gpu.bodies, moving);
        pass.end();
      },
    },
    destroy() {
      for (const v of gpu ? [gpu.moving, gpu.still] : []) {
        v.list.destroy();
        v.buffer.destroy();
      }
    },
  };

  return {
    feature,
    get on(): boolean {
      return light.desc !== null;
    },
    /** Half the size of the pitch. */
    get pitch(): readonly [number, number] {
      return light.desc!.pitch;
    },
    /** Counts up when the lamps change: bounce light is worked out anew. */
    version(): number {
      if (!light.desc) return 0;
      const { power } = light.floods;
      for (let i = 0; i < light.desc.lamps.length; i++) {
        if (Math.abs(power[i]! - lit[i]!) < 0.04 && (power[i] !== 0 || lit[i] === 0)) continue;
        lit.set(power);
        version++;
        break;
      }
      return version;
    },
    /** By the sun, whose texture holds the layers. */
    attach(texture: GPUTexture, layer: number, size: number, sun: boolean): void {
      feature.destroy!();
      gpu = undefined;
      drawn = -1;
      sunny = sun;
      maps = { texture, layer, size };
    },
  };
}
export type FloodsFeature = ReturnType<typeof createFloods>;
