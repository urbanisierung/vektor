/**
 * The ground of a city, painted from the map: streets, parks, shores. What is seen is cut into square pages (streetplan.ts), each
 * painted once from the shapes of its tiles (streets_paint.wgsl) and then only read (streets.wgsl).
 */
import {
  type Camera,
  type EngineContext,
  type StreetTile,
  type StreetTileDesc,
  type Tier,
} from "../api";
import { frustumPlanes } from "../renderer/cull";
import { type Drawer } from "../renderer/drawer";
import { createStreetPainter, PAINT_FORMAT } from "./streetpaint";
import { BORDER, createPages, FINEST, markLakes, PAGE, type Page, worldHalf } from "./streetplan";
import shadeShader from "./streets.wgsl?raw";
import pagesShader from "./streets_pages.wgsl?raw";
import { type Scene } from "./scene";
import { type Ground } from "./terrain";

/** Of a phone that is short of memory. */
const LESS = { across: 5, bias: 3, words: 3 * 2 ** 20 };
/** `across`: pages a side of the texture; `bias`: texels are this much larger than pixels; `words`: of all tiles. */
const TIERS: Record<Tier, { across: number; bias: number; words: number }> = {
  phone: { across: 6, bias: 2, words: 3 * 2 ** 20 },
  low: { across: 9, bias: 1.8, words: 2 ** 23 },
  medium: { across: 11, bias: 1.3, words: 2 ** 23 },
  high: { across: 15, bias: 1, words: 2 ** 24 },
  ultra: { across: 16, bias: 0.8, words: 2 ** 24 },
};
const TEXELS = PAGE + 2 * BORDER;
/** Pages painted per frame in flight, and when most are missing, as after a jump. */
const STEADY = 5;
const RUSH = 48;

/** Natural land knows no water that lies higher than the sea. */
const lakesOf = ({ terrain }: Ground, cover: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> =>
  terrain.streets?.natural ? cover : markLakes(cover, 2049);

const heightAt = ({ terrain }: Ground, x: number, z: number): number => {
  const { side, spacing, min, heights } = terrain;
  const i = Math.min(Math.max(Math.round((x - min[0]) / spacing), 0), side - 1);
  const j = Math.min(Math.max(Math.round((z - min[1]) / spacing), 0), side - 1);
  return heights[j * side + i]!;
};

/** Rock as it is painted: limestone. */
const PALE = [1, 1, 1] as const;

export function createStreets(ctx: EngineContext, scene: Scene, camera: Camera) {
  const { device } = ctx;
  const tier = ctx.quality.lean ? LESS : TIERS[ctx.quality.tier];
  type Made = ReturnType<typeof create>;
  let made: Made | undefined;

  // Made late: without a card there are no shader stages, and most games need no streets.
  let layout: GPUBindGroupLayout | undefined;
  const layoutOf = (): GPUBindGroupLayout => {
    const { FRAGMENT } = GPUShaderStage;
    return (layout ??= device.createBindGroupLayout({
      label: "street pages",
      entries: [
        { binding: 0, visibility: FRAGMENT, texture: { viewDimension: "2d-array" } },
        { binding: 1, visibility: FRAGMENT, sampler: {} },
        { binding: 2, visibility: FRAGMENT, buffer: { type: "read-only-storage" } },
        { binding: 3, visibility: FRAGMENT, buffer: {} },
      ],
    }));
  };

  const infoData = new Float32Array(12);
  const infoWords = new Uint32Array(infoData.buffer);

  function create(ground: Ground, known: Uint8Array<ArrayBuffer>) {
    const half = worldHalf(ground.terrain);
    const pages = createPages(tier.across ** 2, half, tier.bias);
    const texture = device.createTexture({
      label: "street pages",
      format: PAINT_FORMAT,
      size: [tier.across * TEXELS, tier.across * TEXELS, 2],
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    });
    const table = device.createBuffer({
      label: "street table",
      size: pages.table.byteLength,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(table, 0, pages.table);
    const info = device.createBuffer({
      label: "street paging",
      size: infoData.byteLength,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const painter = createStreetPainter(
      device,
      TEXELS,
      tier.words,
      half,
      lakesOf(ground, known),
      pages.touch,
      ground.terrain.streets?.natural?.beds,
      ground.terrain.streets?.gardens,
    );
    return {
      ground,
      half,
      pages,
      texture,
      table,
      info,
      painter,
      shade: device.createBindGroup({
        label: "street pages",
        layout: layoutOf(),
        entries: [
          { binding: 0, resource: texture.createView() },
          {
            binding: 1,
            resource: device.createSampler({
              magFilter: "linear",
              minFilter: "linear",
              mipmapFilter: "linear",
              maxAnisotropy: 4,
            }),
          },
          { binding: 2, resource: { buffer: table } },
          { binding: 3, resource: { buffer: info } },
        ],
      }),
      destroy(): void {
        painter.destroy();
        for (const it of [texture, table, info]) it.destroy();
      },
    };
  }

  function paint(m: Made, encoder: GPUCommandEncoder, page: Readonly<Page>): void {
    const texel = FINEST * 2 ** page.level;
    const corner = (i: number): number => (i * PAGE - BORDER) * texel - m.half;
    m.painter.paint(encoder, corner(page.x), corner(page.z), texel);
    const x = (page.slot % tier.across) * TEXELS;
    const y = Math.floor(page.slot / tier.across) * TEXELS;
    for (let layer = 0; layer < 2; layer++) {
      encoder.copyTextureToTexture(
        { texture: m.painter.resolved[layer]! },
        { texture: m.texture, origin: [x, y, layer] },
        [TEXELS, TEXELS],
      );
    }
  }

  const planView = {
    eye: new Float32Array(3) as ArrayLike<number>,
    height: 0,
    planes: new Float32Array(24),
    pixel: 0,
  };

  /** Draws nothing: paints the pages before the ground is drawn. */
  const drawer: Drawer = {
    cull(frame, view) {
      if (!made) return;
      const { pages, painter } = made;
      planView.eye = view.eye;
      planView.height =
        view.eye[1]! - Math.max(heightAt(made.ground, view.eye[0]!, view.eye[2]!), 0);
      frustumPlanes(planView.planes, 0, view.viewProj);
      planView.pixel = (2 * Math.tan(camera.fov / 2)) / view.height;
      pages.look(planView);
      painter.begin();
      const budget = pages.missing > pages.wanted * 0.3 ? RUSH : STEADY;
      for (let n = 0; n < budget; n++) {
        const page = painter.free ? pages.take(n) : null;
        if (!page) break;
        paint(made, frame.encoder, page);
      }
      painter.finish();
      for (const at of pages.changed)
        device.queue.writeBuffer(made.table, at * 4, pages.table, at, 1);
      pages.changed.length = 0;
      infoData[0] = pages.bias;
      infoData[1] = tier.across * TEXELS;
      infoWords[2] = tier.across;
      infoData[3] = ctx.environment.lamps;
      infoData[4] = made.half;
      infoData[5] = made.ground.terrain.streets?.natural ? 1 : 0;
      infoData[6] = made.ground.terrain.streets?.peaks?.snow ?? 0;
      infoData[7] = made.ground.terrain.streets?.peaks?.trees ?? 0;
      infoData.set(made.ground.terrain.streets?.peaks?.rock ?? PALE, 8);
      device.queue.writeBuffer(made.info, 0, infoData);
    },
  };

  return {
    /** Takes the place of the ground's own paint, see terrain.ts. */
    paint: {
      shader: pagesShader + shadeShader,
      get layout(): GPUBindGroupLayout {
        return layoutOf();
      },
      group: (): GPUBindGroup => made!.shade,
    },
    /** After the ground: null when it is no city's. */
    set(ground: Ground | null): void {
      made?.destroy();
      const cover = ground?.terrain.streets?.cover;
      made = ground && cover ? create(ground, cover) : undefined;
      if (made && !scene.drawers.includes(drawer)) scene.drawers.unshift(drawer);
    },
    /** The cover, or the land, has changed within a box of metres. */
    reshape(box: readonly [number, number, number, number]): void {
      const cover = made?.ground.terrain.streets?.cover;
      if (!made || !cover) return;
      made.painter.beds(box);
      made.painter.cover(lakesOf(made.ground, cover), box);
    },
    add(desc: StreetTileDesc): StreetTile {
      if (!made) throw new Error("streets need a terrain with `streets`");
      return made.painter.add(desc);
    },
    destroy(): void {
      made?.destroy();
    },
  };
}
