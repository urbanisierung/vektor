/** What the island is made of, what one carries, and what can be made of it. All numbers of digging and making are here. */

export const B = {
  air: 0,
  turf: 1,
  soil: 2,
  sand: 3,
  shingle: 4,
  clay: 5,
  palestone: 6,
  slate: 7,
  blackstone: 8,
  copperstone: 9,
  amberstone: 10,
  reef: 11,
  oldtile: 12,
  bedrock: 13,
  polder: 14,
  tower: 15,
  plank: 20,
  dike: 21,
  brick: 22,
  glass: 23,
  thatch: 24,
  rooftile: 25,
  limewash: 26,
  lamp: 30,
  sluice: 31,
  pump: 32,
  windmill: 33,
  bell: 34,
  bridge: 35,
  ladder: 36,
  bed: 37,
  bench: 38,
  kiln: 39,
  pole: 40,
  door: 41,
  opened: 42,
  flag: 43,
  fence: 44,
  pot: 45,
  /** The tower's own wall, painted. */
  redtower: 46,
  whitetower: 47,
} as const;
export type BlockName = keyof typeof B;
export type Block = (typeof B)[BlockName];

/** What lies or grows on top of a column. */
export const T = {
  none: 0,
  pine: 1,
  oak: 2,
  stump: 3,
  bush: 4,
  bare: 5,
  reed: 6,
  tuft: 7,
  flower: 8,
  kelp: 9,
  coral: 10,
  shell: 11,
  drift: 12,
  amber: 13,
  mushroom: 14,
  bottle: 15,
  bundle: 16,
  relic: 17,
  sapling: 18,
  flax: 19,
  stones: 20,
  tidestone: 21,
  hearth: 22,
} as const;
export type ThingName = keyof typeof T;
export const THINGS = Object.keys(T) as ThingName[];

export const ITEMS = [
  "soil",
  "sand",
  "shingle",
  "clay",
  "palestone",
  "slate",
  "blackstone",
  "reef",
  "oldtile",
  "timber",
  "reed",
  "shell",
  "copper",
  "amber",
  "jelly",
  "berry",
  "sapling",
  "plank",
  "dike",
  "brick",
  "glass",
  "thatch",
  "rooftile",
  "limewash",
  "lamp",
  "sluice",
  "pump",
  "windmill",
  "bell",
  "bridge",
  "ladder",
  "bed",
  "bench",
  "kiln",
  "pole",
  "door",
  "flag",
  "fence",
  "pot",
  "supper",
] as const;
export type Item = (typeof ITEMS)[number];
/** At most so many of a thing in the pack. */
export const MOST = 400;

export interface Kind {
  name: string;
  /** Seconds to dig it with the hands. 0: not at all. */
  hard: number;
  /** Least tool: 0 hands, 1 spade, 2 stone pick, 3 copper pick. */
  tool: 0 | 1 | 2 | 3;
  gives: Item | null;
  /** The sea carries it off when somebody has put it there. */
  loose?: boolean;
  /** Fills its cell: nothing is seen or lit through it. */
  full: boolean;
  /** One stands on it and bumps into it. */
  stops: boolean;
  /** Water stands before it. */
  tight: boolean;
}
const full = (name: string, hard: number, tool: Kind["tool"], gives: Item | null, loose = false): Kind => ({ name, hard, tool, gives, loose, full: true, stops: true, tight: true }); // prettier-ignore
const part = (name: string, gives: Item, stops: boolean, tight = false): Kind => ({ name, hard: 0.5, tool: 0, gives, full: false, stops, tight }); // prettier-ignore
export const KINDS: (Kind | undefined)[] = [];
KINDS[B.turf] = full("Turf", 0.8, 0, "soil", true);
KINDS[B.soil] = full("Soil", 0.7, 0, "soil", true);
KINDS[B.sand] = full("Sand", 0.55, 0, "sand", true);
KINDS[B.shingle] = full("Shingle", 0.8, 0, "shingle", true);
KINDS[B.clay] = full("Clay", 1, 0, "clay");
KINDS[B.palestone] = full("Palestone", 2.6, 0, "palestone");
KINDS[B.slate] = full("Slate", 4, 2, "slate");
KINDS[B.blackstone] = full("Blackstone", 7, 3, "blackstone");
KINDS[B.copperstone] = full("Copper ore", 4, 2, "copper");
KINDS[B.amberstone] = full("Amber in clay", 1.6, 0, "amber");
KINDS[B.reef] = full("Reef", 1.8, 0, "reef");
KINDS[B.oldtile] = full("Old masonry", 2.8, 0, "oldtile");
KINDS[B.bedrock] = full("The deep rock", 0, 3, null);
KINDS[B.polder] = full("Held ground", 0.8, 0, "soil");
KINDS[B.tower] = full("The tower", 0, 3, null);
KINDS[B.redtower] = KINDS[B.whitetower] = KINDS[B.tower];
KINDS[B.plank] = full("Planks", 0.9, 0, "plank");
KINDS[B.dike] = full("Dike", 1.1, 0, "dike");
KINDS[B.brick] = full("Bricks", 1.8, 0, "brick");
KINDS[B.glass] = { ...full("Glass", 0.6, 0, "glass"), full: false };
KINDS[B.thatch] = full("Thatch", 0.5, 0, "thatch");
KINDS[B.rooftile] = full("Blue tiles", 1.4, 0, "rooftile");
KINDS[B.limewash] = full("Limewash", 1.4, 0, "limewash");
KINDS[B.lamp] = part("Lamp", "lamp", false);
KINDS[B.sluice] = part("Sluice", "sluice", true, true);
KINDS[B.pump] = part("Pump", "pump", true, true);
KINDS[B.windmill] = part("Windmill", "windmill", true, true);
KINDS[B.bell] = part("Bell", "bell", false);
KINDS[B.bridge] = part("Bridge", "bridge", true);
KINDS[B.ladder] = part("Ladder", "ladder", false);
KINDS[B.bed] = part("Bed", "bed", true);
KINDS[B.bench] = part("Bench", "bench", true, true);
KINDS[B.kiln] = part("Kiln", "kiln", true, true);
KINDS[B.pole] = part("Tide pole", "pole", false);
KINDS[B.door] = part("Door", "door", true);
KINDS[B.opened] = part("Door", "door", false);
KINDS[B.flag] = part("Flag", "flag", false);
KINDS[B.fence] = part("Fence", "fence", true);
KINDS[B.pot] = part("Flowerpot", "pot", false);

/** Fast tables for the inner loops. */
const table = (of: (k: Kind | undefined) => boolean): Uint8Array =>
  Uint8Array.from({ length: 64 }, (_, i) => Number(of(KINDS[i])));
export const FULL = table((k) => k?.full ?? false);
export const STOPS = table((k) => k?.stops ?? false);
export const TIGHT = table((k) => k?.tight ?? false);
export const LOOSE = table((k) => k?.loose ?? false);

/** What an item becomes when it is placed. */
export const PLACES: Partial<Record<Item, Block>> = {};
for (const item of ITEMS) if (item in B) PLACES[item] = B[item as BlockName];

export const NAMES: Record<Item, string> = {
  soil: "Soil",
  sand: "Sand",
  shingle: "Shingle",
  clay: "Clay",
  palestone: "Palestone",
  slate: "Slate",
  blackstone: "Blackstone",
  reef: "Reef stone",
  oldtile: "Old tile",
  timber: "Timber",
  reed: "Reed",
  shell: "Shell",
  copper: "Copper",
  amber: "Amber",
  jelly: "Glow jelly",
  berry: "Berries",
  sapling: "Sapling",
  plank: "Planks",
  dike: "Dike",
  brick: "Bricks",
  glass: "Glass",
  thatch: "Thatch",
  rooftile: "Blue tiles",
  limewash: "Limewash",
  lamp: "Lamp",
  sluice: "Sluice",
  pump: "Pump",
  windmill: "Windmill",
  bell: "Bell",
  bridge: "Bridge",
  ladder: "Ladder",
  bed: "Bed",
  bench: "Bench",
  kiln: "Kiln",
  pole: "Tide pole",
  door: "Door",
  flag: "Flag",
  fence: "Fence",
  pot: "Flowerpot",
  supper: "Hot supper",
};

/** Tools stay in the belt and never wear out. */
export type Tool = "spade" | "pick" | "copperpick" | "gaff";
export const TOOLS: Record<Tool, { name: string; says: string }> = {
  spade: { name: "Shell spade", says: "Digs soil, sand and clay three times as fast" },
  pick: { name: "Stone pick", says: "Digs stone fast, and slate and copper at all" },
  copperpick: { name: "Copper pick", says: "Digs everything fast, even blackstone" },
  gaff: { name: "Gaff", says: "Pushes what comes from the water back, further and harder" },
};
const SOFT: ReadonlySet<number> = new Set([B.turf, B.soil, B.sand, B.shingle, B.clay, B.polder, B.amberstone]); // prettier-ignore
/** Seconds that one digs at a block, Infinity where the tool is not enough. */
export function digTime(block: number, tools: ReadonlySet<Tool>): number {
  const kind = KINDS[block];
  if (!kind || kind.hard === 0) return Infinity;
  const best = tools.has("copperpick") ? 3 : tools.has("pick") ? 2 : 0;
  if (kind.tool === 3 && best < 3) return Infinity;
  if (kind.tool === 2 && best < 2) return Infinity;
  if (SOFT.has(block)) return kind.hard / (best === 3 ? 4.5 : tools.has("spade") ? 3 : 1);
  if (!kind.full) return kind.hard / (best > 0 ? 2 : 1);
  return kind.hard / (best === 3 ? 7 : best === 2 ? 4 : 1);
}

export interface Recipe {
  makes: Item | Tool;
  count: number;
  of: Partial<Record<Item, number>>;
  /** What has to stand near by. */
  at?: "bench" | "kiln";
  says: string;
}
export const RECIPES: readonly Recipe[] = [
  { makes: "plank", count: 3, of: { timber: 1 }, says: "For floors, walls and most of what is made" },
  { makes: "spade", count: 1, of: { timber: 1, shell: 2 }, says: TOOLS.spade.says },
  { makes: "bench", count: 1, of: { plank: 4 }, says: "Beside it one makes everything else" },
  { makes: "dike", count: 4, of: { clay: 2, reed: 1 }, says: "Woven reed and clay. The sea never takes it" },
  { makes: "lamp", count: 1, of: { clay: 1, reed: 1, amber: 1 }, says: "Its light keeps the night's guests away. Water puts it out" },
  { makes: "pick", count: 1, of: { timber: 2, palestone: 4 }, at: "bench", says: TOOLS.pick.says },
  { makes: "gaff", count: 1, of: { timber: 2, shell: 3 }, at: "bench", says: TOOLS.gaff.says },
  { makes: "bridge", count: 3, of: { plank: 2, reed: 1 }, at: "bench", says: "Water passes below, you walk above" },
  { makes: "ladder", count: 4, of: { timber: 1, reed: 1 }, at: "bench", says: "Up and down a wall" },
  { makes: "bed", count: 1, of: { plank: 3, reed: 4 }, at: "bench", says: "Sleep until dawn, where it is dry and lit" },
  { makes: "kiln", count: 1, of: { palestone: 8, clay: 3 }, at: "bench", says: "Bricks, glass, tiles and metal" },
  { makes: "copperpick", count: 1, of: { timber: 2, copper: 5 }, at: "kiln", says: TOOLS.copperpick.says },
  { makes: "pump", count: 1, of: { plank: 4, copper: 2, reed: 2 }, at: "bench", says: "Lifts water out of what is walled in. Work it by hand, or put a windmill near" },
  { makes: "sluice", count: 1, of: { plank: 4, copper: 1 }, at: "bench", says: "Lets water out at low tide and never in" },
  { makes: "windmill", count: 1, of: { plank: 6, reed: 6, copper: 2 }, at: "bench", says: "Works every pump within ten steps" },
  { makes: "bell", count: 1, of: { copper: 6, timber: 1 }, at: "kiln", says: "Ring it, and what came from the water goes back" },
  { makes: "door", count: 1, of: { plank: 3 }, at: "bench", says: "Keeps guests out. The sea it lets in" },
  { makes: "fence", count: 3, of: { timber: 1 }, at: "bench", says: "Waist high" },
  { makes: "thatch", count: 4, of: { reed: 3 }, says: "A roof, light and golden" },
  { makes: "brick", count: 4, of: { clay: 3 }, at: "kiln", says: "Red and strong" },
  { makes: "glass", count: 3, of: { sand: 3 }, at: "kiln", says: "Water stands before it, light goes through" },
  { makes: "rooftile", count: 4, of: { clay: 2, slate: 1 }, at: "kiln", says: "Glazed blue, like the old roofs" },
  { makes: "limewash", count: 4, of: { palestone: 2, shell: 1 }, at: "kiln", says: "White walls, as they had them once" },
  { makes: "pole", count: 1, of: { timber: 1 }, says: "Marks show how high the sea has been" },
  { makes: "flag", count: 1, of: { timber: 1, reed: 2 }, at: "bench", says: "This is yours, and there the wind goes" },
  { makes: "pot", count: 2, of: { clay: 1, soil: 1 }, at: "kiln", says: "Somebody lives here" },
  { makes: "supper", count: 1, of: { berry: 2, shell: 2 }, at: "kiln", says: "Heals everything, and one swims and runs faster until dawn" },
]; // prettier-ignore
