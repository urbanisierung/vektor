/** The browser side of crates/hudson: offsets into its floats and words, and the city's way in. */
import type { Layout, Sim } from "@vektor/shell";

/** `Host` in crates/hudson/src/draw.rs. */
export const LAYOUT: Layout = { abi: 501, floats: 32, words: 8 };

/** Offsets into the floats. Metres, radians, seconds. */
export const Plane = {
  pos: 0,
  /** Quaternion xyzw: from its own axes (x right, y up, -z forward) to the world. */
  rot: 3,
  vel: 7,
  /** About its own axes, per second. */
  spin: 10,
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
  /** 0..1 */
  power: 20,
  flaps: 21,
  /** Where the rudders stand, as in `Stick`: roll, pitch, rudder. */
  stick: 22,
  /** Turns of the propeller per second. */
  turns: 25,
} as const;
/** Offsets into the words. */
export const World = {
  /** 0 flying, else see `Ended`. */
  ended: 0,
  /** Ticks since then. */
  since: 1,
  /** Index in `STARTS` of lib.rs. */
  start: 2,
  tick: 3,
  /** See `Aircraft`. */
  aircraft: 4,
} as const;
export const Ended = { ground: 1, water: 2, building: 3 } as const;

/** `light` flies; the others come with docs/plan/hudson/flight.md. */
export const Aircraft = { light: 0, sea: 1, heli: 2 } as const;

/** Bits of `Controls.buttons`. */
export const Button = { brakes: 1, flapsDown: 2, flapsUp: 4 } as const;
export const CueKind = { ended: 1, back: 2 } as const;

/** What the pilot holds, -1..1; throttle 0..1. */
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
  inbox(): number;
  inbox_size(): number;
  take_land(len: number): number;
  take_tile(column: number, row: number, len: number): number;
  ground(x: number, z: number): number;
  top(x: number, z: number): number;
  memory: WebAssembly.Memory;
}
export interface City {
  /** An unpacked `land.bin`. */
  land(bytes: Uint8Array): void;
  /** An unpacked tile. Those within two tiles of the aircraft count; they push out older ones. */
  tile(column: number, row: number, bytes: Uint8Array): void;
  /** Metres above the sea. */
  ground(x: number, z: number): number;
  /** Of the highest roof, or the ground. */
  top(x: number, z: number): number;
}
export function openCity(sim: Sim): City {
  const x = sim.exports as unknown as Exports;
  const inbox = new Uint8Array(x.memory.buffer, x.inbox(), x.inbox_size());
  return {
    land(bytes) {
      inbox.set(bytes);
      if (!x.take_land(bytes.length)) throw new Error("the land does not fit the sim");
    },
    tile(column, row, bytes) {
      inbox.set(bytes);
      if (!x.take_tile(column, row, bytes.length)) console.warn(`tile ${column}_${row} is broken`);
    },
    ground: x.ground,
    top: x.top,
  };
}
