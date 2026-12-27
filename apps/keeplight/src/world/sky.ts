/** A clear night with a high moon. */
import type { Engine } from "@vektor/engine";

export function setSky({ environment }: Engine): void {
  environment.night = 1;
  environment.lamps = 1;
  environment.sun.direction.splice(0, 3, 0.46, 0.68, 0.57);
  environment.sun.color.splice(0, 3, 1.75, 2.15, 2.95);
  environment.sky = 0.5;
  environment.exposure = 1.25;
  environment.fogColor.fill(0);
  environment.fogDensity = 0.00035;
  Object.assign(environment.mist, { density: 0.0028, height: 2, depth: 9 });
  environment.clouds = 0.16;
  environment.drift[0] = 2600;
  environment.drift[1] = 900;
  environment.wind[0] = 2.2;
  environment.wind[1] = 1.4;
  environment.wetness = 0;
  environment.rain = 0;
}
