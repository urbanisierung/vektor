/**
 * What `Sim.floats` and `Sim.words` of Longshadow hold, and the exports only it has. Mirrors
 * crates/longshadow/src/{draw,lib,map,land}.rs and crates/longshadow-wasm.
 */
import type { Layout, Sim } from "@vektor/shell";

export * from "./flags";

export const HERO_STRIDE = 32;
export const LIGHT_STRIDE = 4;
export const MAX_FOES = 24;
export const FOE_STRIDE = 16;
export const MAX_BOLTS = 8;
export const BOLT_STRIDE = 4;
export const MAX_HELD = 256;
export const THING_STRIDE = 8;
export const FLAGS = 512;
export const LIGHT_AT = HERO_STRIDE;
export const FOES_AT = LIGHT_AT + LIGHT_STRIDE;
export const BOLTS_AT = FOES_AT + MAX_FOES * FOE_STRIDE;
export const THINGS_AT = BOLTS_AT + MAX_BOLTS * BOLT_STRIDE;
const AWAKE_AT = 8;
/** Stretches of river, brook and fall. */
const MAX_STRETCHES = 256;
const STANDS_AT = AWAKE_AT + MAX_HELD / 32;
const FLAGS_AT = STANDS_AT + MAX_STRETCHES / 32;
export const LAYOUT: Layout = {
  abi: 307,
  floats: THINGS_AT + MAX_HELD * THING_STRIDE,
  words: FLAGS_AT + FLAGS / 32,
};

/** Offsets into the floats. Metres, radians, seconds. */
export const Hero = {
  /** Between the feet, xyz. */
  pos: 0,
  yaw: 3,
  vel: 4,
  /** See `Act`. */
  act: 7,
  since: 8,
  /** 0..1 */
  breath: 9,
  embers: 10,
  lamp: 11,
  /** Unit, away from what she stands on, slides on, holds or lies on. Smooth. */
  normal: 12,
  /** Of a glide, radians, positive to the left. */
  bank: 15,
  /** Bits, see `HeroBit`. */
  bits: 16,
  /** What `use` would do: see `UseKind`, and where it is. */
  use: 17,
  usePos: 18,
  /** Index of the foe she is locked on to, -1 for none. */
  lock: 21,
  /** Of a blow, 0..1. */
  charge: 22,
  /** Which blow of a row: 0, 1, 2. */
  swing: 23,
  /** Foot of the lamp, while `HeroBit.lampSet`. */
  lampPos: 24,
  /** Foot of the parasol, while `HeroBit.planted`. Its canopy turns to the sun, 1.1 m wide to each side, 1.5 m up. */
  parasolPos: 27,
} as const;
/** In `Hero.bits`. `spent`: out of breath until some of it is back. `rests`: her feet found a ledge while climbing. `slips`: her grip slips,
 * once at the last fifth of breath. */
export const HeroBit = {
  spent: 1,
  rests: 2,
  guards: 4,
  planted: 8,
  lampSet: 16,
  safe: 32,
  slips: 64,
} as const;
export const UseKind = {
  none: 0,
  lamp: 1,
  parasol: 2,
  talk: 3,
  bell: 4,
  rest: 5,
  turn: 6,
  flag: 7,
} as const;
/** From `LIGHT_AT`: unit vector towards the sun, how far it has turned. */
export const Light = { sun: 0, turned: 3 } as const;
/**
 * From `FOES_AT + i * FOE_STRIDE`. `since` stands still while it is held. `alarm`: how sure it is that somebody is there, 0..1.
 * `walked`: metres, for the legs. `extra`: of a lampbearer what its lamp still stands, 0..1; of a bell warden the `Hour` of its
 * bell, 0 is the Escapement. `aim`: where it strikes.
 */
export const Foe = {
  kind: 0,
  pos: 1,
  yaw: 4,
  act: 5,
  since: 6,
  health: 7,
  held: 8,
  alarm: 9,
  walked: 10,
  extra: 11,
  aim: 12,
} as const;
/** `turn` is a quaternion. From `THINGS_AT + i * THING_STRIDE`, in the order of `Valley.held`. */
export const Thing = { pos: 0, progress: 3, turn: 4 } as const;
/** Offsets into the words. */
export const World = { from: 0, to: 1 } as const;

/**
 * What she does. `mantle` pulls her over an edge, `leap` is a jump along a wall, `dive` is under water, `down` is out of
 * embers. From `strike` on: tools.
 */
export const Act = {
  ground: 0,
  air: 1,
  climb: 2,
  glide: 3,
  swim: 4,
  slide: 5,
  roll: 6,
  mantle: 7,
  leap: 8,
  dive: 9,
  strike: 10,
  heavy: 11,
  dodge: 12,
  throw: 13,
  hurt: 14,
  down: 15,
  reach: 16,
} as const;
export const Button = {
  jump: 1,
  sprint: 2,
  strike: 4,
  guard: 8,
  /** Under water: dive. */
  dodge: 16,
  use: 32,
  lamp: 64,
  parasol: 128,
  lock: 256,
} as const;
export const Hour = { held: 0, six: 1, nine: 2, noon: 3, dusk: 4, midnight: 5 } as const;
export const CueKind = {
  jump: 0,
  land: 1,
  turn: 2,
  held: 3,
  flag: 4,
  splash: 5,
  tired: 6,
  hurt: 7,
  roll: 8,
  grip: 9,
  open: 10,
  strike: 11,
  hit: 12,
  lamp: 13,
  plant: 14,
  wake: 15,
  bell: 16,
  slip: 17,
  /** Wardens. It was held (0), or woke (0.5). */
  foeHeld: 32,
  foeHit: 33,
  foeNotice: 34,
  /** It begins a move, and strikes. Strength: which, see `MOVES`. */
  foeWind: 35,
  foeBlow: 36,
  foeOpen: 37,
  foeBreak: 38,
  bolt: 39,
} as const;
/** Of the ground. */
export const Cover = {
  meadow: 0,
  forest: 1,
  rock: 2,
  sand: 3,
  burnt: 4,
  frost: 5,
  path: 6,
  snow: 7,
  chalk: 8,
  /** Rounded stones at streams and on beaches. */
  shingle: 9,
  /** Loose stones under walls of rock. */
  scree: 10,
  redRock: 11,
  /** Short dry turf high up. */
  alp: 12,
  /** Wet ground with reeds. */
  marsh: 13,
} as const;
/** Of a solid. */
export const SolidKind = { stone: 0, wood: 1, plaster: 2, thatch: 3, bronze: 4 } as const;
export const PlantKind = { beech: 0, pine: 1, bare: 2, orchard: 3, boulder: 4 } as const;
/** See `Kind` in crates/longshadow/src/held.rs. */
export const HeldKind = {
  rock: 0,
  fall: 1,
  wheel: 2,
  gate: 3,
  lift: 4,
  bridge: 5,
  leaf: 6,
  mirror: 7,
  sail: 8,
} as const;
export const FoeKind = {
  none: 0,
  mower: 1,
  picker: 2,
  roller: 3,
  crowScarer: 4,
  lampbearer: 5,
  bell: 6,
} as const;
/** What a warden does. `move + i` is move `i` of `MOVES`. */
export const FoeAct = {
  /** Stands at its work, goes its round. */
  rest: 0,
  walk: 1,
  /** Stops and straightens up: it is sure now. */
  notice: 2,
  chase: 3,
  /** Has lost her and looks where she was. */
  search: 4,
  stagger: 5,
  /** Toppled or jammed, its works lie open. */
  open: 6,
  broken: 7,
  /** The Dipper takes in light. */
  drink: 8,
  /** A bell warden before anybody comes. */
  sleep: 9,
  move: 16,
} as const;
/** Ticks (60 a second) of the sign, the blow and the rest of each move; crates/longshadow/src/foes/kinds.rs. */
export const MOVES = {
  swing: [40, 10, 48],
  mow: [48, 70, 66],
  reach: [28, 8, 56],
  peck: [34, 6, 52],
  charge: [55, 170, 95],
  bump: [26, 10, 40],
  throw: [50, 2, 70],
  flail: [26, 12, 46],
  swat: [38, 9, 46],
  thrust: [30, 8, 50],
  sweep: [44, 16, 34],
  drop: [44, 6, 34],
  ring: [50, 45, 40],
  grab: [38, 10, 44],
  snuff: [54, 12, 90],
  flash: [42, 10, 64],
  stamp: [34, 8, 44],
  roll: [62, 150, 60],
  rake: [50, 8, 54],
  haul: [42, 14, 74],
} as const;
/** The names in the order of their numbers. */
export const MOVE_NAMES = Object.keys(MOVES) as (keyof typeof MOVES)[];
/** Offsets from `BOLTS_AT + i * BOLT_STRIDE`: a thrown clay ball. State: 0 none, 1 flies, 2 hangs in shade, 3 knocked back. */
export const BoltAt = { pos: 0, state: 3 } as const;
/** `Solid.room` and the starts of `sim.solo(0, 1, place)`. */
export const Place = {
  haverley: 0,
  needle: 1,
  glasswater: 2,
  corrieWood: 3,
  stair: 4,
  sallow: 5,
  burn: 6,
  saltreach: 7,
} as const;

/** Per plant: `PlantKind`, foot xyz, yaw, scale. */
export const PLANT_STRIDE = 6;
/** Per held thing: `HeldKind`, place xyz, yaw, size xyz, how to draw it (0 plain). */
export const HELD_STRIDE = 9;
/**
 * Per point of the river and the brook, 2 m apart: x, z, level of the water, half its width, depth, 1 for the
 * first of a stream, and its stretch. Where the level drops by a metre or more from one point to the next, it falls,
 * and the fall is the stretch after that of its lip.
 */
export const STREAM_STRIDE = 7;
/**
 * Per thing that a place draws in detail (`Part` in crates/longshadow/src/places/mod.rs): `PartKind`, `Place`, foot xyz,
 * yaw, width, height, depth, style.
 */
export const PART_STRIDE = 10;
/** Mirrors `part` in crates/longshadow/src/places/kit.rs. From 64 on: the eastern places. */
export const PartKind = {
  house: 0,
  wall: 1,
  fence: 2,
  bench: 3,
  table: 4,
  barrel: 5,
  cart: 6,
  wood: 7,
  sheets: 8,
  sign: 9,
  well: 10,
  steps: 11,
  deck: 12,
  boat: 13,
  ladder: 14,
  post: 15,
  heliograph: 16,
  bell: 17,
  beam: 18,
  block: 19,
  basket: 20,
  pot: 21,
  stool: 22,
  awning: 23,
  minute: 24,
  own: 63,
} as const;

/** `putFoe`: for stills; see `Command::Put` in crates/longshadow/src/lib.rs. */
export const CommandKind = {
  setFlag: 0,
  clearFlag: 1,
  turnTo: 2,
  warp: 3,
  lamp: 4,
  putFoe: 5,
} as const;

export interface Valley {
  /** The ground, see `Terrain` of the engine. Constant, like all arrays here. */
  readonly side: number;
  readonly spacing: number;
  readonly heights: Float32Array<ArrayBuffer>;
  readonly cover: Uint8Array<ArrayBuffer>;
  readonly plants: Float32Array<ArrayBuffer>;
  readonly held: Float32Array<ArrayBuffer>;
  readonly streams: Float32Array<ArrayBuffer>;
  readonly parts: Float32Array<ArrayBuffer>;
  command(kind: number, value: number): void;
  /** Metres to the first thing in the way, at most `max`. The direction has unit length. */
  ray(x: number, y: number, z: number, dx: number, dy: number, dz: number, max: number): number;
  /** Whether the sun reaches a point now, by the rule of the game. For tests of the picture. */
  sunlit(x: number, y: number, z: number): boolean;
  save(): Uint8Array<ArrayBuffer>;
  /** False: broken or from another version, and nothing changed. */
  restore(save: Uint8Array): boolean;
}

interface Exports {
  memory: WebAssembly.Memory;
  valley(): number;
  command(kind: number, value: number): void;
  ray(x: number, y: number, z: number, dx: number, dy: number, dz: number, max: number): number;
  sunlit(x: number, y: number, z: number): number;
  save(): number;
  restore(len: number): number;
  rx(): number;
  tx(): number;
}

export function openValley(sim: Sim): Valley {
  const x = sim.exports as unknown as Exports;
  const buffer = x.memory.buffer as ArrayBuffer;
  const table = [...new Uint32Array(buffer, x.valley(), 12)];
  const [
    side,
    millimetres,
    heights,
    cover,
    plants,
    plantCount,
    held,
    heldCount,
    streams,
    points,
    parts,
    partCount,
  ] = table as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  return {
    side,
    spacing: millimetres / 1000,
    heights: new Float32Array(buffer, heights, side * side),
    cover: new Uint8Array(buffer, cover, side * side),
    plants: new Float32Array(buffer, plants, plantCount * PLANT_STRIDE),
    held: new Float32Array(buffer, held, heldCount * HELD_STRIDE),
    streams: new Float32Array(buffer, streams, points * STREAM_STRIDE),
    parts: new Float32Array(buffer, parts, partCount * PART_STRIDE),
    command: x.command,
    ray: x.ray,
    sunlit: (px, py, pz) => x.sunlit(px, py, pz) === 1,
    save: () => new Uint8Array(buffer, x.tx(), x.save()).slice(),
    restore(save) {
      if (save.length > 1200) return false;
      new Uint8Array(buffer, x.rx(), save.length).set(save);
      return x.restore(save.length) === 1;
    },
  };
}

export const flag = (sim: Pick<Sim, "words">, i: number): boolean =>
  ((sim.words[FLAGS_AT + (i >> 5)]! >>> (i & 31)) & 1) === 1;
export const awake = (sim: Pick<Sim, "words">, i: number): boolean =>
  ((sim.words[AWAKE_AT + (i >> 5)]! >>> (i & 31)) & 1) === 1;
/** Whether a stretch of water stands like glass, because no light reaches it. */
export const stands = (sim: Pick<Sim, "words">, stretch: number): boolean =>
  ((sim.words[STANDS_AT + (stretch >> 5)]! >>> (stretch & 31)) & 1) === 1;
