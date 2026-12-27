import type { Circuit } from "./circuit";
import { SAOPAULO } from "./saopaulo";
import { MONTREAL } from "./montreal";
import { ZANDVOORT } from "./zandvoort";
import { SAKHIR } from "./sakhir";
import { AUSTIN } from "./austin";
import { MONZA } from "./monza";
import { SILVERSTONE } from "./silverstone";
import { SPA } from "./spa";
import { SPIELBERG } from "./spielberg";
import { SUZUKA } from "./suzuka";

export type { Circuit, Medals } from "./circuit";

/** In the order of `FACTS` in crates/formula/src/track.rs, which is that of the championship. */
export const CIRCUITS: readonly [Circuit, ...Circuit[]] = [
  SPIELBERG,
  SILVERSTONE,
  MONZA,
  SUZUKA,
  SPA,
  SAOPAULO,
  MONTREAL,
  ZANDVOORT,
  SAKHIR,
  AUSTIN,
];
