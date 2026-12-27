/** Where everything of the cellar is: bays along the back wall, windows, the stuffs. */
import type { MaterialId } from "@vektor/engine";
import type { Kit } from "../../look/kit";

/** Front of the floors, face of the back wall, back of its niches. */
export const FRONT = 1.8;
export const WALL = -8;
export const BACK = -11.4;
export const DEEP = -8;
export const ROOF = 17;
export const WATER = -5.3;
export const BAY = 12;
/** A niche: half its width, where its arch begins, how high that rises. */
export const NICHE = { half: 4.3, spring: 3.6, rise: 3 } as const;
/** Half sizes of a window and its middle over the niche's floor. */
export const PANE = { w: 1.45, h: 0.85, y: 4.95 } as const;
/** From the ground to the sun: low, behind the wall, so that the light of a window lands where one plays. */
export const SUN = [0.25, 0.47, -0.88] as const;

export type Store = "jars" | "wine" | "casks" | "sacks" | "crates" | "coal";
export interface Bay {
  /** Middle and floor of the niche. */
  x: number;
  y: number;
  store: Store;
  window: boolean;
}
const bay = (i: number, y: number, store: Store, window = false): Bay => ({
  x: i * BAY - 6,
  y,
  store,
  window,
});
export const BAYS: readonly Bay[] = [
  bay(0, 0, "casks"),
  bay(1, 0, "jars", true),
  bay(2, 0, "sacks"),
  bay(3, 0, "wine", true),
  bay(4, 0, "jars"),
  bay(5, 0, "crates", true),
  bay(6, 0, "jars"),
  bay(7, 0, "wine"),
  bay(8, 2.4, "casks", true),
  bay(9, 9, "jars"),
  bay(10, 7.4, "wine", true),
  bay(11, 9, "sacks"),
  bay(12, 9, "coal", true),
  bay(13, 3.4, "coal"),
  bay(14, 2, "jars"),
  bay(15, 3, "casks", true),
  bay(16, 5.4, "jars"),
  bay(17, 6, "crates"),
  bay(18, 6, "wine", true),
  bay(19, 6.6, "jars"),
  bay(20, 9.8, "casks", true),
  bay(21, 9.8, "jars"),
  bay(22, 9.8, "sacks"),
];

export type Palette = ReturnType<typeof createPalette>;
export function createPalette({ stuff }: Kit) {
  const { of, plain } = stuff;
  const fruit = [0x9c1526, 0xd8761c, 0x32101a, 0x4c4a20, 0xd29a22];
  const shine: readonly (readonly [number, number, number])[] = [
    [0.55, 0.05, 0.025],
    [0.75, 0.24, 0.03],
    [0.13, 0.012, 0.022],
    [0.12, 0.105, 0.015],
    [0.8, 0.38, 0.06],
  ];
  return {
    front: of("brick", 0xcaa48e),
    wall: of("brick", 0xa08470),
    /** Inside the niches. */
    dim: of("brick", 0x8a7462),
    plaster: of("clay", 0xb09c80),
    ring: of("clay", 0x9a6a54),
    ring2: of("clay", 0x7a5546),
    flags: of("limestone", 0xffffff, { baseColor: [0.62, 0.57, 0.49], porosity: 0.7 }),
    kerb: of("limestone", 0xffffff, { baseColor: [1.75, 1.55, 1.25], porosity: 0.3 }),
    edge: of("limestone", 0xffffff, { baseColor: [1.25, 1.08, 0.86] }),
    stone: of("limestone", 0xffffff, { baseColor: [0.95, 0.84, 0.68] }),
    top: of("board", 0xe0b478),
    wood: of("board", 0xa87a4c),
    dark: of("board", 0x86603e),
    iron: of("metal", 0x4e4844, { metallic: 0.4 }),
    copper: of("metal", 0xe08a5c, { metallic: 1 }),
    brass: plain({ baseColor: [0.8, 0.55, 0.22], roughness: 0.3, metallic: 1 }),
    coal: of("gravel", 0x26262b, { roughness: 0.6 }),
    sack: of("cloth", 0xb89a6c),
    rope: of("cloth", 0xa8875a),
    linen: of("cloth", 0xb8433a),
    potato: of("clay", 0xb48a54),
    apple: plain({ baseColor: [0.55, 0.06, 0.035], roughness: 0.35, clearcoat: 0.4 }),
    garlic: plain({ baseColor: [0.72, 0.64, 0.56], roughness: 0.6 }),
    web: plain({ baseColor: [0.55, 0.55, 0.52], roughness: 0.9 }),
    wax: plain({ baseColor: [0.8, 0.68, 0.45], roughness: 0.5, emissive: [0.5, 0.22, 0.06] }),
    flame: plain({ baseColor: [0, 0, 0], roughness: 1, emissive: [16, 8, 2.2] }),
    day: plain({ baseColor: [0, 0, 0], roughness: 1, emissive: [2.6, 3.4, 4.4] }),
    weed: plain({ baseColor: [0.03, 0.06, 0.02], roughness: 0.9 }),
    water: plain({ baseColor: [0.006, 0.014, 0.014], roughness: 0.06 }),
    black: plain({ baseColor: [0.004, 0.004, 0.005], roughness: 1 }),
    bottle: plain({ baseColor: [0.012, 0.035, 0.016], roughness: 0.14, clearcoat: 1 }),
    glass: plain({ baseColor: [0.75, 0.85, 0.82], roughness: 0.06, opacity: 0.1 }),
    fruit: fruit.map((c, i): { still: MaterialId; lit: MaterialId; core: MaterialId } => {
      const at = shine[i]!;
      const base = [(c >> 16) & 255, (c >> 8) & 255, c & 255].map((v) => (v / 255) ** 2.2);
      const make = (k: number): MaterialId =>
        plain({
          baseColor: [base[0]!, base[1]!, base[2]!],
          roughness: 0.3,
          clearcoat: 0.6,
          emissive: [at[0] * k, at[1] * k, at[2] * k],
        });
      return { still: make(0.05), lit: make(1), core: make(0.42) };
    }),
  };
}
