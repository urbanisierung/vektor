/** Everything the game says that depends on what goes on. */
import { colour, Driver, spec, speed } from "../core/car";
import { GIVERS } from "../core/story";
import { orderFor } from "../core/side";
import { COATS, KINDS, PAINTS, PRICE, STAGE_NAMES } from "../core/tuning";
import type { Giver } from "../core/job";
import type { World } from "../core/world";

export const hexOf = (n: number): string => `#${n.toString(16).padStart(6, "0")}`;
export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
export const carName = (kind: number, c: number): string => `${PAINTS[c]!.id} ${KINDS[kind]!.says}`;
export const coatName = (c: number): string => `${COATS[c]!.id} coat`;
export const stamp = (stage: number): string => STAGE_NAMES[stage]!;

export type Speaker = Giver | "me" | "vane" | "someone";
export const VOICES: Readonly<Record<Speaker, { name: string; hex: string }>> = {
  ottilie: GIVERS.ottilie,
  bruno: GIVERS.bruno,
  quill: GIVERS.quill,
  me: { name: "You", hex: "#d8412f" },
  vane: { name: "Inspector Vane", hex: "#5b6fa8" },
  someone: { name: "", hex: "#6b6455" },
};
/** What the hand would do now, "" when nothing. In the order in which the world looks. */
export function offer(w: World): string {
  const { me, city } = w;
  if (me.wet > 0 || w.ferry.t > 0) return "";
  const job = w.ringsHere();
  if (job) return "Answer the telephone";
  if (w.aboard() && (w.thumb || w.run?.job.id === "tide")) return w.inContact(1.4) ? "" : "Take the ferry"; // prettier-ignore
  if (me.car) {
    const dock = city.place("dock");
    if (w.open && speed(me.car) < 3 && orderFor(w) >= 0 && Math.hypot(me.x - dock.roadX, me.z - dock.roadZ) < 13) return w.inContact(2) ? "" : "Hand it to the crane"; // prettier-ignore
    return "";
  }
  const v = w.nearest();
  const p = w.here();
  if (p && !(v && p.kind !== "phone")) {
    if (p.kind === "home") return "Change your coat";
    if (p.kind === "coat") return `Change your coat for ${PRICE.coat}`;
    if (p.kind === "phone" && !w.slip.empty && w.tick - w.callAt > 6000) return "Tell the police you saw it somewhere else"; // prettier-ignore
  }
  const mural = w.mural();
  if (mural >= 0) return `Bring back “${city.murals[mural]!.name}”`;
  if (!v) return "";
  const name = carName(v.kind, colour(v));
  return v === me.last || v.mine ? `Into the ${name}` : v.driver === Driver.traffic ? `Borrow the ${name} from its driver` : `Borrow the ${name}`; // prettier-ignore
}
/** A roof over a car: what it is good for. */
export function shelter(w: World): string {
  const { me, city } = w;
  if (!me.car) return "";
  const under = city.coverAt(me.x, me.z);
  if (!under) return "";
  const p = [...city.places.values()].find((o) => o.cover === under);
  if (!p || me.inside < 0) return "";
  if (p.kind !== "spray" && p.kind !== "wash") return "";
  if (w.inContact(1.4)) return "Not while they are watching";
  const half = w.owned.friend ? PRICE.spray / 2 : PRICE.spray;
  return p.kind === "spray" ? `Stop here: ${PAINTS[me.brush]!.id}, new plate, ${half}` : `Stop here: old paint back, ${PRICE.wash}`; // prettier-ignore
}
/** One line for each thing on the slip, and whether it is me. */
export interface Entry {
  what: "car" | "plate" | "coat" | "way";
  text: string;
  /** 1 it fits me as I am now, 0 it does not, -1 it says nothing about me. */
  me: 1 | 0 | -1;
  vague: boolean;
}
export const describe = (w: World): string => {
  const { me } = w;
  return me.car ? `${carName(me.car.kind, colour(me.car))}` : `on foot, ${coatName(me.coat)}`;
};
export const note = (w: World): string => (w.me.car ? spec(w.me.car).note : "");
