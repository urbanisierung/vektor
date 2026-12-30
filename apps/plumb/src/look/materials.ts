/** Every stuff of the game. */
import { type Engine, isLean, type Material, type MaterialId } from "@vektor/engine";
import { GROUND, PLANTS } from "@vektor/plants";
import { indexLayers, loadLayers, type SurfaceSet } from "@vektor/shell/surfaces";
import wgsl from "./paint.wgsl?raw";

/** Units that one repeat covers. */
const HOUSE: SurfaceSet = {
  layers: { clay: 1.6, board: 2.2, metal: 2, cloth: 1, brass: 2.4, earth: 3.2 },
  wgsl,
};
const USED = ["turf", "limestone", "trodden", "twigs", "brush", "beechbark"] as const;
export type Texture =
  | "clay"
  | "board"
  | "metal"
  | "cloth"
  | "brass"
  | "earth"
  | (typeof USED)[number];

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
  of(texture: Texture, colour: number, more?: Partial<Material>): MaterialId;
  /** Without a texture. */
  plain(material: Material): MaterialId;
  /** Shines by itself. */
  glow(r: number, g: number, b: number): MaterialId;
  /** Index for `Material.layer`. */
  layer(texture: Texture): number;
  /** Paints the textures; the first picture has to wait for it. */
  readonly ready: Promise<unknown>;
}

export function createStuffs(engine: Engine, texels?: number): Stuffs {
  const wanted = new Set<string>(USED);
  const sets = [
    HOUSE,
    ...[GROUND, PLANTS].map((set): SurfaceSet => ({
      ...set,
      layers: Object.fromEntries(Object.entries(set.layers).filter(([name]) => wanted.has(name))),
    })),
  ];
  const index = indexLayers(sets);
  const size = Object.assign({}, ...sets.map((s) => s.layers)) as Record<string, number>;
  const known = new Map<string, MaterialId>();
  const plain = (material: Material): MaterialId => {
    const key = JSON.stringify(material);
    let id = known.get(key);
    if (id === undefined) known.set(key, (id = engine.addMaterial(material)));
    return id;
  };
  const layer = (texture: Texture): number => {
    const at = index[texture];
    if (at === undefined) throw new Error(`no surface ${texture}`);
    return at;
  };
  return {
    plain,
    layer,
    glow: (r, g, b) => plain({ baseColor: [0, 0, 0], roughness: 1, emissive: [r, g, b] }),
    of: (texture, colour, more) =>
      plain({
        baseColor: rgb(colour),
        roughness: 1,
        layer: layer(texture),
        tiling: 1 / size[texture]!,
        ...more,
      }),
    ready: loadLayers(engine, sets, texels ?? (isLean(engine.context.quality.tier) ? 256 : 1024)),
  };
}
