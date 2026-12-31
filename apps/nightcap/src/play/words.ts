/** What the game says in words, apart from the lesson. */
import type { Dream } from "../core/tuning";
import { MARK } from "../core/keep";

/** Name of each dream and what it does, in a line. */
export const DREAM_WORDS: Readonly<Record<Dream, { name: string; does: string }>> = {
  statue: { name: "Statue", does: "Stands still and turns the others round. Relieved by whoever comes up from behind." }, // prettier-ignore
  feather: { name: "Feather", does: "Falls as slowly as a feather, and rises in warm air." },
  mason: { name: "Mason", does: "Lays a stair of twelve pillows, up and ahead." },
  mole: { name: "Mole", does: "Digs straight ahead through snow and thatch." },
  pudding: { name: "Pudding", does: "Spoons straight down through snow and thatch." },
  goat: { name: "Goat", does: "Climbs up walls." },
  swimmer: { name: "Swimmer", does: "Swims across water." },
  giant: { name: "Giant", does: "Is heavy: breaks skylights and rotten boards, tips planks." },
  song: { name: "Song", does: "Whoever hears it comes along, and nothing wakes them." },
};
export const PARTS = [
  { name: "Thatchers' Row", says: "Low roofs, deep snow, and the first dreams." },
  { name: "Canal Side", says: "Cold water, washing lines and a great many pillows." },
  { name: "Chimney Hill", says: "Warm air, steep walls, cats." },
  { name: "The Old Harbour", says: "Cranes, skylights, boards that will not hold." },
  { name: "Clock Square", says: "Bells, cocks, and a hand that is a bridge every quarter." },
] as const;
export const MARK_WORDS = [
  { bit: MARK.all, name: "Everybody home", short: "all" },
  { bit: MARK.quiet, name: "Nobody woken", short: "quiet" },
  { bit: MARK.few, name: "Few dreams", short: "few" },
] as const;
/** Headline of a night that is over. */
export function verdict(marks: number, home: number, count: number): string {
  if (!marks) return home === 0 ? "A rude awakening" : "Too few are home";
  if ((marks & 14) === 14) return "Not a creak";
  if (marks & MARK.all) return "All in bed";
  return count - home === 1 ? "All but one" : "Home and warm";
}
export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`; // prettier-ignore
/** "4 January". */
export const dayWords = (day: string): string =>
  new Date(`${day}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
