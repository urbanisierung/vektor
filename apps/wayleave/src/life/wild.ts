/** Life without a purpose: birds, boats, sheep and cows, smoke, flags, balloons. */
import { type CrowdPatch, isLean } from "@vektor/engine";
import { CHUNKS, COVER_SIDE } from "@vektor/wayleave-wasm";
import type { Setup } from "../game";
import type { Sky } from "../view/sky";
import type { Living } from "./part";
import * as place from "./wildPlace";
import { createSmoke } from "./smoke";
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

  const water = place.boats(rivers);
  const sailing = add(water.sailing);
  const moored = add(water.moored);
  const balloons = add(place.balloons(-1200, -200, lean));

  // What follows the city.
  let herds: CrowdPatch | null = null;
  let birds: CrowdPatch | null = null;
  let flags: CrowdPatch | null = null;
  const smoke = createSmoke(engine, lean);
  let works = new Float32Array();
  /** With the houses that are heated. */
  let all = works;
  let heated = false;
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
    for (const patch of [herds, birds, flags]) patch?.remove();
    herds = add(place.herds(ground, taken, lean));
    birds = add(place.flocks(ground, list, rivers, lean));
    const industry = place.works(list);
    works = new Float32Array(industry);
    all = new Float32Array([...industry, ...place.chimneys(list, lean)]);
    flags = add(place.flags(list));
  };

  const weather = (): void => {
    const { hour, kind, season, yearDay } = sky;
    const foul = kind === "rain" || kind === "snow";
    const light = sky.sun[1]! > -0.03;
    const out = !foul && sky.lying < 0.4;
    show(herds, out);
    show(birds, light && !foul);
    show(sailing, light && !foul && season !== "winter");
    show(moored, !light || foul || season === "winter");
    // From November to the middle of April.
    heated = yearDay >= 210 || yearDay < 20;
    const calm = kind === "clear" || kind === "scattered";
    show(balloons, season === "summer" && hour > 4.5 && hour < 10 && calm);
    show(flags, true);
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
      smoke.update(dt, heated ? all : works);
    },
    async settle() {
      city.refresh();
      build();
      weather();
    },
  };
}
