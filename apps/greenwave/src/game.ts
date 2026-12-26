import type { Engine } from "@vektor/engine";
import { createStream } from "@vektor/hudson/city";
import { createGround } from "@vektor/hudson/ground";
import { createLandmarks } from "@vektor/hudson/landmarks";
import { createSky } from "@vektor/hudson/sky";
import { loadSurfaces } from "@vektor/hudson/surfaces";
import { createWeather, type Weather } from "@vektor/hudson/weather";
import type { GameParts, Session, Sim } from "@vektor/shell";
import { PASSAGES } from "./course/passages";

/** Every part of the picture: `update` runs once per frame, after `sim.view`, and must not allocate. */
export interface Part {
  update(dt: number, time: number): void;
}

/** A night in October after the rain, unless the query wants another one. */
const NIGHT = "hour=21.5&sky=scattered&wetness=0.6";

const weatherOf = (says: string): Weather => {
  const params = new URLSearchParams(NIGHT);
  for (const [key, value] of new URLSearchParams(says)) params.set(key, value);
  return createWeather(params);
};
let weather: Weather;
/** For stills, several in one load: `shot=at:900@hour=8;sky=fog,at:2400`. */
export function retune(says: string): void {
  Object.assign(weather, weatherOf(says.replaceAll(";", "&")));
}

export async function create(
  engine: Engine,
  _sim: Sim,
  _session: Session,
  still: boolean,
): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  weather = weatherOf(location.search);
  const nothing = (): void => {};
  await Promise.all([
    loadSurfaces(engine),
    createGround(engine, { land: nothing, landmarks: nothing }),
  ]);
  const stream = createStream(engine, { tile: nothing }, PASSAGES);
  const landmarks = createLandmarks(engine, params);
  const parts: Part[] = [createSky(engine, weather, params), landmarks];
  return {
    controls: nothing,
    async settle() {
      await stream.settle();
      await landmarks.settle();
    },
    update({ dt, time }) {
      engine.lights.count = 0;
      if (!still) stream.update();
      for (const part of parts) part.update(dt, time);
    },
  };
}
