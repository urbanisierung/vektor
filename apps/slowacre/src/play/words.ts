/** What the hand would do, in words, and other lines that depend on how things stand. */
import { CROPS, ITEMS, type Item, PLACE } from "../core/goods";
import { LEVEL, LOPSIDED } from "../core/lean";
import { PERSON_IDS, personOf } from "../core/people";
import { PLATES } from "../core/shell";
import { Bond, type State } from "../core/state";
import type { World } from "../core/world";

const NUMBERS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"]; // prettier-ignore
export const number = (n: number): string => NUMBERS[n] ?? String(n);
export const days = (n: number): string => (n === 1 ? "one day" : `${number(n)} days`);
export const count = (item: Item, n: number): string => (n === 1 ? ITEMS[item].name : `${n} × ${ITEMS[item].name}`); // prettier-ignore

export interface Prompt {
  verb: string;
  what: string;
}
const NO: Prompt = { verb: "", what: "" };
/** Written anew each frame into the same thing. */
const out: Prompt = { verb: "", what: "" };
const say = (verb: string, what: string): Prompt => {
  out.verb = verb;
  out.what = what;
  return out;
};
export function prompt(world: World): Prompt {
  const { s, aim, line } = world;
  if (line) {
    if (line.phase === "wait") return say("Wait", "until it pulls");
    if (line.phase === "bite") return say("Now!", "Something bites");
    return say("Pull", "when the float is in the green");
  }
  if (!aim) return NO;
  switch (aim.kind) {
    case "bed": {
      const { crop, grown, wet } = world.bed(aim.n);
      if (!crop) return say("Sow", CROPS[s.pick].name);
      const { name, days: need } = CROPS[crop];
      if (grown >= need) return say("Harvest", name);
      if (!wet) return s.can > 0 ? say("Water", name) : say("Can is empty", "Fill it at the barrel by the hut"); // prettier-ignore
      return NO;
    }
    case "barrel":
      return s.can >= world.canSize ? say("The can is full", `${s.barrel} more in the barrel`) : s.barrel > 0 ? say("Fill the can", `${s.barrel} in the barrel`) : say("The barrel is empty", "The night brings more"); // prettier-ignore
    case "itch":
      return say("Hold to scratch", "Marrow itches here");
    case "find":
      return say("Pick up", ITEMS[s.finds[aim.n]?.id ?? "goosequill"].name);
    case "store":
      return say("Collect", s.plates[aim.n]?.kind === "hives" ? "honey" : s.plates[aim.n]?.kind === "pond" ? "eggs" : "quinces"); // prettier-ignore
    case "trough":
      return s.can > 0 && s.thirst > 4 ? say("Pour", "Marrow drinks") : say("Feed Marrow", "She takes one thing a day seriously"); // prettier-ignore
    case "bell":
      return s.sung
        ? say("The bell", "One song a day. She is still humming it")
        : say("Sing", "to Marrow");
    case "edge":
      return say("Cast a line", "over her side");
    case "person": {
      const id = PERSON_IDS[aim.n]!;
      return say("Talk", s.friends[id].bond === Bond.new ? "to somebody with a suitcase" : `to ${personOf(id).name}`); // prettier-ignore
    }
    case "door":
      return say("Go to bed", s.hour < 17 ? "She walks on without you" : "The day is done");
    case "hearth":
      return say("Cook", "at the hearth");
    case "plans":
      return say("Look at the plans", "");
    case "map":
      return world.atFork && s.turn < 0 ? say("Choose the road", "She is waiting") : say("Look at the map", ""); // prettier-ignore
    case "chest":
      return say("Open the chest", `${world.filled} of 21`);
    case "basket":
      return say(
        "Trade",
        s.market ? "at the basket" : "by post: they pay less, and seeds cost more",
      );
    case "sign":
      return say("Build", `on ${PLATES[aim.n]!.name}`);
    case "shed":
      return say("Workshop", "Better tools");
  }
}
export function leanWords(lean: number): string {
  const a = Math.abs(lean);
  if (a < LEVEL) return "She stands level.";
  const side = lean > 0 ? "left" : "right";
  return a < LOPSIDED ? `She leans a little to the ${side}.` : `She leans to the ${side}, and it bothers her. Build on the other side.`; // prettier-ignore
}
export const feels = (s: State): string =>
  s.comfort < 30 ? "grumpy" : s.comfort < 48 ? "so-so" : s.comfort < 64 ? "content" : s.comfort < 80 ? "happy" : "humming"; // prettier-ignore
/** What matters most to her now, or nothing. */
export function complaint(world: World): string {
  const { s } = world;
  if (world.atFork && s.turn < 0 && !s.arrived)
    return "The road parts. She waits for your word, at the map.";
  if (s.thirst > 70) return "She is thirsty. Pour water into the trough at the Nape.";
  if (s.resting) return "She is tired and rests for a while.";
  if (s.tired > 74) return "She is getting tired. The map sets her pace.";
  if (Math.abs(world.lean) >= LOPSIDED) return leanWords(world.lean);
  return "";
}
export const clock = (hour: number): string => {
  const h = Math.floor(hour);
  const m = Math.floor((hour - h) * 6) * 10;
  return `${h % 24}:${String(m).padStart(2, "0")}`;
};
/** For the beginning of a line. */
export const upper = (text: string): string => text[0]!.toUpperCase() + text.slice(1);
export const where = (world: World): string => `${world.onRoad.name}, ${PLACE[world.place].name}`; // prettier-ignore
