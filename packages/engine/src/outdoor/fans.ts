/**
 * The crowd of a stadium. Once per frame the GPU decides what everybody does (fans_act.wgsl) and sorts whoever is seen into lists:
 * bodies close by, simpler bodies, and from some 60 pixels down pictures, taken at the start of the same bodies in every pose.
 */
import { splitArguments } from "../gpu/indirect";
import {
  type Camera,
  type EngineContext,
  FAN_PICTURED,
  FAN_POSE_FLOATS,
  FAN_SEAT_WORDS,
  FAN_STATE_FLOATS,
  FAN_TYPES,
  FAN_VERTEX_BYTES,
  type Fans,
  type FansDesc,
  FanSeat,
  type Frame,
  isLean,
  type Stats,
  type Tier,
} from "../api";
import brdfShader from "../renderer/brdf.wgsl?raw";
import { frustumPlanes } from "../renderer/cull";
import { type Drawer } from "../renderer/drawer";
import mirrorLookup from "../renderer/mirror_lookup.wgsl?raw";
import opaqueShader from "../renderer/opaque.wgsl?raw";
import { probeLookup } from "../renderer/probes";
import surfaceShader from "../renderer/surface.wgsl?raw";
import vertexShader from "../renderer/vertex.wgsl?raw";
import actShader from "./fans_act.wgsl?raw";
import bakeShader from "./fans_bake.wgsl?raw";
import bodyShader from "./fans_body.wgsl?raw";
import drawShader from "./fans_draw.wgsl?raw";
import { type Scene } from "./scene";
import { before, structOf } from "./terrain";

const INSTANCE_BYTES = 32;
/** Lists begin at multiples of it: a binding begins at whole 256 bytes. */
const ALIGNED = 256 / INSTANCE_BYTES;
const ARGUMENT_WORDS = 5;
const VIEWS = 5;
/** Pictures in a sheet, across and up: `COLUMNS`, `ROWS` in fans_draw.wgsl. One sheet per kind of body. */
const COLUMNS = 16;
const ROWS = 4;
/** Triangles of a flag, `CLOTH` in fans_draw.wgsl, and its pole. */
const FLAG_VERTICES = 6 + 12 * 6 * 6;
/** planes, eye and time, sizes, state. */
const FRAME_FLOATS = 24 + 4 + 4 + FAN_STATE_FLOATS;

interface Detail {
  /** Texels of a picture across; twice as many up. */
  cell: number;
  /** Metres a pixel up to which bodies have full detail, and up to which they are bodies. */
  near: number;
  middle: number;
  /** Room in each list of near and of middle bodies. */
  nears: number;
  middles: number;
}
const FULL: Detail = { cell: 64, near: 0.0058, middle: 0.017, nears: 1000, middles: 4000 };
const LEAN: Detail = { cell: 32, near: 0.0058, middle: 0.0125, nears: 300, middles: 1200 };
const DETAIL: Readonly<Record<Tier, Detail>> = {
  phone: LEAN,
  low: LEAN,
  medium: { ...FULL, near: 0.0045, middle: 0.013 },
  high: FULL,
  ultra: { ...FULL, near: 0.0075, middle: 0.02, nears: 2000, middles: 8000 },
};

/** First instance and room of each list, in the order of fans_act.wgsl. */
export function planLists(seats: Uint32Array, { nears, middles }: Detail) {
  let taken = 0;
  let cards = 0;
  let flags = 0;
  let staff = 0;
  for (let i = FAN_SEAT_WORDS - 1; i < seats.length; i += FAN_SEAT_WORDS) {
    const info = seats[i]!;
    const own = (info >>> 16) & 0xff;
    if (own & FanSeat.empty) continue;
    taken++;
    if (own & FanSeat.staff) staff++;
    else if (info >>> 24) cards++;
    if (own & FanSeat.flag) flags++;
  }
  const room = (n: number): number => Math.min(n, taken);
  const rooms = [
    ...Array.from({ length: FAN_TYPES }, () => room(nears)),
    ...Array.from({ length: FAN_TYPES }, () => room(middles) + staff),
    taken,
    taken,
    cards,
    flags,
    Math.ceil(taken / 2),
  ].map((n) => Math.max(1, n));
  const ranges = new Uint32Array(rooms.length * 2);
  let first = 0;
  rooms.forEach((n, i) => {
    ranges.set([first, n], i * 2);
    first += Math.ceil(n / ALIGNED) * ALIGNED;
  });
  return { ranges, instances: first };
}

/** One level of one layer. */
const level = (texture: GPUTexture, layer: number, mip: number): GPUTextureView =>
  texture.createView({
    dimension: "2d",
    baseArrayLayer: layer,
    arrayLayerCount: 1,
    baseMipLevel: mip,
    mipLevelCount: 1,
  });

type Form = "body" | "card" | "sheet" | "flag" | "glow";
const FORMS: readonly Form[] = ["body", "card", "sheet", "flag", "glow"];

export function createFans(ctx: EngineContext, scene: Scene, camera: Camera, stats: Stats) {
  const { device } = ctx;
  const owned: (GPUBuffer | GPUTexture)[] = [];
  let made: ReturnType<typeof create> | undefined;

  const upload = (label: string, usage: number, data: BufferSource): GPUBuffer => {
    const buffer = device.createBuffer({
      label: `fans ${label}`,
      size: Math.max(Math.ceil(data.byteLength / 4) * 4, 32),
      usage: usage | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(buffer, 0, data);
    owned.push(buffer);
    return buffer;
  };

  function create({ seats, bodies, poses, near = 1 }: FansDesc) {
    if (bodies.length !== FAN_TYPES * 2) throw new RangeError(`${FAN_TYPES * 2} bodies`);
    const { COMPUTE, VERTEX } = GPUShaderStage;
    const { STORAGE, UNIFORM, VERTEX: AS_VERTEX, INDEX, COPY_SRC } = GPUBufferUsage;
    const usual = DETAIL[ctx.quality.tier];
    const detail = { ...usual, near: usual.near * near };
    const plan = planLists(seats, detail);
    const frame = upload("frame", UNIFORM, new Float32Array(FRAME_FLOATS));
    const places = upload("seats", STORAGE, seats);
    const ranges = upload("ranges", STORAGE, plan.ranges);
    const poseBuffer = upload("poses", STORAGE, poses);
    const counts = [
      ...bodies.map((b) => b.indices.length),
      4, // a picture: a strip
      3, // a small one: one triangle
      4,
      FLAG_VERTICES,
      4,
    ];
    const reset = new Uint32Array(counts.length * ARGUMENT_WORDS);
    counts.forEach((n, i) => {
      reset[i * ARGUMENT_WORDS] = n;
    });
    const args = upload("arguments", STORAGE | COPY_SRC, reset);
    const drawn = splitArguments(device, "fans", args, counts.length, ARGUMENT_WORDS);
    owned.push(...drawn.buffers);
    const instances = device.createBuffer({
      label: "fans instances",
      size: plan.instances * INSTANCE_BYTES,
      usage: STORAGE,
    });
    owned.push(instances);
    const meshes = bodies.map((b) => ({
      vertices: upload("vertices", AS_VERTEX | STORAGE, b.vertices),
      indices: upload("indices", INDEX, b.indices),
      count: b.indices.length,
    }));

    const placeLayout = device.createBindGroupLayout({
      label: "fans act",
      entries: (
        ["uniform", "read-only-storage", "read-only-storage", "storage", "storage"] as const
      ).map((type, binding) => ({ binding, visibility: COMPUTE, buffer: { type } })),
    });
    const act = device.createShaderModule({ label: "fans act", code: actShader });
    const compute = (entryPoint: string) =>
      device.createComputePipeline({
        label: `fans ${entryPoint}`,
        layout: device.createPipelineLayout({ bindGroupLayouts: [placeLayout] }),
        compute: { module: act, entryPoint },
      });
    const poseLayout = device.createBindGroupLayout({
      label: "fans poses",
      entries: [{ binding: 0, visibility: VERTEX, buffer: { type: "read-only-storage" } }],
    });
    // Read from storage: WebKit hangs on indirect draws with vertex buffers (bug 321876).
    const drawLayout = device.createBindGroupLayout({
      label: "fans draw",
      entries: [0, 1, 2].map((binding) => ({
        binding,
        visibility: VERTEX,
        buffer: { type: "read-only-storage" },
      })),
    });
    const none = device.createBindGroupLayout({ label: "none", entries: [] });

    const vertexBuffer: GPUVertexBufferLayout = {
      arrayStride: FAN_VERTEX_BYTES,
      attributes: [
        { format: "float32x3", offset: 0, shaderLocation: 0 },
        { format: "snorm8x4", offset: 12, shaderLocation: 1 },
        { format: "uint8x4", offset: 16, shaderLocation: 2 },
      ],
    };
    const own =
      ctx.common +
      structOf(vertexShader, "MaterialData") +
      before(surfaceShader, "surface") +
      bodyShader +
      drawShader;
    const lit = opaqueShader.replace(/@vertex\s+fn vs\([\s\S]*?\n}\n/, "");
    const prepassModule = device.createShaderModule({ label: "fans prepass", code: own });
    const opaqueModule = device.createShaderModule({
      label: "fans",
      code: own + brdfShader + probeLookup + mirrorLookup + lit,
    });
    const pipeline = (form: Form, prepass: boolean): GPURenderPipeline => {
      const module = prepass ? prepassModule : opaqueModule;
      const constants = { form: FORMS.indexOf(form) };
      const targets: GPUTextureFormat[] = prepass ? ["rgba16float", "rg16float"] : ["rgba16float"];
      const body = form === "body";
      return device.createRenderPipeline({
        label: `fans ${prepass ? "prepass" : "opaque"} ${form}`,
        layout: device.createPipelineLayout({
          bindGroupLayouts: [
            ctx.globalsLayout,
            drawLayout,
            prepass ? none : scene.screenLayout,
            scene.materialLayout,
          ],
        }),
        vertex: { module, entryPoint: `vs_${form}` },
        fragment: {
          module,
          entryPoint: prepass ? "fs_prepass" : "fs",
          targets: targets.map((format) => ({ format })),
          constants,
        },
        primitive: {
          topology: body || form === "flag" ? "triangle-list" : "triangle-strip",
          cullMode: body ? "back" : "none",
        },
        depthStencil: {
          format: "depth32float",
          depthWriteEnabled: prepass,
          depthCompare: prepass ? "greater" : "equal",
        },
      });
    };
    const poseGroup = device.createBindGroup({
      label: "fans poses",
      layout: poseLayout,
      entries: [{ binding: 0, resource: { buffer: poseBuffer } }],
    });
    const pictures = photograph(
      detail.cell,
      meshes.slice(0, FAN_TYPES),
      vertexBuffer,
      poseLayout,
      poseGroup,
    );
    const { ranges: rooms } = plan;
    const groups = Array.from({ length: rooms.length / 2 }, (_, i) =>
      device.createBindGroup({
        label: "fans draw",
        layout: drawLayout,
        entries: [
          { binding: 0, resource: { buffer: poseBuffer } },
          // Pictures and the rest have no vertices: any buffer will do.
          { binding: 1, resource: { buffer: (meshes[i] ?? meshes[0]!).vertices } },
          {
            binding: 2,
            resource: {
              buffer: instances,
              offset: rooms[i * 2]! * INSTANCE_BYTES,
              size: rooms[i * 2 + 1]! * INSTANCE_BYTES,
            },
          },
        ],
      }),
    );
    return {
      frame,
      args,
      drawn,
      reset,
      groups,
      meshes,
      detail,
      count: seats.length / FAN_SEAT_WORDS,
      act: compute("cs_act"),
      clamp: compute("cs_clamp"),
      placeGroup: device.createBindGroup({
        label: "fans act",
        layout: placeLayout,
        entries: [frame, places, ranges, args, instances].map((buffer, binding) => ({
          binding,
          resource: { buffer },
        })),
      }),
      empty: device.createBindGroup({ layout: none, entries: [] }),
      pictures,
      prepass: FORMS.map((form) => pipeline(form, true)),
      opaque: FORMS.map((form) => pipeline(form, false)),
      handle: { state: new Float32Array(FAN_STATE_FLOATS), visible: true } as Fans,
    };
  }

  /** Every pose from five sides, for each kind of body; the sixth to eighth side are mirror images. */
  function photograph(
    cell: number,
    meshes: readonly { vertices: GPUBuffer; indices: GPUBuffer; count: number }[],
    vertexBuffer: GPUVertexBufferLayout,
    poseLayout: GPUBindGroupLayout,
    poseGroup: GPUBindGroup,
  ): GPUBindGroup {
    const { RENDER_ATTACHMENT, TEXTURE_BINDING } = GPUTextureUsage;
    const size = [cell * COLUMNS, cell * 2 * ROWS] as const;
    const mips = Math.log2(cell) - 1; // down to 4 by 8 texels
    const sheet = (label: string): GPUTexture => {
      const texture = device.createTexture({
        label: `fans ${label}`,
        format: "rgba8unorm",
        size: [...size, FAN_TYPES],
        mipLevelCount: mips,
        usage: RENDER_ATTACHMENT | TEXTURE_BINDING,
      });
      owned.push(texture);
      return texture;
    };
    const sheets = [sheet("shares"), sheet("normals")];
    const passing = (format: GPUTextureFormat): GPUTexture =>
      device.createTexture({
        label: "fans taking",
        format,
        size: [...size],
        sampleCount: 4,
        usage: RENDER_ATTACHMENT,
      });
    const taken = [passing("rgba8unorm"), passing("rgba8unorm")];
    const depth = passing("depth32float");
    const module = device.createShaderModule({ label: "fans bake", code: bodyShader + bakeShader });
    const targets: GPUColorTargetState[] = [{ format: "rgba8unorm" }, { format: "rgba8unorm" }];
    const empty = device.createBindGroupLayout({ entries: [] });
    const shot = [true, false].map((bare) =>
      device.createRenderPipeline({
        label: "fans shot",
        layout: device.createPipelineLayout({ bindGroupLayouts: [empty, poseLayout] }),
        vertex: { module, entryPoint: "vs_shot", buffers: [vertexBuffer] },
        fragment: { module, entryPoint: "fs_shot", targets, constants: { bare: bare ? 1 : 0 } },
        primitive: { cullMode: "back" },
        depthStencil: { format: "depth32float", depthWriteEnabled: true, depthCompare: "greater" },
        multisample: { count: 4 },
      }),
    );
    const halfLayout = device.createBindGroupLayout({
      label: "fans half",
      entries: [0, 1].map((binding) => ({
        binding,
        visibility: GPUShaderStage.FRAGMENT,
        texture: {},
      })),
    });
    const half = device.createRenderPipeline({
      label: "fans half",
      layout: device.createPipelineLayout({ bindGroupLayouts: [halfLayout] }),
      vertex: { module, entryPoint: "vs_half" },
      fragment: { module, entryPoint: "fs_half", targets },
    });
    const clear = [
      [0, 0, 0, 0],
      [0.5, 0.5, 0, 0],
    ];
    const encoder = device.createCommandEncoder({ label: "fans bake" });
    meshes.forEach(({ vertices, indices, count }, layer) => {
      const pass = encoder.beginRenderPass({
        label: "fans bake",
        colorAttachments: taken.map((texture, i) => ({
          view: texture.createView(),
          resolveTarget: level(sheets[i]!, layer, 0),
          clearValue: clear[i]!,
          loadOp: "clear" as const,
          storeOp: "discard" as const,
        })),
        depthStencilAttachment: {
          view: depth.createView(),
          depthClearValue: 0,
          depthLoadOp: "clear",
          depthStoreOp: "discard",
        },
      });
      pass.setPipeline(shot[layer & 1]!);
      pass.setBindGroup(0, device.createBindGroup({ layout: empty, entries: [] }));
      pass.setBindGroup(1, poseGroup);
      pass.setVertexBuffer(0, vertices);
      pass.setIndexBuffer(indices, "uint32");
      for (let pose = 0; pose < FAN_PICTURED; pose++)
        for (let view = 0; view < VIEWS; view++) {
          const at = pose * VIEWS + view;
          const [x, y] = [(at % COLUMNS) * cell, Math.floor(at / COLUMNS) * cell * 2];
          pass.setViewport(x, y, cell, cell * 2, 0, 1);
          pass.setScissorRect(x, y, cell, cell * 2);
          pass.drawIndexed(count, 1, 0, 0, pose | (view << 8));
        }
      pass.end();
      for (let mip = 1; mip < mips; mip++) {
        const down = encoder.beginRenderPass({
          label: "fans half",
          colorAttachments: sheets.map((texture) => ({
            view: level(texture, layer, mip),
            loadOp: "clear" as const,
            storeOp: "store" as const,
          })),
        });
        down.setPipeline(half);
        down.setBindGroup(
          0,
          device.createBindGroup({
            layout: halfLayout,
            entries: sheets.map((texture, binding) => ({
              binding,
              resource: level(texture, layer, mip - 1),
            })),
          }),
        );
        down.draw(3);
        down.end();
      }
    });
    device.queue.submit([encoder.finish()]);
    for (const t of [...taken, depth]) t.destroy();
    return device.createBindGroup({
      label: "fans pictures",
      layout: scene.materialLayout,
      entries: [
        ...sheets.map((texture, binding) => ({
          binding,
          resource: texture.createView({ dimension: "2d-array" as const }),
        })),
        {
          binding: 2,
          resource: device.createSampler({
            magFilter: "linear",
            minFilter: "linear",
            mipmapFilter: "linear",
          }),
        },
      ],
    });
  }

  const data = new Float32Array(FRAME_FLOATS);
  const actDesc: GPUComputePassDescriptor = { label: "fans" };
  let triangles = 0;
  /** Reads how many were drawn, now and then, for the statistics. */
  let reader: GPUBuffer | undefined;
  let reading = false;
  const count = (encoder: GPUCommandEncoder): void => {
    if (reading) return;
    const { args, reset } = made!;
    if (!reader) {
      reader = device.createBuffer({
        label: "fans counts",
        size: reset.byteLength,
        usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
      });
      owned.push(reader);
    }
    reading = true;
    const buffer = reader;
    encoder.copyBufferToBuffer(args, 0, buffer, 0, reset.byteLength);
    void device.queue
      .onSubmittedWorkDone()
      .then(async () => {
        await buffer.mapAsync(GPUMapMode.READ);
        const n = new Uint32Array(buffer.getMappedRange());
        triangles = 0;
        for (let i = 0; i < n.length; i += ARGUMENT_WORDS) {
          const strip = n[i]! < 6;
          triangles += (strip ? n[i]! - 2 : n[i]! / 3) * n[i + 1]!;
        }
        buffer.unmap();
        reading = false;
      })
      .catch(() => {});
  };

  const draw = (pass: GPURenderPassEncoder, pipelines: readonly GPURenderPipeline[]): void => {
    const { drawn, meshes, groups, pictures } = made!;
    pass.setBindGroup(3, pictures);
    const lists = groups.length;
    for (let i = 0; i < lists; i++) {
      const mesh = meshes[i];
      // Bodies, pictures large and small, then one list per form.
      pass.setPipeline(pipelines[mesh ? 0 : Math.max(1, i - meshes.length)]!);
      pass.setBindGroup(1, groups[i]!);
      if (mesh) {
        pass.setIndexBuffer(mesh.indices, "uint32");
        pass.drawIndexedIndirect(drawn.buffers[i]!, 0);
      } else pass.drawIndirect(drawn.buffers[i]!, 0);
      stats.drawCalls++;
    }
  };

  const drawer: Drawer = {
    get triangles() {
      return made?.handle.visible ? triangles : 0;
    },
    cull(frame: Frame, view) {
      const { handle, detail, count: people, ...state } = made!;
      if (!handle.visible) return;
      frustumPlanes(data, 0, view.viewProj);
      data.set(camera.position, 24);
      data[27] = frame.time;
      data[28] = (2 * Math.tan(camera.fov / 2)) / view.height;
      data[29] = detail.near;
      data[30] = detail.middle;
      data[31] = isLean(ctx.quality.tier) ? 0.03 : 0.06;
      data.set(handle.state, 32);
      device.queue.writeBuffer(state.frame, 0, data);
      device.queue.writeBuffer(state.args, 0, state.reset);
      actDesc.timestampWrites = frame.timestamps("fans").timestampWrites;
      const pass = frame.encoder.beginComputePass(actDesc);
      pass.setBindGroup(0, state.placeGroup);
      pass.setPipeline(state.act);
      pass.dispatchWorkgroups(Math.ceil(people / 64));
      pass.setPipeline(state.clamp);
      pass.dispatchWorkgroups(1);
      pass.end();
      state.drawn.split(frame.encoder);
      count(frame.encoder);
    },
    prepass(pass) {
      if (!made!.handle.visible) return;
      pass.setBindGroup(2, made!.empty);
      draw(pass, made!.prepass);
    },
    opaque(pass) {
      if (made!.handle.visible) draw(pass, made!.opaque);
    },
  };

  return {
    add(desc: FansDesc): Fans {
      if (made) throw new Error("there are fans already");
      if (desc.poses.length % FAN_POSE_FLOATS !== 0) throw new RangeError("poses are not whole");
      made = create(desc);
      scene.drawers.push(drawer);
      return made.handle;
    },
    destroy(): void {
      for (const o of owned) o.destroy();
    },
  };
}
