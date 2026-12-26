/** The pit building, race control, the stands at the pit wall and the start gantry. Names and places: `arrange.ts`. */
import type { Model } from "../kit";
import { controlTower, pitsEnd } from "./pits-ends";
import { garage } from "./pits-garage";
import { pitStand, startGantry, startLight } from "./pits-track";

const ten = (name: string, model: (i: number) => Model): [string, Model][] =>
  Array.from({ length: 10 }, (_, i) => [`${name}-${i}`, model(i)]);

export const PITS: Readonly<Record<string, Model>> = {
  ...Object.fromEntries([...ten("garage", garage), ...ten("pit-stand", pitStand)]),
  "pits-end": pitsEnd,
  "control-tower": controlTower,
  "start-gantry": startGantry,
  "start-light": startLight,
};
