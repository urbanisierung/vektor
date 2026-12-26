/** The colleagues whom one can ask during a problem. */
import { type Grant, grant, type Problem, type Stage, type TalkOption } from "@vektor/incidents";
import { nameOf } from "./problems";

interface Open {
  who: string;
  opens: string | undefined;
  first: readonly TalkOption[];
  options: readonly TalkOption[];
}

/** Seconds that somebody lets you wait who has not said how long. */
const DELAY = 4;

const leadsTo = (option: TalkOption, id: string): boolean =>
  option.id === id || (option.then ?? []).some((next) => leadsTo(next, id));

export class Talks {
  private open: Open[];

  constructor(
    private readonly stage: Stage,
    { talks = [] }: Problem,
  ) {
    this.open = talks.map((t) => ({
      who: t.with,
      opens: t.opens,
      first: t.options,
      options: t.options,
    }));
  }

  private get choices(): { talk: Open; option: TalkOption }[] {
    return this.open.flatMap((talk) => talk.options.map((option) => ({ talk, option })));
  }

  /** The number of an option, for those who know its id, or of the one that leads to it. */
  toward(id: string): { number: number; there: boolean } | undefined {
    const place = this.choices.findIndex((c) => leadsTo(c.option, id));
    const choice = this.choices[place];
    return choice && { number: place + 1, there: choice.option.id === id };
  }

  /** What can be said now. */
  list(): string {
    if (this.open.length === 0) return "Nobody has anything to say about this incident.";
    let n = 0;
    return this.open
      .map(({ who, opens, options }) =>
        [
          nameOf(who),
          ...(opens ? [`  has written to you: ${opens}`] : []),
          ...options.map((o) => `  ${++n}. ${o.say}`),
        ].join("\n"),
      )
      .join("\n");
  }

  /** Undefined when there is no such number. */
  say(number: number): string | undefined {
    const choice = this.choices[number - 1];
    if (!choice) return undefined;
    const { talk, option } = choice;
    this.stage.cluster.advance(option.delay ?? DELAY);
    const grants: readonly Grant[] = option.grants ?? [];
    for (const g of grants) grant(this.stage, g);
    talk.opens = undefined;
    talk.options = option.then ?? talk.first;
    // As in the game: whoever has given something is not asked for it again.
    if (!option.then && grants.length > 0) this.open = this.open.filter((o) => o !== talk);
    return [`you: ${option.say}`, ...option.reply.map((r) => `${nameOf(talk.who)}: ${r}`)].join(
      "\n",
    );
  }
}
