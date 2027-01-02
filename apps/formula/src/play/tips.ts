/** One line when something is felt for the first time, and never again. What it says is what the sim has just done. */
import { Car, CAR_STRIDE, compoundOf, Help, Own, OWN_AT, Word } from "@vektor/formula-wasm";
import { COMPOUNDS } from "./hud";

export interface Tip {
  id: string;
  says: string;
  /** Seconds that it has to last. */
  lasts: number;
  /** Moments count together: for what comes and goes within a tick. */
  adds?: boolean;
  felt(floats: Float32Array, words: Uint32Array, o: number, help: number): boolean;
}
const highest = (f: Float32Array, at: number): number =>
  Math.max(f[at]!, f[at + 1]!, f[at + 2]!, f[at + 3]!);
const lowest = (f: Float32Array, at: number): number =>
  Math.min(f[at]!, f[at + 1]!, f[at + 2]!, f[at + 3]!);

export const TIPS: readonly Tip[] = [
  {
    id: "cold",
    says: "Cold tyres hold less: brake early on this lap",
    lasts: 1,
    felt: (f, w, o) => {
      const ideal = COMPOUNDS[compoundOf(w[Word.status + w[Word.own]!]!)]!.ideal;
      const mean = (f[o + Car.skin]! + f[o + Car.skin + 1]!) / 2;
      return f[o + Car.speed]! > 15 && f[OWN_AT + Own.time]! < 40 && mean < ideal - 15;
    },
  },
  {
    id: "lock",
    says: "A locked wheel: ease the brake until it turns again",
    lasts: 0.25,
    felt: (f, _, o) =>
      f[o + Car.speed]! > 15 && f[o + Car.brake]! > 0.2 && lowest(f, o + Car.along) < -5,
  },
  {
    id: "flat",
    says: "A flat spot: it shakes until you change tyres",
    lasts: 0.5,
    felt: (f, _, o) => highest(f, o + Car.flat) > 0.15,
  },
  {
    id: "wake",
    says: "Close behind, the air is torn: the front grips less in bends",
    lasts: 0.8,
    felt: (f, _, o) => f[o + Car.speed]! > 45 && f[o + Car.wake]! > 0.15,
  },
  {
    id: "spin",
    says: "Wheelspin: less throttle until the car is straight",
    lasts: 0.35,
    felt: (f, _, o, help) =>
      !(help & Help.traction) &&
      f[o + Car.speed]! > 12 &&
      (f[o + Car.along + 2]! > 2.5 || f[o + Car.along + 3]! > 2.5),
  },
  {
    id: "floor",
    says: "The floor hit the road: raise the car in its setup",
    // A car set low strikes so often in a lap or two, one in the middle hardly in a race.
    lasts: 1,
    adds: true,
    felt: (f, _, o) =>
      f[o + Car.speed]! > 30 && f[o + Car.floor]! > 0.6 && f[OWN_AT + Own.height]! < 1,
  },
  {
    id: "dirt",
    says: "Crumbs on the tyres: they grip again after a bend or two",
    lasts: 0.5,
    felt: (f, _, o) => highest(f, o + Car.dirt) > 0.5,
  },
];

/** Seconds between two of them. */
const REST = 15;

export function createTips(
  told: { has(id: string): boolean; add(id: string): void },
  say: (text: string, seconds: number) => void,
  tips: readonly Tip[] = TIPS,
): (dt: number, floats: Float32Array, words: Uint32Array, help: number) => void {
  const since = new Float32Array(tips.length);
  let rest = 3;
  return (dt, floats, words, help) => {
    rest -= dt;
    const o = words[Word.own]! * CAR_STRIDE;
    for (let i = 0; i < tips.length; i++) {
      const tip = tips[i]!;
      if (tip.felt(floats, words, o, help)) since[i]! += dt;
      else if (!tip.adds) since[i] = 0;
      if (since[i]! < tip.lasts || rest > 0 || told.has(tip.id)) continue;
      told.add(tip.id);
      rest = REST;
      say(tip.says, 6);
      return;
    }
  };
}
