/** Along the Tiber and in the Vatican. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { BASILICA } from "./basilica";
import { BRIDGES } from "./bridges";
import { CASTEL } from "./castel";
import { PASSETTO } from "./passetto";
import { SQUARE } from "./square";

export const TIBER: readonly Model[] = [CASTEL, BASILICA, SQUARE, PASSETTO, ...BRIDGES];
