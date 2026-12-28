/** Ancient Rome and the white monument. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { ARCHES } from "./arches";
import { colosseum } from "./colosseum";
import { FORUM } from "./forum";
import { marcellus } from "./marcellus";
import { TEMPLES } from "./temples";
import { vittoriano } from "./vittoriano";

export const CENTRE: readonly Model[] = [
  colosseum,
  vittoriano,
  marcellus,
  ...TEMPLES,
  ...ARCHES,
  ...FORUM,
];
