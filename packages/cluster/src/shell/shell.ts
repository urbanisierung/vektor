/** The state of one terminal and how a line runs in it. */
import { Files, resolvePath } from "@vektor/kubectl";
import type { Cluster, TerminalIo } from "../api";
import { type Forwarded, forwardsOf } from "./attach";
import { expand, type Scope } from "./expand";
import { pause } from "./pause";
import { type Command, type Item, parse, SyntaxFault, type Word } from "./parse";
import type { Session } from "./session";
import type { Builtin, Context } from "./types";

type Sink = (text: string) => void;
const discard: Sink = () => {};

/** Where one command reads and writes. */
export interface Streams {
  out: Sink;
  err: Sink;
  /** Null without a pipe. */
  stdin: string | null;
  signal?: AbortSignal;
  edit?: TerminalIo["edit"];
  timers?: TerminalIo["timers"];
}

const FOLLOW = /^(-f|-w|--follow|--watch)(=true)?$/;
/** Filters whose output for a part of the input is a part of the output. */
const LINEWISE = new Set(["awk", "cut", "grep", "jq", "sed", "tr"]);

const follows = ([source, ...filters]: readonly Command[]): boolean =>
  filters.length > 0 &&
  source!.words.some((w) => w.length === 1 && FOLLOW.test(w[0]!.value)) &&
  filters.every((f) => LINEWISE.has(f.words[0]?.[0]?.value ?? ""));

export interface Job {
  id: number;
  pid: number;
  line: string;
  stop: AbortController;
  done: boolean;
}

export class Shell {
  readonly jobs = new Map<number, Job>();
  private started = 0;
  files = new Files();
  readonly aliases = new Map<string, string>([["k", "kubectl"]]);
  readonly history: string[] = [];
  readonly vars = new Map<string, string>();
  readonly exported = new Set<string>();
  readonly programs = new Map<string, Builtin>();
  /** Containers and prompts that this terminal is inside of, the innermost last. */
  readonly sessions: Session[] = [];
  /** Local ports that `kubectl port-forward` holds. */
  get forwards(): Map<number, Forwarded> {
    return forwardsOf(this);
  }
  readonly cluster: Cluster;
  readonly user: string;
  readonly host: string;
  readonly home: string;
  cwd: string;
  status = 0;

  constructor(cluster: Cluster, user: string, host: string, env: Record<string, string>) {
    this.cluster = cluster;
    this.user = user;
    this.host = host;
    this.home = `/home/${user}`;
    this.cwd = this.home;
    this.files.mkdir(this.home);
    const all = { HOME: this.home, USER: user, HOSTNAME: host, ...env };
    for (const [name, value] of Object.entries(all)) {
      this.vars.set(name, value);
      this.exported.add(name);
    }
  }

  env(): Record<string, string> {
    return {
      ...Object.fromEntries([...this.exported].map((n) => [n, this.vars.get(n) ?? ""])),
      PWD: this.cwd,
    };
  }

  private scope(streams: Streams): Scope {
    return {
      files: this.files,
      cwd: this.cwd,
      home: this.vars.get("HOME") ?? this.home,
      variable: (name) =>
        name === "?"
          ? String(this.status)
          : name === "PWD"
            ? this.cwd
            : (this.vars.get(name) ?? ""),
      substitute: async (script) => {
        let out = "";
        await this.script(script, { ...streams, out: (t) => (out += t) });
        return out;
      },
    };
  }

  /** Runs a whole line; returns the status of the last command. */
  async script(line: string, streams: Streams): Promise<number> {
    try {
      this.report(streams);
      await this.items(parse(line), streams);
    } catch (error) {
      if (!(error instanceof SyntaxFault)) throw error;
      streams.err(`bash: ${error.message}\n`);
      this.status = 2;
    }
    return this.status;
  }

  private async items(items: readonly Item[], streams: Streams): Promise<void> {
    for (const { pipeline, join, background, loop } of items) {
      if (join === "&&" && this.status !== 0) continue;
      if (join === "||" && this.status === 0) continue;
      if (loop) await this.loop(loop, streams);
      else if (background) await this.start(pipeline, streams);
      else this.status = await this.run(pipeline, streams);
      if (streams.signal?.aborted) return;
    }
  }

  private async loop({ name, words, body }: NonNullable<Item["loop"]>, streams: Streams) {
    const scope = this.scope(streams);
    const values: string[] = [];
    for (const word of words) values.push(...(await expand(word, scope)));
    if (values.length === 0) this.status = 0;
    for (const value of values) {
      this.vars.set(name, value);
      await this.items(body, streams);
      if (streams.signal?.aborted) return;
    }
  }

  private run(pipeline: readonly Command[], streams: Streams): Promise<number> {
    return streams.signal && follows(pipeline)
      ? this.follow(pipeline, streams)
      : this.pipe(pipeline, streams);
  }

  /** `cmd &`: it runs beside the prompt, with a Ctrl-C of its own that only `kill` presses. */
  private async start(pipeline: readonly Command[], streams: Streams): Promise<void> {
    const id = Math.max(0, ...this.jobs.keys()) + 1;
    const stop = new AbortController();
    const line = pipeline
      .map((c) => c.words.map((w) => w.map((p) => p.value).join("")).join(" "))
      .join(" | ");
    const job: Job = { id, pid: 4200 + this.started++, line, stop, done: false };
    this.jobs.set(id, job);
    streams.err(`[${id}] ${job.pid}\n`);
    void this.run(pipeline, { ...streams, stdin: null, signal: stop.signal })
      .catch((error: unknown) => streams.err(`bash: ${String(error)}\n`))
      .finally(() => (job.done = true));
    this.status = 0;
    // Long enough for a port to be open when the next command wants it.
    await pause(0.05, { timers: streams.timers });
  }

  /** Says once which jobs have ended since the last line. */
  private report(streams: Streams): void {
    for (const job of this.jobs.values())
      if (job.done) {
        streams.err(`[${job.id}]+  Done                    ${job.line}\n`);
        this.jobs.delete(job.id);
      }
  }

  private async pipe(pipeline: readonly Command[], streams: Streams): Promise<number> {
    let status = 0;
    let stdin = streams.stdin;
    for (const [i, command] of pipeline.entries()) {
      let buffer = "";
      const last = i === pipeline.length - 1;
      const out = last ? streams.out : (t: string) => (buffer += t);
      status = await this.command(command, { ...streams, stdin, out });
      stdin = buffer;
    }
    return status;
  }

  /** `logs -f | grep`: each batch of whole lines goes through the filters as it comes. */
  private async follow(pipeline: readonly Command[], streams: Streams): Promise<number> {
    const [source, ...filters] = pipeline as [Command, ...Command[]];
    let rest = "";
    let done = Promise.resolve();
    let ran = false;
    let filtered = 0;
    const feed = (text: string) => {
      if (!text) return;
      ran = true;
      done = done.then(async () => {
        filtered = await this.pipe(filters, { ...streams, stdin: text });
      });
    };
    const status = await this.command(source, {
      ...streams,
      out: (chunk) => {
        const all = rest + chunk;
        const cut = all.lastIndexOf("\n") + 1;
        rest = all.slice(cut);
        feed(all.slice(0, cut));
      },
    });
    feed(rest);
    await done;
    // The last filter's status. Without input there is none: a failed source, or grep finding nothing.
    if (!ran) return status || (filters.at(-1)!.words[0]![0]!.value === "grep" ? 1 : 0);
    return streams.signal?.aborted ? status : filtered;
  }

  /** The words of an alias in place of its name. */
  private unalias(words: Word[]): Word[] {
    const [first, ...rest] = words;
    if (first?.length !== 1 || first[0]!.type !== "text" || first[0]!.quoted) return words;
    const alias = this.aliases.get(first[0]!.value);
    if (alias === undefined) return words;
    return [...(parse(alias)[0]?.pipeline[0]?.words ?? []), ...rest];
  }

  private async command(command: Command, streams: Streams): Promise<number> {
    const scope = this.scope(streams);
    const assigned: [string, string][] = [];
    let words = command.words;
    while (words[0]?.[0]?.type === "text" && !words[0][0].quoted) {
      const found = /^([A-Za-z_]\w*)=(.*)$/s.exec(words[0][0].value);
      if (!found) break;
      const value: Word = [{ type: "text", value: found[2]!, quoted: false }, ...words[0].slice(1)];
      assigned.push([found[1]!, (await expand(value, scope, false))[0]!]);
      words = words.slice(1);
    }
    const argv: string[] = [];
    for (const word of this.unalias(words)) argv.push(...(await expand(word, scope)));

    let { stdin, out, err } = streams;
    for (const { fd, op, target } of command.redirects) {
      if (op === "<<") {
        [stdin = ""] = await expand(target, scope, false);
        continue;
      }
      const [name = ""] = await expand(target, scope);
      const path = resolvePath(this.cwd, name);
      if (op === ">&") {
        const to = name === "2" ? err : out;
        if (fd === 2) err = to;
        else out = to;
        continue;
      }
      const fail = (why: string) => {
        streams.err(`bash: ${name}: ${why}\n`);
        return 1;
      };
      if (op === "<") {
        const text = name === "/dev/null" ? "" : this.files.read(path);
        if (text === null) return fail("No such file or directory");
        stdin = text;
        continue;
      }
      let sink: Sink = discard;
      if (name !== "/dev/null") {
        if (this.files.isDir(path)) return fail("Is a directory");
        if (!this.files.isDir(resolvePath(path, ".."))) return fail("No such file or directory");
        if (op === ">" || this.files.read(path) === null) this.files.write(path, "");
        sink = (t) => this.files.write(path, (this.files.read(path) ?? "") + t);
      }
      if (fd === 2) err = sink;
      else out = sink;
    }

    if (argv.length === 0) {
      for (const [name, value] of assigned) this.vars.set(name, value);
      return 0;
    }
    const env = { ...this.env(), ...Object.fromEntries(assigned) };
    return this.invoke(argv, { ...streams, stdin, out, err }, env);
  }

  /** Runs a program by its name, without any parsing. */
  async invoke(argv: string[], streams: Streams, env = this.env()): Promise<number> {
    const [name = "", ...args] = argv;
    const program = this.programs.get(name);
    if (!program) {
      streams.err(`bash: ${name}: command not found\n`);
      return 127;
    }
    try {
      return await program(args, this.context(streams, env));
    } catch (error) {
      streams.err(`${name}: ${error instanceof Error ? error.message : String(error)}\n`);
      return 1;
    }
  }

  context(streams: Streams, env = this.env()): Context {
    const path = (p: string) => resolvePath(this.cwd, p);
    return {
      cluster: this.cluster,
      user: this.user,
      pod: "",
      cwd: this.cwd,
      env,
      stdin: streams.stdin ?? "",
      piped: streams.stdin !== null,
      signal: streams.signal,
      edit: streams.edit,
      timers: streams.timers,
      files: this.files,
      shell: this,
      path,
      file: (p) => this.files.read(path(p)),
      writeFile: (p, text) => this.files.write(path(p), text),
      write: (fd, text) => (fd === 1 ? streams.out : streams.err)(text),
    };
  }
}
