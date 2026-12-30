import type { Engine } from "@vektor/engine";
import { type GameParts, inTurn, type Session } from "@vektor/shell";
import type { City } from "@vektor/wayleave-wasm";
import { createCivic } from "./civic";
import { createBridges } from "./city/bridges";
import { createLand } from "./city/land";
import { createTown } from "./city/town";
import { createLife } from "./life";
import { createHands } from "./play/hands";
import { createHud } from "./play/hud";
import { createDesk } from "./play/learn";
import { stage } from "./play/stage";
import { createCamera } from "./view/camera";
import { loadSurfaces } from "./surfaces";
import { createPhoto } from "./view/photo";
import { createSky } from "./view/sky";
import { createTraffic } from "./traffic";

export interface Setup {
  engine: Engine;
  city: City;
  session: Session;
  /** No menu, no sound, everything loaded before the picture is taken. */
  still: boolean;
  params: URLSearchParams;
}
/** Every part of the picture: `update` runs once per frame, after the sim, and must not allocate. */
export interface Part {
  update(dt: number, time: number): void;
}

export async function create(setup: Setup): Promise<GameParts> {
  const { engine, city, session, still, params } = setup;
  // Before anything else listens for keys: while the page of keys is open they are all its own.
  const desk = still ? null : createDesk();
  await loadSurfaces(engine);
  const camera = createCamera(setup);
  const sky = createSky(setup);
  const land = await inTurn(() => createLand(setup));
  const town = await inTurn(() => createTown(setup));
  const bridges = await inTurn(() => createBridges(setup));
  const civic = await inTurn(() => createCivic(setup, sky));
  // `?bare`: no trees, lamps and animals, for quick stills of houses and streets.
  const life =
    still && params.has("bare") ? null : await inTurn(() => createLife(setup, sky, town));
  const traffic = await inTurn(() => createTraffic(setup, sky, town));
  const parts: Part[] = [sky, camera, land, town, bridges, civic, traffic];
  if (life) parts.push(life);
  const staged = still && params.has("hold") ? createHands(setup, camera) : null;
  if (staged) {
    staged.model = civic.ghost;
    parts.push(staged);
  }
  if (desk) {
    const hands = createHands(setup, camera);
    hands.model = civic.ghost;
    hands.cars = traffic.cars;
    const photo = createPhoto(setup, camera, sky);
    parts.push(hands, photo, createHud(setup, hands, camera, photo, desk));
    // For scripts/play.mjs, which has to find places of the world on the screen.
    if (params.has("probe")) Object.assign(globalThis, { probe: { city, camera, hands, engine } });
    session.paused = false;
  }
  return {
    controls() {},
    async settle() {
      await town.settle();
      await civic.settle();
      await life?.settle();
      await traffic.settle();
      if (staged) stage(staged, params);
    },
    update({ dt, time }) {
      engine.lights.count = 0;
      engine.beams.count = 0;
      city.refresh();
      for (const part of parts) part.update(dt, time);
    },
  };
}
