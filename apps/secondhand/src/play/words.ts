/** The words of the first night, each when it matters. */
import { HZ } from "../core/tuning";
import type { World } from "../core/world";
import type { With } from "./hands";

const WALK: Record<With, string> = {
  keys: "Walk with W A S D or the arrows. Your weapon aims by itself.",
  pad: "Walk with the stick. Your weapon aims by itself.",
  touch: "Walk with your left thumb. Your weapon aims by itself.",
};
const DASH: Record<With, string> = {
  keys: "Space: a dash. Nothing can bite you while it lasts.",
  pad: "A: a dash. Nothing can bite you while it lasts.",
  touch: "The round button is a dash. Nothing can bite you while it lasts.",
};
export function words(world: World, hand: With, taught: boolean): string | null {
  if (world.phase === "back")
    return world.flame <= 0
      ? "The flame went out. One spring turns the time back."
      : world.hearts <= 0
        ? "You fell. One spring turns the time back."
        : null;
  if (world.phase !== "loop") return null;
  const t = world.tick / HZ;
  const fallen = world.selves.some((s) => s.lies);
  // For whoever has not done it before, and for all others only when it happens.
  if (fallen && world.rescues === 0) return "You fell here. Walk up to yourself: you get up and come along."; // prettier-ignore
  if (taught) return null;
  const tries = world.selves.length - 1;
  if (tries === 0) {
    if (t < 6) return WALK[hand];
    if (t < 12) return "The short hand shows where they come from. Meet them out there.";
    if (t < 18) return DASH[hand];
    if (t < 24) return "Inside the sun on the face you are dazzled and hit much less.";
    return "Keep the flame alight until the long hand is round.";
  }
  if (tries === 1) {
    if (t < 7) return "The blue one is you, half a minute ago. It does all of it again.";
    if (t < 14) return "The first ones come again as well, and that self deals with them. You take the new gate."; // prettier-ignore
    if (t < 21) return "Let the long hand go over you: it winds you up, and you work twice as fast."; // prettier-ignore
  }
  return null;
}
