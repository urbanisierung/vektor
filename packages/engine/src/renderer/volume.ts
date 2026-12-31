/**
 * Bounce light: a grid of small pictures of the static scene, taken once, lit again whenever sun or sky
 * change and gathered into irradiance and distance tiles (`volume_irradiance` in daylight.wgsl). Each
 * round lights the pictures with the last round's result, which adds one bounce.
 */
import { type EngineContext, type Feature, type Frame, type Stats, isLean } from "../api";
import { Day, type Daylight } from "./daylight";
import { type DrawList } from "./cull";
import { BatchFlag } from "./geometry";
import { faceViewProj } from "./probes";
import { mat4 } from "../math";
import { type createScene } from "./scene";
import vertexShader from "./vertex.wgsl?raw";
import captureShader from "./volume-capture.wgsl?raw";
import lightShader from "./volume-light.wgsl?raw";
import { COLUMNS, gridFor, SPACING, type VolumeGrid } from "./volumeplan";

/** Rounds after a change; more would add less than two percent. */
const ROUNDS = 6;
/** Texels of an octahedral tile with its border (VOLUME_TILE). */
const TILE = 10;
/** Pieces tested per frame, over all views: a small level is captured at once, a large one in turns. */
const PIECE_VIEWS = 4_000_000;
/** On phones, where a row of pictures is taken in parts if it would be more. */
const LEAN_PIECE_VIEWS = 1 << 20;
const ALBEDO = "rgba8unorm";
const SHAPE = "rgba16float";

export interface VolumeBox {
  min: readonly [number, number, number];
  max: readonly [number, number, number];
  /** See `setLightVolume`. */
  smallest?: number;
}

export function createVolume(
  ctx: EngineContext,
  daylight: Daylight,
  scene: ReturnType<typeof createScene>,
  stats: Stats,
) {
  const { device, environment } = ctx;
  const { data, words } = daylight;
  const lean = isLean(ctx.quality.tier);
  const face = lean ? 8 : 12;
  const phone = ctx.quality.tier === "phone";
  const pieceViews = phone ? LEAN_PIECE_VIEWS : PIECE_VIEWS;
  let grid: VolumeGrid | undefined;
  let smallest = 0;
  let made: ReturnType<typeof create> | undefined;
  let capturing: ReturnType<typeof createCapture> | undefined;
  let next = 0; // capture
  let rounds = 0; // still to do
  let taken = -1; // the scene version in the pictures
  let filled = false; // a round has been written
  let version = 0;
  const litBy = new Float32Array(7); // sun direction, colour, sky
  let sky = -1;
  let lamps = 0; // the version of the floodlights

  const pictures = (columns: number, rows: number, format: GPUTextureFormat): GPUTexture =>
    device.createTexture({
      label: "bounce pictures",
      format,
      size: [columns * 3 * face, rows * 2 * face],
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT,
    });

  /** What lasts as long as the grid. */
  function create({ total }: VolumeGrid) {
    const rows = Math.ceil(total / COLUMNS);
    const albedo = pictures(COLUMNS, rows, ALBEDO);
    const shape = pictures(COLUMNS, rows, SHAPE);
    const tiles = (usage: number): GPUTexture =>
      device.createTexture({
        label: "bounce light",
        format: "rgba16float",
        size: [COLUMNS * TILE, rows * TILE, 2],
        usage,
      });
    // Shaders read one while a round writes the other.
    const shown = tiles(GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST);
    const written = tiles(GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_SRC);
    const compute = GPUShaderStage.COMPUTE;
    const layout = device.createBindGroupLayout({
      label: "bounce light",
      entries: [
        { binding: 0, visibility: compute, texture: {} },
        { binding: 1, visibility: compute, texture: { sampleType: "unfilterable-float" } },
        {
          binding: 2,
          visibility: compute,
          storageTexture: { format: "rgba16float", viewDimension: "2d-array" },
        },
      ],
    });
    const module = device.createShaderModule({
      label: "bounce light",
      code: `${ctx.common}const FACE_SIZE = ${face}u;\n${lightShader}`,
    });
    return {
      rows,
      albedo,
      shape,
      shown,
      written,
      pipeline: device.createComputePipeline({
        label: "bounce light",
        layout: device.createPipelineLayout({ bindGroupLayouts: [ctx.globalsLayout, layout] }),
        compute: { module, entryPoint: "main" },
      }),
      group: device.createBindGroup({
        label: "bounce light",
        layout,
        entries: [
          { binding: 0, resource: albedo.createView() },
          { binding: 1, resource: shape.createView() },
          { binding: 2, resource: written.createView({ dimension: "2d-array" }) },
        ],
      }),
      destroy(): void {
        for (const t of [albedo, shape, shown, written]) t.destroy();
      },
    };
  }

  /** What only taking the pictures needs. */
  function createCapture({ rows, albedo, shape }: ReturnType<typeof create>) {
    const size = [albedo.width, albedo.height] as const;
    const clips = device.features.has("clip-distances");
    const depth = device.createTexture({
      label: "bounce depth",
      format: "depth32float",
      size: [...size],
      usage: GPUTextureUsage.RENDER_ATTACHMENT,
    });
    const firstLayout = device.createBindGroupLayout({
      label: "bounce captures",
      entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: "uniform" } }],
    });
    const code = captureShader
      .replace("CLIP_FIELD", clips ? "@builtin(clip_distances) inside: array<f32, 4>," : "")
      .replace(
        "CLIP_WRITE",
        clips
          ? "out.inside = array(local.w + local.x, local.w - local.x, local.w - local.y, local.w + local.y);"
          : "",
      );
    const module = device.createShaderModule({
      label: "bounce capture",
      code:
        (clips ? "enable clip_distances;\n" : "") +
        ctx.common +
        `const FACE = ${face}.0;\nconst ATLAS = vec2f(${size[0]}.0, ${size[1]}.0);\n` +
        vertexShader +
        code,
    });
    const layout = device.createPipelineLayout({
      bindGroupLayouts: [ctx.globalsLayout, scene.drawLayout, firstLayout, scene.materialLayout],
    });
    const pipelineOf = (cut: boolean): GPURenderPipeline =>
      device.createRenderPipeline({
        label: cut ? "bounce capture cut" : "bounce capture",
        layout,
        vertex: { module, ...(cut && { constants: { from_end: 1 } }) },
        fragment: {
          module,
          targets: [{ format: ALBEDO }, { format: SHAPE }],
          ...(cut && { constants: { cut_discard: 1 } }),
        },
        depthStencil: { format: "depth32float", depthWriteEnabled: true, depthCompare: "greater" },
      });
    const pipeline = pipelineOf(false);
    // Made with the first cut-out or scattered batch.
    let cutPipeline: GPURenderPipeline | undefined;
    const pass: GPURenderPassDescriptor = {
      label: "bounce capture",
      colorAttachments: [albedo, shape].map((t) => ({
        view: t.createView(),
        clearValue: [0, 0, 0, 0],
        loadOp: "clear" as GPULoadOp,
        storeOp: "store" as const,
      })),
      depthStencilAttachment: {
        view: depth.createView(),
        depthClearValue: 0,
        depthLoadOp: "clear",
        depthStoreOp: "discard",
      },
    };
    const lists: { list: DrawList; first: GPUBuffer; group: GPUBindGroup }[] = [];
    return {
      rows,
      pipeline,
      cut: () => (cutPipeline ??= pipelineOf(true)),
      pass,
      /** The i-th list of this frame. */
      list(i: number) {
        let entry = lists[i];
        if (!entry) {
          const first = device.createBuffer({
            label: "bounce captures",
            size: 16,
            usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
          });
          const group = device.createBindGroup({
            label: "bounce captures",
            layout: firstLayout,
            entries: [{ binding: 0, resource: { buffer: first } }],
          });
          const list = scene.createDrawList("bounce", { maxViews: COLUMNS * 6 });
          lists.push((entry = { list, first, group }));
        }
        return entry;
      },
      destroy(): void {
        depth.destroy();
        for (const { list, first } of lists) {
          list.destroy();
          first.destroy();
        }
      },
    };
  }

  const eye = [0, 0, 0];
  const viewProj = mat4();
  const firstData = new Uint32Array(4);

  /** Takes the next pictures, as many as one frame bears. */
  function capture(frame: Frame): void {
    const { min, step, count, total } = grid!;
    capturing ??= createCapture(made!);
    const { pieceBound } = scene.geometry;
    const wanted = Math.max(1, Math.floor(pieceViews / Math.max(pieceBound, 1) / 6 / COLUMNS));
    const most = phone
      ? Math.max(1, Math.min(COLUMNS, Math.floor(pieceViews / Math.max(pieceBound, 1) / 6)))
      : COLUMNS;
    // A list stays within its row; one that takes only a part of it is the frame's only one.
    const lists = most < COLUMNS ? 1 : Math.min(wanted, Math.ceil((total - next) / COLUMNS));
    const required = BatchFlag.visible | BatchFlag.opaque | BatchFlag.static;
    const start = next;
    for (let l = 0; l < lists; l++) {
      const { list, first } = capturing.list(l);
      const captures = Math.min(most, COLUMNS - (next % COLUMNS), total - next);
      firstData[0] = next;
      device.queue.writeBuffer(first, 0, firstData);
      for (let i = 0; i < captures; i++) {
        const at = next + i;
        eye[0] = min[0] + step[0] * (at % count[0]);
        eye[1] = min[1] + step[1] * (Math.floor(at / count[0]) % count[1]);
        eye[2] = min[2] + step[2] * Math.floor(at / (count[0] * count[1]));
        for (let f = 0; f < 6; f++) {
          faceViewProj(viewProj, f, eye, 0.05);
          // Backs are drawn too: they tell which captures stand inside something.
          list.setView(i * 6 + f, viewProj, eye, required, 0, false, undefined, smallest);
        }
      }
      list.record(frame.encoder, captures * 6);
      next += captures;
    }
    for (const a of capturing.pass.colorAttachments) a!.loadOp = start === 0 ? "clear" : "load";
    Object.assign(capturing.pass, frame.timestamps("bounce capture"));
    const pass = frame.encoder.beginRenderPass(capturing.pass);
    pass.setPipeline(capturing.pipeline);
    pass.setBindGroup(0, frame.globals);
    pass.setBindGroup(3, scene.materialGroup);
    for (let l = 0; l < lists; l++) {
      const { list, group } = capturing.list(l);
      // A row per list: without it wide triangles cost every row on devices that do not clip early.
      const row = (Math.floor(start / COLUMNS) + l) * 2 * face;
      pass.setScissorRect(0, row, COLUMNS * 3 * face, 2 * face);
      pass.setBindGroup(2, group);
      list.draw(pass);
      stats.drawCalls++;
    }
    if (scene.geometry.cuts) {
      pass.setPipeline(capturing.cut());
      for (let l = 0; l < lists; l++) {
        const { list, group } = capturing.list(l);
        const row = (Math.floor(start / COLUMNS) + l) * 2 * face;
        pass.setScissorRect(0, row, COLUMNS * 3 * face, 2 * face);
        pass.setBindGroup(2, group);
        list.drawCut(pass);
        stats.drawCalls++;
      }
    }
    pass.end();
    if (next === total) rounds = ROUNDS;
  }

  const lightDesc: GPUComputePassDescriptor = { label: "bounce light" };
  function light(frame: Frame): void {
    Object.assign(lightDesc, frame.timestamps("bounce light"));
    const pass = frame.encoder.beginComputePass(lightDesc);
    pass.setPipeline(made!.pipeline);
    pass.setBindGroup(0, frame.globals);
    pass.setBindGroup(1, made!.group);
    pass.dispatchWorkgroups(COLUMNS, made!.rows);
    pass.end();
    const { shown, written } = made!;
    frame.encoder.copyTextureToTexture({ texture: written }, { texture: shown }, [
      shown.width,
      shown.height,
      2,
    ]);
    filled = true;
    if (--rounds === 0) version++;
  }

  const feature: Feature = {
    name: "bounce light",
    // After `prepare`.
    warm() {
      if (!made) return;
      capturing ??= createCapture(made);
      if (scene.geometry.survey().cut) capturing.cut();
    },
    passes: {
      // After the sun's maps and the sky.
      shadow(frame) {
        if (!made || (data[Day.sunOn] === 0 && data[Day.sky] === 0 && lamps === 0)) return;
        if (taken !== scene.pictureVersion) {
          taken = scene.pictureVersion;
          next = 0;
        }
        const { total } = grid!;
        if (next < total) {
          // The rounds of the last pictures go on meanwhile only once these are whole.
          capture(frame);
        } else if (capturing) {
          capturing.destroy();
          capturing = undefined;
        }
        if (next === total && rounds > 0) light(frame);
      },
    },
    destroy() {
      capturing?.destroy();
      made?.destroy();
    },
  };

  return {
    feature,
    /** Null for none, the default. */
    set(box: VolumeBox | null): void {
      capturing?.destroy();
      capturing = undefined;
      made?.destroy();
      // The next grid comes with its first frame, if there is one at all.
      if (made) daylight.set("volume", null);
      made = undefined;
      grid = box ? gridFor(box.min, box.max, SPACING[ctx.quality.tier]) : undefined;
      smallest = box?.smallest ?? 0;
      taken = -1;
      filled = false;
      rounds = 0;
    },
    /** Before the frame's bind groups are taken; `skyVersion` changes when the sky looks different. */
    prepare(skyVersion: number, floods = 0): void {
      data[Day.volumeOn] = filled ? 1 : 0;
      if (!grid || (environment.sky <= 0 && data[Day.sunOn] === 0 && floods === 0)) return;
      if (!made) {
        made = create(grid);
        daylight.set("volume", made.shown.createView({ dimension: "2d-array" }));
        data.set(grid.min, Day.volumeMin);
        data.set(grid.step, Day.volumeStep);
        words.set(grid.count, Day.volumeCount);
        words[Day.volumeColumns] = COLUMNS;
      }
      let changed = sky !== skyVersion || lamps !== floods;
      sky = skyVersion;
      lamps = floods;
      for (let i = 0; i < 7; i++) {
        const now = data[i < 3 ? Day.sunDirection + i : Day.sunColor + i - 3]!;
        if (litBy[i] !== now) changed = true;
        litBy[i] = now;
      }
      if (changed && filled) rounds = ROUNDS;
    },
    /** Counts up when the bounce light has settled after a change. */
    get version(): number {
      return version;
    },
  };
}
