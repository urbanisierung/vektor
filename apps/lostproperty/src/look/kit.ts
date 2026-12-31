/** What the scenes are made of: surfaces, shapes by material, and what moves. A scene is built when one comes to it and taken away after. */
import {
  type Batch,
  type Engine,
  isLean,
  type Material,
  type MaterialId,
  type MeshData,
  type MeshId,
  type Transforms,
} from "@vektor/engine"; // prettier-ignore
import { Flat, Mesher, type V3 } from "@vektor/shell";
import { indexLayers, loadLayers, type SurfaceSet } from "@vektor/shell/surfaces";
import wgsl from "./paint.wgsl?raw";

/** Metres that one repeat covers. */
const LAYERS = { planks: 2, wood: 1.6, plaster: 3, cloth: 0.8, metal: 1.2, brick: 2, paper: 1.2, snow: 3, stone: 2.2, tile: 2, leaf: 0.8, wall: 1.6, sand: 3, skin: 1.4, rock: 4 } as const; // prettier-ignore
const SETS: SurfaceSet[] = [{ layers: LAYERS, wgsl }];
const INDEX = indexLayers(SETS);
export type Texture = keyof typeof LAYERS;

const linear = (v: number): number => {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
export const rgb = (hex: number, times = 1): [number, number, number] => [linear((hex >> 16) & 255) * times, linear((hex >> 8) & 255) * times, linear(hex & 255) * times]; // prettier-ignore

/** The shape of a thing, one mesher per material. Sizes are whole sizes; y is where it stands. */
export class Model {
  readonly parts = new Map<MaterialId, { flat: Flat; round: Mesher }>();
  /** Copies of other models, turned and set down. */
  readonly copies: [MaterialId, MeshData][] = [];
  add(other: Model, x: number, y: number, z: number, yaw = 0, size = 1, pitch = 0, roll = 0): this {
    const all: [MaterialId, MeshData][] = [...other.copies];
    for (const [material, { flat, round }] of other.parts) {
      if (flat.triangles > 0) all.push([material, flat.build()]);
      if (round.triangles > 0) all.push([material, round.build(40)]);
    }
    const t = unitMat();
    compose(t, 0, x, y, z, yaw, pitch, roll, size);
    for (const [material, mesh] of all) {
      const v = new Float32Array(mesh.vertices);
      for (let i = 0; i < v.length; i += 8) {
        const [a, b, c, p, q, r] = [v[i]!, v[i + 1]!, v[i + 2]!, v[i + 3]!, v[i + 4]!, v[i + 5]!];
        for (let k = 0; k < 3; k++) {
          v[i + k] = t[k]! * a + t[4 + k]! * b + t[8 + k]! * c + t[12 + k]!;
          v[i + 3 + k] = (t[k]! * p + t[4 + k]! * q + t[8 + k]! * r) / size;
        }
      }
      this.copies.push([material, { vertices: v, indices: mesh.indices }]);
    }
    return this;
  } // prettier-ignore
  private part(m: MaterialId): { flat: Flat; round: Mesher } {
    let part = this.parts.get(m);
    if (!part) this.parts.set(m, (part = { flat: new Flat(), round: new Mesher() }));
    return part;
  }
  flat(m: MaterialId): Mesher {
    return this.part(m).flat;
  }
  round(m: MaterialId): Mesher {
    return this.part(m).round;
  }
  /** A box that stands on y. */
  box(m: MaterialId, x: number, y: number, z: number, w: number, h: number, d: number, bevel = 0, yaw = 0): this {
    const half: V3 = [w / 2, h / 2, d / 2];
    const most = Math.min(w, h, d) * 0.45;
    this.part(m).flat.box([x, y + h / 2, z], half, Math.min(bevel, most), yaw);
    return this;
  } // prettier-ignore
  /** Something turned that stands on y: heights and radii from below. */
  turned(m: MaterialId, x: number, y: number, z: number, rings: readonly (readonly [number, number])[], sides = 16): this {
    this.part(m).round.lathe(rings, sides, [x, y, z], "y");
    return this;
  } // prettier-ignore
  post(m: MaterialId, x: number, y: number, z: number, r: number, h: number, top = r, sides = 12): this {
    this.part(m).round.lathe([[0, 0.001], [0, r], [h, top], [h, 0.001]], sides, [x, y, z], "y");
    return this;
  } // prettier-ignore
  /** A wheel or a plate that faces us. */
  disc(m: MaterialId, x: number, y: number, z: number, r: number, thick = 0.04, sides = 24, inner = 0): this {
    const p = this.part(m).round;
    const row = (radius: number, d: number): V3[] => Array.from({ length: sides + 1 }, (_, i): V3 => {
      const a = (i / sides) * Math.PI * 2;
      return [x + Math.cos(a) * radius, y + Math.sin(a) * radius, z + d];
    });
    p.grid([row(r, -thick / 2), row(r, thick / 2), row(inner, thick / 2), ...(inner > 0 ? [row(inner, -thick / 2)] : [])]);
    return this;
  } // prettier-ignore
  ball(m: MaterialId, x: number, y: number, z: number, r: number, scale: V3 = [1, 1, 1], sides = 12): this {
    const rows: V3[][] = [];
    const up = Math.max(4, Math.round(sides * 0.6));
    for (let i = 0; i <= up; i++) {
      const t = (i / up) * Math.PI;
      rows.push(Array.from({ length: sides }, (_, k): V3 => {
        const a = (k / sides) * Math.PI * 2;
        return [x + Math.sin(a) * Math.sin(t) * r * scale[0], y - Math.cos(t) * r * scale[1], z + Math.cos(a) * Math.sin(t) * r * scale[2]];
      }));
    }
    this.part(m).round.grid(rows, true);
    return this;
  } // prettier-ignore
  pipe(m: MaterialId, path: readonly V3[], r: number, sides = 7): this {
    this.part(m).round.pipe(path, r, sides);
    return this;
  }
  /** A flat cut-out that faces us (or along `yaw`), `d` thick. */
  cut(m: MaterialId, x: number, y: number, z: number, outline: readonly (readonly [number, number])[], d = 0.04, yaw = 0): this {
    this.part(m).flat.prism(outline, [x, y, z], [Math.cos(yaw), 0, -Math.sin(yaw)], [0, 1, 0], d / 2);
    return this;
  } // prettier-ignore
  /** A square plate with a round hole, for windows and doors that are round in a wall that is not. */
  hole(m: MaterialId, x: number, y: number, z: number, half: number, r: number, d: number): this {
    for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const) {
      const arc = Array.from({ length: 9 }, (_, i) => [a * Math.cos((i / 8) * 1.5708) * r, b * Math.sin((i / 8) * 1.5708) * r] as const); // prettier-ignore
      for (let i = 0; i < 8; i++) {
        const quad = [arc[i]!, [a * half, b * (i < 4 ? Math.tan((i / 8) * 1.5708) : 1) * half], [a * (i < 4 ? 1 : Math.tan(1.5708 - ((i + 1) / 8) * 1.5708)) * half, b * (i < 4 ? Math.tan(((i + 1) / 8) * 1.5708) : 1) * half], arc[i + 1]!] as [number, number][]; // prettier-ignore
        if (i >= 4) quad[1] = [a * Math.tan(1.5708 - (i / 8) * 1.5708) * half, b * half];
        this.cut(m, x, y, z, a * b > 0 ? quad : quad.toReversed(), d);
      }
    }
    return this;
  } // prettier-ignore
  ring(
    m: MaterialId,
    x: number,
    y: number,
    z: number,
    r: number,
    wire: number,
    sides = 24,
    lie = false,
  ): this {
    const path = Array.from({ length: sides + 1 }, (_, i): V3 => {
      const a = (i / sides) * Math.PI * 2;
      return lie ? [x + Math.cos(a) * r, y, z + Math.sin(a) * r] : [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; // prettier-ignore
    });
    return this.pipe(m, path, wire, 6);
  }
  /** Cloth or paper between rows of points, seen from both sides. */
  sheet(m: MaterialId, rows: readonly (readonly V3[])[]): this {
    const { round } = this.part(m);
    round.grid(rows);
    round.grid(rows.map((r) => r.toReversed()));
    return this;
  }
}

const MOVING = 900;
const UNIT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
export type Mat = Float32Array<ArrayBuffer>;
export const unitMat = (): Mat => new Float32Array(UNIT);
/** out = a b, for matrices without a last row. */
export function multiply(out: Mat, a: Mat, b: Mat): void {
  for (let c = 0; c < 4; c++) {
    const [x, y, z] = [b[c * 4]!, b[c * 4 + 1]!, b[c * 4 + 2]!];
    const w = c === 3 ? 1 : 0;
    for (let r = 0; r < 3; r++) out[c * 4 + r] = a[r]! * x + a[4 + r]! * y + a[8 + r]! * z + a[12 + r]! * w; // prettier-ignore
    out[c * 4 + 3] = w;
  }
}
/** A place turned by yaw, tipped by pitch and roll, and its size. z is ahead; pitch tips the top ahead, roll tips it to the left. */
// prettier-ignore
export function compose(m: Float32Array, o: number, x: number, y: number, z: number, yaw = 0, pitch = 0, roll = 0, sx = 1, sy = sx, sz = sx): void {
  const [cy, sny] = [Math.cos(yaw), Math.sin(yaw)];
  const [cp, sp] = [Math.cos(pitch), Math.sin(pitch)];
  const [cr, sr] = [Math.cos(roll), Math.sin(roll)];
  m[o] = (cy * cr + sny * sp * sr) * sx;
  m[o + 1] = cp * sr * sx;
  m[o + 2] = (-sny * cr + cy * sp * sr) * sx;
  m[o + 3] = 0;
  m[o + 4] = (-cy * sr + sny * sp * cr) * sy;
  m[o + 5] = cp * cr * sy;
  m[o + 6] = (sny * sr + cy * sp * cr) * sy;
  m[o + 7] = 0;
  m[o + 8] = sny * cp * sz;
  m[o + 9] = -sp * sz;
  m[o + 10] = cy * cp * sz;
  m[o + 11] = 0;
  m[o + 12] = x;
  m[o + 13] = y;
  m[o + 14] = z;
  m[o + 15] = 1;
}
export type Draw = (c: OffscreenCanvasRenderingContext2D, w: number, h: number) => void;

export class Kit {
  private readonly land: Transforms;
  private readonly moving: Transforms;
  private readonly world = new Float32Array(MOVING * 16);
  private slots = 0;
  private batches: Batch[] = [];
  private meshes: MeshId[] = [];
  /** What shows a picture cannot be taken away, so it stays, hidden, until one comes back. By scene and in the order of building. */
  private readonly painting = new Map<string, MaterialId>();
  private readonly shown = new Map<string, { batch: Batch; slot: number }>();
  private readonly drawn = new globalThis.Set<MaterialId>();
  private scene = "";
  private paints = 0;
  private boards = 0;
  private readonly known = new Map<string, MaterialId>();
  /** Paints the surfaces; the first picture has to wait for it. */
  readonly ready: Promise<unknown>;
  readonly lean: boolean;

  constructor(
    readonly engine: Engine,
    texels?: number,
  ) {
    this.land = engine.createTransforms(1);
    this.land.write(unitMat());
    this.moving = engine.createTransforms(MOVING);
    this.lean = isLean(engine.context.quality.tier);
    this.ready = loadLayers(engine, SETS, texels ?? (this.lean ? 256 : 512));
  }
  /** Takes the scene away. Materials stay: the next one has some of them, too. */
  clear(scene: string): void {
    for (const { batch } of this.shown.values()) batch.visible = false;
    this.scene = scene;
    this.paints = 0;
    this.boards = 0;
    for (const b of this.batches) this.engine.removeBatch(b);
    for (const m of this.meshes) this.engine.removeMesh(m);
    this.batches = [];
    this.meshes = [];
    this.world.fill(0);
    this.slots = 0;
  }
  material(material: Material): MaterialId {
    const key = JSON.stringify(material);
    let id = this.known.get(key);
    if (id === undefined) this.known.set(key, (id = this.engine.addMaterial(material)));
    return id;
  }
  of(texture: Texture, colour: number, more: Partial<Material> = {}): MaterialId {
    return this.material({ baseColor: rgb(colour), roughness: 1, layer: INDEX[texture]!, tiling: 1 / LAYERS[texture], ...more }); // prettier-ignore
  }
  plain(colour: number, roughness = 0.6, more: Partial<Material> = {}): MaterialId {
    return this.material({ baseColor: rgb(colour), roughness, ...more });
  }
  brass(colour = 0xd9a648, roughness = 0.34): MaterialId {
    return this.material({ baseColor: rgb(colour), roughness, metallic: 0.85 });
  }
  glow(colour: number, times: number): MaterialId {
    return this.material({ baseColor: rgb(colour, 0.5), roughness: 0.5, emissive: rgb(colour, times) }); // prettier-ignore
  }
  glass(colour = 0xcfe6ee, opacity = 0.3): MaterialId {
    return this.material({ baseColor: rgb(colour), roughness: 0.08, opacity });
  }
  /** A material that shows what `draw` paints. `glow`: as if a lamp was behind it. */
  painted(w: number, h: number, draw: Draw, glow = 0, roughness = 0.7): MaterialId {
    const key = `${this.scene}.${this.paints++}`;
    const old = this.painting.get(key);
    if (old !== undefined) return old;
    const canvas = new OffscreenCanvas(w, h);
    const c = canvas.getContext("2d", { willReadFrequently: true })!;
    draw(c, w, h);
    const picture = this.engine.createPicture(w, h);
    picture.update(canvas);
    const id = this.engine.addMaterial({ baseColor: glow > 0 ? [0.02, 0.02, 0.02] : [0.6, 0.6, 0.6], roughness, picture, ...(glow > 0 && { emissive: [glow, glow, glow] }) }); // prettier-ignore
    this.painting.set(key, id);
    this.drawn.add(id);
    return id;
  }
  /** A picture on a board: x, y, z of its middle, its size, turned by yaw, tipped back. */
  // prettier-ignore
  board(material: MaterialId, x: number, y: number, z: number, w: number, h: number, yaw = 0, tip = 0, round = false): void {
    const [cy, sy, ct, st] = [Math.cos(yaw), Math.sin(yaw), Math.cos(tip), Math.sin(tip)];
    const n: V3 = [sy * ct, st, cy * ct];
    const p = (u: number, v: number): number[] => {
      const [a, b] = [(u - 0.5) * w, (0.5 - v) * h];
      return [x + a * cy - b * st * sy, y + b * ct, z - a * sy - b * st * cy, ...n, u, v];
    };
    const points = round
      ? Array.from({ length: 40 }, (_, i) => p(0.5 - Math.cos((i / 40) * 6.2832) * 0.5, 0.5 + Math.sin((i / 40) * 6.2832) * 0.5))
      : [p(0, 1), p(1, 1), p(1, 0), p(0, 0)];
    const indices: number[] = [];
    for (let i = 2; i < points.length; i++) indices.push(0, i - 1, i);
    this.batch(new Float32Array(points.flat()), new Uint32Array(indices), material, this.land, 0, false);
  }
  // prettier-ignore
  private batch(vertices: Float32Array<ArrayBuffer>, indices: Uint32Array<ArrayBuffer>, material: MaterialId, transforms: Transforms, slot: number, castsShadow: boolean): void {
    if (this.drawn.has(material)) {
      const key = `${this.scene}.${this.boards++}`;
      const old = this.shown.get(key);
      if (old) {
        if (old.slot !== slot) throw new Error("a scene has to be built the same way every time");
        old.batch.visible = true;
        return;
      }
      const batch = this.engine.addBatch({ mesh: this.engine.addMesh({ vertices, indices }), material, transforms, instances: new Uint32Array([slot]), castsShadow: false });
      this.shown.set(key, { batch, slot });
      return;
    }
    const mesh = this.engine.addMesh({ vertices, indices });
    this.meshes.push(mesh);
    this.batches.push(this.engine.addBatch({ mesh, material, transforms, instances: new Uint32Array([slot]), castsShadow }));
  }
  private put1(model: Model, transforms: Transforms, slot: number, castsShadow: boolean): void {
    // Copies of one material become one mesh.
    const copies = new Map<MaterialId, MeshData[]>();
    for (const [material, mesh] of model.copies) {
      const list = copies.get(material);
      if (list) list.push(mesh);
      else copies.set(material, [mesh]);
    }
    for (const [material, list] of copies) {
      const vertices = new Float32Array(list.reduce((n, m) => n + m.vertices.length, 0));
      const indices = new Uint32Array(list.reduce((n, m) => n + m.indices.length, 0));
      let [v, i] = [0, 0];
      for (const m of list) {
        vertices.set(m.vertices, v);
        for (let k = 0; k < m.indices.length; k++) indices[i + k] = m.indices[k]! + v / 8;
        v += m.vertices.length;
        i += m.indices.length;
      }
      this.batch(vertices, indices, material, transforms, slot, castsShadow);
    }
    for (const [material, { flat, round }] of model.parts) {
      for (const m of [flat, round]) {
        if (m.triangles === 0) continue;
        const { vertices, indices } = m === round ? m.build(40) : m.build();
        this.batch(vertices as Float32Array<ArrayBuffer>, indices as Uint32Array<ArrayBuffer>, material, transforms, slot, castsShadow); // prettier-ignore
      }
    }
  }
  /** Something that stays where it is. */
  place(model: Model, castsShadow = true): void {
    this.put1(model, this.land, 0, castsShadow);
  }
  /** Something that moves. */
  mover(model: Model, castsShadow = true): number {
    const slot = this.slots++;
    if (slot >= MOVING) throw new Error("too many moving things");
    this.put1(model, this.moving, slot, castsShadow);
    return slot;
  }
  // prettier-ignore
  put(slot: number, x: number, y: number, z: number, yaw = 0, pitch = 0, roll = 0, sx = 1, sy = sx, sz = sx): void {
    compose(this.world, slot * 16, x, y, z, yaw, pitch, roll, sx, sy, sz);
  }
  set(slot: number, m: Mat): void {
    this.world.set(m, slot * 16);
  }
  hide(slot: number): void {
    this.world.fill(0, slot * 16, slot * 16 + 16);
  }
  /** Once per frame, after all `put`. */
  flush(): void {
    this.moving.write(this.world);
  }
}
