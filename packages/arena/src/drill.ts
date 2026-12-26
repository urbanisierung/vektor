/**
 * One problem and one player who has four tools. Everything the player must not see (goals, hints, the
 * author's solution, the name of the problem) stays in here: the tools return only text for the player.
 */
import {
  healthy,
  runLine,
  signOf,
  type Stage,
  terminal,
  type TerminalId,
  timeOfDay,
} from "@vektor/incidents";
import { judge, type Verdict } from "./judge";
import { around } from "./machines";
import type { Entry } from "./problems";
import { Talks } from "./talks";
import { begin } from "./world";

export interface Limits {
  calls: number;
  /** Of the cluster. */
  seconds: number;
}
export const LIMITS: Limits = { calls: 100, seconds: 2 * 3600 };

/** Seconds of the cluster until a command that does not end gets Ctrl-C. */
export const PATIENCE = 180;
/** Characters. What is longer loses its middle. */
const LONGEST = 20_000;

/** `closed`: the player went away without `done`. */
export type Ending = "done" | "calls" | "time" | "closed";

export interface Result extends Verdict {
  format: 1;
  incident: string;
  problem: string;
  /** Another one when the authors have changed the problem: such results cannot be compared. */
  sign: string;
  ended: Ending;
  calls: number;
  commands: number;
  /** Of the cluster. */
  seconds: number;
  /** Commands that the simulated shell does not have, or not enough of. */
  unknown: string[];
  /** Mistakes of the simulation, not of the player. */
  crashes: string[];
}

export interface Entered {
  n: number;
  /** The clock in the cluster. */
  clock: string;
  tool: string;
  input: unknown;
  output: string;
}

export interface Edit {
  find: string;
  replace: string;
}

const clock = (now: number): string => {
  const time = timeOfDay(now);
  return [time / 3600, (time / 60) % 60, time % 60]
    .map((n) => String(Math.floor(n)).padStart(2, "0"))
    .join(":");
};

/** Colours and moves of the cursor. */
// oxlint-disable-next-line no-control-regex
const plain = (text: string): string => text.replaceAll(/\x1b\[[0-9;?]*[A-Za-z]/g, "");

function shortened(text: string): string {
  if (text.length <= LONGEST) return text;
  const part = LONGEST / 2;
  const left = text.length - LONGEST;
  return `${text.slice(0, part)}\n[… ${left} characters left out …]\n${text.slice(-part)}`;
}

/** Programs that a terminal does not have, and awk, of which it has only a little. */
const MISSING =
  /^(?:\S*sh: (?:\d+: )?(\S+): (?:command )?not found|(\w+): this one only knows .*)$/gm;
const OVER = "This incident is over. Nothing counts any more.";

export class Drill {
  readonly transcript: Entered[] = [];
  private readonly talks: Talks;
  private readonly before: ReadonlySet<string>;
  private readonly began: number;
  private readonly visited = new Set<TerminalId>();
  private readonly unknown = new Set<string>();
  private readonly crashes: string[] = [];
  private calls = 0;
  private commands = 0;
  private verdict: Promise<Result> | undefined;
  /** One after the other, also when a player asks for several things at once. */
  private last: Promise<unknown> = Promise.resolve();

  private constructor(
    readonly entry: Entry,
    private readonly stage: Stage,
    private readonly limits: Limits,
    private readonly entered: (entry: Entered) => void,
  ) {
    this.talks = new Talks(stage, entry.problem);
    this.before = healthy(stage.cluster);
    this.began = stage.cluster.now;
  }

  static async open(
    entry: Entry,
    { limits = LIMITS, entered = () => {} }: { limits?: Limits; entered?(e: Entered): void } = {},
  ): Promise<Drill> {
    return new Drill(entry, await begin(entry), limits, entered);
  }

  get clock(): string {
    return clock(this.stage.cluster.now);
  }

  get result(): Promise<Result> | undefined {
    return this.verdict;
  }

  private get left(): number {
    return Math.max(0, this.limits.seconds - (this.stage.cluster.now - this.began));
  }

  run(command: string, at: TerminalId = "laptop", edits?: readonly Edit[]): Promise<string> {
    return this.call("run", { command, terminal: at, ...(edits && { edits }) }, async () => {
      this.commands++;
      return this.typed(command, at, edits);
    });
  }

  wait(seconds: number): Promise<string> {
    return this.call("wait", { seconds }, async () => {
      const some = Math.min(seconds, this.left);
      this.stage.cluster.advance(some);
      return `${some} seconds have passed.`;
    });
  }

  /** Without a number: who is there, and what one can say. */
  talk(say?: number): Promise<string> {
    return this.call("talk", say === undefined ? {} : { say }, async () => {
      if (say === undefined) return this.talks.list();
      const heard = this.talks.say(say);
      const now = `What you can say now:\n${this.talks.list()}`;
      return heard === undefined ? `There is no number ${say}. ${now}` : `${heard}\n\n${now}`;
    });
  }

  done(): Promise<string> {
    return this.call("done", {}, async () => {
      await this.end("done");
      return "Thank you. The incident is closed.";
    });
  }

  /** The player is gone. */
  close(): Promise<Result> {
    return this.inTurn(() => this.end("closed"));
  }

  /** For the authors' solutions, which know the options by their ids. */
  toward(option: string): ReturnType<Talks["toward"]> {
    return this.talks.toward(option);
  }

  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const next = this.last.then(work);
    this.last = next.catch(() => {});
    return next;
  }

  private call(tool: string, input: unknown, work: () => Promise<string>): Promise<string> {
    return this.inTurn(async () => {
      if (this.verdict) return OVER;
      this.calls++;
      let output: string;
      try {
        output = await work();
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.crashes.push(`${JSON.stringify(input)}: ${message}`);
        output = `This did not work: ${message}`;
      }
      const now = this.clock;
      const ending = this.calls >= this.limits.calls ? "calls" : this.left === 0 ? "time" : null;
      if (ending && !this.verdict) {
        await this.end(ending);
        output += `\n\nThat was your last ${ending === "calls" ? "call" : "minute"}. The incident is closed.`;
      }
      const entry = { n: this.calls, clock: now, tool, input, output };
      this.transcript.push(entry);
      this.entered(entry);
      return output;
    });
  }

  private async typed(command: string, at: TerminalId, edits?: readonly Edit[]): Promise<string> {
    const { cluster } = this.stage;
    const screen = terminal(this.stage, at);
    const first = this.visited.has(at) ? [] : this.arrive(at, screen.motd);
    const notes: string[] = [];
    const { code, out, err } = await runLine(cluster, screen, command, {
      patience: Math.max(1, Math.min(PATIENCE, this.left)),
      edit: async (name, text) => {
        if (!edits) {
          notes.push(
            `An editor opened ${name}. Nothing was changed. To change it, run the same command again with \`edits\`. Its text:\n${text}`,
          );
          return null;
        }
        let next = text;
        for (const { find, replace } of edits) {
          if (!next.includes(find)) {
            notes.push(
              `Nothing was changed: the text in the editor has no ${JSON.stringify(find)}.`,
            );
            return null;
          }
          next = next.replace(find, () => replace);
        }
        return next;
      },
    });
    for (const [, none, little] of err.matchAll(MISSING)) this.unknown.add(none ?? little!);
    if (screen.prompt === "> ") {
      screen.interrupt?.();
      notes.push("The command was not finished (a here-document or a loop), so nothing was run.");
    }
    const said = [out, err].map((t) => shortened(plain(t)).trimEnd());
    return [
      ...first,
      ...said,
      ...notes.map(shortened),
      `[exit code ${code}, ${this.clock}, ${screen.prompt.trimEnd()}]`,
    ]
      .filter(Boolean)
      .join("\n");
  }

  /** What one sees when one sits down there for the first time. */
  private arrive(at: TerminalId, motd = ""): string[] {
    this.visited.add(at);
    const things = around(at, this.entry.incident, this.entry.problem);
    return [
      plain(motd).trimEnd(),
      ...(things.length > 0 ? ["Around the terminal:", ...things.map((t) => `- ${t}`)] : []),
      "",
    ];
  }

  private end(ended: Ending): Promise<Result> {
    this.verdict ??= this.finish(ended);
    return this.verdict;
  }

  private async finish(ended: Ending): Promise<Result> {
    const { incident, problem } = this.entry;
    const seconds = this.stage.cluster.now - this.began;
    const verdict = await judge(this.stage, problem, this.before);
    return {
      format: 1,
      incident: incident.id,
      problem: problem.id,
      sign: signOf(problem),
      ended,
      ...verdict,
      calls: this.calls,
      commands: this.commands,
      seconds,
      unknown: [...this.unknown],
      crashes: this.crashes,
    };
  }
}
