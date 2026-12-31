/** The map of the whole hand: what rings, where one can be sprayed and dressed, what is still to be found. A tap sets a mark. */
import type { City, Place } from "../core/city";
import { ringing } from "../core/story";
import { GIVERS } from "../core/story";
import type { World } from "../core/world";
import { CHART } from "./chart";
import { el } from "./dom";
import { VOICES } from "./words";

export interface Pin {
  x: number;
  z: number;
  what: string;
}
const SHOWN: Readonly<Record<string, string>> = { spray: "Sprayer: colour and plate", wash: "Car wash: old paint back", coat: "Another coat", home: "Your home, and all your coats", dock: "The docks buy cars from the list", police: "The Police Station", garage: "Garage" }; // prettier-ignore

const door = (p: Place): { x: number; z: number } => ({ x: p.doorX, z: p.doorZ });
/** The page: the printed map with pins one can press. */
export function mapPage(
  world: World,
  chart: HTMLCanvasElement,
  mark: Pin | null,
  set: (pin: Pin | null) => void,
): HTMLElement {
  // prettier-ignore
  const { city, me } = world;
  const sheet = el("div", { cls: "sheet" });
  const copy = el("canvas", { width: chart.width, height: chart.height });
  copy.getContext("2d")!.drawImage(chart, 0, 0);
  sheet.append(copy);
  const says = el("p", { cls: "caption", aria: { live: "polite" } }, mark ? `Marked: ${mark.what}` : "Press a place to mark it. The arrow goes there."); // prettier-ignore
  const at = (node: HTMLElement, x: number, z: number): void => {
    node.style.left = `${((x - CHART.x) / CHART.wide) * 100}%`;
    node.style.top = `${((z - CHART.z) / CHART.high) * 100}%`;
    sheet.append(node);
  };
  const flag = el("i", { cls: "flag", hidden: mark === null });
  at(flag, mark?.x ?? 0, mark?.z ?? 0);
  const choose = (pin: Pin): void => {
    const same = mark && Math.hypot(mark.x - pin.x, mark.z - pin.z) < 2;
    mark = same ? null : pin;
    set(mark);
    flag.hidden = mark === null;
    if (mark) {
      flag.style.left = `${((mark.x - CHART.x) / CHART.wide) * 100}%`;
      flag.style.top = `${((mark.z - CHART.z) / CHART.high) * 100}%`;
    }
    says.textContent = mark ? `Marked: ${mark.what}` : "The mark is gone.";
  };
  const pin = (cls: string, text: string, p: { x: number; z: number }, colour = ""): void => {
    const b = el("button", { type: "button", cls: `pin ${cls}`, title: text, aria: { label: text }, onclick: () => choose({ x: p.x, z: p.z, what: text }), onpointerenter: () => void (says.textContent = text), onfocus: () => void (says.textContent = text) }); // prettier-ignore
    if (colour) b.style.setProperty("--pin", colour);
    at(b, p.x, p.z);
  };
  for (const p of city.places.values()) {
    if (p.id === "tip" || p.kind === "phone" || p.kind === "door" || p.kind === "rank") continue;
    const more = SHOWN[p.kind];
    pin(p.kind, more ? `${p.name}. ${more}` : p.name, p.kind === "coat" || p.kind === "home" ? door(p) : { x: p.roadX, z: p.roadZ }); // prettier-ignore
  }
  city.murals.forEach((m, i) => {
    if (world.restored.has(i)) pin("mural done", `“${m.name}”, as it was`, m);
  });
  city.ramps.forEach((r, i) => pin(`ramp ${world.jumped.has(i) ? "done" : ""}`, `A board: “${r.name}”`, r)); // prettier-ignore
  if (world.owned.band) for (const c of world.cops) if (c.car) at(el("i", { cls: "pin-cop" }), c.car.x, c.car.z); // prettier-ignore
  if (world.open && !world.run) for (const j of ringing(world.done)) pin("rings", `The telephone rings: ${GIVERS[j.giver].name}`, city.place(j.phone), VOICES[j.giver].hex); // prettier-ignore
  const goal = world.run?.goal;
  if (goal && (goal.x || goal.z)) at(el("i", { cls: "goal" }), goal.x, goal.z);
  const here = el("i", { cls: "here" });
  here.style.rotate = `${me.yaw + Math.PI / 2}rad`;
  at(here, me.x, me.z);
  sheet.addEventListener("click", (e) => {
    if (e.target !== copy && e.target !== sheet) return;
    const box = copy.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * CHART.wide + CHART.x;
    const z = ((e.clientY - box.top) / box.height) * CHART.high + CHART.z;
    const { edge } = near(city, x, z);
    choose({ x, z, what: city.edges[edge]!.name });
  });
  for (const [name, x, z] of [["The Fingers", -20, -410], ["The Lines", -70, -14], ["Mount Vesper", 178, 180], ["Moonside", -165, 215], ["The Cuff", -20, 330], ["The Thumb", 362, 92]] as const) at(el("span", { cls: "district", aria: { hidden: "true" } }, name), x, z); // prettier-ignore
  return el("div", { cls: "atlas" }, sheet, says);
}
const near = (city: City, x: number, z: number): { edge: number } => city.streetAt(x, z);
