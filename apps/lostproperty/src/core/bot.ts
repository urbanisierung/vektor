/** Players that are programs. They only use what a person has, too: doors, hands, questions. */
import type { Beat, Say } from "./parse";
import { type Action, Game, saysOf } from "./rules";

export interface Told {
  game: Game;
  steps: string[];
  /** All that was said on the way. */
  says: Say[];
  /** Scenes walked through, each time. */
  walks: string[];
}
const words = (says: readonly Say[]): number => says.reduce((n, s) => n + s.text.split(/\s+/).length, 0); // prettier-ignore
export const wordsIn = words;

export class Player {
  readonly told: Told;
  constructor(game: Game) {
    this.told = { game, steps: [], says: [], walks: [game.state.at] };
    this.hear(game.enter());
  }
  private hear(beats: readonly Beat[]): void {
    this.told.says.push(...saysOf(beats));
    // A new scene may have something to say, too.
    if (beats.some((b) => b.kind === "do" && b.op === "go")) {
      this.told.walks.push(this.told.game.state.at);
      this.hear(this.told.game.enter());
    }
  }
  go(scene: string): void {
    const { game } = this.told;
    for (let i = 0; i < 40 && game.state.at !== scene; i++) {
      const way = game.near().get(scene);
      if (!way) throw new Error(`no way from ${game.state.at} to ${scene}`);
      this.do({ verb: "use", target: way[0]!, item: "" });
    }
  }
  do(act: Action): void {
    const { game, steps } = this.told;
    if (act.verb === "topic" && game.state.node === "") this.hear(game.act({ verb: "talk", target: act.target, item: "" })); // prettier-ignore
    steps.push(`${act.verb} ${act.target} ${act.item}`.trim());
    this.hear(game.act(act));
    // Goes on asking until it is out of the choice, new questions first.
    for (let i = 0; i < 30 && act.verb === "topic" && game.state.node !== ""; i++) {
      const topics = game.topics(act.target);
      const topic = topics.toReversed().find((t) => !t.old) ?? topics.at(-1)!;
      this.hear(game.act({ verb: "topic", target: act.target, item: topic.block.what }));
    }
  }
}
/** Does what the hints say, and nothing else. */
export function followHints(game: Game, until: string, choose: (n: number) => number): Told {
  const player = new Player(game);
  for (let i = 0; i < 400 && !game.state.facts.has(until); i++) {
    const hints = game.hints();
    if (hints.length === 0) throw new Error(`no hint after ${player.told.steps.join(", ")}`);
    const [verb, target, item = ""] = hints[choose(hints.length)]!.words;
    const act: Action = { verb: verb === "ask" ? "topic" : (verb as Action["verb"]), target: target!, item }; // prettier-ignore
    const step = game.steps().find((s) => s.act.verb === act.verb && s.act.target === act.target && s.act.item === act.item); // prettier-ignore
    if (!step) throw new Error(`the hint "${verb} ${target} ${item}" is not true`);
    player.go(step.scene);
    player.do(act);
  }
  if (!game.state.facts.has(until)) throw new Error(`never got to ${until}`);
  return player.told;
}
/** Finds its way without hints: tries whatever changes something. */
export function tryAll(game: Game, until: string, choose: (n: number) => number): Told {
  const player = new Player(game);
  for (let i = 0; i < 2000 && !game.state.facts.has(until); i++) {
    const steps = game.steps();
    if (steps.length === 0) throw new Error(`nothing to do after ${player.told.steps.join(", ")}`);
    const { scene, act } = steps[choose(steps.length)]!;
    player.go(scene);
    player.do(act);
  }
  if (!game.state.facts.has(until)) throw new Error(`never got to ${until}`);
  return player.told;
}
