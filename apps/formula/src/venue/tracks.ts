import type { Venue } from "./plan";
import { SPIELBERG } from "./spielberg";

/** By the folder of the circuit under public/. */
export const VENUES: Readonly<Record<string, Venue>> = { spielberg: SPIELBERG };
