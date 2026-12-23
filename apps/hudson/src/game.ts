import type { Engine } from "@vektor/engine";
import { createDevices } from "@vektor/engine";
import { openCity } from "@vektor/hudson-wasm";
import type { GameParts, Session, Sim } from "@vektor/shell";
import { createCamera } from "./aircraft/camera";
import { createAircraft } from "./aircraft/model";
import { createGround } from "./city/ground";
import { createStream } from "./city/stream";
import { createControls } from "./play/controls";
import { createHud } from "./play/hud";
import { createSky } from "./sky";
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
  await createGround(engine, city);
  const stream = createStream(engine, city);
  const camera = createCamera(engine.camera, sim);
  // Hour and weather: every part that needs them is given this one object.
  const weather = createWeather(params);
  const parts: Part[] = [createSky(engine, weather, params), createAircraft(engine, sim)];
  const controls = createControls(createDevices());
  if (still) {
    // A still waits for everything that it can see.
    sim.view(1);
    camera.update(0);
    await stream.settle(params);
  } else {
    parts.push(createHud(document.getElementById("hud")!, sim));
    session.paused = false;
  }
  return {
    controls: controls.read,
    update({ dt, time }) {
      camera.update(dt);
      stream.update();
      if (!still) advance(weather, dt);
      for (const part of parts) part.update(dt, time);
    },
  };
}
