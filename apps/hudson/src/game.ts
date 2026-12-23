import type { Engine } from "@vektor/engine";
import { createDevices } from "@vektor/engine";
import { openCity } from "@vektor/hudson-wasm";
import type { GameParts, Session, Sim } from "@vektor/shell";
import { createAircraft } from "./aircraft";
import { bindCamera } from "./aircraft/camera";
import { createGround } from "./city/ground";
import { createStream } from "./city/stream";
import { createControls } from "./play/controls";
import { createHud } from "./play/hud";
import { createSky } from "./sky";
import { loadSurfaces } from "./surfaces";
import { advance, createWeather } from "./weather";

/** Every part of the picture: `update` runs once per frame, after `sim.view`, and must not allocate. */
export interface Part {
  update(dt: number, time: number): void;
}

export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  const city = openCity(sim);
  const [textures] = await Promise.all([loadSurfaces(engine), createGround(engine, city)]);
  // `?hangar`: without the city, for quick stills of the aircraft.
  const stream = params.has("hangar") ? null : createStream(engine, city);
  const weather = createWeather(params);
  const aircraft = createAircraft({ engine, sim, city, weather, textures, params, session });
  const parts: Part[] = [createSky(engine, params)];
  const controls = createControls(createDevices());
  let cameraKeys: ((dt: number) => void) | null = null;
  if (still) {
    // A still waits for everything that it can see.
    sim.view(1);
    aircraft.update(0, 0);
    await stream?.settle(params);
  } else {
    parts.push(createHud(document.getElementById("hud")!, sim));
    session.paused = false;
    cameraKeys = bindCamera(aircraft.camera, document.getElementById("view")!);
  }
  return {
    controls: controls.read,
    update({ dt, time }) {
      cameraKeys?.(dt);
      advance(weather, aircraft.camera.frozen ? 0 : dt);
      // Lamps that move or burn by the hour are put there anew by every part.
      engine.lights.count = 0;
      aircraft.update(dt, time);
      stream?.update();
      for (const part of parts) part.update(dt, time);
    },
  };
}
