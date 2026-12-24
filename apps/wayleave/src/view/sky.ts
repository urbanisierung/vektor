/** Light and air: a clear late morning. `?sun=40&from=200` puts the sun by hand: degrees up, and its bearing. */
import type { Part, Setup } from "../game";

export function createSky({ engine, params }: Setup): Part {
  const { environment } = engine;
  const up = (Number(params.get("sun") ?? 38) * Math.PI) / 180;
  const from = (Number(params.get("from") ?? 215) * Math.PI) / 180;
  environment.air = {
    hazeDepth: 1200,
    cover: 0.25,
    base: 1500,
    top: 2100,
    fog: 0,
    fogTop: 60,
    snow: 0,
    lying: 0,
    glow: 0,
  };
  environment.fogColor.fill(0);
  environment.sun.direction[0] = Math.sin(from) * Math.cos(up);
  environment.sun.direction[1] = Math.sin(up);
  environment.sun.direction[2] = -Math.cos(from) * Math.cos(up);
  environment.sun.color[0] = 3.9;
  environment.sun.color[1] = 3.6;
  environment.sun.color[2] = 3.2;
  environment.sky = 2.9;
  environment.rain = 0;
  environment.wetness = 0;
  environment.clouds = 0.4;
  environment.fogDensity = 0.00005;
  environment.wind[0] = 3;
  return { update() {} };
}
