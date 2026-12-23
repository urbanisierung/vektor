/** Incidents 3, 6 and 9. One file per incident next to this one. Brief: docs/plan/crashloop/directors.md. */
import type { Pack } from "../../format";
import { CAST } from "./cast";
import { MUSICAL_CHAIRS } from "./musical-chairs";
import { NOBODY_ANSWERS } from "./nobody-answers";
import { MUSICAL_CHAIRS_PAGES, NOBODY_ANSWERS_PAGES } from "./pages";

export const CLEO: Pack = {
  author: "cleo",
  characters: CAST,
  incidents: [NOBODY_ANSWERS, MUSICAL_CHAIRS],
  pages: [...NOBODY_ANSWERS_PAGES, ...MUSICAL_CHAIRS_PAGES],
};
