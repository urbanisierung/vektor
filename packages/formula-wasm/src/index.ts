/** The browser side of crates/formula: offsets into its floats and words, the road, and commands. */
import type { Layout, Sim } from "@vektor/shell";

/** `CARS`, `CAR` and `own::COUNT` in crates/formula/src/draw.rs. */
export const CARS = 20;
export const CAR_STRIDE = 98;
export const OWN_AT = CARS * CAR_STRIDE;
/** Pieces of the lap, evenly from the start line: water on it beside the ideal line, then on it, 0 dry .. 1 standing. */
export const CELLS = 64;
export const WATER_AT = OWN_AT + 42;
export const LINE_WATER_AT = WATER_AT + CELLS;
/** The same pieces: rubber on the ideal line, and crumbs of it beside, 0 none .. 1 as after a long race. Rain washes both away. */
export const RUBBER_AT = LINE_WATER_AT + CELLS;
export const CRUMBS_AT = RUBBER_AT + CELLS;
/** `Host` in draw.rs. */
export const LAYOUT: Layout = { abi: 804, floats: WATER_AT + 4 * CELLS, words: 74 };

/** Of one car, at `car * CAR_STRIDE`: `at` in draw.rs. Metres, seconds, radians; shares are 0..1. Wheels: front left, front right, rear left, rear right. */
export const Car = {
  /** Centre of mass. */
  pos: 0,
  /** Quaternion xyzw: from its own axes (x right, y up, -z ahead) to the world. */
  rot: 3,
  vel: 7,
  /** Of the front wheels, positive right. */
  steer: 10,
  rpm: 11,
  /** 0 closed, 1 open. */
  wings: 12,
  /** What is left in the battery, a share. */
  store: 13,
  /** What the battery gives (up to 1) or takes (down to -1). */
  flow: 14,
  /** Four wheels: how far each is pressed in from rest, metres; rad/s; slip, 1 at the most grip. */
  press: 15,
  spin: 19,
  slip: 23,
  /** How deep in a slipstream. */
  draft: 27,
  /** Along the road from the start line, and right of its centre. */
  s: 28,
  d: 29,
  /** Of the tyres: 0 new, 1 done. */
  wear: 30,
  /** What is left of the front wing. */
  aero: 31,
  /** m/s ahead. */
  speed: 32,
  /** Race time at the finish, 0 before. */
  finish: 33,
  /** What its driver does with the feet, 0..1. */
  throttle: 34,
  brake: 35,
  /** Four tyres, degrees; good at about 100, for rain at about 75. */
  heat: 36,
  /** Brake discs front and rear, degrees; they glow from about 500. */
  discs: 40,
  /** On the road under it, 0 dry .. 1 standing. */
  water: 42,
  /** Seconds after the leader (after qualifying: after the best) and after the next car ahead. */
  gap: 43,
  interval: 44,
  last: 45,
  best: 46,
  /** Seconds that it stands or last stood at its box. */
  stood: 47,
  /** Seconds that are added to its time or that it waits at its next stop. */
  penalty: 48,
  /** What is left of the extra energy for a car within a second, a share. */
  boost: 49,
  /** Of the engine: 1 whole. */
  power: 50,
  /** Of four wheels, N; about 1900 standing. */
  load: 51,
  /** How hard the floor strikes the ground, 0..1: sparks. */
  floor: 55,
  /**
   * What the front tyres do to the steering, a share of the most they can, -1..1: the sign of the way the wheel wants to turn,
   * positive right. In a bend it pulls back to the middle, most well before the peak of the grip, and goes light as the front slides.
   */
  align: 56,
  /** The floor over the ground at the front and at the rear axle, metres; below about 0.01 the plank touches. */
  ride: 57,
  /** Four tyres, degrees of the tread: changes within a bend. `heat` is the core, which takes laps. */
  skin: 59,
  /** Four tyres: wear of each, 0 new .. 1 done (`wear` is their mean); flat spot, 0 round .. 1; bar, below 0.3 a puncture. */
  worn: 63,
  flat: 67,
  air: 71,
  /** Crumbs and dust on the tread, 0..1, after a way beside the line. */
  dirt: 75,
  /** Four hubs, m/s up against the body: bumps, kerb teeth, landings. */
  bump: 79,
  /** Four wheels, 1 at the peak: along, negative when it turns too slowly (about -9 locked), positive when it spins; and across, positive when it slides to the left. */
  along: 83,
  across: 87,
  /** Pressure of the turbo, 0..1: later than the throttle. */
  turbo: 91,
  /** How much the clutch slips, 0 closed .. 1: at the start. */
  clutch: 92,
  /** kg. */
  fuel: 93,
  /** A bent arm pulls the steering, -1 left .. 1 right, 0 whole. */
  bent: 94,
  /** What is left of the floor. */
  under: 95,
  /** Share of the front's downforce that the car ahead takes away, 0..about 0.5. */
  wake: 96,
  /** Air against it, m/s: its speed plus the wind, less in the wake of others. */
  headwind: 97,
} as const;

/** The player's, from `OWN_AT` on: `own` in draw.rs. Times in seconds, 0 where there is none yet. */
export const Own = {
  /** Since the lights went out. */
  time: 0,
  lap: 1,
  last: 2,
  best: 3,
  /** Three sectors of this lap; until the end of the first one, of the last lap. */
  sectors: 4,
  bestSectors: 7,
  /** To the car ahead and behind. */
  ahead: 10,
  behind: 11,
  /** What the hands and feet do, helps included. */
  steer: 12,
  throttle: 13,
  brake: 14,
  /** Of the road, everywhere on average. */
  wet: 15,
  /** Falling now, 0 none .. 1 a downpour; then six numbers: in 2, 4, .. 12 minutes. */
  rain: 16,
  forecast: 17,
  /** Degrees. */
  roadHeat: 23,
  airHeat: 24,
  /** Of all cars in this session. */
  fastest: 25,
  fastestSectors: 26,
  /** What a stop costs, s. */
  pitLoss: 29,
  /** The front wing as set, -1 little .. 1 much. */
  wing: 30,
  /** Share of the brakes at the front now, about 0.56; then everything as it was set, -1..1 (`Desk`). */
  frontBrakes: 31,
  brakesSet: 32,
  diffEntry: 33,
  diffExit: 34,
  rearWing: 35,
  height: 36,
  springs: 37,
  fuelSet: 38,
  /** Where the wind blows to, gusts included: m/s along x and along z. */
  wind: 39,
  /** kg that a lap takes. */
  fuelLap: 41,
} as const;

/** `word` in draw.rs. */
export const Word = {
  tick: 0,
  phase: 1,
  /** Ticks since the phase began. */
  since: 2,
  /** Lights that are on, 0..5. */
  lights: 3,
  laps: 4,
  count: 5,
  own: 6,
  flags: 7,
  /** The cars by place. */
  order: 8,
  /** One word per car: see `carWord`. */
  cars: 28,
  /** One word per car: `Status`. */
  status: 48,
  /** `Session`. */
  session: 68,
  /** Marshal posts (`Facts.posts`): a bit each for a yellow flag, 16 bits higher for two. */
  yellow: 69,
  /** The same for a green one. */
  green: 70,
  /** Bits of `Course`. */
  course: 71,
  /** Whose lap is the fastest one. */
  fastest: 72,
  /** The `Compound` for the player's next stop. */
  next: 73,
} as const;
export const POSTS = 16;
export const Session = { race: 0, qualify: 1, trial: 2 } as const;
export const Course = { chequered: 1, lastLap: 2, wet: 4, hold: 8 } as const;
/** Alone on the lap that counts for the grid: `qualify`. */
export const Phase = { lights: 0, race: 1, finished: 2, trial: 3, qualify: 4 } as const;
export const Compound = { soft: 0, medium: 1, hard: 2, inter: 3, rain: 4 } as const;
/** Way through the pits: comes in at the end of this lap, in the lane, at the box, on the way out. */
export const Pit = { none: 0, called: 1, in: 2, standing: 3, out: 4 } as const;
/** `status` in draw.rs: where numbers begin (compound to warnings), and single bits, for `has`. */
export const Status = {
  compound: 0,
  age: 3,
  pit: 10,
  stops: 13,
  warnings: 16,
  /** Its race is over; it may still stand beside the road. */
  out: 18,
  /** Not on the road at all: do not draw it. */
  gone: 19,
  /** May spend extra energy on this lap. */
  boost: 20,
  /** Sees blue flags. */
  blue: 21,
  /** A piece of the front wing is missing. */
  broken: 22,
  done: 23,
  /** The rear light blinks. */
  lamp: 24,
  /** A tyre has no air. */
  puncture: 25,
  /** An arm of the suspension is bent, see `Car.bent`. */
  bent: 26,
} as const;
/** Out of `Word.status`. */
export const compoundOf = (word: number): number => word & 7;
/** Laps on this set. */
export const ageOf = (word: number): number => (word >> 3) & 127;
export const pitOf = (word: number): number => (word >> 10) & 7;
export const stopsOf = (word: number): number => (word >> 13) & 7;
export const warningsOf = (word: number): number => (word >> 16) & 3;
export const has = (word: number, bit: number): boolean => ((word >> bit) & 1) === 1;
/** Bits of `Word.flags`: beyond the edge now, this lap does not count, wrong way, the computer drives, all laps run. */
export const Flag = { wide: 1, cut: 2, wrong: 4, autopilot: 8, done: 16 } as const;
/** `cue` in crates/formula/src/lib.rs. Strength: lights on; -; m/s; seconds; sector just begun; place; gear; -;
 * m/s; -; warnings so far; seconds; -; -; seconds stood; post; post; -; -; new place; seconds; -; -; to which side it pulls. */
export const CueKind = {
  light: 1,
  go: 2,
  hit: 3,
  lap: 4,
  sector: 5,
  finish: 6,
  shift: 7,
  cut: 8,
  /** A piece of a front wing comes off. */
  break: 9,
  out: 10,
  warning: 11,
  penalty: 12,
  /** Into the lane, onto the box, off it. */
  pit: 13,
  box: 14,
  served: 15,
  yellow: 16,
  green: 17,
  blue: 18,
  boost: 19,
  place: 20,
  fastest: 21,
  rain: 22,
  puncture: 23,
  bent: 24,
} as const;
/** Bits of `Controls.buttons`. The stick: x steers, y drives and brakes. */
export const Button = { push: 1, wings: 2, up: 4, down: 8, reverse: 16 } as const;
/** `help` in crates/formula/src/command.rs. */
export const Help = {
  traction: 1,
  brakes: 2,
  balance: 4,
  gears: 8,
  wings: 16,
  battery: 32,
  slowing: 64,
  steering: 128,
  /** New: turns the front wheels no further than their tyres can use at this speed. Without it the rack alone is the limit. */
  rack: 256,
} as const;
export const USUAL_HELP = 447;
export const Surface = {
  asphalt: 0,
  kerb: 1,
  grass: 2,
  gravel: 3,
  paint: 4,
  concrete: 5,
} as const;

/** Out of `Word.cars`: place from 0, lap from 1 (0 before the line), gear (-1 back). */
export const placeOf = (word: number): number => word & 31;
export const lapOf = (word: number): number => (word >> 5) & 127;
export const gearOf = (word: number): number => ((word >> 12) & 15) - 1;
/** Of one wheel: its `Surface`, or -1 in the air. */
export const surfaceOf = (word: number, wheel: number): number => {
  const it = (word >>> (16 + wheel * 4)) & 15;
  return it & 8 ? it & 7 : -1;
};

/** One side of a node, metres. `Edge` in crates/racing/src/ribbon.rs says more. */
export interface Edge {
  width: number;
  camber: number;
  kerb: number;
  verge: number;
  apron: number;
  /** From the centre line. */
  wall: number;
  near: number;
  far: number;
}
export interface Node {
  pos: readonly [number, number, number];
  left: Edge;
  right: Edge;
}
export const KERB = 1.3;
/** Most places in one call of `Road.at`. */
export const ASKED = 4096;
export const ANSWER = 8;

/** The pit lane, right of the road; places as everywhere, s may go over the start line. */
export interface PitLane {
  /** Where it leaves the road and where it joins it. */
  entry: number;
  exit: number;
  /** Speed limit from here to there, m/s. */
  slow: readonly [number, number];
  limit: number;
  /** The wall between road and lane. */
  wall: readonly [number, number];
  wallD: number;
  laneD: number;
  boxD: number;
  doorsD: number;
  /** The middle of the first of ten boxes, metres to the next. Car i stops at box i % 10. */
  first: number;
  step: number;
}
export interface Facts {
  /** Where sectors 2 and 3 begin. */
  sectors: readonly [number, number];
  /** Where the gap for the extra energy is taken. */
  detection: number;
  /** First place on the grid: metres before the line, its side (-1 left), metres to the next, metres from the middle. */
  grid: { first: number; side: number; step: number; d: number };
  pit: PitLane;
  /** Seconds that the ideal lap takes. */
  lap: number;
  /** Where the 16 marshal posts stand; a flag holds from its post to the next one. */
  posts: readonly number[];
}

export interface Road {
  readonly length: number;
  readonly facts: Facts;
  readonly nodes: readonly Node[];
  /**
   * For pairs s, d (metres from the start line, metres right of the centre): x, y, z of the ground, its normal, `Surface`, 0
   * each. The same formulas as the car drives on. The answer is reused by the next call.
   */
  at(places: ArrayLike<number>): Float32Array<ArrayBuffer>;
  /** For each s: where the ideal line runs (d) and its speed, m/s. Reused, too. */
  ideal(s: ArrayLike<number>): Float32Array<ArrayBuffer>;
}

interface Exports {
  memory: WebAssembly.Memory;
  desk(): number;
  track_file(track: number): number;
  track_file_size(track: number): number;
  track_length(track: number): number;
  facts(track: number): void;
  road(track: number, n: number): void;
  ideal(track: number, n: number): void;
  command(kind: number, a: number, b: number, c: number, d: number): void;
}

export function readNodes(file: DataView): Node[] {
  const f = (i: number): number => file.getFloat32(12 + i * 4, true);
  const edge = (i: number): Edge => ({
    width: f(i),
    camber: f(i + 1),
    kerb: f(i + 2),
    verge: f(i + 3),
    apron: f(i + 4),
    wall: f(i + 5),
    near: f(i + 6),
    far: f(i + 7),
  });
  return Array.from({ length: file.getUint32(4, true) }, (_, n) => ({
    pos: [f(n * 19), f(n * 19 + 1), f(n * 19 + 2)] as const,
    left: edge(n * 19 + 3),
    right: edge(n * 19 + 11),
  }));
}

/** In the order of `facts` in crates/formula-wasm. */
function readFacts(desk: Float32Array): Facts {
  const n = (i: number): number => desk[i]!;
  return {
    sectors: [n(0), n(1)],
    detection: n(2),
    grid: { first: n(3), side: n(4), step: n(5), d: n(6) },
    pit: {
      entry: n(7),
      exit: n(8),
      slow: [n(9), n(10)],
      limit: n(11),
      wall: [n(12), n(13)],
      wallD: n(14),
      laneD: n(15),
      boxD: n(16),
      doorsD: n(17),
      first: n(18),
      step: n(19),
    },
    lap: n(20),
    posts: Array.from(desk.subarray(21, 21 + POSTS)),
  };
}

export function openRoad(sim: Pick<Sim, "exports">, track: number): Road {
  const x = sim.exports as unknown as Exports;
  const { buffer } = x.memory;
  const desk = new Float32Array(buffer as ArrayBuffer, x.desk(), ASKED * ANSWER);
  x.facts(track);
  return {
    length: x.track_length(track),
    facts: readFacts(desk),
    nodes: readNodes(new DataView(buffer, x.track_file(track), x.track_file_size(track))),
    at(places) {
      const n = places.length / 2;
      if (n > ASKED) throw new RangeError(`${n} places at once, at most ${ASKED}`);
      desk.set(places);
      x.road(track, n);
      return desk.subarray(0, n * ANSWER);
    },
    ideal(s) {
      if (s.length > ASKED) throw new RangeError(`${s.length} places at once, at most ${ASKED}`);
      for (let i = 0; i < s.length; i++) desk[i * 2] = s[i]!;
      x.ideal(track, s.length);
      return desk.subarray(0, s.length * 2);
    },
  };
}

/** What menus and settings do to the race: `Command` in crates/formula/src/command.rs. */
export interface Desk {
  /** Bits of `Help`. */
  help(bits: number): void;
  /** Keeps the road so wet, 0 dry .. 1 standing water, until `sky`. */
  wet(share: number): void;
  /** `place` on the grid from 0 or `QUALIFIED`, `rivals` up to 19, `level` 0..1. */
  race(laps: number, place: number, rivals: number, level: number): void;
  trial(): void;
  autopilot(on: boolean): void;
  /** Back onto the road. */
  recover(): void;
  /** One lap alone for the grid; the others' times stand in `Car.best` at once, `Phase.finished` at its end. */
  qualify(rivals: number, level: number): void;
  /** Weather of the sessions that begin after it: `Plan`. */
  sky(plan: number): void;
  /** `Compound` for the start (call it before `race`) and the front wing -1..1. */
  setup(compound: number, wing: number): void;
  /** The player comes in at the end of the lap for this `Compound`; null: not after all. The computer drives in the lane. */
  box(compound: number | null): void;
  /** Strength of a driver among the others, both -1..1. Car 0 is the player's. Stays until changed. */
  driver(car: number, pace: number, nerve: number): void;
  /** The start lights wait. */
  hold(on: boolean): void;
  /** After the player's finish: all results at once. */
  settle(): void;
  /** For pictures: `Prop`. */
  prop(kind: number, value: number): void;
  /**
   * The player's car, each -1..1, 0 is the good middle. At once, also while driving: brakes (1 more at the front), differential on
   * entry and on the throttle (1 locks more). With the next session: wings (1 more downforce and drag), height over the ground (1 higher),
   * springs (1 stiffer), fuel (0 just enough, 1 more, -1 less).
   */
  brakes(front: number): void;
  differential(entry: number, exit: number): void;
  wings(front: number, rear: number): void;
  chassis(height: number, springs: number): void;
  fuel(amount: number): void;
  /** 0, as ever: blows are kind to the player and the tank never runs dry. 1: everything that the others suffer. */
  strict(share: number): void;
}
/** The place on the grid that says: as the last qualifying ended. */
export const QUALIFIED = 255;
export const Plan = { dry: 0, shower: 1, rain: 2, drying: 3 } as const;
/** `prop` in command.rs: wear of all tyres; what is left of the front wing; turns a yellow post on or off; seconds; blue flag; this car is out;
 * the player's: flat spots on all tyres, which tyre loses its air, rubber on the line, what is left of the floor, a bent arm -1..1. */
export const Prop = {
  wear: 0,
  wing: 1,
  yellow: 2,
  penalty: 3,
  blue: 4,
  out: 5,
  flat: 6,
  puncture: 7,
  rubber: 8,
  under: 9,
  bent: 10,
} as const;
export function openDesk(sim: Pick<Sim, "exports">): Desk {
  const { command } = sim.exports as unknown as Exports;
  return {
    help: (bits) => command(0, bits, 0, 0, 0),
    wet: (share) => command(1, share, 0, 0, 0),
    race: (laps, place, rivals, level) => command(2, laps, place, rivals, level),
    trial: () => command(3, 0, 0, 0, 0),
    autopilot: (on) => command(4, on ? 1 : 0, 0, 0, 0),
    recover: () => command(5, 0, 0, 0, 0),
    qualify: (rivals, level) => command(6, rivals, level, 0, 0),
    sky: (plan) => command(7, plan, 0, 0, 0),
    setup: (compound, wing) => command(8, compound, wing, 0, 0),
    box: (compound) => command(9, compound ?? -1, 0, 0, 0),
    driver: (car, pace, nerve) => command(10, car, pace, nerve, 0),
    hold: (on) => command(11, on ? 1 : 0, 0, 0, 0),
    settle: () => command(12, 0, 0, 0, 0),
    prop: (kind, value) => command(13, kind, value, 0, 0),
    brakes: (front) => command(14, front, 0, 0, 0),
    differential: (entry, exit) => command(15, entry, exit, 0, 0),
    wings: (front, rear) => command(16, front, rear, 0, 0),
    chassis: (height, springs) => command(17, height, springs, 0, 0),
    fuel: (amount) => command(18, amount, 0, 0, 0),
    strict: (share) => command(19, share, 0, 0, 0),
  };
}
