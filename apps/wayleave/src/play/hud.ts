/** A bare display, so that the base can be played: numbers, tools, speed. `panels` makes the real one. */
import { Fault, RoadKind, Stat, Zone } from "@vektor/wayleave-wasm";
import type { Part, Setup } from "../game";
import type { Hands, Tool } from "./hands";
import "./hud.css";

const TOOLS: readonly (readonly [string, Tool])[] = [
  ["Look", { do: "look" }],
  ["Street", { do: "road", kind: RoadKind.street }],
  ["Avenue", { do: "road", kind: RoadKind.avenue }],
  ["Houses", { do: "zone", zone: Zone.houses }],
  ["Flats", { do: "zone", zone: Zone.flats }],
  ["Shops", { do: "zone", zone: Zone.shops }],
  ["Offices", { do: "zone", zone: Zone.offices }],
  ["Industry", { do: "zone", zone: Zone.industry }],
  ["Park", { do: "place", item: 2 }],
  ["School", { do: "place", item: 3 }],
  ["Remove", { do: "remove" }],
];
const SAYS: Readonly<Record<number, string>> = {
  [Fault.short]: "Too short",
  [Fault.outside]: "Outside the city limits",
  [Fault.water]: "Water in the way",
  [Fault.steep]: "Too steep",
  [Fault.occupied]: "Something is in the way",
  [Fault.money]: "Not enough money",
  [Fault.noRoad]: "Needs a road next to it",
  [Fault.locked]: "Not available here, or not yet",
  [Fault.council]: "The council will not pay that much at once",
  [Fault.nothing]: "Nothing here to change",
};

export function createHud({ city }: Setup, hands: Hands): Part {
  const root = document.getElementById("hud")!;
  const add = (tag: string, name: string, to: HTMLElement = root): HTMLElement => {
    const made = document.createElement(tag);
    made.className = name;
    to.append(made);
    return made;
  };
  const numbers = add("div", "numbers");
  const says = add("div", "says");
  const bar = add("div", "tools");
  const button = (to: HTMLElement, text: string, press: () => void): HTMLElement => {
    const made = add("button", "", to);
    made.textContent = text;
    made.addEventListener("click", press);
    return made;
  };
  const buttons = TOOLS.map(([text, tool]) => button(bar, text, () => (hands.tool = tool)));
  const speeds = add("div", "speeds");
  ["Pause", "1x", "3x", "8x"].forEach((text, speed) =>
    button(speeds, text, () => city.act({ do: "speed", speed })),
  );
  let wait = 0;
  let shown: Tool | undefined;
  return {
    update(dt) {
      if (shown !== hands.tool) {
        shown = hands.tool;
        buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(TOOLS[i]![1] === shown)));
      }
      if ((wait -= dt) > 0) return;
      wait = 0.2;
      const s = city.stats;
      const n = (at: number) => Math.round(s[at]!).toLocaleString("en");
      numbers.textContent = `Day ${n(Stat.day)}  ·  ${n(Stat.people)} people  ·  ${n(Stat.jobs)} jobs  ·  ${n(Stat.money)} coins`;
      says.textContent =
        SAYS[hands.fault] ?? (hands.cost > 0 ? `${Math.round(hands.cost)} coins` : "");
    },
  };
}
