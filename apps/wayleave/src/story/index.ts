import { firstStreet } from "./first-street";
import type { Tale } from "./tale";

export type { Line, Tale, Voice } from "./tale";
/** By the scenario's number; 0 is free play and has none. */
export const TALES: Readonly<Record<number, Tale>> = { 1: firstStreet };
