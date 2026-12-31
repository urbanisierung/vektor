/** What the scene is made of: what stands still as one batch per material, what moves with a matrix of its own. */
import { type Batch, type Engine, isLean, type Material, type MaterialId, type MeshData, type MeshId, type Transforms } from "@vektor/engine"; // prettier-ignore
import { Flat, Mesher } from "@vektor/shell";
import { indexLayers, loadLayers, type SurfaceSet } from "@vektor/shell/surfaces";
import wgsl from "./paint.wgsl?raw";

/** Metres that one repeat covers; the fronts of houses are laid by hand, four windows wide and four floors high. */
const SET: SurfaceSet = {
  layers: { asphalt: 6, setts: 3, slabs: 3, plaster: 6, brick: 2.4, tiles: 2.4, tar: 7, sheet: 3, wood: 2.4, leaf: 3, lacquer: 2, cloth: 1.6, grass: 9, earth: 7, town: 4, gable: 4, office: 4, deco: 4, ware: 4, shop: 4 }, // prettier-ignore
  wgsl,
};
export type Texture = "asphalt" | "setts" | "slabs" | "plaster" | "brick" | "tiles" | "tar" | "sheet" | "wood" | "leaf" | "lacquer" | "cloth" | "grass" | "earth"; // prettier-ignore
export type Front = "town" | "gable" | "office" | "deco" | "ware" | "shop";
const INDEX = indexLayers([SET]);

const toLinear = (v: number): number => {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
export const rgb = (hex: number, times = 1): [number, number, number] => [
  toLinear((hex >> 16) & 255) * times,
  toLinear((hex >> 8) & 255) * times,
  toLinear(hex & 255) * times,
];
type V3 = readonly [number, number, number];

/** Quads with a picture of their own on them. */
export class Sheets {
  private readonly vertices: number[] = [];
  private readonly indices: number[] = [];
  get triangles(): number {
    return this.indices.length / 3;
  }
  /** Corners counter-clockwise as seen from its front, from the lower left; u and v of the lower left and the upper right. */
  quad(a: V3, b: V3, c: V3, d: V3, u0: number, v0: number, u1: number, v1: number): void {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [wx, wy, wz] = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let n = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
    const l = Math.hypot(...(n as [number, number, number])) || 1;
    n = n.map((q) => q / l);
    const o = this.vertices.length / 8;
    for (const [p, u, v] of [[a, u0, v0], [b, u1, v0], [c, u1, v1], [d, u0, v1]] as const) this.vertices.push(p[0], p[1], p[2], n[0]!, n[1]!, n[2]!, u, v); // prettier-ignore
    this.indices.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  build(): MeshData {
    return { vertices: new Float32Array(this.vertices), indices: new Uint32Array(this.indices) };
  }
}

/** The shape of a thing, one mesher per material. */
export class Model {
  private readonly parts = new Map<MaterialId, { flat: Flat; round: Mesher; sheet: Sheets }>();
  private part(material: MaterialId): { flat: Flat; round: Mesher; sheet: Sheets } {
    let part = this.parts.get(material);
    if (!part) this.parts.set(material, (part = { flat: new Flat(), round: new Mesher(), sheet: new Sheets() })); // prettier-ignore
    return part;
  }
  /** Hard edges. */
  flat(material: MaterialId): Mesher {
    return this.part(material).flat;
  }
  round(material: MaterialId): Mesher {
    return this.part(material).round;
  }
  sheet(material: MaterialId): Sheets {
    return this.part(material).sheet;
  }
  *each(crease = 40): Generator<[MaterialId, MeshData]> {
    for (const [material, { flat, round, sheet }] of this.parts) {
      if (flat.triangles > 0) yield [material, flat.build()];
      if (round.triangles > 0) yield [material, round.build(crease)];
      if (sheet.triangles > 0) yield [material, sheet.build()];
    }
  }
}

/** Most things with a matrix of their own. */
const MOVING = 2600;

export class Kit {
  readonly still: Transforms;
  private readonly moving: Transforms;
  /** Column by column, 16 a slot. */
  readonly matrices = new Float32Array(MOVING * 16);
  private slots = 0;
  private readonly known = new Map<string, MaterialId>();
  /** Paints the textures; the first picture has to wait for it. */
  readonly ready: Promise<unknown>;
  readonly lean: boolean;

  constructor(
    readonly engine: Engine,
    texels?: number,
  ) {
    this.still = engine.createTransforms(1);
    this.still.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
    this.moving = engine.createTransforms(MOVING);
    this.lean = isLean(engine.context.quality.tier);
    this.ready = loadLayers(engine, [SET], texels ?? (this.lean ? 256 : 512));
  }
  material(material: Material): MaterialId {
    const key = JSON.stringify(material);
    let id = this.known.get(key);
    if (id === undefined) this.known.set(key, (id = this.engine.addMaterial(material)));
    return id;
  }
  of(texture: Texture, colour: number, more: Partial<Material> = {}): MaterialId {
    return this.material({
      baseColor: rgb(colour),
      roughness: 1,
      layer: INDEX[texture]!,
      tiling: 1 / SET.layers[texture]!,
      ...more,
    });
  }
  /** A front with windows that light up at night: for `Model.sheet`, u and v in windows and floors by four. */
  front(front: Front, colour: number, warm = 1): MaterialId {
    return this.material({ baseColor: rgb(colour), roughness: 1, layer: INDEX[front]!, windows: [4, 4], emissive: front === "office" ? [2.6 * warm, 2.7 * warm, 2.2 * warm] : front === "shop" ? [4.6 * warm, 3.2 * warm, 1.6 * warm] : [3.4 * warm, 2.1 * warm, 0.9 * warm] }); // prettier-ignore
  }
  plain(colour: number, roughness = 0.6, more: Partial<Material> = {}): MaterialId {
    return this.material({ baseColor: rgb(colour), roughness, ...more });
  }
  glow(colour: number, times: number, more: Partial<Material> = {}): MaterialId {
    return this.material({ baseColor: rgb(colour, 0.2), roughness: 0.6, emissive: rgb(colour, times), ...more }); // prettier-ignore
  }
  place(model: Model, castsShadow = true): Batch[] {
    const out: Batch[] = [];
    for (const [material, data] of model.each())
      out.push(
        this.engine.addBatch({
          mesh: this.engine.addMesh(data),
          material,
          transforms: this.still,
          instances: new Uint32Array([0]),
          castsShadow,
        }),
      );
    return out;
  }
  /** Many copies that never move. `at`: x, y, z, yaw, size each. */
  many(model: Model, at: readonly number[], castsShadow = true): void {
    const n = at.length / 5;
    if (n === 0) return;
    const transforms = this.engine.createTransforms(n);
    const m = new Float32Array(n * 16);
    for (let i = 0; i < n; i++) {
      const [x, y, z, yaw, k] = at.slice(i * 5, i * 5 + 5) as [number, number, number, number, number]; // prettier-ignore
      const [c, s] = [Math.cos(yaw) * k, Math.sin(yaw) * k];
      m.set([c, 0, -s, 0, 0, k, 0, 0, s, 0, c, 0, x, y, z, 1], i * 16);
    }
    transforms.write(m);
    const instances = Uint32Array.from({ length: n }, (_, i) => i);
    for (const [material, data] of model.each())
      this.engine.addBatch({ mesh: this.engine.addMesh(data), material, transforms, instances, castsShadow }); // prettier-ignore
  }
  /** `count` copies that each move by themselves. Returns the first slot; the others follow. */
  mover(model: Model, count = 1, castsShadow = true): number {
    const first = this.slots;
    this.slots += count;
    if (this.slots > MOVING) throw new Error("too many moving things");
    const instances = Uint32Array.from({ length: count }, (_, i) => first + i);
    for (const [material, data] of model.each())
      this.engine.addBatch({ mesh: this.engine.addMesh(data), material, transforms: this.moving, instances, castsShadow }); // prettier-ignore
    return first;
  }
  /** Meshes of a model once, for movers that are added when they are first needed. */
  shapes(model: Model): [MaterialId, MeshId][] {
    return Array.from(model.each(), ([material, data]) => [material, this.engine.addMesh(data)]);
  }
  /** `swap`: material `of` those is drawn in another one. */
  copies(
    shapes: readonly [MaterialId, MeshId][],
    count: number,
    of?: MaterialId,
    swap?: MaterialId,
  ): number {
    const first = this.slots;
    this.slots += count;
    if (this.slots > MOVING) throw new Error("too many moving things");
    const instances = Uint32Array.from({ length: count }, (_, i) => first + i);
    for (const [material, mesh] of shapes) this.engine.addBatch({ mesh, material: material === of ? swap! : material, transforms: this.moving, instances, castsShadow: true }); // prettier-ignore
    return first;
  }
  /** Ahead f and up u, unit; the models look along +x, their right is +z. */
  pose(
    slot: number,
    x: number,
    y: number,
    z: number,
    fx: number,
    fy: number,
    fz: number,
    ux: number,
    uy: number,
    uz: number,
    size = 1,
  ): void {
    // prettier-ignore
    const { matrices: m } = this;
    const o = slot * 16;
    m[o] = fx * size;
    m[o + 1] = fy * size;
    m[o + 2] = fz * size;
    m[o + 3] = 0;
    m[o + 4] = ux * size;
    m[o + 5] = uy * size;
    m[o + 6] = uz * size;
    m[o + 7] = 0;
    m[o + 8] = (fy * uz - fz * uy) * size;
    m[o + 9] = (fz * ux - fx * uz) * size;
    m[o + 10] = (fx * uy - fy * ux) * size;
    m[o + 11] = 0;
    m[o + 12] = x;
    m[o + 13] = y;
    m[o + 14] = z;
    m[o + 15] = 1;
  }
  /** Upright, looking along `yaw` as the rules mean it: x east, z south. */
  stand(slot: number, x: number, y: number, z: number, yaw: number, size = 1, tall = size): void {
    const { matrices: m } = this;
    const o = slot * 16;
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    m[o] = c * size;
    m[o + 1] = 0;
    m[o + 2] = s * size;
    m[o + 3] = 0;
    m[o + 4] = 0;
    m[o + 5] = tall;
    m[o + 6] = 0;
    m[o + 7] = 0;
    m[o + 8] = -s * size;
    m[o + 9] = 0;
    m[o + 10] = c * size;
    m[o + 11] = 0;
    m[o + 12] = x;
    m[o + 13] = y;
    m[o + 14] = z;
    m[o + 15] = 1;
  }
  hide(slot: number): void {
    this.matrices.fill(0, slot * 16, slot * 16 + 16);
  }
  /** Once per frame, after all of it. */
  flush(): void {
    this.moving.write(this.matrices);
  }
}
/** Copies of one shape in many colours; there are always enough: more are made when a colour runs out. */
export class Colours {
  private readonly lists = new Map<number, { slots: number[]; used: number; before: number }>();
  constructor(
    private readonly kit: Kit,
    private readonly shapes: readonly [MaterialId, MeshId][],
    private readonly blank: MaterialId,
    private readonly dye: (colour: number) => MaterialId,
    private readonly step: number,
  ) {}
  take(colour: number): number {
    let list = this.lists.get(colour);
    if (!list) this.lists.set(colour, (list = { slots: [], used: 0, before: 0 }));
    if (list.used === list.slots.length) {
      const first = this.kit.copies(this.shapes, this.step, this.blank, this.dye(colour));
      for (let i = 0; i < this.step; i++) list.slots.push(first + i);
    }
    return list.slots[list.used++]!;
  }
  rest(): void {
    for (const list of this.lists.values()) {
      for (let i = list.used; i < list.before; i++) this.kit.hide(list.slots[i]!);
      list.before = list.used;
      list.used = 0;
    }
  }
}
/** Copies of one shape that are handed out anew each frame; what nobody takes is hidden. */
export class Pool {
  private readonly first: number;
  private used = 0;
  private before = 0;
  constructor(
    private readonly kit: Kit,
    model: Model,
    private readonly count: number,
    castsShadow = true,
  ) {
    this.first = kit.mover(model, count, castsShadow);
  }
  /** The next slot, -1 when all are taken. */
  take(): number {
    return this.used < this.count ? this.first + this.used++ : -1;
  }
  /** After the last `take` of a frame. */
  rest(): void {
    for (let i = this.used; i < this.before; i++) this.kit.hide(this.first + i);
    this.before = this.used;
    this.used = 0;
  }
}
