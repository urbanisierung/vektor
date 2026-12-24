import "@vektor/shell/shell.css";
import { runGame } from "@vektor/shell";
import { type City, loadCity } from "@vektor/wayleave-wasm";
import wasm from "@vektor/wayleave-wasm/sim.wasm?url";
import { create } from "./game";
import { createClock } from "./clock";
import { TOWNS } from "./towns";
import { VIEWS } from "./views";

const loading = loadCity(fetch(wasm));
let city: City;
const params = new URLSearchParams(location.search);

runGame({
  sim: async () => {
    city = await loading;
    // `?map=4`: another land, see `MAPS`.
    if (params.has("map")) city.found(Number(params.get("map")));
    return createClock(city);
  },
  views: VIEWS,
  tier: () => null,
  create: (engine, _sim, session, still) => create({ engine, city, session, still, params }),
  // `?shot=town&town=first&days=60`: a town built by commands, and the days it had to grow.
  stage: () => {
    TOWNS[params.get("town") ?? "first"]?.(city);
    for (let i = Number(params.get("days") ?? 120) * 60; i > 0; i--) city.step();
  },
});
