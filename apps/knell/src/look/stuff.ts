/** The materials of the city, by what they are for. */
import type { MaterialId } from "@vektor/engine";
import type { Kit } from "./kit";

export interface Stuff {
  stone: MaterialId;
  dark: MaterialId;
  pale: MaterialId;
  trim: MaterialId;
  slab: MaterialId;
  slabPale: MaterialId;
  slabDark: MaterialId;
  cobble: MaterialId;
  brick: MaterialId;
  brickDark: MaterialId;
  render: readonly MaterialId[];
  slate: MaterialId;
  timber: MaterialId;
  timberDark: MaterialId;
  bronze: MaterialId;
  bronzeDark: MaterialId;
  gold: MaterialId;
  iron: MaterialId;
  rope: MaterialId;
  cloth: readonly MaterialId[];
  weed: MaterialId;
  kelp: MaterialId;
  moss: MaterialId;
  water: MaterialId;
  pane: MaterialId;
  lit: MaterialId;
  glass: MaterialId;
  glassWarm: MaterialId;
  flame: MaterialId;
  coal: MaterialId;
  melt: MaterialId;
  sea: MaterialId;
  seaTop: MaterialId;
  black: MaterialId;
}
export function createStuff(kit: Kit): Stuff {
  const wet = { porosity: 0.75 };
  return {
    stone: kit.of("stone", 0xa9aca6, wet),
    dark: kit.of("stone", 0x6d7472, wet),
    pale: kit.of("stone", 0xd8d2c0, { porosity: 0.5 }),
    trim: kit.of("render", 0xb9b5a6, { porosity: 0.5, tiling: 0.5 }),
    slab: kit.of("slab", 0x9a9c94, { porosity: 1 }),
    slabPale: kit.of("slab", 0xcdc6b2, { porosity: 1 }),
    slabDark: kit.of("slab", 0x687070, { porosity: 1 }),
    cobble: kit.of("slab", 0x858a86, { porosity: 1, tiling: 0.62 }),
    brick: kit.of("brick", 0xb39a86, wet),
    brickDark: kit.of("brick", 0x7b7469, wet),
    render: [0xb9a98a, 0x9fb0a4, 0xb58f79, 0xa9a7a0, 0x8f9f9c, 0xc2b08c].map((c) => kit.of("render", c, { porosity: 0.4 })), // prettier-ignore
    slate: kit.of("slate", 0x6d7a80, { porosity: 0.5 }),
    timber: kit.of("timber", 0x8a7358, { porosity: 0.4 }),
    timberDark: kit.of("timber", 0x4e4336, { porosity: 0.4 }),
    bronze: kit.bronze(),
    bronzeDark: kit.bronze(0x9a6a3a),
    gold: kit.of("bronze", 0xffc65c, { metallic: 1, roughness: 0.7, tiling: 0 }),
    iron: kit.of("leather", 0x3b3f42, { metallic: 0.7, roughness: 0.9 }),
    rope: kit.of("cloth", 0xa08c66, { tiling: 6 }),
    cloth: [0x7c2d2a, 0x2f4a52, 0x8a7440, 0x4b3a52].map((c) => kit.of("cloth", c)),
    weed: kit.of("weed", 0x4c6a35, { porosity: 0.3 }),
    kelp: kit.of("weed", 0x5d7a34, { sway: 0.9, translucency: 0.5, tiling: 0.7 }),
    moss: kit.of("weed", 0x54703a, { porosity: 0.2 }),
    water: kit.of("ripple", 0x07201f, { roughness: 1, opacity: 0.86 }),
    pane: kit.material({ baseColor: [0.012, 0.02, 0.022], roughness: 0.16 }),
    lit: kit.glow(0xffb25c, 1.5),
    glass: kit.material({
      baseColor: [0.02, 0.05, 0.05],
      roughness: 0.2,
      emissive: [0.1, 0.42, 0.34],
    }),
    glassWarm: kit.material({
      baseColor: [0.05, 0.03, 0.02],
      roughness: 0.2,
      emissive: [0.75, 0.36, 0.1],
    }),
    flame: kit.glow(0xffb050, 14),
    coal: kit.glow(0xff5a18, 5),
    melt: kit.glow(0xffa236, 9),
    sea: kit.material({ baseColor: [0, 0.01, 0.01], roughness: 1, emissive: [0.32, 1.05, 0.86], glow: kit.index("caustic"), layer: kit.index("caustic"), tiling: 0 }), // prettier-ignore
    seaTop: kit.of("ripple", 0x0b2f35, { roughness: 1.6, tiling: 1 / 19 }),
    black: kit.material({ baseColor: [0.004, 0.005, 0.006], roughness: 1 }),
  };
}
