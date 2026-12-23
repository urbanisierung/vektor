import type { Engine } from "@vektor/engine";
import { createDevices } from "@vektor/engine";
import { openCity } from "@vektor/hudson-wasm";
import type { GameParts, Session, Sim } from "@vektor/shell";
import { createCamera } from "./aircraft/camera";
import { createAircraft } from "./aircraft/model";
import { createGround } from "./city/ground";
import { createStream } from "./city/stream";
import { createLife } from "./life";
import { createControls } from "./play/controls";
import { createHud } from "./play/hud";
import { createSky } from "./sky";
import { createWeather } from "./weather";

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
  await createGround(engine, city);
  const stream = createStream(engine, city);
  const camera = createCamera(engine.camera, sim);
  const weather = createWeather(params);
  const life = createLife(engine, weather, still);
  const parts: Part[] = [createSky(engine, params), createAircraft(engine, sim), life];
  const controls = createControls(createDevices());
  if (still) {
    // A still waits for everything that it can see.
    sim.view(1);
    camera.update(0);
    await stream.settle(params);
    await life.settle();
  } else {
    parts.push(createHud(document.getElementById("hud")!, sim));
    session.paused = false;
  }
  return {
    controls: controls.read,
    update({ dt, time }) {
      camera.update(dt);
      stream.update();
      for (const part of parts) part.update(dt, time);
    },
  };
}
