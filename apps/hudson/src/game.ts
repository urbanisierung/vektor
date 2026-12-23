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
  const parts: Part[] = [createSky(engine, params), createAircraft(engine, sim)];
  const controls = createControls(createDevices());
  const bench = params.has("bench") ? (await import("./bench")).createBench(engine) : undefined;
  if (bench) {
    // The flight begins with everything there that its first picture shows.
    bench.fly();
    await stream.settle();
    bench.begin();
  }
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
    bench: bench?.overlay,
    settle: () => stream.settle(),
    update({ dt, time }) {
      camera.update(dt);
      bench?.fly();
      stream.update();
      for (const part of parts) part.update(dt, time);
    },
  };
}
