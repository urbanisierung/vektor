/** Life without a purpose: boats, sheep and cows, smoke and steam. */
import { type CrowdPatch, isLean } from "@vektor/engine";
import { CHUNKS, COVER_SIDE } from "@vektor/wayleave-wasm";
import type { Setup } from "../game";
import type { Sky } from "../view/sky";
import type { Living } from "./part";
import * as place from "./wildPlace";
import { LANES, shapes, THINGS } from "./wildShapes";

/** Seconds between looks at what has been built, and between readings of who lives and works there. */
const LOOK = 1.5;
const AGAIN = 20;

const show = (patch: CrowdPatch | null, on: boolean): void => {
  if (patch) patch.visible = on;
};

export function createWild({ engine, city }: Setup, sky: Sky): Living {
  const lean = isLean(engine.context.quality.tier);
  const crowd = engine.addCrowd({ shapes: shapes(lean), things: THINGS, lanes: LANES });
  const ground: place.Ground = { cover: city.cover(), side: COVER_SIDE, height: city.height };
  const rivers = place.waters(ground);
  const add = ({ data, min, max }: place.Records): CrowdPatch | null =>
    data.length ? crowd.add(data, min, max) : null;

  const water = place.boats(rivers, lean);
  const sailing = add(water.sailing);
  const moored = add(water.moored);
  const steam = add(water.steam);

  // What follows the city.
  let herds: CrowdPatch | null = null;
  let works: CrowdPatch | null = null;
  let chimneys: CrowdPatch | null = null;
  let seen = -1;
  let since = 0;
  let age = 0;

  const newest = (): number => {
    let sum = 0;
    for (let i = 0; i < city.versions.length; i++) sum += city.versions[i]!;
    return sum;
  };
  const build = (): void => {
    seen = newest();
    age = 0;
    const list: place.House[] = [];
    for (let chunk = 0; chunk < CHUNKS * CHUNKS; chunk++) {
      const { words, floats } = city.buildings(chunk);
      place.houses(list, words, floats);
    }
    const taken = place.built(list, city.roads().words);
    for (const patch of [herds, works, chimneys]) patch?.remove();
    herds = add(place.herds(ground, taken, lean));
    works = add(place.works(list));
    chimneys = add(place.chimneys(list, lean));
  };

  const weather = (): void => {
    const { hour, kind, season, yearDay } = sky;
    const foul = kind === "rain" || kind === "snow";
    const light = sky.sun[1]! > -0.03;
    const out = !foul && sky.lying < 0.4;
    show(herds, out);
    show(sailing, light && !foul && season !== "winter");
    show(moored, !light || foul || season === "winter");
    // From November to the middle of April.
    show(chimneys, yearDay >= 210 || yearDay < 20);
    const cold = season === "autumn" || season === "winter";
    show(steam, cold && hour > 4 && hour < 11 && !foul);
    show(works, true);
    crowd.night = sky.lamps;
  };

  return {
    update(dt) {
      since += dt;
      age += dt;
      if (seen < 0 || since > LOOK) {
        since = 0;
        if (newest() !== seen || age > AGAIN) build();
      }
      weather();
    },
    async settle() {
      city.refresh();
      build();
      weather();
    },
  };
}
