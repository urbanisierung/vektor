import type { Engine } from "@vektor/engine";
import { chooseCity, openDesk, openLate } from "@vektor/greenwave-wasm";
import { createStream } from "@vektor/hudson/city";
import { createGround } from "@vektor/hudson/ground";
import { createLandmarks } from "@vektor/hudson/landmarks";
import { createSky } from "@vektor/hudson/sky";
import { loadSurfaces } from "@vektor/hudson/surfaces";
import { createWeather, type Weather } from "@vektor/hudson/weather";
import { type Land, readLand } from "@vektor/newyork/tile";
import {
  breathe,
  type GameFrame,
  type GameParts,
  inTurn,
  type Session,
  type Sim,
} from "@vektor/shell";
import { heightOf } from "./course/land";
import { createCars } from "./cars";
import { createTraffic } from "./cars/traffic";
import { CITIES, cityOf } from "./cities";
import type { Part, Stage } from "./part";
import { createPlay } from "./play";
import { ghostOfLink } from "./play/ghost";
import { createPhantom } from "./play/phantom";
import { load } from "./play/save";
import { createGates } from "./street/gates";
import { createWalls } from "./street/walls";

const number = cityOf(
  ghostOfLink()?.city,
  new URLSearchParams(location.search).get("city"),
  load(globalThis.localStorage).city,
);
/** Everything else of the other cities stays on the server. */
export const { CITY } = await CITIES[number]!.load();

const weatherOf = (says: string): Weather => {
  const params = new URLSearchParams(CITY.weather);
  for (const [key, value] of new URLSearchParams(says)) params.set(key, value);
  return createWeather(params);
};
let weather: Weather;
/** For stills, several in one load: `shot=at:900@hour=8;sky=fog,at:2400`. */
export function retune(says: string): void {
  Object.assign(weather, weatherOf(says.replaceAll(";", "&")));
}

/** For stills: lamps and weather of where the picture is taken, not of where the car stands. */
export let relight = (): void => {};

/** For stills: `?shot=own&s=1500&speed=60&ticks=90`, the computer drives; `rivals`, `level`, `seed`, `camera=cockpit`, `race`: tick by tick from the grid. */
export function stage(sim: Sim, params: URLSearchParams): void {
  const n = (key: string, fallback: number): number => Number(params.get(key) ?? fallback);
  const desk = openDesk(sim);
  chooseCity(sim, number);
  sim.solo(0, 1, 0, n("seed", 1));
  desk.race(n("rivals", 5), n("level", 0.5));
  desk.autopilot(params.has("shot") || params.has("auto"));
  if (params.has("s")) desk.put(n("s", 0), n("speed", 45));
}

const nothing = (): void => {};

export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  weather = weatherOf(location.search);
  if (!still) stage(sim, params);
  const {
    base,
    course,
    fronts,
    landmarks: models,
    ownBridges,
    passages,
    reach,
    surfaces,
    town,
  } = CITY;
  let land: Land | undefined;
  const all: Stage = {
    engine,
    sim,
    session,
    desk: openDesk(sim),
    course,
    city: number,
    late: openLate(sim, course.signals.length),
    params,
    weather,
    ground: (x, z) => (land ? heightOf(land, x, z) : 0),
    still,
    view: { inside: false },
  };
  await Promise.all([
    loadSurfaces(engine, surfaces),
    createGround(
      engine,
      { land: (bytes) => void (land = readLand(Uint8Array.from(bytes))), landmarks: nothing },
      base,
    ),
  ]);
  if (fronts) engine.setCityFronts(fronts);
  await breathe();
  const stream = createStream(
    engine,
    { tile: nothing },
    passages,
    // The bridge's own road and the tracks beside it: the city lays a wider one over them.
    [...course.points.filter((p) => p.deck).map((p) => [p.x, p.z] as const), ...(CITY.bare ?? [])],
    {
      base,
      // No posts of other roads on the course, no parapets across it.
      ...(town && {
        town: {
          ...town,
          free: course.points
            .filter((p, i) => (!p.deck || ownBridges) && i % 2 === 0)
            .map(({ x, z, half }) => [x, z, half + 1] as const),
          // Some rivers of the map reach under the streets beside them.
          dry: course.points
            .filter((p, i) => !p.deck && i % 2 === 0)
            .map(({ x, z, half }) => [x, z, half + 1] as const),
        },
      }),
      ...(reach && { reach }),
    },
  );
  const landmarks = await inTurn(() => createLandmarks(engine, params, models));
  const own = await inTurn(() => CITY.build(all));
  await inTurn(() => createGates(all));
  const phantom = await inTurn(() => createPhantom(all));
  const play = createPlay(all, phantom);
  // The camera first: others ask where it stands.
  const parts: Part[] = [
    play,
    phantom,
    await inTurn(() => createWalls(all)),
    await inTurn(() => createCars(all)),
    await inTurn(() => createTraffic(all, CITY.traffic)),
    ...own,
  ];
  const sky = createSky(engine, weather, params);
  let waits = true; // the loading picture is still there
  let last: GameFrame | undefined;
  relight = () => {
    if (!last) return;
    engine.lights.count = 0;
    for (const part of parts) if (part !== play) part.update(last);
    sky.update(0, last.time);
  };
  return {
    controls: play.controls,
    async settle() {
      await stream.settle();
      await landmarks.settle();
    },
    update(frame) {
      last = frame;
      if (waits && frame.drawn) {
        waits = false;
        document.getElementById("loading")?.remove();
      }
      engine.lights.count = 0;
      if (!still) stream.update();
      for (const part of parts) part.update(frame);
      landmarks.update(frame.dt, frame.time);
      sky.update(frame.dt, frame.time);
    },
  };
}
