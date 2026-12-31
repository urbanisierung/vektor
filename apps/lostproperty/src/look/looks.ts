/** Who looks how. Heights in metres, colours as in a paint box. */
export type Hair = "none" | "short" | "bun" | "plaits" | "long" | "wild" | "curls" | "side" | "tower" | "tuft"; // prettier-ignore
export type Hat = "none" | "cap" | "bowler" | "brim" | "fur" | "tall" | "pot" | "feather" | "boater" | "page" | "goggles" | "lady" | "night" | "beret"; // prettier-ignore
export interface Look {
  tall: number;
  /** How wide around the middle and at the shoulders, in metres, and how high the coat ends. */
  belly: number;
  chest: number;
  hem: number;
  hemWide: number;
  skin: number;
  hair: number;
  hairs: Hair;
  hat: Hat;
  hatTint: number;
  coat: number;
  trim: number;
  legs: number;
  shoes: number;
  beard?: "full" | "long" | "stubble";
  moustache?: "small" | "wide" | "curled";
  glasses?: number;
  apron?: number;
  collar?: number;
  scarf?: number;
  /** Rows of buttons. */
  buttons?: number;
  tie?: number;
  cape?: number;
  /** Head larger or smaller than usual. */
  head?: number;
  bronze?: boolean;
}
// prettier-ignore
export const LOOKS: Readonly<Record<string, Look>> = {
  me: { tall: 1.6, belly: 0.25, chest: 0.2, hem: 0.42, hemWide: 0.31, skin: 0xd9a07a, hair: 0x5a3320, hairs: "tuft", hat: "cap", hatTint: 0x2f5d8c, coat: 0x2f5d8c, trim: 0xf0bf4c, legs: 0x3a3b4a, shoes: 0x6a4028, buttons: 2, scarf: 0xe2683c },
  pane: { tall: 1.6, belly: 0.25, chest: 0.2, hem: 0.42, hemWide: 0.31, skin: 0x8fa3b8, hair: 0x2a3548, hairs: "tuft", hat: "cap", hatTint: 0x2a4668, coat: 0x2a4668, trim: 0xa8a070, legs: 0x23283a, shoes: 0x23283a, buttons: 2, scarf: 0x7a5058 },
  halt: { tall: 1.86, belly: 0.25, chest: 0.22, hem: 0.62, hemWide: 0.3, skin: 0xe3b295, hair: 0xd8d4cc, hairs: "short", hat: "cap", hatTint: 0x1f3550, coat: 0x1f3550, trim: 0xd9a648, legs: 0x1f3550, shoes: 0x1c1a1e, buttons: 2, moustache: "wide" },
  sharpe: { tall: 1.74, belly: 0.185, chest: 0.18, hem: 0.3, hemWide: 0.23, skin: 0xd8b49c, hair: 0x4a4a52, hairs: "bun", hat: "lady", hatTint: 0x5e6470, coat: 0x747b88, trim: 0x3c404a, legs: 0x3c404a, shoes: 0x24252b, buttons: 1, glasses: 0x2c2c32, collar: 0xf2efe6 },
  crumb: { tall: 1.52, belly: 0.36, chest: 0.27, hem: 0.12, hemWide: 0.42, skin: 0xb87a56, hair: 0x4a4240, hairs: "bun", hat: "none", hatTint: 0, coat: 0xb8453a, trim: 0xf4d9a0, legs: 0x5a3a30, shoes: 0x4a2a20, apron: 0xf6efdd },
  tarry: { tall: 1.5, belly: 0.27, chest: 0.21, hem: 0.12, hemWide: 0.38, skin: 0xecc4a8, hair: 0xf0eee8, hairs: "curls", hat: "feather", hatTint: 0x7a4a8c, coat: 0x7a4a8c, trim: 0xe8b8c8, legs: 0x4a3050, shoes: 0x3a2030, collar: 0xe8b8c8 },
  linger: { tall: 1.78, belly: 0.22, chest: 0.19, hem: 0.45, hemWide: 0.28, skin: 0x9a6644, hair: 0x8a8a88, hairs: "short", hat: "bowler", hatTint: 0x4a4436, coat: 0x7c7148, trim: 0xc9b88a, legs: 0x4e4836, shoes: 0x3a2c20, beard: "full", glasses: 0xb08a3a },
  dot: { tall: 1.14, belly: 0.2, chest: 0.155, hem: 0.24, hemWide: 0.29, skin: 0xb87a56, hair: 0x2c1e18, hairs: "plaits", hat: "none", hatTint: 0, coat: 0xf0b030, trim: 0xffffff, legs: 0xc8433a, shoes: 0x3a4a78, head: 1.02, buttons: 1 },
  strake: { tall: 1.8, belly: 0.3, chest: 0.28, hem: 0.45, hemWide: 0.36, skin: 0xe0a78c, hair: 0xc0683a, hairs: "wild", hat: "fur", hatTint: 0xd8c4a0, coat: 0x9a6a3e, trim: 0xf0e4cc, legs: 0x5a4630, shoes: 0xe8d8b8, scarf: 0x3f8f8a },
  founder: { tall: 2.1, belly: 0.33, chest: 0.27, hem: 0.6, hemWide: 0.38, skin: 0x7f9a86, hair: 0x7f9a86, hairs: "side", hat: "none", hatTint: 0, coat: 0x6d8a78, trim: 0x8aa894, legs: 0x5f7a6a, shoes: 0x4f6a5a, moustache: "wide", cape: 0x64806f, bronze: true, buttons: 2 },
  dunn: { tall: 1.76, belly: 0.21, chest: 0.19, hem: 0.62, hemWide: 0.24, skin: 0xf0c8ac, hair: 0x8a5a34, hairs: "side", hat: "none", hatTint: 0, coat: 0x3f6a58, trim: 0xd9a648, legs: 0x3a3c44, shoes: 0x1f1c1e, glasses: 0xd9a648, collar: 0xf4f0e4, tie: 0xb8453a },
  ida: { tall: 1.66, belly: 0.23, chest: 0.2, hem: 0.4, hemWide: 0.33, skin: 0x7a4a34, hair: 0xe8e4dc, hairs: "wild", hat: "goggles", hatTint: 0x6a4630, coat: 0x3a7a8c, trim: 0xf0bf4c, legs: 0xe2683c, shoes: 0x5a3a24, apron: 0x8a5a34 },
  serafina: { tall: 1.82, belly: 0.38, chest: 0.34, hem: 0.08, hemWide: 0.48, skin: 0xe8b496, hair: 0x7a2a22, hairs: "tower", hat: "none", hatTint: 0, coat: 0x1f7a5a, trim: 0xe8c060, legs: 0x1f7a5a, shoes: 0xe8c060, collar: 0xe8c060 },
  pim: { tall: 1.68, belly: 0.18, chest: 0.17, hem: 0.5, hemWide: 0.24, skin: 0xe6b08e, hair: 0xe8c878, hairs: "short", hat: "pot", hatTint: 0x9aa4ac, coat: 0xa03a5a, trim: 0xf6f0e0, legs: 0xf0d060, shoes: 0x5a2a3a, cape: 0x8a2438, collar: 0xf6f0e0 },
  nil: { tall: 1.84, belly: 0.18, chest: 0.17, hem: 0.64, hemWide: 0.2, skin: 0xe8d0bc, hair: 0x1f1c22, hairs: "side", hat: "none", hatTint: 0, coat: 0x26242c, trim: 0xc8433a, legs: 0x26242c, shoes: 0x121014, moustache: "small", collar: 0xf4f0e8, tie: 0x121014 },
  grote: { tall: 1.98, belly: 0.46, chest: 0.42, hem: 0.5, hemWide: 0.44, skin: 0xc98a64, hair: 0x3a2a20, hairs: "none", hat: "page", hatTint: 0x7a2a3a, coat: 0x7a2a3a, trim: 0xe0b050, legs: 0x2a2430, shoes: 0x18141a, beard: "full", buttons: 2, head: 0.98 },
  winifred: { tall: 1.62, belly: 0.25, chest: 0.21, hem: 0.12, hemWide: 0.4, skin: 0xf0c8b0, hair: 0xc9c4bc, hairs: "bun", hat: "none", hatTint: 0, coat: 0x5a8ab8, trim: 0xffffff, legs: 0x3a5a7a, shoes: 0x2a3a5a, collar: 0xffffff },
  edgar: { tall: 1.7, belly: 0.33, chest: 0.24, hem: 0.5, hemWide: 0.33, skin: 0xe8b09a, hair: 0xe8e4dc, hairs: "side", hat: "none", hatTint: 0, coat: 0x8a6a3a, trim: 0x5a4424, legs: 0x5a4a34, shoes: 0x3a2a1c, moustache: "wide", tie: 0x3f6a58, collar: 0xf4f0e4 },
  jonty: { tall: 1.76, belly: 0.19, chest: 0.19, hem: 0.62, hemWide: 0.24, skin: 0xd8a078, hair: 0xb8683a, hairs: "tuft", hat: "none", hatTint: 0, coat: 0x34343e, trim: 0xffffff, legs: 0x5a5a66, shoes: 0xd8a078, collar: 0xffffff, tie: 0xf0b8c8 },
  bassavel: { tall: 1.86, belly: 0.22, chest: 0.21, hem: 0.62, hemWide: 0.25, skin: 0xe8cdb8, hair: 0x2c2430, hairs: "side", hat: "none", hatTint: 0, coat: 0x4a2a5a, trim: 0xe0b050, legs: 0x2a2030, shoes: 0x18141a, moustache: "curled", cape: 0x2f1c3c, collar: 0xf4f0e8 },
  doubt: { tall: 1.32, belly: 0.25, chest: 0.19, hem: 0.1, hemWide: 0.36, skin: 0xe8c8b0, hair: 0xd0ccd4, hairs: "bun", hat: "lady", hatTint: 0x4a5a4a, coat: 0x6a7a5a, trim: 0xb8a878, legs: 0x3a4a3a, shoes: 0x2a2a24, glasses: 0x4a4a4a, scarf: 0xb8a878 },
  light: { tall: 1.56, belly: 0.19, chest: 0.17, hem: 0.14, hemWide: 0.28, skin: 0xffe9b0, hair: 0xfff2c8, hairs: "tuft", hat: "night", hatTint: 0xfff0c0, coat: 0xfff0c0, trim: 0xffffff, legs: 0xffe9b0, shoes: 0xffe9b0 },
  heavy: { tall: 1.92, belly: 0.58, chest: 0.45, hem: 0.2, hemWide: 0.54, skin: 0xd89a7a, hair: 0x5a3a28, hairs: "none", hat: "night", hatTint: 0x8a3a3a, coat: 0x4a5a8a, trim: 0xd8d8e8, legs: 0x4a5a8a, shoes: 0xd89a7a, beard: "long", buttons: 1, head: 1.05 },
  idea: { tall: 1.26, belly: 0.15, chest: 0.13, hem: 0.3, hemWide: 0.19, skin: 0xf4f0d8, hair: 0, hairs: "none", hat: "none", hatTint: 0, coat: 0xe2683c, trim: 0xd9a648, legs: 0x3a3c44, shoes: 0xe8c060, head: 1.18, collar: 0xd9a648 },
  driver: { tall: 1.76, belly: 0.29, chest: 0.27, hem: 0.36, hemWide: 0.29, skin: 0xc88a68, hair: 0x2a2220, hairs: "short", hat: "goggles", hatTint: 0x2a2a30, coat: 0x3a4a68, trim: 0x8a8f9a, legs: 0x3a4a68, shoes: 0x1f1c1e, beard: "stubble", scarf: 0xc8433a },
  after: { tall: 1.76, belly: 0.16, chest: 0.155, hem: 0.5, hemWide: 0.24, skin: 0xf0ceb4, hair: 0xc8a060, hairs: "wild", hat: "none", hatTint: 0, coat: 0x5a8a7a, trim: 0xe8e0c8, legs: 0x6a5a4a, shoes: 0x8a5a34, scarf: 0xe8e0c8, buttons: 1 },
  stubb: { tall: 1.62, belly: 0.27, chest: 0.23, hem: 0.45, hemWide: 0.31, skin: 0xd89a80, hair: 0xb8b0a4, hairs: "wild", hat: "bowler", hatTint: 0x4a4038, coat: 0x8c4a34, trim: 0xd8c8a0, legs: 0x4a4038, shoes: 0x2c241e, tie: 0xe8b040, collar: 0xe8e0d0, beard: "stubble" },
  yore: { tall: 1.8, belly: 0.27, chest: 0.24, hem: 0.62, hemWide: 0.27, skin: 0xe8b89a, hair: 0x4a3020, hairs: "short", hat: "boater", hatTint: 0xf0dca0, coat: 0xc8433a, trim: 0xf6efdd, legs: 0xe8dcc0, shoes: 0x5a3a24, moustache: "curled", collar: 0xf6efdd, tie: 0x2f5d8c },
  youth: { tall: 1.58, belly: 0.18, chest: 0.175, hem: 0.5, hemWide: 0.24, skin: 0xe3b295, hair: 0xa86a38, hairs: "tuft", hat: "cap", hatTint: 0x2c5a80, coat: 0x2c5a80, trim: 0xd9a648, legs: 0x2c4a68, shoes: 0x3a2c24, buttons: 2 },
  pell: { tall: 1.56, belly: 0.21, chest: 0.18, hem: 0.12, hemWide: 0.33, skin: 0xdba888, hair: 0x7a5638, hairs: "bun", hat: "none", hatTint: 0, coat: 0x3f7a54, trim: 0xf4ecd8, legs: 0x2f5a40, shoes: 0x4a3424, collar: 0xf4ecd8, glasses: 0xb08a3a, buttons: 1 },
};
