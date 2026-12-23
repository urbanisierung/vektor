/** Incidents 2, 5 and 8. One file per incident next to this one. Brief: docs/plan/crashloop/directors.md. */
import type { Pack } from "../../format";
import { FRIDAY_DEPLOY, FRIDAY_PAGES } from "./friday-deploy";
import { TRAFFIC_JAM, TRAFFIC_PAGES } from "./traffic-jam";

export const BRUNO: Pack = {
  author: "bruno",
  incidents: [FRIDAY_DEPLOY, TRAFFIC_JAM],
  pages: [...FRIDAY_PAGES, ...TRAFFIC_PAGES],
};
