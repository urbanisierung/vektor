/** The browser side of crates/hudson: offsets into its floats and words, and the city's way in. */
import type { Layout, Sim } from "@vektor/shell";

export * from "./tasks";

/** Most others in the air at a time. */
export const TRAFFIC = 24;
/** Floats per leg, per float and per other aircraft. */
export const LEG_STRIDE = 3;
export const FLOAT_STRIDE = 3;
export const OTHER_STRIDE = 8;
/** `Host` in crates/hudson/src/draw.rs. */
export const LAYOUT: Layout = { abi: 504, floats: 80 + TRAFFIC * 8, words: 16 + TRAFFIC };

/** Offsets into the floats, the same as in `at` of draw.rs. Metres, radians, seconds; shares are 0..1. */
export const Plane = {
  pos: 0,
  /** Quaternion xyzw: from its own axes (x right, y up, -z forward) to the world. */
  rot: 3,
  vel: 7,
  /** About its own axes, per second. */
  spin: 10,
  /** Through the air, not over the ground. */
  airspeed: 13,
  /** Angle of the air against the wing, up and sideways. */
  attack: 14,
  slip: 15,
  /** Nose up, right wing down, heading clockwise from north. */
  pitch: 16,
  bank: 17,
  heading: 18,
  /** Above the ground or the water, not the roofs. */
  height: 19,
  /** Of the engine, a share. */
  power: 20,
  flaps: 21,
  /** Where the rudders stand, -1..1 as in `Stick`: roll, pitch, rudder. In easy flight they move by themselves. */
  stick: 22,
  /** Turns per second of the propeller, or of the Wasp's rotor and its tail rotor. */
  turns: 25,
  tailTurns: 26,
  /** The Wasp's lever, a share. */
  collective: 27,
  /** Metres per second. */
  climb: 28,
  /** Of the heading, per second, to the right. */
  turnRate: 29,
  /** Of the slip indicator: -1 left end .. 1 right end. */
  ball: 30,
  /** On the seat, 1 at rest. */
  load: 31,
  /** What the air speed indicator shows. */
  indicated: 32,
  /** Degrees Celsius, bar, share. */
  oilTemperature: 33,
  oilPressure: 34,
  fuel: 35,
  /** 0 far from it; the horn sounds from 0.7; 1 stalled. */
  stall: 36,
  /** Of stall, gusts and ground, a share, for cameras and rumble. */
  shake: 37,
  /** The air's own movement where the aircraft is, xyz. */
  wind: 38,
  /** Of the rotor or propeller on the ground or water below, a share: for dust and ripples. */
  wash: 41,
  /** Tilt of the Wasp's rotor against its mast: back, right. */
  disc: 42,
  /** Seconds until something solid on this course; huge when nothing comes. */
  ahead: 44,
  /** Of the nose wheel or the water rudders, to the right. */
  steer: 45,
  /**
   * Four legs of `LEG_STRIDE`: how far it is pressed in (m), load as a share of the weight, turns of the wheel per second.
   * Kite: nose, left, right. Heron: none. Wasp: skids front left, front right, back left, back right.
   */
  legs: 46,
  /** The Heron's floats, left and right, `FLOAT_STRIDE` each: depth of the keel (m), share that planes, spray. */
  floats: 58,
  /** Of the task's step: place, radius, heading (-1 if any will do), kind as in `StepKind`. */
  target: 64,
  /** Place of the step after it, or the same. */
  next: 70,
  taskTime: 73,
  /** Metres to the target. */
  taskDistance: 74,
  /** Of a step that takes time, the share that is done. */
  taskHold: 75,
  /** Of the last landing, shares: gentle, place, speed, straightness. */
  marks: 76,
  /** `trafficCount` others of `OTHER_STRIDE`: pos, rot, turns of propeller or rotor per second. Kinds: `World.traffic`. */
  traffic: 80,
} as const;
/** Offsets into the words, the same as in `word` of draw.rs. */
export const World = {
  /** 0 flying, else see `Ended`. */
  ended: 0,
  /** Ticks since then. */
  since: 1,
  /** Index in `STARTS` of place.rs. */
  start: 2,
  tick: 3,
  /** See `Aircraft`. */
  aircraft: 4,
  /** See `Flag`. */
  flags: 5,
  /** What lies below, see `Area` in packages/newyork. */
  surface: 6,
  /** 0 none, else 1 + index of the task. */
  task: 7,
  taskState: 8,
  step: 9,
  /** 0 none, 1 bronze, 2 silver, 3 gold; of the task that is done. It shows for six seconds, as a failed one does. */
  medal: 10,
  trafficCount: 11,
  /** One each, see `Other`. */
  traffic: 16,
} as const;
/** Bits of `World.flags`. */
export const Flag = {
  real: 1,
  /** Wheels, floats or skids touch something. */
  touches: 2,
  /** On water. */
  floats: 4,
  stalled: 8,
  autopilot: 16,
  /** Easy flight turns away from a building. */
  easing: 32,
  brakes: 64,
  /** Stands on a roof. */
  roof: 128,
  /** Switched on. */
  engine: 256,
  /** Switched on and turning by itself. */
  runs: 512,
} as const;
export const Ended = { ground: 1, water: 2, building: 3 } as const;

/** Kite, Heron, Wasp. */
export const Aircraft = { light: 0, sea: 1, heli: 2 } as const;
/** Kinds in `World.traffic`. */
export const Other = { heli: 0, light: 1, airliner: 2, blimp: 3, sea: 4 } as const;
export const TaskState = { none: 0, running: 1, done: 2, failed: 3 } as const;
export const StepKind = { through: 0, land: 1, look: 2, within: 3, follow: 4 } as const;

/** Bits of `Controls.buttons`. */
export const Button = { brakes: 1, flapsDown: 2, flapsUp: 4 } as const;
/** `strength` of a cue in brackets. */
export const CueKind = {
  /** (`Ended`) */
  ended: 1,
  back: 2,
  /** (metres per second downwards) */
  touchdown: 3,
  splash: 4,
  scrape: 5,
  /** A step of the task is done. (its index) */
  step: 6,
  /** (medal) */
  taskDone: 7,
  taskFailed: 8,
  /** Stands still after a landing; see `Plane.marks`. (their mean) */
  landed: 9,
  /** Turned round at the edge of a map inland. */
  edge: 10,
} as const;

/** For `sim.solo(0, 1, options(...))`. `real`: the controls are the rudders instead of wishes. */
export const options = (start: number, aircraft: number, real: boolean): number =>
  start | (aircraft << 8) | (Number(real) << 10);

/** What the page tells the sim. `Command` in crates/hudson/src/command.rs. After `sim.solo` say all of it again. */
export interface Pilot {
  /** Where the air goes, m/s, 300 m up; gusts and warm rising air 0..1. */
  wind(x: number, z: number, gusts: number, thermals: number): void;
  hour(hour: number): void;
  real(on: boolean): void;
  /** Fly on from a place; heading in radians clockwise from north. */
  put(x: number, y: number, z: number, heading: number): void;
  /** Index in `TASKS`, or -1 to end it. Puts the aircraft where the task begins; nothing if this aircraft cannot do it. */
  task(index: number): void;
  /** Change into another machine right here, see `Aircraft`. */
  aircraft(aircraft: number): void;
  /** Flies the task that runs, or circles. Moving the stick ends it. The tour turns it on by itself. */
  autopilot(on: boolean): void;
  /** A photograph was taken. For the task it counts between 15:30 and 21:30, the nose towards the skyline. */
  picture(): void;
  /** Stand still on the ground, a roof or, for the Heron, the water; ends a task. The throttle is the page's to close. */
  stand(x: number, z: number, heading: number, engine: boolean): void;
  /** Starts or stops it, which takes about two seconds. The Wasp's only while it stands. */
  engine(on: boolean): void;
  /** Puts the flaps' lever at a share of its way; the flaps follow. */
  flaps(share: number): void;
  /** After `put`: as if it had flown at this speed (m/s) for long, the flaps where their lever is. */
  settle(speed: number): void;
  /** Where the low clouds begin and end, metres above the sea, and the share of the sky that they cover. */
  clouds(base: number, top: number, cover: number): void;
}
export function openPilot(sim: Sim): Pilot {
  const { command } = sim.exports as unknown as Exports;
  return {
    wind: (x, z, gusts, thermals) => command(0, x, z, gusts, thermals),
    hour: (hour) => command(1, hour, 0, 0, 0),
    real: (on) => command(2, Number(on), 0, 0, 0),
    put: (x, y, z, heading) => command(3, x, y, z, heading),
    task: (index) => command(4, index, 0, 0, 0),
    aircraft: (aircraft) => command(5, aircraft, 0, 0, 0),
    autopilot: (on) => command(6, Number(on), 0, 0, 0),
    picture: () => command(7, 0, 0, 0, 0),
    stand: (x, z, heading, engine) => command(8, x, z, heading, Number(engine)),
    engine: (on) => command(9, Number(on), 0, 0, 0),
    flaps: (share) => command(10, share, 0, 0, 0),
    settle: (speed) => command(11, speed, 0, 0, 0),
    clouds: (base, top, cover) => command(20, base, top, cover, 0),
  };
}

/**
 * What the pilot holds, -1..1; throttle 0..1. In easy flight roll and pitch are wishes for bank and climb (Wasp: for speed
 * sideways and forward, nose down is forward), and the Wasp's throttle keeps its height at 0.5 and climbs above it.
 */
export interface Stick {
  /** Right wing down. */
  roll: number;
  /** Nose up. */
  pitch: number;
  /** Nose right. */
  rudder: number;
  throttle: number;
}
/** Into the shell's controls, as `World::fly` reads them. */
export function toControls(
  stick: Readonly<Stick>,
  out: { x: number; y: number; yaw: number; pitch: number },
): void {
  out.x = stick.roll;
  out.y = -stick.pitch;
  // Kept just inside a quarter turn, which is all the way.
  out.yaw = -stick.rudder * (Math.PI / 2);
  out.pitch = stick.throttle * (Math.PI / 2);
}

interface Exports {
  command(kind: number, a: number, b: number, c: number, d: number): void;
  inbox(): number;
  inbox_size(): number;
  take_land(len: number, place: number): number;
  take_landmarks(len: number): number;
  take_tile(column: number, row: number, len: number): number;
  ground(x: number, z: number): number;
  top(x: number, z: number): number;
  solid(x: number, z: number): number;
  cover(x: number, z: number): number;
  runway(index: number, part: number): number;
  site(index: number, field: number): number;
  memory: WebAssembly.Memory;
}
export interface City {
  /** An unpacked `land.bin`. */
  land(bytes: Uint8Array): void;
  /** An unpacked `landmarks.bin`: boxes to touch, and buildings to leave out. Once, before the tiles. */
  landmarks(bytes: Uint8Array): void;
  /** An unpacked tile. Those within two tiles of the aircraft count; they push out older ones. */
  tile(column: number, row: number, bytes: Uint8Array): void;
  /** Metres above the sea. */
  ground(x: number, z: number): number;
  /** Of the highest roof, or the ground. */
  top(x: number, z: number): number;
  /** The highest thing there, bridges and towers too, which `top` leaves out. A ray: not for every frame. */
  solid(x: number, z: number): number;
  /** What covers the ground, `Area` in packages/newyork: exact near the aircraft, coarse far away. */
  cover(x: number, z: number): number;
  /** Of the place, each from end to end: x and z of both. Needs `land`. */
  runways(): Runway[];
}
/** Where a task of `TASKS` lands, and where it begins: in the air before it, with a clear way down. */
export interface Site {
  x: number;
  y: number;
  z: number;
  radius: number;
  /** Degrees clockwise from north, -1: any. */
  heading: number;
  from: { x: number; y: number; z: number; heading: number };
}
/** Of any place, also while another one is flown over; null if the task does not end with a landing. */
export function siteOf(sim: Sim, task: number): Site | null {
  const { site } = sim.exports as unknown as Exports;
  const [x, y, z, radius, heading, a, b, c, d] = Array.from({ length: 9 }, (_, i) =>
    site(task, i),
  ) as [number, number, number, number, number, number, number, number, number];
  return Number.isNaN(x)
    ? null
    : { x, y, z, radius, heading, from: { x: a, y: b, z: c, heading: d } };
}
export type Runway = readonly [x: number, z: number, toX: number, toZ: number];
/** `place`: 0 New York, 1 Karlsruhe, as `Place` in crates/hudson/src/place.rs. */
export function openCity(sim: Sim, place = 0): City {
  const x = sim.exports as unknown as Exports;
  const inbox = new Uint8Array(x.memory.buffer, x.inbox(), x.inbox_size());
  return {
    land(bytes) {
      inbox.set(bytes);
      if (!x.take_land(bytes.length, place)) throw new Error("the land does not fit the sim");
    },
    landmarks(bytes) {
      inbox.set(bytes);
      if (!x.take_landmarks(bytes.length)) console.warn("the landmarks do not fit the sim");
    },
    tile(column, row, bytes) {
      inbox.set(bytes);
      if (!x.take_tile(column, row, bytes.length)) console.warn(`tile ${column}_${row} is broken`);
    },
    ground: x.ground,
    top: x.top,
    solid: x.solid,
    cover: x.cover,
    runways() {
      const all: Runway[] = [];
      for (let i = 0; !Number.isNaN(x.runway(i, 0)); i++)
        all.push([x.runway(i, 0), x.runway(i, 1), x.runway(i, 2), x.runway(i, 3)]);
      return all;
    },
  };
}
