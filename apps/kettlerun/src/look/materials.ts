/** Every stuff of the game. A level loads only the textures that it names. */
import { type Engine, isLean, type Material, type MaterialId } from "@vektor/engine";
import { GROUND, PLANTS } from "@vektor/plants";
import { indexLayers, loadLayers, type SurfaceSet } from "@vektor/shell/surfaces";
import type { Level } from "../core/level";
import wgsl from "./paint.wgsl?raw";
import { surfaces as glass } from "../scene/glass/surfaces";
import { surfaces as clock } from "../scene/clock/surfaces";
import { surfaces as harbour } from "../scene/harbour/surfaces";
import { surfaces as frost } from "../scene/frost/surfaces";
import { surfaces as train } from "../scene/train/surfaces";

/** Units that one repeat covers. */
const HOUSE: SurfaceSet = {
  layers: { enamel: 2, clay: 2.4, brick: 5.6, board: 3.6, metal: 3, cloth: 1.6, flags: 9 },
  wgsl,
};
export type Texture =
  | "enamel"
  | "clay"
  | "brick"
  | "board"
  | "metal"
  | "cloth"
  | "flags"
  | "turf"
  | "leaves"
  | "limestone"
  | "trodden"
  | "gravel"
  | "twigs"
  | "brush"
  | "beechbark"
  /** Of one level alone, from its `surfaces.ts`. */
  | `own_${string}`;

const OWN: Partial<Record<Level["id"], SurfaceSet | null>> = {
  glass,
  clock,
  harbour,
  frost,
  train,
};

const ALWAYS: readonly Texture[] = ["enamel", "clay", "board", "metal", "brick"];
const USED: Readonly<Record<Level["id"], readonly Texture[]>> = {
  garden: [...ALWAYS, "turf", "leaves", "limestone", "trodden", "twigs", "brush", "beechbark"],
  cellar: [...ALWAYS, "flags", "cloth", "limestone", "gravel"],
  glass: [...ALWAYS, "flags", "leaves", "limestone", "trodden", "twigs", "brush", "turf"],
  clock: [...ALWAYS, "limestone", "cloth"],
  harbour: [...ALWAYS, "flags", "cloth", "limestone"],
  frost: [...ALWAYS, "cloth", "limestone", "beechbark"],
  train: [...ALWAYS, "cloth", "gravel"],
  roof: [...ALWAYS, "cloth", "limestone", "turf"],
};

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

export function createStuffs(engine: Engine, level: Level["id"], texels?: number): Stuffs {
  const wanted = new Set<string>(USED[level]);
  const sets = [HOUSE, GROUND, PLANTS]
    .map((set): SurfaceSet => ({
      ...set,
      layers: Object.fromEntries(Object.entries(set.layers).filter(([name]) => wanted.has(name))),
    }))
    .concat(OWN[level] ?? [])
    .filter((set) => Object.keys(set.layers).length > 0);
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
    if (at === undefined) throw new Error(`${level} does not load ${texture}`);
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
