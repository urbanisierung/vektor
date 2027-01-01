import type { Engine } from "@vektor/engine";
import { openCity } from "@vektor/hudson-wasm";
import { type GameParts, inTurn, type Session, type Sim } from "@vektor/shell";
import { createAircraft } from "./aircraft";
import { bindCamera } from "./aircraft/camera";
import { createGround } from "./city/ground";
import { createStream } from "./city/stream";
import { createLandmarks } from "./landmarks";
import { landmarksOf } from "./landmarks/sets";
import { createAir } from "./life/air";
import { createLife } from "./life";
import { createPlay } from "./play/flow";
import { createDrift } from "./play/jobs/drift";
import { loadSettings } from "./play/settings";
import { createGates } from "./school/gates";
import { createLamps } from "./school/lamps";
import { createCuts } from "./cuts";
import { createSky } from "./sky";
import { HERE } from "./places";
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
  const city = openCity(sim, HERE.sim);
  const [textures, cover] = await Promise.all([
    loadSurfaces(engine),
    createGround(engine, city, HERE.base, true, HERE.peaks),
  ]);
  // `?hangar`: without the city, for quick stills of the aircraft.
  const stream = params.has("hangar")
    ? null
    : await inTurn(() =>
        createStream(engine, city, [], [], {
          base: HERE.base,
          ...(HERE.town && { town: HERE.town }),
        }),
      );
  const aircraft = await inTurn(() =>
    createAircraft({ engine, sim, city, weather, textures, params, session, cover }),
  );
  const landmarks = await inTurn(() => createLandmarks(engine, params, landmarksOf(HERE)));
  const life = params.has("hangar") ? null : await inTurn(() => createLife(engine, weather, still));
  const parts: Part[] = [createSky(engine, weather, params, true), landmarks];
  if (life) parts.push(life, createAir(engine, sim));
  const cuts = createCuts(engine, weather);
  let cameraKeys: ((dt: number) => void) | null = null;
  let play: ReturnType<typeof createPlay> | undefined;
  const bench = params.has("bench") ? (await import("./bench")).createBench(engine) : undefined;
  if (bench) {
    // The flight begins with everything there that its first picture shows.
    bench.fly();
    await Promise.all([stream?.settle(), landmarks.settle()]);
    bench.begin();
  }
  if (still) {
    document.getElementById("loading")?.remove();
    // A still waits for everything that it can see.
    sim.view(1);
    aircraft.update(0, 0);
    await Promise.all([stream?.settle(params), landmarks.ready]);
    await life?.settle();
  } else if (bench) {
    document.getElementById("loading")?.remove();
    session.paused = false;
  } else {
    const root = document.getElementById("hud")!;
    // Before `createPlay`, which pauses a flight that is taken up again.
    session.paused = false;
    play = createPlay({
      root,
      sim,
      session,
      weather,
      settings,
      city,
      camera: engine.camera,
      views: aircraft.camera,
      craft: aircraft.craft,
    });
    const { coach, lost } = play;
    parts.push(
      createDrift(engine, lost),
      createGates(engine, {
        way: () => coach.way,
        field: () => coach.field!,
        ground: () => coach.ground,
        rotor: () => coach.lesson?.aircraft === 2,
      }),
      createLamps(engine, sim, {
        aids: () => coach.aids,
        field: () => coach.field!,
        ground: () => coach.ground,
        height: city.ground,
        spot: () => coach.lesson?.aircraft === 2 && !coach.finished && !coach.lesson.free,
      }),
    );
    cameraKeys = bindCamera(
      aircraft.camera,
      document.getElementById("view")!,
      () => navigator.getGamepads?.().find((p) => p !== null) ?? null,
    );
  }
  return {
    // A still has its controls from the query and never asks; the speed test flies by itself.
    controls: (out) => play?.controls(out),
    bench: bench?.overlay,
    save: () => play?.save(),
    async settle() {
      await stream?.settle();
      await landmarks.settle();
      await life?.settle();
    },
    update({ dt, time, drawn, cues }) {
      cameraKeys?.(dt);
      aircraft.camera.aspect = innerWidth / innerHeight;
      if (!still) advance(weather, session.paused ? 0 : dt);
      if (play) aircraft.camera.reducedMotion = settings.reducedMotion;
      // Lamps that move or burn by the hour are put there anew by every part.
      engine.lights.count = 0;
      aircraft.update(dt, time);
      bench?.fly();
      if (!still) stream?.update(); // `settle` has loaded all that a still shows
      for (const part of parts) part.update(dt, time);
      play?.update(dt, drawn, cues);
      cuts.update();
    },
  };
}
