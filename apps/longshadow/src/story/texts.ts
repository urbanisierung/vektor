/** Everything that is said, in one place for the runner, the check and the journal. */
import { PAGES } from "./journal";
import { NOTES } from "./notes";
import { dov, emmet, halla, marit, pim } from "./talks/east";
import { bram, nettie } from "./talks/haverley";
import { ines, oda } from "./talks/needle";
import { sallow } from "./talks/sallow";
import { aune, corvin, jory } from "./talks/west";
import type { Talk } from "./types";
import { VOICES } from "./voices";

export const TALKS: readonly Talk[] = [
  bram,
  nettie,
  corvin,
  jory,
  aune,
  halla,
  emmet,
  marit,
  dov,
  pim,
  oda,
  ines,
  ...sallow,
];
export { NOTES, PAGES, VOICES };
