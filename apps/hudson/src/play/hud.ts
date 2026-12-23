/** Next to nothing on screen: numbers that fade, quiet signs, hints, a sight, and the map's credit. */
import { Plane, World } from "@vektor/hudson-wasm";
import type { Sim } from "@vektor/shell";
import { type Weather, windAt } from "../weather";
import type { Settings, Sight } from "./api";
import {
  createFader,
  createHints,
  distanceText,
  heightIn,
  HINTS,
  speedIn,
  toGoal,
  Warning,
  warnings,
} from "./display";
import "./hud.css";

export interface HudState {
  settings: Settings;
  weather: Weather;
  /** Metres above the ground or the roofs under the aircraft. */
  clearance(): number;
  goal(): { x: number; z: number } | null;
  touching(): boolean;
}

/** Seconds a sight's card stays. */
const CARD = 14;

const div = (className: string, parent: HTMLElement, text = ""): HTMLDivElement => {
  const node = document.createElement("div");
  node.className = className;
  node.textContent = text;
  parent.append(node);
  return node;
};

export function createHud(root: HTMLElement, sim: Sim, state: HudState) {
  const over = div("hd-over", root);
  div("", over, "Flight over");
  const hud = div("hd-hud", root);
  const numbers = div("hd-numbers", hud);
  const speed = div("hd-value", numbers);
  const height = div("hd-value", numbers);
  const heading = div("hd-value", numbers);
  const goal = div("hd-value", numbers);
  const signs = div("hd-signs", hud);
  signs.setAttribute("role", "status");
  const stall = div("", signs, "Slow. Nose down, more power.");
  const wind = div("", signs, "Strong wind");
  const low = div("", signs, "Low");
  const hintBox = div("hd-hints", hud);
  const hintLines = HINTS.keys.map(() => div("", hintBox));
  const card = div("hd-card", hud);
  card.setAttribute("role", "status");
  const cardName = document.createElement("h2");
  const cardAbout = document.createElement("p");
  const cardMark = document.createElement("small");
  card.append(cardName, cardAbout, cardMark);
  const credit = document.createElement("a");
  credit.className = "hd-credit";
  credit.href = "https://www.openstreetmap.org/copyright";
  credit.target = "_blank";
  credit.rel = "noopener";
  credit.textContent = "© OpenStreetMap contributors, Overture Maps Foundation";
  root.append(credit);
  for (const sign of [stall, wind, low]) sign.hidden = true;
  goal.hidden = true;
  card.hidden = true;

  const hints = createHints();
  const faders = [createFader(5, 4), createFader(20, 4), createFader(5, 4)] as const;
  const air: [number, number] = [0, 0];
  const to = { distance: 0, bearing: 0 };
  let cardLeft = 0;
  let shownSpeed = NaN;
  let shownHeight = NaN;
  let shownHeading = NaN;
  let shownFar = NaN;
  let shownBearing = NaN;
  let shownUnits = "";
  let shownHints = -1;
  let shownTouch = false;

  return {
    hints,
    /** H. */
    toggle(): void {
      hud.hidden = !hud.hidden;
    },
    sight(sight: Sight | null, isNew: boolean): void {
      card.hidden = !sight;
      if (!sight) return;
      cardName.textContent = sight.name;
      cardAbout.textContent = sight.about;
      cardMark.textContent = isNew ? "Found" : "";
      cardLeft = CARD;
    },
    update(dt: number): void {
      const f = sim.floats;
      const { units } = state.settings;
      over.classList.toggle("on", sim.words[World.ended] !== 0);
      if (!card.hidden && (cardLeft -= dt) <= 0) card.hidden = true;

      const v = speedIn(f[Plane.airspeed]!, units);
      const y = heightIn(f[Plane.pos + 1]!, units);
      const h = Math.round((f[Plane.heading]! * 180) / Math.PI + 360) % 360;
      speed.classList.toggle("faded", !faders[0](v, dt));
      height.classList.toggle("faded", !faders[1](y, dt));
      heading.classList.toggle("faded", !faders[2](h, dt));
      const renamed = units !== shownUnits;
      if (renamed || v !== shownSpeed)
        speed.textContent = `${(shownSpeed = v)} ${units === "aviation" ? "kt" : "km/h"}`;
      if (renamed || y !== shownHeight)
        height.textContent = `${(shownHeight = y)} ${units === "aviation" ? "ft" : "m"}`;
      if (h !== shownHeading)
        heading.textContent = `${String((shownHeading = h)).padStart(3, "0")}°`;

      const aim = state.goal();
      goal.hidden = !aim;
      if (aim) {
        toGoal(to, f[Plane.pos]!, f[Plane.pos + 2]!, aim.x, aim.z);
        const far = Math.round(to.distance / 100);
        const bearing = Math.round(to.bearing) % 360;
        if (renamed || far !== shownFar || bearing !== shownBearing) {
          shownFar = far;
          shownBearing = bearing;
          goal.textContent = `Goal ${distanceText(to.distance, units)}, ${String(bearing).padStart(3, "0")}°`;
        }
      }
      shownUnits = units;

      windAt(state.weather, f[Plane.pos + 1]!, air);
      const bits = warnings(
        f[Plane.attack]!,
        Math.hypot(air[0], air[1]),
        state.clearance(),
        f[Plane.vel + 1]!,
      );
      stall.hidden = !(bits & Warning.stall);
      wind.hidden = !(bits & Warning.wind);
      low.hidden = !(bits & Warning.low);

      const touching = state.touching();
      if (hints.open !== shownHints || touching !== shownTouch) {
        shownHints = hints.open;
        shownTouch = touching;
        const words = touching ? HINTS.touch : HINTS.keys;
        hintLines.forEach((line, i) => {
          line.textContent = words[i]!;
          line.classList.toggle("done", !(shownHints & (1 << i)));
        });
      }
    },
  };
}
