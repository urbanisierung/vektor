import { Plane, World } from "@vektor/hudson-wasm";
import type { Sim } from "@vektor/shell";
import type { Part } from "../game";

const KNOTS = 1.943844;
const FEET = 3.28084;

/** Numbers in a corner, and the map's credit, which its licence asks for. Plain, see docs/plan/hudson/play.md. */
export function createHud(root: HTMLElement, sim: Sim): Part {
  const text = document.createElement("pre");
  text.style.cssText =
    "position:fixed;left:16px;bottom:16px;margin:0;color:#fff;font:15px/1.5 ui-monospace,monospace;text-shadow:0 1px 3px #000";
  const credit = document.createElement("a");
  credit.href = "https://www.openstreetmap.org/copyright";
  credit.textContent = "© OpenStreetMap contributors, Overture Maps Foundation";
  credit.style.cssText =
    "position:fixed;right:8px;bottom:6px;color:#fffc;font:11px system-ui;pointer-events:auto;text-shadow:0 1px 2px #000";
  root.append(text, credit);
  let shown = "";
  return {
    update() {
      const f = sim.floats;
      const line = sim.words[World.ended]
        ? "Flight over. Starting again."
        : `${Math.round(f[Plane.airspeed]! * KNOTS)} kt   ${Math.round(f[Plane.pos + 1]! * FEET)} ft   ${String(Math.round((f[Plane.heading]! * 180) / Math.PI) % 360).padStart(3, "0")}°   power ${Math.round(f[Plane.power]! * 100)} %`;
      if (line !== shown) text.textContent = shown = line;
    },
  };
}
