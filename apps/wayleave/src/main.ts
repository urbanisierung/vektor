import "@vektor/shell/shell.css";
import { runGame } from "@vektor/shell";
import { type City, loadCity } from "@vektor/wayleave-wasm";
import wasm from "@vektor/wayleave-wasm/sim.wasm?url";
import { create } from "./game";
import { loadSettings } from "./play/saves/settings";
import { arrive } from "./play/scenario/handoff";
import { createClock } from "./clock";
import { TOWNS } from "./towns";
import { posesFrom, VIEWS } from "./views";

const loading = loadCity(fetch(wasm));
let city: City;
const params = new URLSearchParams(location.search);

runGame({
  sim: async () => {
    city = await loading;
    // `?map=4`: another land, see `MAPS`.
    if (params.has("map")) city.found(Number(params.get("map")));
    // A city carried over a reload, see `handoff.ts`.
    if (!params.has("shot")) arrive(city);
    return createClock(city);
  },
  // The same object: some towns add views of their own.
  views: Object.assign(VIEWS, posesFrom(params)),
  // The saved choice of picture quality; a still is what its address says.
  phone: { lean: true },
  cost: 77,
  parts: ["town", "crowd", "clouds", "overlay"],
  tier: () => {
    const { quality } = loadSettings();
    return params.has("shot") || quality === "auto" ? null : quality;
  },
  create: (engine, _sim, session, still) => create({ engine, city, session, still, params }),
  // `?shot=town&town=first&days=60`: a town built by commands, and the days it had to grow.
  stage: () => {
    TOWNS[params.get("town") ?? "first"]?.(city);
    for (let i = Number(params.get("days") ?? 120) * 60; i > 0; i--) city.step();
  },
});
