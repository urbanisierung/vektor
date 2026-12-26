/** The browser side of crates/formula: offsets into its floats and words, the road, and commands. */
import type { Layout, Sim } from "@vektor/shell";

/** `CARS`, `CAR` and `own::COUNT` in crates/formula/src/draw.rs. */
export const CARS = 20;
export const CAR_STRIDE = 34;
export const OWN_AT = CARS * CAR_STRIDE;
/** `Host` in draw.rs. */
export const LAYOUT: Layout = { abi: 801, floats: OWN_AT + 16, words: 28 + CARS };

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
  /** Of the road. */
  wet: 15,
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
} as const;
export const Phase = { lights: 0, race: 1, finished: 2, trial: 3 } as const;
/** Bits of `Word.flags`: beyond the edge now, this lap does not count, wrong way, the computer drives, all laps run. */
export const Flag = { wide: 1, cut: 2, wrong: 4, autopilot: 8, done: 16 } as const;
/** `cue` in crates/formula/src/lib.rs. Strength: lights on; -; m/s; seconds; sector just begun; place; gear; -. */
export const CueKind = {
  light: 1,
  go: 2,
  hit: 3,
  lap: 4,
  sector: 5,
  finish: 6,
  shift: 7,
  cut: 8,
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
} as const;
export const USUAL_HELP = 63;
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
export const KERB = 1.2;
/** Most places in one call of `Road.at`. */
export const ASKED = 4096;
export const ANSWER = 8;

export interface Road {
  readonly length: number;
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

export function openRoad(sim: Pick<Sim, "exports">, track: number): Road {
  const x = sim.exports as unknown as Exports;
  const { buffer } = x.memory;
  const desk = new Float32Array(buffer as ArrayBuffer, x.desk(), ASKED * ANSWER);
  return {
    length: x.track_length(track),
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
  /** 0 dry .. 1 standing water. */
  wet(share: number): void;
  /** `place` on the grid from 0, `rivals` up to 19, `level` 0..1. */
  race(laps: number, place: number, rivals: number, level: number): void;
  trial(): void;
  autopilot(on: boolean): void;
  /** Back onto the road. */
  recover(): void;
}
export function openDesk(sim: Pick<Sim, "exports">): Desk {
  const { command } = sim.exports as unknown as Exports;
  return {
    help: (bits) => command(0, bits, 0, 0, 0),
    wet: (share) => command(1, share, 0, 0, 0),
    race: (laps, place, rivals, level) => command(2, laps, place, rivals, level),
    trial: () => command(3, 0, 0, 0, 0),
    autopilot: (on) => command(4, on ? 1 : 0, 0, 0, 0),
    recover: () => command(5, 0, 0, 0, 0),
  };
}
