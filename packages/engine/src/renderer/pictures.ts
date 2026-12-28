/**
 * Pictures on surfaces. A batch with a picture is in the scene as any other, which gives it depth, normals
 * and shadows; here its picture is shaded over it, where the depth is equal. The pictures share the
 * pages of one array texture. Nothing is created before the first picture.
 */
import {
  type Batch,
  type BatchDesc,
  type EngineContext,
  type Frame,
  type Material,
  type MaterialId,
  type MaterialTextures,
  type MeshData,
  type MeshId,
  type Picture,
  type PictureDetail,
  type Tier,
  type Transforms,
} from "../api";
import { createAtlas, type Rect } from "./atlas";
import { createCuller, type DrawList } from "./cull";
import { BatchFlag, createGeometry } from "./geometry";
import uploadShader from "./picture_upload.wgsl?raw";

/** Side of a page; half of it where memory is short, and every picture halved. */
const SIDE = 2048;
/** With mips a page takes 21.3 MiB. */
const PAGES: Readonly<Record<Tier, number>> = { phone: 1, low: 1, medium: 2, high: 3, ultra: 4 };
const CELL = 16;
/** Texels around a picture that repeat its edge. */
const GUTTER = 4;
/** Down to CELL: smaller levels would mix neighbours. As in pictures.wgsl. */
const MIPS = 5;
/** Materials with pictures; the size of the uniform in pictures.wgsl. */
const MAX_MATERIALS = 4096;
/** Parts of pictures shown finer; the size of the uniform in pictures.wgsl. */
const MAX_DETAILS = 16;
/** Meshes up to this size are kept, because a picture may come later. */
const MAX_TRIANGLES = 4096;
const FORMAT = "rgba8unorm-srgb";
/** Uploads wait for each other until they hold this many texels: hundreds of small submits hang some phones. */
const MOST_WAITING = 1 << 22;
/** On phones, where the textures that wait count against a page's 300 MB. */
const FEW_WAITING = 1 << 20;
/** Reflections and bounced light see a glowing picture as an even glow of this strength. */
const EVEN_GLOW = 0.25;

/** What pictures.wgsl puts its own in place of, in surface.wgsl and opaque.wgsl. */
export const SURFACE = "fn surface(";
export const ENTRY =
  "@fragment\nfn fs(input: Varying, @builtin(front_facing) front: bool) -> @location(0) vec4f";

/** How often a picture has to be halved to fit `free`, at least `least` times; -1 if it never does. */
export function shrinkToFit(
  width: number,
  height: number,
  free: (width: number, height: number) => boolean,
  least = 0,
): number {
  for (let level = least; level < MIPS; level++) {
    const [w, h] = [Math.ceil(width / 2 ** level), Math.ceil(height / 2 ** level)];
    if (free(w, h)) return level;
  }
  return -1;
}

export interface PictureOptions {
  materialLayout: GPUBindGroupLayoutEntry[];
  materialEntries: (textures: MaterialTextures) => GPUBindGroupEntry[];
  createPipeline(drawLayout: GPUBindGroupLayout, pageLayout: GPUBindGroupLayout): GPURenderPipeline;
  /** The same for the mirror's pass, made with the first picture that one is drawn with. */
  createMirrored(drawLayout: GPUBindGroupLayout, pageLayout: GPUBindGroupLayout): GPURenderPipeline;
}

interface Owned extends Picture {
  rect: Rect | null;
  /** The part of `rect` that shows something, in texels: x with the page, y, width, height. */
  readonly shown: Float32Array<ArrayBuffer>;
  readonly materials: Set<number>;
}

interface Tracked {
  size: number;
  own?: Transforms;
  /** Brings a new `own` to where the scene's are. */
  start(own: Transforms): void;
}

/** Triangles of a mesh that is still taken for a panel. */
const PANEL = 200;

export function createPictures(ctx: EngineContext, options: PictureOptions, pages?: number) {
  const { device } = ctx;
  const phone = ctx.quality.tier === "phone";
  const less = ctx.quality.lean ? 1 : 0;
  const PAGE = SIDE >> less;
  // Halved, small pictures take more room for their edges: two pages of a quarter hold what one held.
  const limit = Math.min(
    pages ?? PAGES[ctx.quality.tier] << less,
    device.limits.maxTextureArrayLayers,
  );
  /** `data` until it is in the buffer here. */
  const meshes = new Map<MeshId, { data: MeshData | null; own?: MeshId }>();
  const tracked = new WeakMap<Transforms, Tracked>();
  /** Materials of the scene to those here. */
  const materials = new Map<MaterialId, { own: MaterialId; picture: Owned | null }>();
  let textures: MaterialTextures;
  let gpu: ReturnType<typeof createResources> | undefined;

  function createResources() {
    const geometry = createGeometry(device, phone);
    const culler = createCuller(ctx, geometry);
    const list: DrawList = culler.createDrawList("pictures", { maxViews: 1 });
    const { FRAGMENT } = GPUShaderStage;
    const pageLayout = device.createBindGroupLayout({
      label: "pictures",
      entries: [
        ...options.materialLayout,
        { binding: 3, visibility: FRAGMENT, texture: { viewDimension: "2d-array" } },
        { binding: 4, visibility: FRAGMENT, sampler: {} },
        { binding: 5, visibility: FRAGMENT, buffer: {} },
        { binding: 6, visibility: FRAGMENT, buffer: {} },
      ],
    });
    const uploads = device.createShaderModule({ label: "picture upload", code: uploadShader });
    const uploadLayout = device.createBindGroupLayout({
      label: "picture upload",
      entries: [
        { binding: 0, visibility: FRAGMENT, texture: {} },
        { binding: 1, visibility: FRAGMENT, buffer: {} },
      ],
    });
    const fill = (entryPoint: string): GPURenderPipeline =>
      device.createRenderPipeline({
        label: `picture ${entryPoint}`,
        layout: device.createPipelineLayout({ bindGroupLayouts: [uploadLayout] }),
        vertex: { module: uploads, entryPoint: "vs" },
        fragment: { module: uploads, entryPoint, targets: [{ format: FORMAT }] },
      });
    const uniform = (label: string, size: number): GPUBuffer =>
      device.createBuffer({
        label,
        size,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      });
    const createPages = (count: number): GPUTexture =>
      device.createTexture({
        label: "pictures",
        format: FORMAT,
        size: [PAGE, PAGE, count],
        mipLevelCount: MIPS,
        usage:
          GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.COPY_SRC,
      });
    return {
      geometry,
      list,
      pageLayout,
      uploadLayout,
      pipeline: options.createPipeline(culler.drawLayout, pageLayout),
      first: fill("first"),
      halve: fill("halve"),
      atlas: createAtlas(PAGE, CELL, limit),
      createPages,
      // All at once where the game says how many: growing holds the old ones and the new ones for a moment.
      pages: createPages(pages ? limit : 1),
      details: uniform("picture details", 16 + MAX_DETAILS * 48),
      rects: uniform("picture rectangles", MAX_MATERIALS * 16),
      sampler: device.createSampler({
        magFilter: "linear",
        minFilter: "linear",
        mipmapFilter: "linear",
        maxAnisotropy: 8,
      }),
      mirrored: undefined as { list: DrawList; pipeline: GPURenderPipeline } | undefined,
      createMirrored: () => ({
        list: culler.createDrawList("mirrored pictures", { maxViews: 1 }),
        pipeline: options.createMirrored(culler.drawLayout, pageLayout),
      }),
      group: undefined as GPUBindGroup | undefined,
      batches: 0,
    };
  }
  const resources = () => (gpu ??= createResources());

  let uploads: GPUCommandEncoder | undefined;
  let texels = 0; // that the textures in `used` hold
  const used: (GPUTexture | GPUBuffer)[] = [];
  /** Hands the uploads so far to the GPU. */
  const flush = (): void => {
    if (!uploads) return;
    device.queue.submit([uploads.finish()]);
    uploads = undefined;
    texels = 0;
    for (const u of used) u.destroy();
    used.length = 0;
  };

  /** Opens the pages that the atlas has begun to use. */
  const growPages = (g: NonNullable<typeof gpu>): void => {
    const had = g.pages.depthOrArrayLayers;
    if (g.atlas.pages <= had) return;
    flush();
    const grown = g.createPages(g.atlas.pages);
    const encoder = device.createCommandEncoder();
    for (let mipLevel = 0; mipLevel < MIPS; mipLevel++) {
      const side = PAGE >> mipLevel;
      encoder.copyTextureToTexture({ texture: g.pages, mipLevel }, { texture: grown, mipLevel }, [
        side,
        side,
        had,
      ]);
    }
    device.queue.submit([encoder.finish()]);
    g.pages.destroy();
    g.pages = grown;
    g.group = undefined;
  };

  const place = (material: number, picture: Owned | null): void =>
    device.queue.writeBuffer(
      resources().rects,
      material * 16,
      picture?.shown ?? new Float32Array(4),
    );

  /** Draws `source` into `rect`, `skip` halvings smaller, with all its levels. */
  const upload = (
    source: OffscreenCanvas | ImageBitmap,
    rect: Rect,
    skip: number,
    width: number,
    height: number,
  ): void => {
    const g = resources();
    const { TEXTURE_BINDING, COPY_DST, COPY_SRC, RENDER_ATTACHMENT } = GPUTextureUsage;
    const from = device.createTexture({
      label: "picture source",
      format: FORMAT,
      size: [width, height],
      usage: TEXTURE_BINDING | COPY_DST | RENDER_ATTACHMENT,
    });
    device.queue.copyExternalImageToTexture({ source }, { texture: from }, [width, height]);
    const levels = MIPS + skip;
    const scratch = device.createTexture({
      label: "picture levels",
      format: FORMAT,
      size: [rect.width << skip, rect.height << skip],
      mipLevelCount: levels,
      usage: TEXTURE_BINDING | RENDER_ATTACHMENT | COPY_SRC,
    });
    const size = device.createBuffer({
      label: "picture size",
      size: 16,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(size, 0, new Float32Array([width, height, GUTTER << skip, 0]));
    const encoder = (uploads ??= device.createCommandEncoder({ label: "pictures" }));
    const level = (baseMipLevel: number): GPUTextureView =>
      scratch.createView({ baseMipLevel, mipLevelCount: 1 });
    for (let l = 0; l < levels; l++) {
      const pass = encoder.beginRenderPass({
        label: "picture",
        colorAttachments: [{ view: level(l), loadOp: "clear", storeOp: "store" }],
      });
      pass.setPipeline(l === 0 ? g.first : g.halve);
      pass.setBindGroup(
        0,
        device.createBindGroup({
          layout: g.uploadLayout,
          entries: [
            { binding: 0, resource: l === 0 ? from.createView() : level(l - 1) },
            { binding: 1, resource: { buffer: size } },
          ],
        }),
      );
      pass.draw(3);
      pass.end();
    }
    for (let l = 0; l < MIPS; l++) {
      encoder.copyTextureToTexture(
        { texture: scratch, mipLevel: l + skip },
        { texture: g.pages, mipLevel: l, origin: [rect.x >> l, rect.y >> l, rect.page] },
        [rect.width >> l, rect.height >> l],
      );
    }
    used.push(from, scratch, size);
    texels += width * height + scratch.width * scratch.height * 1.4;
    if (texels > (phone ? FEW_WAITING : MOST_WAITING)) flush();
  };

  const groupOf = (g: NonNullable<typeof gpu>): GPUBindGroup =>
    (g.group ??= device.createBindGroup({
      label: "pictures",
      layout: g.pageLayout,
      entries: [
        ...options.materialEntries(textures),
        { binding: 3, resource: g.pages.createView({ dimension: "2d-array" }) },
        { binding: 4, resource: g.sampler },
        { binding: 5, resource: { buffer: g.rects } },
        { binding: 6, resource: { buffer: g.details } },
      ],
    }));

  return {
    /** What the scene draws below the picture, and what reflections see of it. */
    plain: (m: Material): Material =>
      m.picture && m.emissive
        ? {
            ...m,
            emissive: [
              m.emissive[0] * EVEN_GLOW,
              m.emissive[1] * EVEN_GLOW,
              m.emissive[2] * EVEN_GLOW,
            ],
          }
        : m,

    create(width: number, height: number, reduced = false): Picture {
      const least = reduced ? 0 : less;
      const { atlas } = resources();
      let rect: Rect | null = null;
      const skip = shrinkToFit(
        width,
        height,
        (w, h) => {
          rect = atlas.alloc(w + 2 * GUTTER, h + 2 * GUTTER);
          return rect !== null;
        },
        least,
      );
      if (skip !== least)
        console.warn(
          `pictures: no room for ${width}x${height}, ${skip < 0 ? "left out" : "halved"}`,
        );
      growPages(resources());
      const own: Owned = {
        width,
        height,
        rect,
        shown: new Float32Array(4),
        materials: new Set(),
        update(source) {
          if (source.width !== width || source.height !== height)
            throw new RangeError(
              `picture is ${width}x${height}, source ${source.width}x${source.height}`,
            );
          const r = own.rect;
          if (!r) return;
          upload(source, r, skip, width, height);
          if (own.shown[2] !== 0) return;
          own.shown.set([
            r.page * PAGE + r.x + GUTTER,
            r.y + GUTTER,
            width / 2 ** skip,
            height / 2 ** skip,
          ]);
          for (const m of own.materials) place(m, own);
        },
        destroy() {
          if (own.rect) atlas.free(own.rect);
          own.rect = null;
          own.shown.fill(0);
          for (const m of own.materials) place(m, own);
        },
      };
      return own;
    },

    setDetails(details: readonly PictureDetail[]): void {
      if (details.length > MAX_DETAILS) throw new RangeError("too many details");
      const data = new Float32Array(4 + MAX_DETAILS * 12);
      let count = 0;
      for (const { material, picture, window } of details) {
        const own = materials.get(material);
        if (!own) throw new RangeError("a material made without a picture");
        const { shown } = picture as Owned;
        // Left out for want of room: the material's own is better than nothing.
        if (shown[2] === 0) continue;
        const o = 4 + count * 12;
        data.set(shown, o);
        data.set(window, o + 4);
        data[o + 8] = own.own;
        count++;
      }
      data[0] = count;
      device.queue.writeBuffer(resources().details, 0, data);
    },

    addMesh(id: MeshId, data: MeshData): void {
      if (data.indices.length <= MAX_TRIANGLES * 3) meshes.set(id, { data });
    },
    removeMesh: (id: MeshId): void => void meshes.delete(id),

    addMaterial(id: MaterialId, m: Material): void {
      if (!m.picture) return;
      if ((m.opacity ?? 1) < 1) throw new RangeError("a picture needs an opaque material");
      const own = resources().geometry.addMaterial(m);
      if (own >= MAX_MATERIALS) throw new RangeError("too many materials with pictures");
      materials.set(id, { own, picture: null });
      this.setPicture(id, m.picture);
    },

    setPicture(id: MaterialId, picture: Picture | null): void {
      const material = materials.get(id);
      if (!material) throw new RangeError("a material made without a picture");
      material.picture?.materials.delete(material.own);
      material.picture = picture as Owned | null;
      material.picture?.materials.add(material.own);
      place(material.own, material.picture);
    },

    /** Lets the matrices of `made` be used for pictures later on. */
    track(made: Transforms, size: number): Transforms {
      const { write } = made;
      const last = new Float32Array(size * 16);
      let writes = 0;
      const entry: Tracked = {
        size,
        start(own) {
          // As often as the scene's: what was written once is static.
          for (let i = Math.min(writes, 2); i > 0; i--) own.write(last);
        },
      };
      made.write = (matrices) => {
        write(matrices);
        writes++;
        if (entry.own) entry.own.write(matrices);
        else last.set(matrices);
      };
      tracked.set(made, entry);
      return made;
    },

    /** Adds the picture's half of a batch, if its material has one. `batch` is the scene's. */
    addBatch(desc: BatchDesc, batch: Batch): Batch {
      const material = materials.get(desc.material);
      if (!material) {
        // Phones have no room for copies of what is no panel: such a mesh shows no picture later.
        const plain = phone && meshes.get(desc.mesh);
        if (plain && plain.data && plain.data.indices.length > PANEL * 3) meshes.delete(desc.mesh);
        return batch;
      }
      const mesh = meshes.get(desc.mesh);
      const matrices = tracked.get(desc.transforms);
      if (!mesh || !matrices) throw new RangeError("this mesh is too large for a picture");
      const g = resources();
      mesh.own ??= g.geometry.addMesh(mesh.data!);
      mesh.data = null;
      if (!matrices.own) {
        matrices.own = g.geometry.createTransforms(matrices.size);
        matrices.start(matrices.own);
      }
      const own = g.geometry.addBatch({
        ...desc,
        mesh: mesh.own,
        material: material.own,
        transforms: matrices.own,
      });
      g.batches++;
      return {
        get visible() {
          return batch.visible;
        },
        set visible(value) {
          batch.visible = own.visible = value;
        },
      };
    },

    setTextures(wanted: MaterialTextures): void {
      textures = wanted;
      if (gpu) gpu.group = undefined;
    },

    /** Before the passes of a frame: uploads what changed and culls. */
    prepare(
      frame: Frame,
      viewProj: ArrayLike<number>,
      eye: ArrayLike<number>,
      rooms: number,
    ): void {
      flush();
      if (!gpu || gpu.batches === 0) return;
      gpu.geometry.update();
      gpu.list.setView(0, viewProj, eye, BatchFlag.visible, 0, true, rooms);
      gpu.list.record(frame.encoder, 1, frame.timestamps("cull pictures"));
    },

    /** In the opaque pass, after everything else. Returns the number of draws. */
    draw(pass: GPURenderPassEncoder): number {
      if (!gpu || gpu.batches === 0) return 0;
      pass.setPipeline(gpu.pipeline);
      pass.setBindGroup(3, groupOf(gpu));
      gpu.list.draw(pass);
      return 1;
    },

    /** What the mirror will need. */
    warmMirrored(): void {
      if (gpu && gpu.batches > 0) gpu.mirrored ??= gpu.createMirrored();
    },

    /** The mirror's view of them, after `prepare`. */
    prepareMirrored(
      frame: Frame,
      viewProj: ArrayLike<number>,
      eye: ArrayLike<number>,
      rooms: number,
    ): void {
      if (!gpu || gpu.batches === 0) return;
      const { list } = (gpu.mirrored ??= gpu.createMirrored());
      list.setView(0, viewProj, eye, BatchFlag.visible, 0, true, rooms);
      list.record(frame.encoder, 1);
    },

    /** In the mirror's pass, after the scene there. */
    drawMirrored(pass: GPURenderPassEncoder): void {
      if (!gpu?.mirrored || gpu.batches === 0) return;
      pass.setPipeline(gpu.mirrored.pipeline);
      pass.setBindGroup(3, groupOf(gpu));
      gpu.mirrored.list.draw(pass);
    },

    destroy(): void {
      flush();
      if (!gpu) return;
      gpu.geometry.destroy();
      gpu.list.destroy();
      gpu.mirrored?.list.destroy();
      gpu.pages.destroy();
      gpu.rects.destroy();
      gpu.details.destroy();
    },
  };
}
