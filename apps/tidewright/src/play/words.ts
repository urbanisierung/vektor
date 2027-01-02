/** The words that stand over the picture: what one looks at, and what is said once when it matters. */
import { B, FULL, type Item, KINDS, NAMES, PLACES, T } from "../core/blocks";
import { SEA } from "../core/grid";
import { CHAPTERS, NIGHT } from "../core/story";
import { FLOW } from "../core/tide";
import type { World } from "../core/world";
import type { With } from "./hands";

export const THINGS: Partial<Record<number, string>> = {
  [T.pine]: "Pine",
  [T.oak]: "Oak",
  [T.stump]: "Stump",
  [T.bush]: "Berries",
  [T.bare]: "Bush without berries",
  [T.reed]: "Reed",
  [T.flax]: "Flax",
  [T.kelp]: "Kelp",
  [T.coral]: "Coral",
  [T.shell]: "Shells",
  [T.drift]: "Driftwood",
  [T.amber]: "Amber",
  [T.mushroom]: "Glow mushrooms",
  [T.bottle]: "A bottle with a letter",
  [T.bundle]: "A bundle, washed ashore",
  [T.relic]: "Something old, of bronze",
  [T.sapling]: "Sapling",
  [T.stones]: "Loose stones",
  [T.tidestone]: "Tide stone",
  [T.hearth]: "The hearth",
};
const FOES = ["Nipper", "Drifter", "Siltback"];
const DIG: Record<With, string> = { keys: "left button", pad: "RT", touch: "Dig" };
const USE: Record<With, string> = { keys: "right button", pad: "LT", touch: "Use" };
const PACK: Record<With, string> = { keys: "E", pad: "Y", touch: "Pack" };

/** Name and what one can do with it; no words for plain ground. */
export function aimed(w: World, hand: With): [string, string] {
  const { aim } = w;
  if (aim.foe >= 0) return [FOES[w.foes.all[aim.foe]!.kind] ?? "", `${DIG[hand]}: strike`];
  if (aim.thing >= 0) {
    const kind = w.thing[aim.thing]!;
    const name = THINGS[kind] ?? "";
    if (kind === T.pine || kind === T.oak) return [name, `hold ${DIG[hand]}: fell it`];
    if (kind === T.hearth) {
      if (!w.flameBurns && w.chapter > 0) return [name, `${USE[hand]}: light it`];
      const chapter = CHAPTERS[w.chapter];
      if (!chapter || w.chapter === NIGHT || w.mode === "daily") return [name, ""];
      const has = w.chapterDone() || (Object.keys(chapter.needs) as Item[]).some((i) => w.wants(i) > 0 && w.count(i) > 0); // prettier-ignore
      return [name, has ? `${USE[hand]}: give what the tower needs` : "It still needs more"];
    }
    if (kind === T.tidestone) return [name, w.stoneDry(aim.thing) ? "dry, under the open sky" : "wet, or covered"]; // prettier-ignore
    if (kind === T.relic && w.water.at(w.aimCell()) > 0.05) return [name, "Water lies on it. Wait for the ebb, or keep the sea out"]; // prettier-ignore
    return [name, `${USE[hand]}: take`];
  }
  if (aim.cell < 0) return ["", ""];
  const block = w.blocks[aim.cell]!;
  const kind = KINDS[block];
  if (!kind) return ["", ""];
  const p = w.parts.get(aim.cell);
  switch (block) {
    case B.lamp:
      return [kind.name, p?.on ? "" : `${USE[hand]}: light it`];
    case B.bell:
      return [kind.name, p && p.rest > 0 ? "It still swings" : `${USE[hand]}: ring it`];
    case B.pump:
      return [kind.name, p?.on ? "Works" : `${USE[hand]}, again and again: pump`];
    case B.door:
      return [kind.name, `${USE[hand]}: open`];
    case B.opened:
      return [kind.name, `${USE[hand]}: close`];
    case B.sluice:
      return [kind.name, p?.on ? "Open, water runs out" : "Closed"];
    case B.bed: {
      w.bed = w.bed < 0 ? aim.cell : w.bed;
      return [kind.name, w.canSleep() ?? `${USE[hand]}: sleep until dawn`];
    }
    default:
  }
  const tool = kind.tool;
  const has = tool <= 1 || (tool === 2 ? w.tools.has("pick") || w.tools.has("copperpick") : w.tools.has("copperpick")); // prettier-ignore
  if (kind === KINDS[B.tower] || block === B.bedrock) return [kind.name, ""];
  if (!has) return [kind.name, tool === 2 ? "Needs a stone pick" : "Needs a copper pick"];
  if (block === B.copperstone || block === B.amberstone || block === B.polder || !FULL[block]) return [kind.name, ""]; // prettier-ignore
  return ["", ""];
}

/** What is said once, by its key. Null: nothing now. */
export function hint(w: World, hand: With, told: ReadonlySet<string>): [string, string] | null {
  if (w.mode === "free") return told.has("free") ? null : ["free", `Everything is there, as much as you like. ${PACK[hand]}: choose. Jump twice: fly.`]; // prettier-ignore
  const say = (key: string, when: boolean, text: string): [string, string] | null => (when && !told.has(key) ? [key, text] : null); // prettier-ignore
  const { part, tide } = w;
  if (w.mode === "daily")
    return (
      say(
        "daily",
        true,
        "One tide, the same for everybody today. At high water every dry piece of ground counts that the sea would have.",
      ) ?? // prettier-ignore
      say(
        "daily2",
        part > 0.3,
        "The most ground lies behind the longest dike. Close it before dusk.",
      )
    );
  return (
    say("start", w.day === 1 && part < 0.2, "This is your island. Gather shells, wood and reed on the beach.") ?? // prettier-ignore
    say("spade", !w.tools.has("spade") && w.count("timber") > 0 && w.count("shell") > 1, `Wood and two shells make a spade. ${PACK[hand]}: your pack.`) ?? // prettier-ignore
    say("ebb", w.day === 1 && part > 0.27 && part < 0.44, "Low water. What lies bare now has better things than the beach, and the sea comes back soon.") ?? // prettier-ignore
    say("tower", w.day === 1 && part > 0.16 && w.tools.has("spade"), "The tower above the landing was somebody's once. Its hearth is cold.") ?? // prettier-ignore
    say("flow", part > FLOW[0] && part < 0.5, "The sea comes back. Go up in time.") ??
    say("dusk", part > 0.6 && part < 0.68, "Night comes, and the sea rises over its mark. Stand higher than the red line on the curve, and beside a light.") ?? // prettier-ignore
    say("dike", w.count("dike") > 0, "Dikes hold back the sea for good. Loose sand and soil it takes away again.") ?? // prettier-ignore
    say("dawn", w.day === 2, "What stays dry at high water, though the sea would have it, is yours. It turns green.") ?? // prettier-ignore
    say("storm", w.day > 1 && tide.weather === "storm" && part > 0.3, "A storm tonight. The sea bites harder at everything loose.") ?? // prettier-ignore
    say("spring", tide.spring && part < 0.2, "Spring tide today. The ebb goes further out than on any other day.") ?? // prettier-ignore
    say("pump", w.count("pump") > 0, "A pump lifts water out of a hollow that the sea cannot reach any more.") ??
    say("bed", w.count("bed") > 0, "Where it is dry and a lamp burns, one sleeps until dawn.") ??
    say("great", w.great > 0 && w.chapter === NIGHT, `The great spring tide comes on day ${w.great}: six metres. Wall in the hearth and the tide stones.`) // prettier-ignore
  );
}
/** Why nothing happened, for a thing that one cannot do. */
export function refused(w: World, n: number): string | null {
  if (n === B.bed) return w.canSleep();
  if (n === 100 + T.relic) return "Water lies on it.";
  if (n === 0) return "The tower needs more than you carry.";
  if (KINDS[n] && KINDS[n] === KINDS[B.tower]) return "The tower is older than your spade.";
  const kind = KINDS[n];
  if (kind && kind.tool >= 2 && n !== B.bedrock) return kind.tool === 2 ? "That needs a stone pick." : "That needs a copper pick."; // prettier-ignore
  return null;
}
export const inBelt = (item: Item): boolean => PLACES[item] !== undefined || ["sapling", "berry", "supper"].includes(item); // prettier-ignore
export const title = (item: Item): string => NAMES[item];
export const over = (layer: number): number => layer - SEA;
