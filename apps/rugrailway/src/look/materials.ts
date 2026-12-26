/** Every stuff of the room. Textures are painted by paint.wgsl. */
import type { Engine, Material, MaterialId } from "@vektor/engine";
import { indexLayers, type SurfaceSet } from "@vektor/shell/surfaces";
import wgsl from "./paint.wgsl?raw";
import { drawRug } from "./rug";

/** Units that one repeat covers. The rug's picture lies on it once. */
const LAYERS = {
  floor: 12,
  beech: 2.4,
  enamel: 3,
  wool: 1.1,
  linen: 1.6,
  wall: 8,
  plaster: 6,
  pages: 2,
  rug: 21,
} as const;
export type Stuff = keyof typeof LAYERS;
export const SURFACES: readonly SurfaceSet[] = [{ layers: LAYERS, wgsl, drawn: { rug: drawRug } }];
const INDEX = indexLayers(SURFACES);
export const repeatOf = (stuff: Stuff): number => LAYERS[stuff];

type Colour = readonly [number, number, number];
/** sRGB as one writes it, linear as the engine wants it. */
const toLinear = (v: number): number => {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
export const rgb = (hex: number): Colour => {
  const c = toLinear;
  return [c((hex >> 16) & 255), c((hex >> 8) & 255), c(hex & 255)];
};

export function createMaterials(engine: Engine) {
  const plain = (material: Material): MaterialId => engine.addMaterial(material);
  const of = (stuff: Stuff, colour: number, more: Partial<Material> = {}): MaterialId =>
    plain({
      baseColor: rgb(colour),
      roughness: 1,
      layer: INDEX[stuff]!,
      tiling: 1 / LAYERS[stuff],
      ...more,
    });
  /** The same at the mesh's own coordinates. */
  const laid = (stuff: Stuff, colour: number, more: Partial<Material> = {}): MaterialId =>
    of(stuff, colour, { tiling: 0, ...more });
  const paint = (colour: number): MaterialId => of("enamel", colour, { clearcoat: 0.25 });
  return {
    floor: of("floor", 0xc79a68),
    rug: laid("rug", 0xffffff),
    pile: laid("rug", 0xffffff, { translucency: 0.25 }),
    wall: of("wall", 0xd3dcd0),
    plaster: of("plaster", 0xf3eee4),
    trim: of("enamel", 0xf1ebdf),
    beech: of("beech", 0xe3b98a),
    birch: of("beech", 0xf0d8b4),
    walnut: of("beech", 0x8a5c3c),
    track: laid("beech", 0xe6bb88),
    red: paint(0xc8432f),
    blue: paint(0x33668f),
    yellow: paint(0xe9ae3a),
    green: paint(0x5e8b5a),
    cream: paint(0xf3e6cb),
    black: paint(0x2a2c30),
    linen: of("linen", 0xefe6d6),
    curtain: of("linen", 0xe7c9a0, { translucency: 0.55 }),
    sheet: of("linen", 0xf4f1ea),
    quiltA: of("linen", 0x6f93a4),
    quiltB: of("linen", 0xd99a5b),
    quiltC: of("linen", 0xe9dcc0),
    quiltD: of("linen", 0x9c4f43),
    bearWool: of("wool", 0xa8703f),
    bearPale: of("wool", 0xe4c79c),
    sockRed: of("wool", 0xc6493a),
    sockCream: of("wool", 0xf0e2c6),
    owlWool: of("wool", 0x7b6a8c),
    owlPale: of("wool", 0xe9d9c2),
    snailWool: of("wool", 0xd8b36a),
    shellWool: of("wool", 0x5f8f8a),
    paper: plain({ baseColor: rgb(0xf5efe2), roughness: 0.8, translucency: 0.3 }),
    paperBlue: plain({ baseColor: rgb(0x5f8fb5), roughness: 0.75, translucency: 0.3 }),
    paperRed: plain({ baseColor: rgb(0xd9604a), roughness: 0.75, translucency: 0.3 }),
    pages: of("pages", 0xf4ead4),
    brass: plain({ baseColor: [0.86, 0.62, 0.28], roughness: 0.28, metallic: 1 }),
    tin: plain({ baseColor: rgb(0x4f9a4c), roughness: 0.3, metallic: 0.45, clearcoat: 0.8 }),
    tinPale: plain({ baseColor: rgb(0xe8e2a8), roughness: 0.3, metallic: 0.3, clearcoat: 0.8 }),
    steel: plain({ baseColor: [0.62, 0.62, 0.62], roughness: 0.3, metallic: 1 }),
    eye: plain({ baseColor: [0.008, 0.008, 0.01], roughness: 0.08, clearcoat: 1 }),
    white: plain({ baseColor: [0.8, 0.8, 0.78], roughness: 0.4 }),
    honey: plain({
      baseColor: rgb(0xe59a1c),
      roughness: 0.12,
      clearcoat: 1,
      emissive: [0.05, 0.02, 0],
    }),
    pot: of("enamel", 0xe9dcc4, { clearcoat: 0.9, roughness: 0.6 }),
    glass: plain({ baseColor: [0.75, 0.86, 0.86], roughness: 0.03, opacity: 0.12 }),
    pane: plain({ baseColor: [0.8, 0.9, 0.9], roughness: 0.02, opacity: 0.05 }),
    water: plain({ baseColor: rgb(0x9fd0d8), roughness: 0.02, opacity: 0.35 }),
    leaf: plain({ baseColor: rgb(0x5d8a43), roughness: 0.6, translucency: 0.5 }),
    earth: plain({ baseColor: rgb(0x4a3526), roughness: 1 }),
    rubber: plain({ baseColor: rgb(0xb9452f), roughness: 0.55 }),
  };
}
export type Materials = ReturnType<typeof createMaterials>;
