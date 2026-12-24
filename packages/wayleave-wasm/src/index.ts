/** The browser side of crates/wayleave: commands in, tables out. The same numbers as in `draw.rs` and `command.rs`. */
export const ABI = 702;

/** Half the side of the world and of the part to build on, metres; a chunk's side; chunks a side of the world. */
export const WORLD = 4096;
export const PLAY = 2048;
export const CHUNK = 256;
export const CHUNKS = 32;
export const LAND_SIDE = 1025;
export const COVER_SIDE = 2049;
/** Metres of a plot. */
export const PLOT = 8;

export const Zone = { none: 0, houses: 1, flats: 2, shops: 3, offices: 4, industry: 5 } as const;
export const RoadKind = { street: 0, avenue: 1, highway: 2 } as const;
/** `KINDS` of roads.rs, metres from kerb to kerb. */
export const ROAD_WIDTHS = [9, 17, 21] as const;
/** `CATALOG` of buildings.rs. */
export const ITEMS = ["wind-turbine", "water-tower", "small-park", "primary-school"] as const;

/** Offsets into `City.stats`. */
export const Stat = {
  money: 0,
  income: 1,
  expenses: 2,
  people: 3,
  jobs: 4,
  day: 5,
  speed: 6,
  /** Of houses, then the other zones: -1..1. */
  wish: 7,
  tax: 12,
  roads: 17,
  land: 18,
} as const;
const STATS = 19;

export const Fault = {
  none: 0,
  unknown: 1,
  short: 2,
  outside: 3,
  water: 4,
  steep: 5,
  occupied: 6,
  money: 7,
  noRoad: 8,
  nothing: 9,
  locked: 10,
  council: 11,
} as const;
export type FaultCode = (typeof Fault)[keyof typeof Fault];

export type Point = readonly [x: number, z: number];
export type Command =
  | { do: "road"; kind: number; curve: readonly [Point, Point, Point] }
  | { do: "zone"; zone: number; radius: number; places: readonly Point[] }
  | { do: "place"; item: number; at: Point }
  | { do: "remove"; at: Point }
  | { do: "tax"; zone: number; percent: number }
  | { do: "speed"; speed: number }
  | { do: "answer"; question: number; answer: number }
  /** Scenario 0 is free play on `map`, `rich` without money worries. Everything there was is gone. */
  | { do: "begin"; scenario: number; map?: number; rich?: boolean };

/** What a query left: valid until the next call of any kind. */
export interface Answer {
  words: Uint32Array;
  floats: Float32Array;
}
export interface Preview extends Answer {
  fault: FaultCode;
}
/** Words of an entry, and offsets in it. `f`: read it from `floats`. */
export const Road = { words: 10, id: 0, kind: 1, curveF: 2, lengthF: 8, loadF: 9 } as const;
export const Building = {
  words: 11,
  id: 0,
  xF: 1,
  yF: 2,
  zF: 3,
  backF: 4,
  /** wide | deep << 8 | item << 16 | zone << 24 */
  size: 6,
  /** level | floors << 8 | seed << 16 */
  look: 7,
  builtF: 8,
  people: 9,
  road: 10,
} as const;
export const Plot = { words: 4, xF: 0, zF: 1, zone: 2, bearingF: 3 } as const;

/** The scenario (`Measure` and `words` of scenario.rs): the head, then the rules, the goals, the news. */
export const Tale = {
  number: 0,
  /** 0 it goes on; 1 over without a medal, 2 to 4 with bronze to gold; from 5 it was lost in a way of its own. */
  ended: 1,
  medal: 2,
  day: 3,
  /** 0 without end. */
  days: 4,
  step: 5,
  steps: 6,
  stepPlaceF: 7,
  stepRadiusF: 9,
  /** measure | about << 8 */
  stepMeasure: 10,
  stepNowF: 11,
  stepWantF: 12,
  /** 1 + its number, 0 none. */
  question: 13,
  questionUntil: 14,
  answers: 15,
  pricesF: 16,
  /** Bits 0 to 7 roads, 8 to 15 zones, 16 taxes, 17 loans, 18 policies. */
  locks: 19,
  lockedItems: 20,
  goals: 22,
  news: 23,
  rulesF: 24,
} as const;
export const RULES = 17;
/** `Rule` of scenario.rs, offsets after `Tale.rulesF`. */
export const Rule = {
  taxes: 0,
  upkeep: 1,
  prices: 2,
  houses: 3,
  flats: 4,
  shops: 5,
  offices: 6,
  industry: 7,
  monthly: 8,
  purse: 9,
  water: 10,
  snow: 11,
  power: 12,
  transit: 13,
  wind: 14,
  smoke: 15,
  heat: 16,
} as const;
/** The goals begin after the rules. */
export const Goal = {
  words: 12,
  /** measure | about << 8 | at most << 16 | only the last day counts << 17 */
  measure: 0,
  nowF: 1,
  wantF: 2,
  medal: 5,
  held: 6,
  hold: 7,
  /** Last day for the next medal, 0 any. */
  by: 8,
  placeF: 9,
  radiusF: 11,
} as const;
/** What a scenario has. After it: answers of each question, then for each event whether it is quiet. */
export const Kit = {
  map: 0,
  month: 1,
  moneyF: 2,
  days: 3,
  steps: 4,
  goals: 5,
  places: 6,
  /** Endings beyond the four with and without a medal. */
  lost: 7,
  events: 8,
  questions: 9,
  answers: 10,
} as const;
/** After the goals, oldest first. */
export const Said = { words: 4, event: 0, day: 1, placeF: 2 } as const;
export const Measure = {
  days: 0,
  people: 1,
  jobs: 2,
  money: 3,
  surplus: 4,
  idle: 5,
  peopleIn: 6,
  standIn: 7,
  things: 8,
  grown: 9,
  zoned: 10,
  road: 11,
  tally: 12,
  tax: 13,
  happy: 14,
  air: 15,
  commute: 16,
  clean: 17,
  dark: 18,
  cold: 19,
  schooled: 20,
  wet: 21,
  riders: 22,
} as const;

interface Exports {
  memory: WebAssembly.Memory;
  abi(): number;
  found(map: number): void;
  step(): void;
  stats(): number;
  inbox(words: number): number;
  act(): number;
  preview(): number;
  query(kind: number, a: number): void;
  out(): number;
  out_len(): number;
  heights(): number;
  cover(): number;
  versions(): number;
  height(x: number, z: number): number;
  save(): number;
  load(bytes: number): number;
  hash(): number;
}

/** The words of a command, as `Command::from_words` reads them. */
export function encode(command: Command): Uint32Array {
  const bits = new Float32Array(1);
  const word = new Uint32Array(bits.buffer);
  const f = (v: number): number => {
    bits[0] = v;
    return word[0]!;
  };
  const places = (points: readonly Point[]) => points.flatMap(([x, z]) => [f(x), f(z)]);
  switch (command.do) {
    case "road":
      return Uint32Array.from([1, command.kind, ...places(command.curve)]);
    case "zone":
      return Uint32Array.from([2, command.zone, f(command.radius), ...places(command.places)]);
    case "place":
      return Uint32Array.from([3, command.item, ...places([command.at])]);
    case "remove":
      return Uint32Array.from([4, ...places([command.at])]);
    case "tax":
      return Uint32Array.from([5, command.zone, f(command.percent)]);
    case "speed":
      return Uint32Array.from([6, command.speed]);
    case "answer":
      return Uint32Array.from([15, command.question, command.answer]);
    case "begin":
      return Uint32Array.from([16, command.scenario, command.map ?? 1, Number(command.rich)]);
  }
}

export type City = ReturnType<typeof open>;

function open(x: Exports) {
  if (x.abi() !== ABI) throw new Error("The sim is of another version. Build it again.");
  const answer = (): Answer => {
    const [at, length] = [x.out(), x.out_len()];
    const { buffer } = x.memory;
    return {
      words: new Uint32Array(buffer, at, length),
      floats: new Float32Array(buffer, at, length),
    };
  };
  const send = (command: Command): void => {
    const words = encode(command);
    const at = x.inbox(words.length);
    new Uint32Array(x.memory.buffer, at, words.length).set(words);
  };
  const ask = (kind: number, a = 0): Answer => {
    x.query(kind, a);
    return answer();
  };
  // The memory moves when it grows: views are made anew then, and only then.
  let stats = new Float32Array(0);
  let versions = new Uint32Array(0);
  const refresh = (): void => {
    const at = x.stats();
    const { buffer } = x.memory;
    if (stats.buffer === buffer && stats.byteOffset === at) return;
    stats = new Float32Array(buffer, at, STATS);
    versions = new Uint32Array(buffer, x.versions(), CHUNKS * CHUNKS);
  };
  refresh();
  return {
    /** See `Stat`. As of the last `refresh`. Do not keep it. */
    get stats(): Float32Array {
      return stats;
    },
    /** By chunk, row by row from the north west: rises when what stands there changes. Do not keep it. */
    get versions(): Uint32Array {
      return versions;
    },
    refresh,
    step: () => x.step(),
    /** A new city on a map. */
    found(map: number): void {
      x.found(map);
      refresh();
    },
    act(command: Command): FaultCode {
      send(command);
      const fault = x.act() as FaultCode;
      if (command.do === "begin") refresh();
      return fault;
    },
    /** What `act` would do, for the picture under the pointer: see `draw::preview`. */
    preview(command: Command): Preview {
      send(command);
      const fault = x.preview() as FaultCode;
      return { fault, ...answer() };
    },
    /** All roads, see `Road`. */
    roads: () => ask(0),
    /** The buildings of a chunk, see `Building`. */
    buildings: (chunk: number) => ask(1, chunk),
    /** All plots that can be built on, see `Plot`. */
    plots: () => ask(2),
    /** How the scenario stands, see `Tale`. */
    tale: () => ask(10),
    /** What a scenario has, for menus, see `Kit`. */
    kit: (scenario: number) => ask(10, 1 + scenario),
    /** Copies: rows along x, heights every 8 m, cover (`Area` of packages/newyork) every 4 m. */
    heights: () => new Float32Array(x.memory.buffer, x.heights(), LAND_SIDE * LAND_SIDE).slice(),
    cover: () => new Uint8Array(x.memory.buffer, x.cover(), COVER_SIDE * COVER_SIDE).slice(),
    height: (px: number, pz: number) => x.height(px, pz),
    save(): Uint8Array<ArrayBuffer> {
      const bytes = x.save();
      return new Uint8Array(x.memory.buffer as ArrayBuffer, x.out(), bytes).slice();
    },
    /** False: these are no city, and nothing has changed. */
    load(bytes: Uint8Array): boolean {
      const at = x.inbox(Math.ceil(bytes.length / 4));
      new Uint8Array(x.memory.buffer).set(bytes, at);
      const done = x.load(bytes.length) === 1;
      refresh();
      return done;
    },
    hash: () => x.hash() >>> 0,
  };
}

export async function loadCity(source: Response | Promise<Response> | BufferSource): Promise<City> {
  const { instance } =
    source instanceof ArrayBuffer || ArrayBuffer.isView(source)
      ? await WebAssembly.instantiate(source)
      : await WebAssembly.instantiateStreaming(source);
  return open(instance.exports as unknown as Exports);
}
