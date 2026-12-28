/**
 * Lakes, rivers, the sea and falls, drawn over the fogged opaque picture (water.wgsl). At most three draws:
 * level water, the sea on a grid around the camera, falls.
 */
import { testedDepth } from "../gpu/depth";
import {
  type Camera,
  type Effects,
  type EngineContext,
  type Frame,
  type MeshData,
  ParticleKind,
  type Stats,
  type Targets,
  type Tier,
  VERTEX_FLOATS,
  type Water,
  type WaterDesc,
} from "../api";
import { lookAt, mat4, multiply, perspective } from "../math";
import brdfShader from "../renderer/brdf.wgsl?raw";
import { frustumPlanes } from "../renderer/cull";
import landShader from "./land.wgsl?raw";
import { type createTerrain } from "./terrain";
import shader from "./water.wgsl?raw";
import paintShader from "./water_paint.wgsl?raw";
import { type FallFoot, footOf, neighbours, rims } from "./waterplan";

const MAX_WATERS = 256;
const HEADER_FLOATS = 32;
const INFO_FLOATS = 12;
const FEET = 6;
const VERTEX_WORDS = 10;
const SEA_VERTICES = 112 * 160 * 6;
const KINDS = { still: 0, river: 1, sea: 2, fall: 3 } as const;
/** Steps through the screen and over the heights for what the water mirrors. */
const STEPS: Record<Tier, readonly [number, number]> = {
  phone: [0, 6],
  low: [0, 6],
  medium: [8, 7],
  high: [14, 9],
  ultra: [24, 12],
};
const PAINT_SIZE = 512;
/** Falls further away than this throw no spray. */
const SPRAY = 110;

interface Entry {
  water: Water;
  kind: keyof typeof KINDS;
  mesh: MeshData;
  absorb: [number, number, number];
  /** min xyz, max xyz. */
  box: number[];
  foot: FallFoot | null;
  tide: number;
  /** Held in the last frame. */
  stood: boolean;
  /** Whether the ground was told of it. */
  wet: boolean;
  /** Of a fall's foot from the camera. */
  away: number;
}

const attribute = (
  shaderLocation: number,
  offset: number,
  format: GPUVertexFormat,
): GPUVertexAttribute => ({ shaderLocation, offset: offset * 4, format });
const attachment = (texture: GPUTexture): GPURenderPassColorAttachment => ({
  view: texture.createView(),
  loadOp: "load",
  storeOp: "store",
});

function boxOf({ vertices }: MeshData): number[] {
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let o = 0; o < vertices.length; o += VERTEX_FLOATS) {
    for (let c = 0; c < 3; c++) {
      box[c] = Math.min(box[c]!, vertices[o + c]!);
      box[c + 3] = Math.max(box[c + 3]!, vertices[o + c]!);
    }
  }
  return box;
}

/** The tiling picture of small waves that all water reads. */
export function paintWaves(device: GPUDevice): GPUTexture {
  const mips = Math.log2(PAINT_SIZE) + 1;
  const texture = device.createTexture({
    label: "waves",
    format: "rgba16float",
    size: [PAINT_SIZE, PAINT_SIZE],
    mipLevelCount: mips,
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING,
  });
  const module = device.createShaderModule({ label: "waves", code: paintShader });
  const encoder = device.createCommandEncoder({ label: "waves" });
  const pass = encoder.beginComputePass();
  const level = (baseMipLevel: number): GPUTextureView =>
    texture.createView({ baseMipLevel, mipLevelCount: 1 });
  const run = (entryPoint: string, mip: number, pipeline: GPUComputePipeline): void => {
    pass.setPipeline(pipeline);
    const entries = [{ binding: 0, resource: level(mip) }];
    if (entryPoint === "shrink") entries.push({ binding: 1, resource: level(mip - 1) });
    pass.setBindGroup(
      0,
      device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }),
    );
    const n = Math.ceil((PAINT_SIZE >> mip) / 8);
    pass.dispatchWorkgroups(n, n);
  };
  const pipeline = (entryPoint: string): GPUComputePipeline =>
    device.createComputePipeline({ layout: "auto", compute: { module, entryPoint } });
  run("paint", 0, pipeline("paint"));
  const shrink = pipeline("shrink");
  for (let mip = 1; mip < mips; mip++) run("shrink", mip, shrink);
  pass.end();
  device.queue.submit([encoder.finish()]);
  return texture;
}

export function createWater(
  ctx: EngineContext,
  ground: ReturnType<typeof createTerrain>,
  camera: Camera,
  effects: Effects,
  stats: Stats,
) {
  const { device, environment } = ctx;
  const steps = STEPS[ctx.quality.tier];
  const all: Entry[] = [];
  let made: ReturnType<typeof create> | undefined;
  let buffers: { vertices: GPUBuffer; indices: GPUBuffer; flat: number; falls: number } | undefined;
  let built = 0; // entries in the buffers
  let flooded = -1; // the ground's version with this water on it
  let targets: Targets | undefined;
  let group: GPUBindGroup | undefined;
  let groupGround = -1;
  let seen = false; // some water is in view
  let sea = -1;
  let sheets = false;
  let falling = false;
  let under = false;

  const data = new Float32Array(HEADER_FLOATS + MAX_WATERS * INFO_FLOATS);
  const words = new Uint32Array(data.buffer);
  const view = mat4();
  const proj = mat4();
  const viewProj = mat4();
  const planes = new Float32Array(24);

  /** Made with the first water. */
  function create() {
    const { VERTEX, FRAGMENT } = GPUShaderStage;
    const both = VERTEX | FRAGMENT;
    const texture: GPUTextureBindingLayout = {};
    const layout = device.createBindGroupLayout({
      label: "water",
      entries: [
        { binding: 0, visibility: both, buffer: {} },
        { binding: 1, visibility: both, buffer: {} },
        { binding: 2, visibility: FRAGMENT, texture },
        { binding: 3, visibility: FRAGMENT, texture: { sampleType: "depth" } },
        { binding: 4, visibility: FRAGMENT, texture },
        { binding: 5, visibility: FRAGMENT, sampler: {} },
        { binding: 6, visibility: both, texture: { sampleType: "unfilterable-float" } },
        { binding: 7, visibility: FRAGMENT, texture: { viewDimension: "2d-array" } },
        { binding: 8, visibility: FRAGMENT, texture: { viewDimension: "3d" } },
      ],
    });
    const module = device.createShaderModule({
      label: "water",
      code: `${ctx.common}const WATERS = ${MAX_WATERS}u;\n${landShader}${brdfShader}${shader}`,
    });
    const pipelineLayout = device.createPipelineLayout({
      bindGroupLayouts: [ctx.globalsLayout, layout],
    });
    const vertices: GPUVertexBufferLayout = {
      arrayStride: VERTEX_WORDS * 4,
      attributes: [
        attribute(0, 0, "float32x3"),
        attribute(1, 3, "float32x3"),
        attribute(2, 6, "float32x2"),
        attribute(3, 8, "float32"),
        attribute(4, 9, "uint32"),
      ],
    };
    const pipeline = (label: string, vs: string, fs: string, own: boolean): GPURenderPipeline =>
      device.createRenderPipeline({
        label,
        layout: pipelineLayout,
        vertex: { module, entryPoint: vs, buffers: own ? [vertices] : [] },
        fragment: {
          module,
          entryPoint: fs,
          targets: [{ format: "rgba16float" }, { format: "rg16float" }],
        },
        primitive: { cullMode: "none" },
        depthStencil: {
          format: "depth32float",
          depthWriteEnabled: false,
          depthCompare: "greater-equal",
        },
      });
    return {
      layout,
      waves: paintWaves(device),
      sampler: device.createSampler({
        addressModeU: "repeat",
        addressModeV: "repeat",
        magFilter: "linear",
        minFilter: "linear",
        mipmapFilter: "linear",
        maxAnisotropy: 8,
      }),
      uniforms: device.createBuffer({
        label: "waters",
        size: data.byteLength,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      }),
      flat: pipeline("water", "vs", "fs", true),
      sea: pipeline("sea", "vs_sea", "fs", false),
      fall: pipeline("falls", "vs", "fs_fall", true),
      under: device.createRenderPipeline({
        label: "under water",
        layout: pipelineLayout,
        vertex: { module, entryPoint: "vs_under" },
        fragment: { module, entryPoint: "fs_under", targets: [{ format: "rgba16float" }] },
      }),
    };
  }

  // With the size of the picture.
  let copy: GPUTexture | undefined;
  let drawDesc: GPURenderPassDescriptor;
  let underDesc: GPURenderPassDescriptor;

  function buffer(label: string, bytes: ArrayBufferView<ArrayBuffer>, usage: number): GPUBuffer {
    const b = device.createBuffer({
      label,
      size: Math.max(bytes.byteLength, 4),
      usage: usage | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(b, 0, bytes);
    return b;
  }
  /** All level water, then all falls, in one pair of buffers; the sea has no vertices. */
  function build(): void {
    built = all.length;
    const order = [
      ...all.filter((e) => e.kind === "still" || e.kind === "river"),
      ...all.filter((e) => e.kind === "fall"),
    ];
    let vertexCount = 0;
    let indexCount = 0;
    let flat = 0;
    for (const { mesh, kind } of order) {
      vertexCount += mesh.vertices.length / VERTEX_FLOATS;
      indexCount += mesh.indices.length;
      if (kind !== "fall") flat += mesh.indices.length;
    }
    const vertexData = new Float32Array(vertexCount * VERTEX_WORDS);
    const ids = new Uint32Array(vertexData.buffer);
    const indexData = new Uint32Array(indexCount);
    const level = order.filter((e) => e.kind !== "fall");
    const beside = neighbours(level.map((e) => e.mesh));
    let v = 0;
    let i = 0;
    for (const [k, entry] of order.entries()) {
      const { vertices, indices } = entry.mesh;
      // Falls: how near to the side. Level water: which water goes on from here.
      const rim =
        entry.kind === "fall"
          ? rims(entry.mesh)
          : beside[k]!.map((other) => all.indexOf(level[other]!));
      const id = all.indexOf(entry);
      for (const index of indices) indexData[i++] = index + v;
      for (let o = 0, n = 0; o < vertices.length; o += VERTEX_FLOATS, n++, v++) {
        vertexData.set(vertices.subarray(o, o + VERTEX_FLOATS), v * VERTEX_WORDS);
        vertexData[v * VERTEX_WORDS + 8] = rim[n]!;
        ids[v * VERTEX_WORDS + 9] = id;
      }
    }
    buffers?.vertices.destroy();
    buffers?.indices.destroy();
    buffers = {
      vertices: buffer("water vertices", vertexData, GPUBufferUsage.VERTEX),
      indices: buffer("water indices", indexData, GPUBufferUsage.INDEX),
      flat,
      falls: indexCount - flat,
    };
  }

  /** Seconds of water that has never stood. */
  let clock = 0;
  const inView = (box: number[], margin: number): boolean => {
    for (let p = 0; p < 24; p += 4) {
      let d = planes[p + 3]! + margin;
      for (let c = 0; c < 3; c++) d += planes[p + c]! * box[planes[p + c]! >= 0 ? c + 3 : c]!;
      if (d < 0) return false;
    }
    return true;
  };

  /** Mist where a fall lands, thicker the higher it is. */
  function spray({ water, foot }: Entry, dt: number): void {
    const { at, half, drop, out } = foot!;
    const d = Math.hypot(
      at[0] - camera.position[0]!,
      at[1] - camera.position[1]!,
      at[2] - camera.position[2]!,
    );
    if (d > SPRAY) return;
    const runs = (1 - Math.min(water.held * 1.5, 1)) * Math.min(drop / 8, 1.6) * (1 - d / SPRAY);
    const x = at[0];
    const y = at[1];
    const z = at[2];
    // A few places along the foot; across is out turned by a right angle.
    for (let k = 0; k < 2; k++) {
      const s = (Math.random() * 2 - 1) * half;
      const px = x - out[1] * s;
      const pz = z + out[0] * s;
      const up = 1.2 + Math.random() * (1 + 0.12 * drop);
      effects.emit(
        ParticleKind.splash,
        px,
        y + 0.1,
        pz,
        out[0] * 1.5 + Math.random() - 0.5,
        up * 1.7,
        out[1] * 1.5 + Math.random() - 0.5,
        runs * 45 * dt,
      );
      effects.emit(
        ParticleKind.smoke,
        px + out[0] * 0.5,
        y + 0.3,
        pz + out[1] * 0.5,
        out[0] * 0.9,
        up * 0.45,
        out[1] * 0.9,
        runs * 5 * dt,
      );
    }
  }

  /** The colour under water is that of the water the camera is in. */
  function murk(level: number): void {
    const x = camera.position[0]!;
    const z = camera.position[2]!;
    for (const { box, kind, wet, absorb } of all) {
      if (!wet || kind === "fall" || level < box[1]! - 0.1 || level > box[4]! + 0.1) continue;
      if (x < box[0]! || x > box[3]! || z < box[2]! || z > box[5]!) continue;
      for (let c = 0; c < 3; c++) data[28 + c] = 0.45 * absorb[c]!;
      return;
    }
  }

  const nearest: Entry[] = []; // falls
  const closer = (a: Entry, b: Entry): number => a.away - b.away;
  function placeFeet(): void {
    nearest.length = 0;
    for (const entry of all) {
      if (!entry.foot || !entry.water.visible) continue;
      const { at } = entry.foot;
      entry.away = Math.hypot(at[0] - camera.position[0]!, at[2] - camera.position[2]!);
      nearest.push(entry);
    }
    nearest.sort(closer);
    for (let i = 0; i < FEET; i++) {
      const o = 4 + i * 4;
      const near = nearest[i];
      if (!near) {
        data[o + 3] = 0;
        continue;
      }
      const { foot, water } = near;
      data.set(foot!.at, o);
      data[o + 3] = (foot!.half + 1 + 0.12 * foot!.drop) * (1 - 0.6 * water.held);
    }
  }

  function draw(frame: Frame): void {
    const { encoder } = frame;
    const { waves, sampler, uniforms, layout } = made!;
    const { ground: g } = ground;
    if (!targets || !g) return;
    if (!copy) {
      copy = device.createTexture({
        label: "behind the water",
        format: "rgba16float",
        size: [targets.width, targets.height],
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
      });
      group = undefined;
      drawDesc = {
        label: "water",
        colorAttachments: [attachment(targets.hdr), attachment(targets.velocity)],
        depthStencilAttachment: testedDepth(targets),
      };
      underDesc = { label: "under water", colorAttachments: [attachment(targets.hdr)] };
    }
    if (!group || groupGround !== ground.version) {
      groupGround = ground.version;
      group = device.createBindGroup({
        label: "water",
        layout,
        entries: [
          { binding: 0, resource: { buffer: g.info } },
          { binding: 1, resource: { buffer: uniforms } },
          { binding: 2, resource: copy.createView() },
          { binding: 3, resource: targets.sampledDepth.createView() },
          { binding: 4, resource: waves.createView() },
          { binding: 5, resource: sampler },
          { binding: 6, resource: g.heights },
          { binding: 7, resource: g.map },
          { binding: 8, resource: targets.fog.createView() },
        ],
      });
    }
    const size = copy; // as large
    if (seen) {
      encoder.copyTextureToTexture({ texture: targets.hdr }, { texture: copy }, size);
      Object.assign(drawDesc, frame.timestamps("water"));
      const pass = encoder.beginRenderPass(drawDesc);
      pass.setBindGroup(0, frame.globals);
      pass.setBindGroup(1, group);
      if (sea >= 0) {
        pass.setPipeline(made!.sea);
        pass.draw(SEA_VERTICES, 1, 0, sea);
        stats.drawCalls++;
      }
      pass.setVertexBuffer(0, buffers!.vertices);
      pass.setIndexBuffer(buffers!.indices, "uint32");
      if (sheets) {
        pass.setPipeline(made!.flat);
        pass.drawIndexed(buffers!.flat);
        stats.drawCalls++;
      }
      if (falling) {
        pass.setPipeline(made!.fall);
        pass.drawIndexed(buffers!.falls, 1, buffers!.flat);
        stats.drawCalls++;
      }
      pass.end();
    }
    if (under) {
      encoder.copyTextureToTexture({ texture: targets.hdr }, { texture: copy }, size);
      Object.assign(underDesc, frame.timestamps("under water"));
      const pass = encoder.beginRenderPass(underDesc);
      pass.setPipeline(made!.under);
      pass.setBindGroup(0, frame.globals);
      pass.setBindGroup(1, group);
      pass.draw(3);
      pass.end();
      stats.drawCalls++;
    }
  }

  return {
    add({ mesh, kind, clarity = [0.62, 0.86, 0.88] }: WaterDesc): Water {
      if (all.length === MAX_WATERS) throw new RangeError(`more than ${MAX_WATERS} waters`);
      if (kind === "sea" && all.some((e) => e.kind === "sea")) throw new Error("a second sea");
      const water: Water = { visible: true, held: 0 };
      all.push({
        water,
        kind,
        mesh,
        absorb: clarity.map((c) => -Math.log(Math.min(Math.max(c, 0.001), 0.999))) as [
          number,
          number,
          number,
        ],
        box: boxOf(mesh),
        foot: kind === "fall" ? footOf(mesh) : null,
        tide: 0,
        stood: false,
        wet: false,
        away: 0,
      });
      return water;
    },
    resize(next: Targets): void {
      targets = next;
      copy?.destroy();
      copy = undefined;
    },
    warm(): void {
      if (all.length > 0 && ground.ground) made ??= create();
    },
    update({ dt }: Frame): void {
      clock += dt;
      if (all.length === 0 || !targets || !ground.ground) return;
      made ??= create();
      if (built !== all.length) {
        build();
        flooded = -1;
      }
      for (const e of all) {
        if (e.wet === e.water.visible) continue;
        e.wet = e.water.visible;
        if (e.kind !== "fall") flooded = -1;
      }
      if (flooded !== ground.version) {
        ground.flood(all.filter((e) => e.wet && e.kind !== "fall").map((e) => e.mesh));
        flooded = ground.version;
      }
      lookAt(view, camera.position, camera.target, camera.roll, camera.up);
      perspective(proj, camera.fov, targets.width / targets.height, camera.near);
      frustumPlanes(planes, 0, multiply(viewProj, proj, view));
      sea = -1;
      sheets = falling = false;
      data.set(environment.wind);
      words[2] = ctx.quality.reflections ? steps[0] : 0;
      words[31] = steps[1];
      for (let i = 0; i < all.length; i++) {
        const entry = all[i]!;
        const { water, kind, box, absorb } = entry;
        const held = Math.min(Math.max(water.held, 0), 1);
        if (kind === "still" || kind === "sea") entry.tide += dt * (1 - held);
        else {
          // Stretches of one river share their waves, so that no seam shows: one that stood joins the others.
          if (entry.stood && held < 1) entry.tide = clock;
          entry.stood = held === 1;
          entry.tide = Math.min(entry.tide + 1.5 * dt * (1 - held), clock);
        }
        const o = HEADER_FLOATS + i * INFO_FLOATS;
        const shown = water.visible && inView(box, kind === "sea" ? 2 : 0.5);
        data[o] = held;
        data[o + 1] = entry.tide;
        data[o + 2] = box[4]!;
        data[o + 3] = box[1]!;
        data.set(absorb, o + 4);
        data[o + 7] = shown ? KINDS[kind] : -1;
        data[o + 8] = box[0]!;
        data[o + 9] = box[2]!;
        data[o + 10] = box[3]!;
        data[o + 11] = box[5]!;
        if (!shown) continue;
        if (kind === "sea") sea = i;
        else if (kind === "fall") falling = true;
        else sheets = true;
        if (kind === "fall") spray(entry, dt);
      }
      placeFeet();
      seen = sea >= 0 || sheets || falling;
      const level = ground.waterAt(camera.position[0]!, camera.position[2]!);
      under = level !== null && camera.position[1]! < level;
      data[3] = under ? level! : -1e6;
      if (under) murk(level!);
      let tide = 0;
      for (const e of all) tide = Math.max(tide, e.tide);
      ground.setTide(tide);
      device.queue.writeBuffer(made.uniforms, 0, data, 0, HEADER_FLOATS + all.length * INFO_FLOATS);
    },
    draw(frame: Frame): void {
      if (made && (seen || under)) draw(frame);
    },
    destroy(): void {
      copy?.destroy();
      buffers?.vertices.destroy();
      buffers?.indices.destroy();
      made?.waves.destroy();
      made?.uniforms.destroy();
    },
  };
}
