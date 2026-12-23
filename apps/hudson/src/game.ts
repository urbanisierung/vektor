import type { Engine } from "@vektor/engine";
import { openCity } from "@vektor/hudson-wasm";
import type { GameParts, Session, Sim } from "@vektor/shell";
import { createAircraft } from "./aircraft";
import { createGround } from "./city/ground";
import { createStream } from "./city/stream";
import { createAir } from "./life/air";
import { createLife } from "./life";
import { createPlay } from "./play/flow";
import { loadSettings } from "./play/settings";
import { createSky } from "./sky";
import { loadSurfaces } from "./surfaces";
import { advance, createWeather, type Weather } from "./weather";

/** Every part of the picture: `update` runs once per frame, after `sim.view`, and must not allocate. */
export interface Part {
  update(dt: number, time: number): void;
}

let weather: Weather;
/** For stills, several in one load: `shot=harbour@hour=8;sky=fog,midtown@hour=20`. */
export function retune(says: string): void {
  Object.assign(weather, createWeather(new URLSearchParams(says.replaceAll(";", "&"))));
}

export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  weather = createWeather(params);
  const settings = loadSettings();
  const city = openCity(sim);
  const [textures] = await Promise.all([loadSurfaces(engine), createGround(engine, city)]);
  // `?hangar`: without the city, for quick stills of the aircraft.
  const stream = params.has("hangar") ? null : createStream(engine, city);
  const aircraft = createAircraft({ engine, sim, city, weather, textures, params });
  const life = params.has("hangar") ? null : createLife(engine, weather, still);
  const parts: Part[] = [createSky(engine, weather, params)];
  if (life) parts.push(life, createAir(engine, sim));
  let play: ReturnType<typeof createPlay> | undefined;
  const bench = params.has("bench") ? (await import("./bench")).createBench(engine) : undefined;
  if (bench) {
    // The flight begins with everything there that its first picture shows.
    bench.fly();
    await stream?.settle(params);
    bench.begin();
  }
  if (still) {
    document.getElementById("loading")?.remove();
    // A still waits for everything that it can see.
    sim.view(1);
    aircraft.update(0, 0);
    await stream?.settle(params);
    await life?.settle();
  } else if (bench) {
    document.getElementById("loading")?.remove();
    session.paused = false;
  } else {
    const root = document.getElementById("hud")!;
    play = createPlay({ root, sim, session, weather, settings, city, camera: engine.camera });
    session.paused = false;
  }
  return {
    // A still has its controls from the query and never asks; the speed test flies by itself.
    controls: (out) => play?.controls(out),
    bench: bench?.overlay,
    update({ dt, time }) {
      if (!still) advance(weather, session.paused ? 0 : dt);
      // Lamps that move or burn by the hour are put there anew by every part.
      engine.lights.count = 0;
      aircraft.update(dt, time);
      bench?.fly();
      if (play && settings.reducedMotion) engine.camera.roll = 0;
      stream?.update();
      for (const part of parts) part.update(dt, time);
      play?.update(dt);
    },
  };
}
