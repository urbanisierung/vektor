/** What a place is made of and with. */
import type { Batch, Engine, MaterialId, MeshData, Picture, Rgb, Transforms } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Work } from "../art/catalogue";
import { pictureMaterial, sheet, type Stop } from "../art/hang";
import { fetchScan, unpack } from "../art/scans";
import { SHEETS } from "../art/sizes";
import type { Stream } from "../art/stream";
import type { Block } from "../build/things";
import type { Kit } from "../look/kit";
import type { TextureSet } from "../look/textures";
import { local } from "../plan";
import type { Air } from "../play/sound";
import type { Spot } from "./lift";

export interface Built {
  readonly stops: readonly Stop[];
  /** What one stands on and bumps into, without the lift. */
  readonly solids: readonly Block[];
  readonly lift: Spot;
  readonly air: Air;
  /** See `WalkSim.loop`. */
  readonly loop?: number;
  /** Takes the finished camera from the level world of the walk into the one that is drawn. */
  bend?(camera: Engine["camera"], stop: Stop | null, near: number): void;
  /** Once per frame, with the visitor's feet. Does not allocate. */
  update(dt: number, x: number, z: number): void;
}

export interface Place {
  build(tools: Tools): Promise<Built>;
}

export interface Standing {
  at: V3;
  yaw?: number;
  /** 1 is life-size. */
  size?: number;
  roughness?: number;
  metallic?: number;
  /** Colour that the scan's own is multiplied by. */
  tint?: Rgb;
  /** Above 0 it shines with its own colours. */
  glow?: number;
  /** Turns it before it is placed: x, y, z and their images as rows. */
  turn?: Turn;
}
const WHITE: Rgb = [1, 1, 1];
export type Skin = Pick<Standing, "roughness" | "metallic" | "tint" | "glow">;
export type Turn = readonly [V3, V3, V3];

/** Turns a mesh in place, about the origin. */
export function turned(mesh: MeshData, [a, b, c]: Turn): MeshData {
  const { vertices: v } = mesh;
  for (let i = 0; i < v.length; i += 8)
    for (const o of [i, i + 3]) {
      const [x, y, z] = [v[o]!, v[o + 1]!, v[o + 2]!];
      v[o] = a[0] * x + a[1] * y + a[2] * z;
      v[o + 1] = b[0] * x + b[1] * y + b[2] * z;
      v[o + 2] = c[0] * x + c[1] * y + c[2] * z;
    }
  return mesh;
}
/** About x by `p`, then about z by `r`. */
export function tilt(p: number, r = 0): Turn {
  const [cp, sp, cr, sr] = [Math.cos(p), Math.sin(p), Math.cos(r), Math.sin(r)];
  return [
    [cr, -sr * cp, sr * sp],
    [sr, cr * cp, -cr * sp],
    [0, sp, cp],
  ];
}
export function moved(mesh: MeshData, [x, y, z]: V3, yaw = 0): MeshData {
  const { vertices: v } = mesh;
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  for (let i = 0; i < v.length; i += 8) {
    const [px, pz, nx, nz] = [v[i]!, v[i + 2]!, v[i + 3]!, v[i + 5]!];
    v[i] = x + c * px + s * pz;
    v[i + 1]! += y;
    v[i + 2] = z + c * pz - s * px;
    v[i + 3] = c * nx + s * nz;
    v[i + 5] = c * nz - s * nx;
  }
  return mesh;
}

export interface Tools {
  readonly kit: Kit;
  readonly stream: Stream;
  /** The shape of a scan, standing on the origin. */
  shape(id: string, size?: number): Promise<MeshData>;
  /** Its surface. */
  skin(id: string, look?: Skin): Promise<MaterialId>;
  /** A small picture for many copies, `side` pixels at its longest. */
  thumb(id: string, side: number): Promise<Picture>;
  /** Puts a scan somewhere. */
  stand(id: string, how: Standing): Promise<void>;
  /** A picture without a frame, `width` metres wide. Resolves when its small version is there. */
  hang(id: string, at: V3, yaw: number, width: number, look?: PictureLook): Promise<Stop["half"]>;
}
export interface PictureLook {
  /** Above 0 it glows by itself: a lantern, a screen. */
  glow?: number;
  relief?: number;
  roughness?: number;
  paper?: boolean;
  /** The same picture once more, this many metres behind it, facing the other way. */
  back?: number;
}
export const heightOf = (id: string, width: number): number => {
  const [w, h] = SHEETS[id]!.size;
  return (width * h) / w;
};

const once = <T>(map: Map<string, Promise<T>>, id: string, get: () => Promise<T>): Promise<T> => {
  let known = map.get(id);
  if (!known) map.set(id, (known = get()));
  return known;
};

export function createTools(
  kit: Kit,
  stream: Stream,
  textures: TextureSet,
  scans: readonly string[],
  plain: boolean,
): Tools {
  const { engine } = kit;
  const files = new Map<string, Promise<Uint8Array>>();
  const loads = new Map<string, Promise<void>>();
  const tools: Tools = {
    kit,
    stream,
    shape: async (id, size = 1) =>
      unpack(await once(files, id, () => fetchScan(id)), [0, 0, 0], 0, size),
    async skin(id, { roughness = 0.6, metallic = 0, tint = WHITE, glow = 0 } = {}) {
      const index = scans.indexOf(id);
      if (index < 0) throw new Error(`${id} is not in the recipe`);
      if (plain)
        return kit.shared({
          baseColor: [tint[0] * 0.5, tint[1] * 0.48, tint[2] * 0.44],
          roughness,
          metallic,
        });
      await once(loads, id, () => textures.load(index, id, roughness));
      return kit.shared({
        baseColor: tint,
        roughness: 1,
        metallic,
        layer: kit.surfaces.length + index,
        ...(glow && { emissive: [glow, glow, glow] as Rgb, lit: true }),
      });
    },
    async thumb(id, side) {
      const response = await fetch(`./art/${id}.avif`);
      const image = await createImageBitmap(await response.blob());
      const k = side / Math.max(image.width, image.height);
      const canvas = new OffscreenCanvas(Math.round(image.width * k), Math.round(image.height * k));
      canvas
        .getContext("2d", { willReadFrequently: true })!
        .drawImage(image, 0, 0, canvas.width, canvas.height);
      image.close();
      const picture = engine.createPicture(canvas.width, canvas.height);
      picture.update(canvas);
      canvas.width = 0;
      return picture;
    },
    async stand(id, { at, yaw = 0, size, turn, ...look }) {
      const [mesh, material] = await Promise.all([tools.shape(id, size), tools.skin(id, look)]);
      if (turn) turned(mesh, turn);
      kit.raw(moved(mesh, at, yaw), material, -1);
    },
    async hang(
      id,
      at,
      yaw,
      width,
      { glow = 0, relief = 0.3, roughness = 0.6, paper = true, back = 0 } = {},
    ) {
      const { grid, mean } = SHEETS[id]!;
      const height = heightOf(id, width);
      const [tw, th] = [width / grid[0], height / grid[1]];
      const materials: MaterialId[] = [];
      for (let row = 0; row < grid[1]; row++)
        for (let col = 0; col < grid[0]; col++) {
          const material = glow
            ? engine.addMaterial({
                baseColor: [0.05, 0.045, 0.04],
                roughness,
                emissive: [glow, glow, glow],
                picture: kit.blank,
              })
            : pictureMaterial(kit, mean, { relief, roughness, paper });
          const middle = local(
            at,
            yaw,
            (col + 0.5) * tw - width / 2,
            height / 2 - (row + 0.5) * th,
            0,
          );
          kit.raw(sheet(middle, yaw, tw, th), material, -1, false);
          if (back)
            kit.raw(
              sheet(local(middle, yaw, 0, 0, -back), yaw + Math.PI, tw, th),
              material,
              -1,
              false,
            );
          materials.push(material);
        }
      await stream.hang(id, materials, at, 0);
      return [width / 2, height / 2];
    },
  };
  return tools;
}

/** A work that hangs, for the closer look. */
export const wallStop = (work: Work, at: V3, yaw: number, half: Stop["half"]): Stop => ({
  work,
  room: 0,
  at,
  yaw,
  half,
});
/** What `Tools.hang` has hung at the same place. */
export const hungStop = (work: Work, at: V3, yaw: number, half: Stop["half"]): Stop => ({
  ...wallStop(work, at, yaw, half),
  front: 0,
});
/** One that stands: `at` is its middle. */
export const roundStop = (work: Work, at: V3, wide: number, tall: number, yaw = 0): Stop => ({
  work,
  room: 0,
  at,
  yaw,
  half: [wide / 2, tall / 2],
  round: true,
});

/** Many of one mesh that may move: change `data` and call `write`. */
export interface Swarm {
  readonly count: number;
  /** A column-major matrix each. */
  readonly data: Float32Array<ArrayBuffer>;
  readonly batch: Batch;
  write(): void;
}
export function createSwarm(
  { engine }: Kit,
  mesh: MeshData,
  material: MaterialId,
  count: number,
  castsShadow = false,
): Swarm {
  const transforms: Transforms = engine.createTransforms(count);
  const data = new Float32Array(count * 16);
  for (let i = 0; i < count; i++) data[i * 16 + 15] = 1;
  const batch = engine.addBatch({
    mesh: engine.addMesh(mesh),
    material,
    transforms,
    instances: Uint32Array.from({ length: count }, (_, i) => i),
    castsShadow,
  });
  return { count, data, batch, write: () => transforms.write(data) };
}
/** Writes instance `i`: turned by `yaw`, then tilted sideways by `roll`, scaled along its axes. Does not allocate. */
export function pose(
  data: Float32Array,
  i: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  sx: number,
  sy = sx,
  sz = sx,
  roll = 0,
): void {
  const o = i * 16;
  const [c, s, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(roll), Math.sin(roll)];
  data[o] = c * cr * sx;
  data[o + 1] = sr * sx;
  data[o + 2] = -s * cr * sx;
  data[o + 4] = -c * sr * sy;
  data[o + 5] = cr * sy;
  data[o + 6] = s * sr * sy;
  data[o + 8] = s * sz;
  data[o + 9] = 0;
  data[o + 10] = c * sz;
  data[o + 12] = x;
  data[o + 13] = y;
  data[o + 14] = z;
}

const hash = (x: number, y: number, z: number): number => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
};
const f = (t: number): number => t * t * (3 - 2 * t);
/** Smooth noise, -1..1, about one bump per unit. */
export function noise(x: number, y: number, z = 0): number {
  const [xi, yi, zi] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [u, v, w] = [f(x - xi), f(y - yi), f(z - zi)];
  let sum = 0;
  for (let i = 0; i < 8; i++) {
    const [a, b, c] = [i & 1, (i >> 1) & 1, i >> 2];
    sum += hash(xi + a, yi + b, zi + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w);
  }
  return sum * 2 - 1;
}
export function fbm(x: number, y: number, z = 0, octaves = 4): number {
  let sum = 0;
  for (let i = 0, k = 1, a = 0.55; i < octaves; i++, k *= 2.03, a *= 0.5)
    sum += a * noise(x * k + i * 17.3, y * k - i * 9.1, z * k + i * 4.7);
  return sum;
}
