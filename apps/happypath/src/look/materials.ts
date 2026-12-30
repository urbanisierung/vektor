/** Every stuff of the worlds. */
import { type Engine, isLean, type Material, type MaterialId } from "@vektor/engine";
import { GROUND, PLANTS } from "@vektor/plants";
import { indexLayers, loadLayers, type SurfaceSet } from "@vektor/shell/surfaces";
import wgsl from "./paint.wgsl?raw";

/** Metres that one repeat covers. */
const OWN: SurfaceSet = {
  layers: {
    slab: 3.2,
    ashlar: 2.4,
    plank: 1.4,
    metal: 1.2,
    cloth: 0.6,
    lacquer: 1.2,
    tiles: 1.8,
    fur: 1,
  },
  wgsl,
};
const WANTED = ["turf", "limestone", "beach", "trodden", "leaves"];
const pick = (set: SurfaceSet, names: readonly string[]): SurfaceSet => ({
  ...set,
  layers: Object.fromEntries(names.map((name) => [name, set.layers[name]!])),
});
const SETS = [OWN, pick(GROUND, WANTED), pick(PLANTS, ["twigs", "brush", "beechbark", "pinebark"])];
const INDEX = indexLayers(SETS);
const SIZE = Object.assign({}, ...SETS.map((s) => s.layers)) as Record<string, number>;

/** sRGB as one writes it, linear as the engine wants it. */
const toLinear = (v: number): number => {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
export const rgb = (hex: number): [number, number, number] => [
  toLinear((hex >> 16) & 255),
  toLinear((hex >> 8) & 255),
  toLinear(hex & 255),
];

export interface Stuffs {
  /** A material with a texture laid on by itself; the same one for the same values. */
  of(texture: string, colour: number, more?: Partial<Material>): MaterialId;
  /** Without a texture. */
  plain(material: Material): MaterialId;
  /** Shines by itself. */
  glow(r: number, g: number, b: number): MaterialId;
  /** Index for `Material.layer`. */
  layer(texture: string): number;
  readonly brass: MaterialId;
  /** Paints the textures; the first picture has to wait for it. */
  readonly ready: Promise<unknown>;
}

const layer = (texture: string): number => {
  const at = INDEX[texture];
  if (at === undefined) throw new Error(`no texture ${texture}`);
  return at;
};

export function createStuffs(engine: Engine, texels?: number): Stuffs {
  const known = new Map<string, MaterialId>();
  const plain = (material: Material): MaterialId => {
    const key = JSON.stringify(material);
    let id = known.get(key);
    if (id === undefined) known.set(key, (id = engine.addMaterial(material)));
    return id;
  };
  const of: Stuffs["of"] = (texture, colour, more) =>
    plain({
      baseColor: rgb(colour),
      roughness: 1,
      layer: layer(texture),
      tiling: 1 / SIZE[texture]!,
      ...more,
    });
  return {
    plain,
    layer,
    of,
    glow: (r, g, b) => plain({ baseColor: [0, 0, 0], roughness: 1, emissive: [r, g, b] }),
    brass: of("metal", 0xe2b35e, { metallic: 0.95 }),
    ready: loadLayers(engine, SETS, texels ?? (isLean(engine.context.quality.tier) ? 256 : 1024)),
  };
}
