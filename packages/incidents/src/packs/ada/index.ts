/** Incidents 1, 4 and 7. One file per incident next to this one. Brief: docs/plan/crashloop/directors.md. */
import type { Pack } from "../../format";
import { FIRST_DAY } from "./first-day";
import { FULL_DISK } from "./full-disk";
import { PAGES } from "./pages";
import { PEOPLE } from "./shared";

export const ADA: Pack = {
  author: "ada",
  characters: PEOPLE,
  incidents: [FIRST_DAY, FULL_DISK],
  pages: PAGES,
};
