/** Incidents 2, 5 and 8. One file per incident next to this one. Brief: docs/plan/crashloop/directors.md. */
import type { Pack } from "../../format";
import { FRIDAY_DEPLOY, FRIDAY_PAGES } from "./friday-deploy";

export const BRUNO: Pack = {
  author: "bruno",
  incidents: [FRIDAY_DEPLOY],
  pages: [...FRIDAY_PAGES],
};
