import type { Model } from "@vektor/hudson/landmarks/model";
import { burgtor } from "./burgtor";
import { neueBurg, riders } from "./heldenplatz";
import { karlskirche } from "./karlskirche";
import { mariaTheresia } from "./maria-theresia";
import { kunsthistorisches, naturhistorisches } from "./museums";
import { opera } from "./opera";
import { relit } from "./relit";
import { secession } from "./secession";

export const SOUTH: readonly Model[] = [
  ...[secession, opera, burgtor, neueBurg, kunsthistorisches, naturhistorisches].map(relit),
  riders,
  mariaTheresia,
  karlskirche,
];
