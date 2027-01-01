/** The errand of the day: made from the date, the same for everybody. What counts is the time, and who has seen one. */
import { bring, brisk, course, type Job, lose, ride, type Run, unseen } from "./job";
import { Chance } from "./chance";
import { HZ, KINDS, type KindId, type PaintId, PAINTS, paint, kindOf } from "./tuning";

/** The date of the day where the player is, as 2026-12-31. */
export const today = (now = new Date()): string =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`; // prettier-ignore
export function seedOf(date: string): number {
  let h = 2166136261;
  for (let i = 0; i < date.length; i++) h = Math.imul(h ^ date.charCodeAt(i), 16777619);
  return h >>> 0;
}
// No bus and no lorry: three stops with the police behind are too long for what hardly turns.
const CARS: readonly KindId[] = ["bean", "saloon", "van", "sports", "taxi", "ices", "limousine", "scooter"]; // prettier-ignore
const SPOTS = ["museum", "theatre", "hotel", "townhall", "paper", "customs", "dairy", "observatory", "school", "villa", "works", "bakery", "railway", "firehouse", "gate"] as const; // prettier-ignore
const PHONES = ["p-lines", "p-heart", "p-crook", "p-little", "p-ring", "p-long", "p-moon", "p-cuff", "p-fate"] as const; // prettier-ignore
const WHAT = ["a kettle with a history", "eleven left shoes", "the wrong cello", "a very small lighthouse", "a cheese that must not be named", "the good scissors", "a portrait of somebody's goose", "nine metres of applause"] as const; // prettier-ignore

export function errandOf(date: string): Job {
  const c = new Chance(seedOf(date));
  const kind = c.of(CARS);
  const colour = c.of(PAINTS).id as PaintId;
  const spots: string[] = [];
  while (spots.length < 4) {
    const s = c.of(SPOTS);
    if (!spots.includes(s)) spots.push(s);
  }
  // What neither turns nor runs gets a head start.
  const heavy = kind === "limousine";
  const says = KINDS[kindOf(kind)]!.says;
  const phone = c.of(PHONES);
  return {
    id: "day",
    title: "Errand of the Day",
    giver: "quill",
    phone,
    hour: c.of([8, 10.5, 13, 16, 18.8, 22]),
    rain: c.next() < 0.3 ? 1 : 0,
    pay: 80,
    call: [
      [
        "quill",
        `Today: ${c.of(WHAT)}. In ${/^[aeiou]/.test(colour) ? "an" : "a"} ${colour} ${says}. Do not ask.`,
      ],
      [
        "quill",
        "Three stops in this order. After the first one they know the car. After the last: vanish.",
      ],
      ["quill", "The clock counts. So does everybody who describes you: five seconds each."],
    ],
    set: (r, w) => {
      r.car(w, "car", kind, colour, phone, 7);
    },
    steps: [
      ride("car", `Get into the ${colour} ${says}`),
      bring("car", spots[0]!, "The first stop"),
      course("car", spots.slice(1, 3), "Two more. Somebody has rung the police", [], {
        on: (r, w) => {
          const v = r.cars.get("car")!;
          w.telling.push({ due: w.tick + 4 * HZ, by: null, who: "A net curtain", from: "call", street: w.city.nameAt(v.x, v.z), x: v.x, z: v.z, deed: "job", heat: heavy ? 12 : 26, seen: { colour: 1 << paint(colour), kind: 1 << kindOf(kind), coat: 255, plate: "?????", way: 6, foot: false, far: 0 } }); // prettier-ignore
        },
      }),
      bring("car", spots[3]!, "Hand it over"),
      lose("Vanish. The clock stops when nobody looks for you"),
    ],
    strokes: [brisk(240), unseen(4)],
    after: [["quill", "Same time tomorrow. Different everything."]],
  };
}
/** Seconds, the smaller the better. */
export const scoreOf = (run: Run): number => Math.round(run.time / HZ) + run.statements * 5;
export const clockText = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`; // prettier-ignore
export const shareText = (date: string, run: Run): string =>
  `Hue and Cry, errand of ${date}: ${clockText(scoreOf(run))}, described by ${run.statements === 0 ? "nobody" : run.statements}.`; // prettier-ignore
