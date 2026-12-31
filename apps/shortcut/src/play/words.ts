/** What the game says in passing. */
import type { Level } from "../core/levels";
import { DRAGON, HUNTERS } from "../core/tuning";
import type { Goal, Happening, World } from "../core/world";

/** What stands beside the measure of the goal. */
export function counted(world: World): string {
  const { goal } = world.night;
  switch (goal.kind) {
    case "balls":
      return `Balls ${world.maze.balls.length - world.balls.length} of ${world.maze.balls.length}`;
    case "gate":
      return world.gateOpen ? "Out by the gate" : `Until the gate opens ${percent(world.done)}`;
    case "hold":
      return `Short at once ${percent(world.done)}`;
    case "great":
      return `Clips ${3 - Math.max(0, world.beasts[0]?.life ?? 0)} of 3`;
    case "dragon":
      return `Dragon left ${Math.max(0, world.dragon.length - DRAGON.least)}`;
    case "hedgehog":
      return world.hedgehog?.awake ? "Bring your guest home" : "Find your guest";
    case "picture":
      return `Mown ${percent(world.done)}, flowers lost ${world.flowersLost} of ${goal.spare}`;
    default:
      return `Mown ${percent(world.done)}`;
  }
}
const percent = (share: number): string => `${Math.floor(Math.min(1, Math.max(0, share)) * 100)} %`;

/** A word about something that has just happened; null: nothing worth saying. */
export function remark(e: Happening, world: World): string | null {
  switch (e.what) {
    case "caught": {
      const b = world.beasts[e.who];
      return b ? HUNTERS[b.kind].helps : "It is slow. Stay out of its way and come from behind.";
    }
    case "gate":
      return "The gate is open.";
    case "wake":
      return "It follows you as long as the grass is short and you are near.";
    case "curl":
      return "It has curled up in fright. Come back for it.";
    case "bump":
      return "The bumper took that one. It won't take another.";
    case "flower":
      return "That was a flower. Blades up when you cross them.";
    default:
      return null;
  }
}
/** Why it is over. */
export function reason(world: World): string {
  const { goal } = world.night;
  if (goal.kind === "picture" && world.flowersLost > goal.spare) return "Too many flowers gone.";
  if (world.left <= 0) return "The sun is up, and the gardener is awake.";
  return "Caught, and planted in a flowerbed.";
}
export const TASKS: Readonly<Record<Goal["kind"], string>> = {
  mow: "Mow everything",
  picture: "Mow a picture",
  balls: "Find the balls",
  gate: "Mow and get out",
  hedgehog: "Bring a guest home",
  hold: "Keep it short",
  great: "The great one",
  dragon: "The great one",
};
/** After the last night of a garden. */
export const AFTER: Readonly<Record<Level["garden"], string>> = {
  parterre: "The Parterre lies in stripes. Behind the wall, something honks.",
  kitchen: "The beans stand straight again. From the terraces comes the smell of water.",
  terraces: "The mist lifts, and every step can be seen. It is warm behind the glass over there.",
  glasshouse:
    "You can close the door of the Glasshouse again. Outside they are hanging up lanterns.",
  lawn: "The dragon is a hedge again, and quite a neat one. Saturday can come. Dibber has a seat in the first row.",
};
