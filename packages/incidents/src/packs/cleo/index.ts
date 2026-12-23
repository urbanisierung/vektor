/** Incidents 3, 6 and 9. One file per incident next to this one. Brief: docs/plan/crashloop/directors.md. */
import type { Pack } from "../../format";
import { CAST } from "./cast";
import { EXPIRED } from "./expired";
import { MUSICAL_CHAIRS } from "./musical-chairs";
import { NOBODY_ANSWERS } from "./nobody-answers";
import { EXPIRED_PAGES, MUSICAL_CHAIRS_PAGES, NOBODY_ANSWERS_PAGES } from "./pages";

export const CLEO: Pack = {
  author: "cleo",
  characters: CAST,
  incidents: [NOBODY_ANSWERS, MUSICAL_CHAIRS, EXPIRED],
  pages: [...NOBODY_ANSWERS_PAGES, ...MUSICAL_CHAIRS_PAGES, ...EXPIRED_PAGES],
};
