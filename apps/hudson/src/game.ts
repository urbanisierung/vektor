import type { Engine } from "@vektor/engine";
import { openCity } from "@vektor/hudson-wasm";
import type { GameParts, Session, Sim } from "@vektor/shell";
import { createCamera } from "./aircraft/camera";
import { createAircraft } from "./aircraft/model";
import { createGround } from "./city/ground";
import { createStream } from "./city/stream";
import { createAir } from "./life/air";
import { createLife } from "./life";
import { createPlay } from "./play/flow";
import { loadSettings } from "./play/settings";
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
  const weather = createWeather(params);
  const settings = loadSettings();
  const city = openCity(sim);
  await createGround(engine, city);
  const stream = createStream(engine, city);
  const camera = createCamera(engine.camera, sim);
  const life = createLife(engine, weather, still);
  const parts: Part[] = [
    createSky(engine, params),
    createAircraft(engine, sim),
    life,
    createAir(engine, sim),
  ];
  let play: ReturnType<typeof createPlay> | undefined;
  if (still) {
    document.getElementById("loading")?.remove();
    // A still waits for everything that it can see.
    sim.view(1);
    camera.update(0);
    await stream.settle(params);
    await life.settle();
  } else {
    const root = document.getElementById("hud")!;
    play = createPlay({ root, sim, session, weather, settings, city, camera: engine.camera });
    session.paused = false;
  }
  return {
    // A still has its controls from the query and never asks.
    controls: (out) => play?.controls(out),
    update({ dt, time }) {
      advance(weather, session.paused ? 0 : dt);
      camera.update(dt);
      if (play && settings.reducedMotion) engine.camera.roll = 0;
      stream.update();
      for (const part of parts) part.update(dt, time);
      play?.update(dt);
    },
  };
}
