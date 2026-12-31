/** Names of places, and what the key for "use" would do. */
import { CRADLES, DOORS, MOULDS, type Region } from "../core/map";
import { HEADS, TONES, type Head, type Tone } from "../core/tuning";
import type { Near, World } from "../core/world";

/** Said once when one comes in: only for places that are worth a name. */
const PLACES: Readonly<Record<string, string>> = {
  stairfoot: "Stairfoot",
  lane: "Ropemakers' Lane",
  market: "The Low Market",
  terrace: "Lamp Terrace",
  yard: "Tenor Yard",
  ropewalk: "The Ropewalk",
  cistern: "The Cisterns",
  "sluice-room": "The Sluice Room",
  basin: "The Basin",
  island: "The Basin",
  "hollow-room": "Where Hob was kept",
  walk: "The Garth",
  garden: "The Garth",
  lodge: "The Porter's Lodge",
  books: "The Method Library",
  court: "The Court of Hours",
  nave: "The Nave",
  font: "The Font",
  "west-arm": "West Transept",
  "east-arm": "East Transept",
  choir: "The Choir",
  ringing: "The Ringing Chamber",
  clockwork: "The Clockwork",
  belfry: "The Belfry, above the sea",
};
export const placeOf = (r: Region | null): string | null => (r ? (PLACES[r.id] ?? null) : null);

/** Short, for a button on the glass; and in words, for the line above the ground. */
export function offerOf(w: World, near: Near): { short: string; says: string } {
  const { kind, id } = near;
  switch (kind) {
    case "cradle":
      return w.p.lit.includes(id)
        ? { short: "Rest", says: "Rest at the cradle" }
        : { short: "Light", says: "Light the cradle" };
    case "door":
      return near.no
        ? {
            short: "Try",
            says:
              DOORS.find((d) => d.id === id)?.kind === "note"
                ? "Listen at the door"
                : "Try the door",
          }
        : { short: "Open", says: "Open" };
    case "lift":
      return { short: "Ring", says: "Ring for the lift" };
    case "lever":
      return { short: "Call", says: "Call the lift" };
    case "mould":
      return { short: "Open", says: "Open the mould" };
    case "name":
      return { short: "Take", says: "Pick up the name plate" };
    case "board":
      return { short: "Read", says: "Read the peal board" };
    case "visit":
      return { short: "Talk", says: "Talk to Pell" };
    case "knell":
      return { short: "Ring", says: "Ring your own knell" };
    case "end":
      return { short: "Decide", says: "Put your hand on the First Bell" };
  }
}
/** What was in a mould: "bronze:lane", "head:terrace". */
export function foundOf(id: string): { title: string; says: string } {
  const [what, mould] = id.split(":");
  const gives = MOULDS.find((m) => m.id === mould)?.gives;
  if (gives && "bronze" in gives) return { title: "Bronze", says: "Poured and never collected." };
  if (what === "head" && gives && "head" in gives) {
    const h = HEADS[gives.head as Head];
    return { title: `Mould of a hammer head: ${h.name}`, says: `${h.says} Pour it at a cradle.` };
  }
  if (what === "tone" && gives && "tone" in gives) {
    const t = TONES[gives.tone as Tone];
    return { title: `Mould of a tone: ${t.name}`, says: `${t.says} Cast it at a cradle.` };
  }
  return { title: "A phial", says: "One more draught, and every rest fills it again." };
}
export const cradleName = (id: string): string => CRADLES.find((c) => c.id === id)?.name ?? "";

/** For the page of a break: where the loudest bell still is. */
export function whereTo(stilled: readonly string[]): string {
  const has = (b: string): boolean => stilled.includes(b);
  if (!has("osmund")) return "The deepest bell sounds from the yard beyond the Low Market.";
  if (!has("merrow") && !has("prime")) return "Two doors in the Tenor Yard know Osmund's note. The west one goes down, the east one up."; // prettier-ignore
  if (!has("merrow"))
    return "Something large still rings under the town, past the west door of the Tenor Yard.";
  if (!has("prime")) return "Two bells still answer each other behind the garth, past the east door of the Tenor Yard."; // prettier-ignore
  if (!has("cantor")) return "The great door in the Tenor Yard wants two notes, and you have them.";
  if (!has("ashlar")) return "On the east side of the choir a door leads up into the tower.";
  return "It is quiet. The First Bell hangs in the belfry and waits.";
}
