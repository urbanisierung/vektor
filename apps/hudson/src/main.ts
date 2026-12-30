import "@vektor/shell/shell.css";
import { LAYOUT, openPilot, options } from "@vektor/hudson-wasm";
import wasm from "@vektor/hudson-wasm/sim.wasm?url";
import { runGame } from "@vektor/shell";
import { create, retune } from "./game";
import { landmarkViews } from "./landmarks";
import { landmarksOf } from "./landmarks/sets";
import { HERE } from "./places";
import { loadSettings } from "./play/settings";
import { VIEWS } from "./views";

const query = new URLSearchParams(location.search);
if (HERE.outline) {
  const picture = document.querySelector("#loading svg");
  picture?.setAttribute("aria-label", `Loading ${HERE.name}`);
  picture?.querySelector("path")?.setAttribute("d", HERE.outline);
}

runGame({
  wasm,
  layout: LAYOUT,
  // One player, no server: `session.online` stays false.
  socket: "",
  views: { ...VIEWS, ...landmarkViews(query, landmarksOf(HERE).models) },
  cost: 89,
  parts: ["town", "crowd", "clouds", "panes"],
  tier: () => loadSettings().tier,
  // No lamp casts a shadow here; the sun has maps of its own.
  phone: { shadowSize: 512, lean: true },
  create,
  mark: (_sim, says) => retune(says),
  // `?shot=own&start=1&ticks=120`: which of `STARTS` in crates/hudson/src/place.rs; `aircraft=0..2`, `real=1`.
  stage: (sim, params) => {
    const { start = HERE.starts[0]!.index, aircraft = 0, real = 0 } = Object.fromEntries(params);
    sim.solo(0, 1, options(Number(start), Number(aircraft), Boolean(Number(real))), 1);
    // `&put=x,y,z,heading`: fly on from there, heading in degrees.
    const put = params.get("put")?.split(",").map(Number);
    if (put) openPilot(sim).put(put[0]!, put[1]!, put[2]!, ((put[3] ?? 0) * Math.PI) / 180);
  },
});
