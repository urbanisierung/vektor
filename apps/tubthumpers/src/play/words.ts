/** What is called out over the water, and what a boat's crew says. */
import type { TubSim } from "../core/sim";
import type { Weather } from "../core/tuning";
import type { World } from "../core/world";
import type { With } from "./hands";

export const WEATHER: Readonly<Record<Weather, string>> = {
  tap: "Somebody turns on the tap",
  boil: "",
  jets: "The jets are on",
  drip: "",
  gust: "A gust",
};
const GOALS = ["Goal!", "Down it goes!", "Gulp!", "Glug!", "Plop!"] as const;
/** Heading and line for a goal. */
export function goalWords(world: World, mine: number): [string, string] {
  const { last, boats, score } = world;
  const by = boats[last.who]?.crew.name ?? "";
  const word = last.team === mine ? GOALS[(score[0] + score[1]) % GOALS.length]! : "Oh no";
  if (last.own) return ["Own goal", by];
  const helper = last.help >= 0 ? `, set up by ${boats[last.help]!.crew.name}` : "";
  return [word, by ? `${by}${helper}` : ""];
}
/** One hint at a time in the first matches; null: none. */
export function hint(sim: TubSim, device: With): string | null {
  const { world, first } = sim;
  const me = world.boats[first];
  if (!me || world.phase !== "play") return null;
  const key = (keys: string, pad: string, touch: string): string => (device === "keys" ? keys : device === "pad" ? pad : touch); // prettier-ignore
  const { tally } = me;
  if (tally.touches === 0 && world.tick < 900) return "Hit the ball with your bow. The ring on the water shows where it comes down."; // prettier-ignore
  if (me.foam > 60 && world.tick > 900 && world.tick < 1500) return `Burn foam: ${key("Shift", "B", "Foam")}`; // prettier-ignore
  if (tally.waves === 0 && world.tick > 1900 && world.tick < 2600) return `Point at the ball and thump: ${key("E", "X", "Thump")}. The wave carries it.`; // prettier-ignore
  return null;
}
