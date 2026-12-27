/** Who crosses at red: a cab in dark red, a van, a white bus. */
import { newYork, type Vehicles } from "../../../cars/traffic";

export const traffic = (): Vehicles => ({
  ...newYork(),
  paints: [
    [0.26, 0.012, 0.016],
    [0.12, 0.2, 0.3],
    [0.62, 0.64, 0.66],
  ],
});
