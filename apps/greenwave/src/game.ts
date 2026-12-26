import type { Engine } from "@vektor/engine";
import { openDesk, openLate } from "@vektor/greenwave-wasm";
import { createStream } from "@vektor/hudson/city";
import { createGround } from "@vektor/hudson/ground";
import { createLandmarks } from "@vektor/hudson/landmarks";
import { createSky } from "@vektor/hudson/sky";
import { loadSurfaces } from "@vektor/hudson/surfaces";
import { createWeather, type Weather } from "@vektor/hudson/weather";
import type { GameParts, Session, Sim } from "@vektor/shell";
import { createCars } from "./cars";
import { createTraffic } from "./cars/traffic";
import { NEW_YORK } from "./course/new-york";
import { PASSAGES } from "./course/passages";
import type { Part, Stage } from "./part";
import { createPlay } from "./play";
import { createPhantom } from "./play/phantom";
import { createDeck } from "./street/deck";
import { createGates } from "./street/gates";
import { createLamps } from "./street/lamps";
import { createSignals } from "./street/signals";
import { createWalls } from "./street/walls";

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

/** For stills: `?shot=own&s=1500&speed=60&ticks=90`, the computer drives; `rivals`, `level`, `seed`, `camera=cockpit`, `race`: tick by tick from the grid. */
export function stage(sim: Sim, params: URLSearchParams): void {
  const n = (key: string, fallback: number): number => Number(params.get(key) ?? fallback);
  const desk = openDesk(sim);
  sim.solo(0, 1, 0, n("seed", 1));
  desk.race(n("rivals", 5), n("level", 0.5));
  desk.autopilot(params.has("shot") || params.has("auto"));
  if (params.has("s")) desk.put(n("s", 0), n("speed", 45));
}

export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  weather = weatherOf(location.search);
  if (!still) stage(sim, params);
  const course = NEW_YORK;
  const all: Stage = {
    engine,
    sim,
    session,
    desk: openDesk(sim),
    course,
    late: openLate(sim, course.signals.length),
    params,
    still,
    view: { inside: false },
  };
  const nothing = (): void => {};
  await Promise.all([
    loadSurfaces(engine),
    createGround(engine, { land: nothing, landmarks: nothing }),
  ]);
  const stream = createStream(
    engine,
    { tile: nothing },
    PASSAGES,
    // The bridge's own road and the tracks beside it: `street/deck.ts` lays a wider one over them.
    course.points.filter((p) => p.deck).map((p) => [p.x, p.z] as const),
  );
  const landmarks = createLandmarks(engine, params);
  createDeck(all);
  createGates(all);
  const phantom = createPhantom(all);
  const play = createPlay(all, phantom);
  // The camera first: others ask where it stands.
  const parts: Part[] = [
    play,
    phantom,
    createWalls(all),
    createSignals(all),
    createCars(all),
    createTraffic(all),
    createLamps(all),
  ];
  const sky = createSky(engine, weather, params);
  let frames = 0;
  return {
    controls: play.controls,
    async settle() {
      await stream.settle();
      await landmarks.settle();
    },
    update(frame) {
      // The second frame comes when the first one is drawn: shaders are ready by then.
      if (frames < 2 && ++frames === 2) document.getElementById("loading")?.remove();
      engine.lights.count = 0;
      if (!still) stream.update();
      for (const part of parts) part.update(frame);
      landmarks.update(frame.dt, frame.time);
      sky.update(frame.dt, frame.time);
    },
  };
}
