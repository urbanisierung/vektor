/** A plain display: enough to drive. Hands and cameras are in feel/. Menus, sound and the broadcast look come from their own sessions. */
import {
  Car,
  CAR_STRIDE,
  Flag,
  gearOf,
  lapOf,
  Own,
  OWN_AT,
  Phase,
  placeOf,
  Word,
} from "@vektor/formula-wasm";
import { planOf } from "@vektor/racing";
import type { Part, Stage } from "../part";
import { clock } from "./clock";
import "./play.css";

export function createPlay(stage: Stage): Part {
  const { sim, desk, view, road, session, still } = stage;
  const root = document.getElementById("hud")!;
  const box = document.createElement("div");
  box.className = "drive";
  box.innerHTML = `<div class="lights">${"<i></i>".repeat(5)}</div>
<div class="corner"><b data-place></b><span data-laps></span><output data-lap></output><span data-last></span><span data-best></span><em data-note></em></div>
<div class="speed"><b data-speed></b><span>km/h</span><b data-gear></b><meter data-store min="0" max="1"></meter><span data-wings></span></div>
<svg viewBox="0 0 200 200"><path/><g></g></svg>`;
  if (!still || stage.params.has("hud")) root.append(box);
  const put = (name: string): ((text: string) => void) => {
    const node = box.querySelector(`[data-${name}]`)!;
    let shown = "";
    return (text) => {
      if (text !== shown) node.textContent = shown = text;
    };
  };
  const shows = {
    place: put("place"),
    laps: put("laps"),
    lap: put("lap"),
    last: put("last"),
    best: put("best"),
    note: put("note"),
    speed: put("speed"),
    gear: put("gear"),
    wings: put("wings"),
  };
  const lights = [...box.querySelectorAll("i")];
  const store = box.querySelector("meter")!;
  const plan = planOf(road.nodes, true, 200, 12);
  box.querySelector("path")!.setAttribute("d", plan.path);
  const dots = Array.from({ length: 20 }, () => {
    const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    dot.setAttribute("r", "3.4");
    return dot;
  });
  box.querySelector("g")!.append(...dots.toReversed());
  const at: [number, number] = [0, 0];

  addEventListener("keydown", (e) => {
    if (e.repeat) return;
    if (e.code === "KeyR") desk.recover();
    if (e.code === "KeyP" || e.code === "Escape") session.paused = !session.paused;
    if (e.code === "KeyT") desk.trial();
    if (e.code === "Enter") desk.race(3, 9, 19, 0.6);
  });

  let beat = 0;
  return {
    update(dt) {
      const { floats, words } = sim;
      view.car = words[Word.own]!;
      const o = view.car * CAR_STRIDE;

      // The display changes ten times a second, the clock with every frame.
      const phase = words[Word.phase]!;
      shows.lap(clock(floats[OWN_AT + Own.lap]!));
      beat += dt;
      if (beat < 0.1 && !still) return;
      beat = 0;
      const word = words[Word.cars + view.car]!;
      const own = OWN_AT;
      shows.speed(String(Math.max(0, Math.round(floats[o + Car.speed]! * 3.6))));
      const gear = gearOf(word);
      shows.gear(gear < 0 ? "R" : String(gear));
      store.value = floats[o + Car.store]!;
      shows.wings(floats[o + Car.wings]! > 0.5 ? "Wings open" : "");
      const racing = phase !== Phase.trial;
      shows.place(racing ? `P${placeOf(word) + 1}` : "Time trial");
      const laps = words[Word.laps]!;
      shows.laps(racing ? `Lap ${Math.min(Math.max(1, lapOf(word)), laps)} of ${laps}` : "");
      shows.last(`Last ${clock(floats[own + Own.last]!)}`);
      shows.best(`Best ${clock(floats[own + Own.best]!)}`);
      const flags = words[Word.flags]!;
      shows.note(
        phase === Phase.finished
          ? `Finished in place ${placeOf(word) + 1}. Enter: again`
          : flags & Flag.wrong
            ? "Wrong way"
            : flags & Flag.cut
              ? "Track limits: this lap does not count"
              : "",
      );
      const lit = words[Word.lights]!;
      lights.forEach((light, i) => light.classList.toggle("on", i < lit));
      lights[0]!.parentElement!.hidden = phase !== Phase.lights;
      const count = words[Word.count]!;
      dots.forEach((dot, i) => {
        dot.style.display = i < count ? "" : "none";
        if (i >= count) return;
        plan.place(floats[i * CAR_STRIDE]!, floats[i * CAR_STRIDE + 2]!, at);
        dot.setAttribute("cx", at[0].toFixed(1));
        dot.setAttribute("cy", at[1].toFixed(1));
        dot.classList.toggle("own", i === view.car);
      });
    },
  };
}
