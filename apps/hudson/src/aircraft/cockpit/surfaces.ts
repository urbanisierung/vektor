import type { SurfaceSet } from "../../surfaces";
import { drawChart, drawDials } from "./faces";
import wgsl from "./surfaces.wgsl?raw";

/** Layers of the cockpits, with the metres that one repeat covers. At most 12 for all three. */
export const COCKPIT: SurfaceSet = {
  layers: {
    leather: 0.4,
    cloth: 0.12,
    carpet: 0.3,
    /** Worn enamel of panels and metal trim. */
    panel: 0.5,
    dials: 1,
    /** Black until a moving map writes into its top left corner. */
    gps: 1,
    chart: 1,
  },
  wgsl,
  drawn: {
    dials: drawDials,
    gps: (c) => {
      c.fillStyle = "#04070a";
      c.fillRect(0, 0, 1024, 1024);
    },
    chart: drawChart,
  },
};
