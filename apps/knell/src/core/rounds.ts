/** The full peal: all great bells, one after the other. And the toll of the day, the same for everybody. */
import { Chance, seedOf } from "./chance";
import { ARENAS, type Arena, POSTS, type Post } from "./map";
import { freshProgress, type Progress } from "./progress";
import { type Boss, BOSSES, FOES, type Head, HEAD_NAMES, HEADS, type Kind, type Tone, TONE_NAMES, TONES, type Voice } from "./tuning"; // prettier-ignore
import type { Round } from "./world";

const arenaOf = (boss: string): Arena => ARENAS.find((a) => a.boss === boss)!;
const great = (boss: string): Post[] => POSTS.filter((p) => p.boss === boss);

/** All go down with the same founder, so that times can be compared. */
export function rushProgress(voice: Voice): Progress {
  const p = freshProgress(voice);
  Object.assign(p.stats, { body: 8, lungs: 4, arm: 7, ear: 3 });
  p.phials = 4;
  p.heads = { maul: 2 };
  p.tones = ["peal", "drone"];
  p.hung = ["peal", "drone"];
  return p;
}
/** Draughts are given out once, for the whole of it. */
export const RUSH_DRAUGHTS = 11;
export const rush = (): Round[] =>
  BOSSES.map((boss) => ({
    arena: arenaOf(boss),
    posts: great(boss),
    title: FOES[boss].boss!.title,
  }));

export interface Day {
  date: string;
  rounds: Round[];
  progress: Progress;
  draughts: number;
  head: Head;
  tones: Tone[];
  /** What is different today, in words. */
  twist: string;
}
const TWISTS = [
  { says: "Every bell counts a little faster.", tempo: 0.9 },
  { says: "They strike harder, and are thinner cast.", hurt: 1.3, life: 0.82 },
  { says: "Slow bells, thick bronze.", tempo: 1.14, life: 1.2 },
  { says: "They strike softly and never tire.", hurt: 0.8, life: 1.25 },
  { says: "As they were cast.", tempo: 1 },
] as const satisfies readonly Partial<Round & { says: string }>[];
/** What goes together: a leader and those who come along. */
const PARTIES: readonly (readonly Kind[])[] = [
  ["verger", "verger", "choirling", "choirling"],
  ["wader", "wader"],
  ["hound", "hound", "verger"],
  ["canon", "choirling", "choirling", "choirling"],
  ["sexton", "choirling", "choirling"],
  ["buoy", "wader", "verger"],
  ["sally", "sally", "verger"],
  ["precentor", "hound", "hound"],
  ["precentor", "verger", "verger"],
  ["canon", "wader"],
  ["stray", "hound"],
  ["sexton", "precentor"],
];
export function dayOf(date: string): Day {
  const chance = new Chance(seedOf(`knell ${date}`));
  const boss: Boss = BOSSES[chance.below(BOSSES.length)]!;
  const { says, ...rule } = TWISTS[chance.below(TWISTS.length)]!;
  const rounds: Round[] = [];
  const from = [...PARTIES];
  for (let i = 0; i < 3; i++) {
    const party = from.splice(chance.below(from.length), 1)[0]!;
    // The choir has no floor for it: its organ stands in the middle of things.
    const arena = arenaOf((["osmund", "prime", "ashlar", "merrow"] as const)[chance.below(4)]!);
    const [x, z, yaw] = arena.from;
    const posts = party.map((kind, k): Post => {
      const a =
        Math.atan2(x - arena.x, z - arena.z) + Math.PI + (k - (party.length - 1) / 2) * 0.62;
      const r = Math.min(7, arena.r * 0.55);
      return {
        kind,
        x: arena.x + Math.sin(a) * r,
        z: arena.z + Math.cos(a) * r,
        yaw: yaw + Math.PI,
      };
    });
    rounds.push({ arena, posts, title: `${FOES[party[0]!].name} and company`, ...rule });
  }
  rounds.push({ arena: arenaOf(boss), posts: great(boss), title: FOES[boss].boss!.title, ...rule });
  const progress = freshProgress("true");
  Object.assign(progress.stats, { body: 6, lungs: 3, arm: 6, ear: 2 });
  const head = HEAD_NAMES[chance.below(HEAD_NAMES.length)]!;
  progress.heads = { [head]: 1 };
  progress.head = head;
  const first = TONE_NAMES[chance.below(TONE_NAMES.length)]!;
  const others = TONE_NAMES.filter((t) => t !== first);
  const second = others[chance.below(others.length)]!;
  const tones = [first, second];
  progress.moulds = progress.tones = tones;
  progress.hung = [first, second];
  return { date, rounds, progress, draughts: 6, head, tones, twist: says };
}
/** "with the clapper, Peal and Lull" */
export const armed = ({ head, tones }: Day): string =>
  `${HEADS[head].name}, ${tones.map((t) => TONES[t].name).join(" and ")}`;
