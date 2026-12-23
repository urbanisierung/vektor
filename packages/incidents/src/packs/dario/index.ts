/** The finale and everything that belongs to the whole building. Brief: docs/plan/crashloop/directors.md. */
import type { Pack } from "../../format";
import { CAST } from "./cast";
import { PAGES } from "./pages";
import { TOAST_DAY } from "./toast-day";

export const DARIO: Pack = {
  author: "dario",
  incidents: [TOAST_DAY],
  characters: CAST,
  pages: PAGES,
};
