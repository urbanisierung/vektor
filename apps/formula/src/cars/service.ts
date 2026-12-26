/**
 * The pit stop as a function of the seconds of work: what the jacks and wheels of a car do. The car (index.ts) and the
 * crew (show/crew.ts) both read it, so that they agree at any time, also when a replay seeks.
 */
import { CARS } from "@vektor/formula-wasm";

/** How far a jack raises its end of the car, metres. */
export const LIFT = 0.09;
/** Old wheels leave between these, new ones arrive between the next two. */
export const OFF = [0.45, 0.9] as const;
export const ON = [0.9, 1.4] as const;
/** A broken nose is off the car between these. */
export const NOSE = [2.4, 5.3] as const;

const ramp = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Seconds since the crew began: a penalty is waited out first. */
export const workTime = (stood: number, penalty: number): number => Math.max(0, stood - penalty);
export const liftAt = (t: number, front: boolean): number =>
  LIFT *
  (front
    ? ramp(0.1, 0.32, t) * (1 - ramp(1.8, 1.96, t))
    : ramp(0.13, 0.35, t) * (1 - ramp(1.86, 2.02, t)));
/** 0 the old wheel is on the hub, 1 it is away. */
export const offAt = (t: number): number => ramp(OFF[0], OFF[1], t);
/** 0 the new wheel waits, 1 it is on the hub. */
export const onAt = (t: number): number => ramp(ON[0], ON[1], t);
export const wheelOnCar = (t: number): boolean => t < OFF[0] || t >= ON[1];
export const noseOnCar = (t: number): boolean => t < NOSE[0] || t >= NOSE[1];

const served = new WeakMap<object, Uint8Array>();
/**
 * Per car, 1 while a crew is drawn at it: only then the car gives up its wheels and nose. Written by show/crew.ts.
 */
export function servedBy(sim: object): Uint8Array {
  let cars = served.get(sim);
  if (!cars) served.set(sim, (cars = new Uint8Array(CARS)));
  return cars;
}
