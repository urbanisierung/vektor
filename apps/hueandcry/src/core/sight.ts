/**
 * What somebody can truly see of a car or a person: nothing through houses or roofs, colours only in the light, a plate only from near and
 * from before or behind. Everything that the police ever know has come through here.
 */
import { colour, type Vehicle } from "./car";
import { turnTo } from "./chance";
import type { City } from "./city";
import { ALL_COATS, ALL_KINDS, ALL_PAINTS, KINDS, SIGHT, sizeMask, toneMask } from "./tuning";

/** Colours, kinds and coats as sets, a bit for each that it may have been: one bit is certain, all bits know nothing. */
export interface Seen {
  colour: number;
  kind: number;
  coat: number;
  /** Which of the five characters of the plate could be read, a bit each, and what is there: ? for the others. */
  plate: string;
  /** Eighths of a circle from east, clockwise; -1 unknown. */
  way: number;
  foot: boolean;
  far: number;
}
export interface Eyes {
  x: number;
  z: number;
  /** Where it looks and how far to both sides; `Math.PI` all around. */
  yaw: number;
  wide: number;
  /** Has a lamp that lights what lies ahead. */
  lamp: boolean;
  /** Looks down from the air: no house is in the way, but every roof. */
  above: boolean;
}
export interface Light {
  /** 0 night, 1 day. */
  day: number;
  /** How far one sees through rain, 1 clear. */
  air: number;
}
export const wayOf = (vx: number, vz: number): number =>
  Math.hypot(vx, vz) < 1.2 ? -1 : (Math.round((Math.atan2(vz, vx) / Math.PI) * 4) + 8) % 8;

/** Light on a place for these eyes, 0..1. Under a roof there are lamps, but not many. */
export function lightAt(city: City, light: Light, eyes: Eyes, x: number, z: number): number {
  const roof = city.coverAt(x, z) > 0;
  const own = roof ? 0.42 : Math.max(light.day, city.lamplight(x, z) * 0.78);
  if (!eyes.lamp || light.day > 0.5) return own;
  const far = Math.hypot(x - eyes.x, z - eyes.z);
  const off = Math.abs(turnTo(eyes.yaw, Math.atan2(z - eyes.z, x - eyes.x)));
  return far < 30 && (eyes.above || off < 0.5) ? Math.max(own, 0.8) : own;
}
/** Whether a place can be seen at all from there. */
export function open(city: City, eyes: Eyes, x: number, z: number): boolean {
  const there = city.coverAt(x, z);
  if (eyes.above) return there === 0;
  // Into a hall and out of it one sees only from near by.
  if (there !== city.coverAt(eyes.x, eyes.z)) return false;
  return city.clear(eyes.x, eyes.z, x, z);
}
const inView = (eyes: Eyes, x: number, z: number): boolean =>
  eyes.wide >= Math.PI || Math.abs(turnTo(eyes.yaw, Math.atan2(z - eyes.z, x - eyes.x))) <= eyes.wide; // prettier-ignore

/** Fills `out` with what these eyes see of a vehicle; false: nothing. */
export function seeCar(out: Seen, city: City, light: Light, eyes: Eyes, v: Vehicle): boolean {
  const far = Math.hypot(v.x - eyes.x, v.z - eyes.z);
  if (far > SIGHT.far * light.air || !inView(eyes, v.x, v.z) || !open(city, eyes, v.x, v.z)) return false; // prettier-ignore
  const bright = lightAt(city, light, eyes, v.x, v.z);
  // Who drives without lamps in the dark is a noise, not a car; near by one sees something nevertheless.
  const reach = 0.35 + 0.65 * Math.min(1, bright * 1.6);
  if (far > SIGHT.far * reach) return false;
  out.far = far;
  out.foot = false;
  out.colour = ALL_PAINTS;
  if (far < SIGHT.colour * reach * light.air) out.colour = bright >= SIGHT.dim ? 1 << colour(v) : toneMask[colour(v)]!; // prettier-ignore
  out.kind = far < SIGHT.kind * reach * light.air ? 1 << v.kind : sizeMask[v.kind]!;
  out.way = wayOf(v.vx, v.vz);
  out.coat = ALL_COATS;
  const k = KINDS[v.kind]!;
  if (v.coat >= 0 && !eyes.above && far < SIGHT.coat * k.open * reach && bright >= SIGHT.dim) out.coat = 1 << v.coat; // prettier-ignore
  out.plate = "?????";
  if (!eyes.above && far < SIGHT.someplate && bright >= SIGHT.dim) {
    // Only from before or behind.
    const off = Math.abs(Math.cos(turnTo(v.yaw, Math.atan2(eyes.z - v.z, eyes.x - v.x))));
    if (off > 0.6) out.plate = far < SIGHT.plate ? v.plate.padEnd(5, " ") : `${v.plate.slice(0, 2)}???`; // prettier-ignore
  }
  return true;
}
/** The same of somebody on foot. */
export function seeWalker(
  out: Seen,
  city: City,
  light: Light,
  eyes: Eyes,
  x: number,
  z: number,
  vx: number,
  vz: number,
  coat: number,
): boolean {
  // prettier-ignore
  const far = Math.hypot(x - eyes.x, z - eyes.z);
  if (far > SIGHT.far * 0.8 * light.air || !inView(eyes, x, z) || !open(city, eyes, x, z)) return false; // prettier-ignore
  const bright = lightAt(city, light, eyes, x, z);
  const reach = 0.35 + 0.65 * Math.min(1, bright * 1.6);
  if (far > SIGHT.far * 0.8 * reach) return false;
  out.far = far;
  out.foot = true;
  out.colour = ALL_PAINTS;
  out.kind = ALL_KINDS;
  out.plate = "?????";
  out.way = wayOf(vx, vz);
  out.coat = far < SIGHT.coat * reach && bright >= SIGHT.dim ? 1 << coat : ALL_COATS;
  return true;
}
export const nothing = (): Seen => ({ colour: ALL_PAINTS, kind: ALL_KINDS, coat: ALL_COATS, plate: "?????", way: -1, foot: false, far: 0 }); // prettier-ignore
