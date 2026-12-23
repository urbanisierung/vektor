import type { SurfaceSet } from "../surfaces";
import wgsl from "./surfaces.wgsl?raw";

/** Layers of the aircraft, with the metres that one repeat covers. At most 14. */
export const AIRCRAFT: SurfaceSet = {
  layers: {
    /** Painted sheet metal: rivets every 25 mm along seams, seams every half metre, oil-canning. u along the airflow. */
    skin: 1,
    /** The same with soot and oil drawn out along +u, for belly and flanks behind the engine. */
    "skin-oily": 1,
    /** Bare or matt metal, brushed and handled. */
    metal: 0.5,
    rubber: 0.25,
    /** Paint at a leading edge: chips down to the primer, dead insects. u along the edge. */
    chipped: 1,
    /** Exhaust steel, blued and browned along u. */
    heat: 0.5,
    /** Woven cloth for shirt and seats. */
    cloth: 0.25,
  },
  wgsl,
};
