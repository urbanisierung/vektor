/** What the models, cockpits and cameras know of the flight. The one place that reads the sim for them. */
import { Aircraft, Plane, World } from "@vektor/hudson-wasm";
import type { Sim } from "@vektor/shell";
import type { Weather } from "../weather";

/** Reused: do not keep parts of it. Aircraft's axes: x right, y up, z back. Metres, radians, seconds. */
export interface Craft {
  /** See `Aircraft`. */
  kind: number;
  readonly position: Float64Array;
  /** Its x, y and z axis in the world, one after another. */
  readonly axes: Float64Array;
  readonly velocity: Float64Array;
  /** About its own axes, per second. */
  readonly spin: Float64Array;
  airspeed: number;
  /** Of the air against it, up and sideways. */
  attack: number;
  slip: number;
  /** Nose up, right wing down, clockwise from north. */
  pitch: number;
  bank: number;
  heading: number;
  /** Above the ground or the water. */
  height: number;
  /** What lies below, see `Area` in packages/newyork. */
  surface: number;
  /** -1..1: right wing down, nose up, nose right. */
  roll: number;
  pull: number;
  rudder: number;
  /** 0..1 */
  power: number;
  flaps: number;
  /** Propeller or main rotor: turns per second, and where it stands. */
  turns: number;
  angle: number;
  /** Ended, see `Ended` in the wasm package. */
  ended: number;
  /** Bits, see `Flag` there. */
  flags: number;
  /**
   * Everything else the sim says, at the offsets of `Plane` in the wasm package: legs, floats, instruments, stall, shake, wash,
   * tail rotor, disc, collective.
   */
  readonly floats: Float32Array;
  weather: Readonly<Weather>;
  /** What only the page knows: the parking brake, and the lamps where the pilot has switched them. */
  brake: boolean;
  lights: boolean | null;
  /** Written by the camera, before the models read it. */
  readonly view: {
    /** The eye is in the cockpit. */
    inside: boolean;
    /** Where, in the aircraft's axes. */
    readonly eye: Float64Array;
    /** Line of sight and up, in the same axes. */
    readonly forward: Float64Array;
    readonly up: Float64Array;
  };
  dt: number;
  time: number;
}

const TURN = Math.PI * 2;

export function createCraft(sim: Sim, weather: Readonly<Weather>) {
  const { floats, words } = sim;
  const craft: Craft = {
    kind: Aircraft.light,
    position: new Float64Array(3),
    axes: new Float64Array(9),
    velocity: new Float64Array(3),
    spin: new Float64Array(3),
    airspeed: 0,
    attack: 0,
    slip: 0,
    pitch: 0,
    bank: 0,
    heading: 0,
    height: 0,
    surface: 0,
    roll: 0,
    pull: 0,
    rudder: 0,
    power: 0,
    flaps: 0,
    turns: 0,
    angle: 0,
    ended: 0,
    flags: 0,
    floats,
    weather,
    brake: false,
    lights: null,
    view: {
      inside: false,
      eye: new Float64Array(3),
      forward: new Float64Array([0, 0, -1]),
      up: new Float64Array([0, 1, 0]),
    },
    dt: 0,
    time: 0,
  };
  const { position, axes, velocity, spin } = craft;
  return {
    craft,
    /** Once per frame after `sim.view`, before camera and models. */
    read(dt: number, time: number): void {
      craft.dt = dt;
      craft.time = time;
      craft.kind = words[World.aircraft]!;
      craft.ended = words[World.ended]!;
      craft.flags = words[World.flags]!;
      craft.surface = words[World.surface]!;
      for (let c = 0; c < 3; c++) {
        position[c] = floats[Plane.pos + c]!;
        velocity[c] = floats[Plane.vel + c]!;
        spin[c] = floats[Plane.spin + c]!;
      }
      let x = floats[Plane.rot]!;
      let y = floats[Plane.rot + 1]!;
      let z = floats[Plane.rot + 2]!;
      let w = floats[Plane.rot + 3]!;
      const l = 1 / (Math.sqrt(x * x + y * y + z * z + w * w) || 1);
      x *= l;
      y *= l;
      z *= l;
      w *= l;
      axes[0] = 1 - 2 * (y * y + z * z);
      axes[1] = 2 * (x * y + w * z);
      axes[2] = 2 * (x * z - w * y);
      axes[3] = 2 * (x * y - w * z);
      axes[4] = 1 - 2 * (x * x + z * z);
      axes[5] = 2 * (y * z + w * x);
      axes[6] = 2 * (x * z + w * y);
      axes[7] = 2 * (y * z - w * x);
      axes[8] = 1 - 2 * (x * x + y * y);
      craft.airspeed = floats[Plane.airspeed]!;
      craft.attack = floats[Plane.attack]!;
      craft.slip = floats[Plane.slip]!;
      craft.pitch = floats[Plane.pitch]!;
      craft.bank = floats[Plane.bank]!;
      craft.heading = floats[Plane.heading]!;
      craft.height = floats[Plane.height]!;
      craft.power = floats[Plane.power]!;
      craft.flaps = floats[Plane.flaps]!;
      craft.roll = floats[Plane.stick]!;
      craft.pull = floats[Plane.stick + 1]!;
      craft.rudder = floats[Plane.stick + 2]!;
      craft.turns = floats[Plane.turns]!;
      craft.angle = (craft.angle + craft.turns * dt * TURN) % TURN;
    },
  };
}

/** Whether the position and landing lamps burn: as switched, else from dusk on. */
export const lampsLit = (craft: Craft): boolean => craft.lights ?? craft.weather.lamps > 0.3;

/** A point of the aircraft in the world. */
export function toWorld(out: Float64Array, craft: Craft, x: number, y: number, z: number): void {
  const { axes, position } = craft;
  for (let c = 0; c < 3; c++)
    out[c] = axes[c]! * x + axes[3 + c]! * y + axes[6 + c]! * z + position[c]!;
}
