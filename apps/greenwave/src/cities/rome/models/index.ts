/** Its landmarks as models, shared with Hudson: apps/hudson/src/landmarks/rome. A mark in packages/cities/places needs its model there. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { ROME } from "@vektor/hudson/landmarks/rome";

/** Three seconds and a half at full speed: phones hold the close shapes of less of the city, and a whole race stays under 160 MB. */
const AHEAD = 300;

export const MODELS: readonly Model[] = ROME.map((model) => ({ ahead: AHEAD, ...model }));
