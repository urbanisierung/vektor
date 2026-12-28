/** Who crosses at red in Vienna: a dark taxi with its sign, a white van, a red bus with a white band. */
import type { Vehicles } from "../../cars/traffic";
import { parisian } from "../paris/traffic";

export const viennese = (): Vehicles => ({
  looks: parisian().looks,
  paints: [
    [0.03, 0.035, 0.045],
    [0.62, 0.62, 0.6],
    [0.45, 0.012, 0.015],
  ],
});
