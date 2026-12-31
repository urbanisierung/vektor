/** What everything is made of. */
import type { MaterialId } from "@vektor/engine";
import { type Kit, rgb } from "./kit";

export function createStuff(kit: Kit) {
  const { of } = { of: kit.of.bind(kit) };
  const ice = (colour: number, more = {}): MaterialId =>
    of("clear", colour, { clearcoat: 1, ...more });
  return {
    // The palace.
    block: of("block", 0xb4d3ea, { clearcoat: 0.6, emissive: rgb(0x3a7cc8, 0.13), lit: true, atNight: true }), // prettier-ignore
    blockDeep: of("block", 0x6f9cc6, { clearcoat: 0.6, emissive: rgb(0x2560b0, 0.11), lit: true, atNight: true }), // prettier-ignore
    floor: of("slab", 0xa9cde6, { clearcoat: 1, porosity: 0.4 }),
    ice: ice(0x9fd2f0, { emissive: rgb(0x3b8edc, 0.1), lit: true, atNight: true }),
    iceBright: ice(0xd4efff, { emissive: rgb(0x68b4f0, 0.16), lit: true, atNight: true }),
    iceDark: ice(0x4e86b8, { emissive: rgb(0x1c5cae, 0.1), lit: true, atNight: true }),
    through: kit.material({ baseColor: rgb(0xa8dcf4), roughness: 0.06, opacity: 0.3 }),
    pane: kit.material({ baseColor: rgb(0x9fd0ea), roughness: 0.12, opacity: 0.12 }),
    snow: of("snow", 0xeaf4ff, {
      roughness: 1,
      emissive: rgb(0x4a86cc, 0.07),
      lit: true,
      atNight: true,
    }),
    rim: of("snow", 0xeaf4ff, { roughness: 1, emissive: rgb(0x7fc0f8, 0.34), lit: true, atNight: true }), // prettier-ignore
    frost: of("frost", 0xdcefff),
    stone: of("stone", 0x6c7a8e, { emissive: rgb(0x34507c, 0.09), lit: true, atNight: true }),
    stoneDark: of("stone", 0x4a5564, { emissive: rgb(0x2a4066, 0.07), lit: true, atNight: true }),
    roof: of("stone", 0x34465e, { clearcoat: 0.3 }),
    wood: of("wood", 0x6e4327),
    woodDark: of("wood", 0x3c2416),
    gold: of("metal", 0xd9a441, { metallic: 1 }),
    copper: of("metal", 0xc26a3c, { metallic: 1 }),
    iron: of("metal", 0x59616c, { metallic: 1 }),
    steel: of("metal", 0xb9c6d2, { metallic: 1, roughness: 0.6 }),
    velvet: of("cloth", 0x8f1f2c),
    velvetDark: of("cloth", 0x4b1226),
    linen: of("cloth", 0xe6e2d6),
    needles: of("snow", 0x1f3a34, { roughness: 1 }),
    leaf: kit.material({ baseColor: rgb(0x9fe6d4), roughness: 0.2, clearcoat: 1, emissive: rgb(0x2fa88c, 0.12), lit: true, atNight: true }), // prettier-ignore
    bookGreen: of("leather", 0x1f4a3c),
    bookBlue: of("leather", 0x24406b),
    bookBrown: of("leather", 0x6a4326),
    ivory: of("clear", 0xf2ead2),
    rock: of("stone", 0x4a5566),
    mountain: of("snow", 0x8fa6c4, { tiling: 0.08 }),
    mountainDark: of("snow", 0x5b7396, { tiling: 0.08 }),
    fire: kit.glow(0xff6a1c, 7),
    dial: kit.material({ baseColor: rgb(0xf6ecd0), roughness: 0.5, emissive: rgb(0xffcf7e, 1.05) }),
    pearl: kit.material({ baseColor: rgb(0xf4f8ff), roughness: 0.1, clearcoat: 1, emissive: rgb(0x9fd8ff, 0.5) }), // prettier-ignore
    candle: kit.material({ baseColor: rgb(0xf1e6cc), roughness: 0.6 }),
    coal: of("stone", 0x1d1613),
    // Light.
    ember: kit.glow(0xff7a22, 9),
    emberSoft: kit.glow(0xffa24a, 4),
    flame: kit.glow(0xff9a3c, 7),
    cold: kit.glow(0x8fd0ff, 2.6),
    water: kit.material({ baseColor: rgb(0x16506e), roughness: 0.05, opacity: 0.62 }),
    foam: kit.material({ baseColor: rgb(0xe8f6ff), roughness: 0.7, opacity: 0.5 }),
    // People.
    coat: of("cloth", 0xb0301f, { tiling: 0 }),
    leggings: of("cloth", 0x2b2f3d, { tiling: 0 }),
    boots: of("leather", 0x5a3520, { tiling: 0 }),
    gloves: of("leather", 0x6b3f24, { tiling: 0 }),
    skin: kit.material({ baseColor: rgb(0xe9b795), roughness: 0.55 }),
    lips: kit.material({ baseColor: rgb(0xb8564e), roughness: 0.5 }),
    eyeWhite: kit.material({ baseColor: rgb(0xe8e6e0), roughness: 0.25 }),
    eyeDark: kit.material({ baseColor: rgb(0x23313d), roughness: 0.12 }),
    hair: of("hair", 0xb65a24, { tiling: 0 }),
    hairDark: of("hair", 0x4a2c1c, { tiling: 0 }),
    hairGrey: of("hair", 0x8a8580, { tiling: 0 }),
    hairWhite: of("hair", 0xe6ecf4, { tiling: 0 }),
    fur: of("fur", 0xf3ead9, { tiling: 0 }),
    shirt: of("cloth", 0x3f6a7c, { tiling: 0 }),
    gown: of("cloth", 0xc7a24e, { tiling: 0 }),
    bladeHot: kit.material({ baseColor: rgb(0xffc98a), roughness: 0.08, clearcoat: 1, emissive: rgb(0xff8a3a, 0.75) }), // prettier-ignore
    bladeCold: kit.material({ baseColor: rgb(0xc9ecff), roughness: 0.08, clearcoat: 1, emissive: rgb(0x7cc4ff, 0.4) }), // prettier-ignore
    // The guards.
    guard: of("clear", 0x9cc9e8, { tiling: 0, clearcoat: 1, emissive: rgb(0x2f7ccc, 0.1), lit: true, atNight: true }), // prettier-ignore
    guardDark: of("clear", 0x3f6f9e, { tiling: 0, clearcoat: 1 }),
    bearFur: of("fur", 0xe9eef2, { clearcoat: 0.2 }),
    guardGlow: kit.glow(0xa8e2ff, 6),
    masterCoat: of("clear", 0x7d9ade, { tiling: 0, clearcoat: 1, emissive: rgb(0x4a58cc, 0.12), lit: true, atNight: true }), // prettier-ignore
    hostCoat: of("cloth", 0x1e2f55, { tiling: 0 }),
    hostSkin: kit.material({ baseColor: rgb(0xb9cfe0), roughness: 0.4, clearcoat: 0.6 }),
  } as const;
}
export type Stuff = ReturnType<typeof createStuff>;
