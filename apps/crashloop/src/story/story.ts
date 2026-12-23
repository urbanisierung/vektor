/**
 * Runs the packs next to the cluster, in the worker: breaks, watches the goal, lets people talk, counts.
 * Time passes only in `tick`, so a test can play a whole incident at once.
 */
import type { App, Cluster, Terminal } from "@vektor/cluster";
import {
  applyChanges,
  type Check,
  type Errand,
  type ErrandStep,
  evaluate,
  type Grant,
  grant,
  type Incident,
  type Line,
  type Problem,
  type Stage,
  step,
  type Talk,
  type TalkOption,
} from "@vektor/incidents";
import { type Content, isOpen, problemsOf, tierOf } from "./content";
import { harmed, healthy } from "./health";
import type { Deed, Phase, Said, Save, Score, StoryView, TalkView } from "./view";

export interface StoryWorld {
  cluster: Cluster;
  stage: Stage;
  /** May do anything. For checks only. */
  admin: Terminal;
}

export interface StoryOptions {
  content: Content;
  save?: Save | undefined;
  /** The player's name in RBAC. */
  user: string;
  /** A cluster on a good day. */
  create(apps: readonly App[]): StoryWorld;
  /** The building now shows this one. Terminals start anew. */
  adopt(world: StoryWorld): void;
  /** kubectl is there: checks that need it can be asked. */
  loaded(): boolean;
  said(line: Said): void;
  typing(who: string, on: boolean): void;
  failed(message: string): void;
  changed(): void;
}

/** Seconds. */
const LOOK = 3;
const GAP = 3;
const SMALL_GAP = 0.9;
const NEXT = 4;
/** The next problem's symptoms come within this time, however long the cluster needs for them. */
const BREAKING = 6;
const CHATTER = 40;
const OFFER = 60;
/** A solution or a start may take this long in the cluster. */
const PATIENCE = 180;
/** Milliseconds for a check with kubectl. One that took longer was cut off and says nothing. */
const CUT_OFF = 4000;
/** The shift starts at 3 a.m., of course. */
const SHIFT = 3 * 3600;
const DAY = 86_400;
const clockOf = ({ clock }: Problem): number | undefined => {
  const [hours, minutes] = clock?.split(":").map(Number) ?? [];
  return hours === undefined ? undefined : hours * 3600 + minutes! * 60;
};
const TYPING = 2.5;

const emptyScore = (par: number): Score => ({ hints: 0, commands: 0, par, seconds: 0, harmed: [] });
export const emptySave = (): Save => ({ done: {}, current: null, errands: {} });
const breathe = (): Promise<void> => new Promise((done) => setTimeout(done));
const commandsIn = (problems: readonly Problem[]): number =>
  problems.flatMap((p) => p.solution).filter((s) => typeof s === "string" || "type" in s).length;
const cheap = (check: Check): boolean => !("run" in check || "log" in check);
/** Fewer hints and less harm, then fewer commands. */
const better = (a: Score, b: Score | undefined): boolean =>
  !b ||
  a.hints + a.harmed.length < b.hints + b.harmed.length ||
  (a.hints + a.harmed.length === b.hints + b.harmed.length && a.commands < b.commands);

interface Open {
  talk: Talk;
  options: readonly TalkOption[];
  matters: boolean;
  busy: boolean;
  /** Something was given: it cannot start again. */
  over: boolean;
}

export class Story {
  readonly save: Save;
  private phase: Phase = "roam";
  private progress = 0;
  private world: StoryWorld;
  private incident: Incident | null = null;
  private problems: Problem[] = [];
  private index = 0;
  private hints = 0;
  private score = emptyScore(0);
  private talks = new Map<string, Open>();
  private offer: string | null = null;
  /** The building's clock at second 0 of `now`. */
  private midnight = SHIFT;
  private now = 0;
  /** `talk`: goes on when a problem is solved. */
  private queue: { at: number; run(): void; talk: boolean }[] = [];
  private numbers = 0;
  /** Rises when the world or the problem changes, so that late answers are dropped. */
  private epoch = 0;
  private looking = false;
  private lookAt = 0;
  private before: ReadonlySet<string> = new Set();
  private suspects: string[] = [];
  /** Seconds of the cluster that still pass while it breaks. */
  private rush = 0;

  constructor(private readonly options: StoryOptions) {
    this.save = structuredClone(options.save ?? emptySave());
    this.world = options.create([]);
    options.adopt(this.world);
    this.roam();
  }

  private get problem(): Problem | undefined {
    return this.problems[this.index];
  }

  get view(): StoryView {
    const { phase, progress, incident, problem, score, offer, save } = this;
    const small = this.phase === "loading" ? [] : [...this.talks.values()];
    return {
      phase,
      progress,
      incident: incident?.id ?? null,
      problem: this.index,
      problems: this.problems.length,
      hints: problem?.hints.slice(0, this.hints) ?? [],
      hintsLeft: phase === "broken" && problem ? problem.hints.length - this.hints : 0,
      score,
      talks: small
        .filter((t) => !t.over)
        .map(({ talk, options, matters, busy }): TalkView => ({
          id: talk.id,
          with: talk.with,
          matters,
          options: busy ? [] : options.map(({ id, say }) => ({ id, say })),
        })),
      offer,
      save,
    };
  }

  /** One second on shift. The cluster has just gone on by the same. */
  tick(): void {
    if (this.phase === "loading") return;
    this.now++;
    if (this.incident && this.phase !== "done") this.score.seconds++;
    if (this.rush > 0) {
      const some = Math.min(this.rush, Math.ceil((this.problem?.settle ?? 60) / BREAKING));
      this.world.cluster.advance(some);
      this.rush -= some;
      if (this.rush === 0) this.broken();
    }
    // One may add others, or clear all.
    for (;;) {
      const next = this.queue[0];
      if (!next || next.at > this.now) break;
      this.queue.shift();
      next.run();
    }
    if (this.phase === "broken" && this.now >= this.lookAt) void this.look();
  }

  async do(deed: Deed): Promise<void> {
    switch (deed.type) {
      case "choose": {
        const incident = this.options.content.incidents.find((i) => i.id === deed.incident);
        if (incident) await this.start(incident, deed.problem ?? 0);
        return;
      }
      case "reset":
        if (this.incident && this.phase !== "loading")
          await this.start(this.incident, this.index, this.score);
        return;
      case "leave":
        return this.leave();
      case "say":
        return this.say(deed.talk, deed.option);
      case "hint":
        if (this.phase !== "broken" || this.hints >= (this.problem?.hints.length ?? 0)) return;
        this.hints++;
        this.score.hints++;
        return this.options.changed();
      case "visit":
        return this.errands((s) => "visit" in s && s.visit === deed.place);
      case "find":
        return this.errands((s) => "find" in s && s.find === deed.prop);
    }
  }

  /** The player ran a line. */
  typed(line: string): void {
    const plain = line.trim().replaceAll(/\s+/g, " ");
    if (!plain) return;
    if (this.incident && this.phase !== "done") this.score.commands++;
    this.errands((s) => "type" in s && plain.startsWith(s.type.trim().replaceAll(/\s+/g, " ")));
    this.options.changed();
    // The answer to a repair should not be late.
    this.lookAt = Math.min(this.lookAt, this.now + 1);
  }

  // --- incidents -------------------------------------------------------------------------------

  /** Makes a cluster, solves what comes before `index` as the authors do, and breaks that problem. */
  private async start(incident: Incident, index: number, kept?: Score): Promise<void> {
    const epoch = this.enter("loading");
    const score = kept ?? this.saved(incident, index);
    this.incident = incident;
    this.problems = problemsOf(incident);
    this.index = Math.max(0, Math.min(index, this.problems.length - 1));
    this.score = score ?? emptyScore(commandsIn(this.problems));
    this.progress = 0;
    this.hints = 0;
    this.offer = null;
    this.options.changed();
    await breathe();
    try {
      const world = this.options.create(incident.apps ?? []);
      await this.prepare(world, incident, epoch);
      const problem = this.problem!;
      if (epoch !== this.epoch) return;
      applyChanges(world.cluster, problem.fault);
      world.cluster.advance(problem.settle ?? 60);
      this.world = world;
      this.options.adopt(world);
      const clocks = this.problems.slice(0, this.index + 1).map(clockOf);
      this.midnight = (clocks.findLast((c) => c !== undefined) ?? SHIFT) - this.now + DAY;
      if (this.index === 0) this.speak(incident.opening, 1);
      this.broken();
    } catch (error) {
      if (epoch !== this.epoch) return;
      this.options.failed(error instanceof Error ? error.message : String(error));
      this.incident = null;
      this.renew();
    }
  }

  private saved(incident: Incident, index: number): Score | undefined {
    const { current } = this.save;
    return index > 0 && current?.incident === incident.id && current.problem === index
      ? { ...current.score, harmed: [...current.score.harmed] }
      : undefined;
  }

  private async prepare(world: StoryWorld, incident: Incident, epoch: number): Promise<void> {
    const { cluster, stage, admin } = world;
    const unready = (): boolean =>
      cluster
        .list("deployment")
        .some((d) => (d["status"]?.readyReplicas ?? 0) < (d["spec"]?.replicas ?? 1));
    cluster.advance(10);
    for (let waited = 0; unready() && waited < PATIENCE; waited += 5) cluster.advance(5);
    if (incident.setup) {
      applyChanges(cluster, incident.setup);
      cluster.advance(30);
    }
    const earlier = this.problems.slice(0, this.index);
    for (const [i, problem] of earlier.entries()) {
      applyChanges(cluster, problem.fault);
      cluster.advance(problem.settle ?? 60);
      for (const [n, what] of problem.solution.entries()) {
        // What a step says about itself is for the authors' test.
        await step(stage, problem, what);
        if (epoch !== this.epoch) return;
        this.progress = (i + (n + 1) / problem.solution.length) / earlier.length;
        this.options.changed();
        await breathe();
      }
      for (let waited = 0; waited < PATIENCE; waited += 5) {
        cluster.advance(5);
        if (await this.holds(world.cluster, admin, problem.goal)) break;
      }
      if (epoch !== this.epoch) return;
    }
  }

  /** The player's turn begins. */
  private broken(): void {
    const problem = this.problem!;
    const ahead = (clockOf(problem) ?? 0) - ((this.midnight + this.now) % DAY);
    if (problem.clock && ahead > 0) this.midnight += ahead;
    this.phase = "broken";
    this.hints = 0;
    this.epoch++;
    this.before = healthy(this.world.cluster);
    // Those of the last problem may still be in the middle of an answer.
    this.openTalks(problem.talks ?? []);
    const opened = this.queue.reduce((latest, q) => Math.max(latest, q.at), this.now);
    this.at(opened + 2, () => this.speak([{ who: "pager", text: problem.alert, via: "page" }], 0));
    for (const talk of problem.talks ?? [])
      if (talk.opens) this.at(opened + 8, () => this.direct(talk.with, [talk.opens!], TYPING));
    let next = opened + 25;
    for (const line of problem.chatter ?? []) {
      this.at(next, () => this.speak([line], 0));
      next += CHATTER + (line.after ?? 0);
    }
    this.lookAt = this.now + LOOK;
    this.save.current = {
      incident: this.incident!.id,
      problem: this.index,
      score: this.score,
    };
    this.options.changed();
  }

  private async look(): Promise<void> {
    const problem = this.problem;
    if (this.looking || !problem) return;
    const { epoch } = this;
    this.looking = true;
    let solved = false;
    try {
      // A check that waits must not make the building's clock run.
      const frozen = Object.create(this.world.cluster, { advance: { value: () => {} } }) as Cluster;
      solved = await this.holds(frozen, this.world.admin, problem.goal);
    } catch (error) {
      this.options.failed(error instanceof Error ? error.message : String(error));
    } finally {
      this.looking = false;
    }
    this.lookAt = this.now + LOOK;
    if (solved && epoch === this.epoch && this.phase === "broken") this.solved(problem);
  }

  private async holds(cluster: Cluster, admin: Terminal, checks: readonly Check[]) {
    for (const check of checks.filter(cheap))
      if (!(await evaluate(cluster, admin, check)).ok) return false;
    const dear = checks.filter((c) => !cheap(c));
    if (dear.length > 0 && !this.options.loaded()) return false;
    for (const check of dear) {
      const began = performance.now();
      const { ok } = await evaluate(cluster, admin, check);
      // A log that was not read has no errors in it either.
      if (!ok || performance.now() - began > CUT_OFF) return false;
    }
    return true;
  }

  private solved(problem: Problem): void {
    this.enter("solved");
    this.suspects = harmed(this.before, this.world.cluster, problem);
    this.openTalks([]);
    const last = this.index === this.problems.length - 1;
    const end = this.speak(problem.solved, 1);
    if (!last) this.at(end + NEXT, () => this.next(problem));
    else
      this.at(this.speak(this.incident!.ending, end - this.now + GAP) + NEXT, () =>
        this.end(problem),
      );
    this.options.changed();
  }

  /** A restart that was under way has had its time: what is still missing was broken. */
  private count(problem: Problem): void {
    const still = new Set(harmed(this.before, this.world.cluster, problem));
    for (const ref of this.suspects)
      if (still.has(ref) && !this.score.harmed.includes(ref)) this.score.harmed.push(ref);
  }

  private next(solved: Problem): void {
    this.count(solved);
    this.index++;
    this.hints = 0;
    const problem = this.problem!;
    this.phase = "breaking";
    try {
      applyChanges(this.world.cluster, problem.fault);
      this.rush = problem.settle ?? 60;
      if (this.rush === 0) this.broken();
    } catch {
      // The player changed what should break now. A new cluster has it.
      void this.start(this.incident!, this.index, this.score);
    }
    this.options.changed();
  }

  private end(problem: Problem): void {
    const { id } = this.incident!;
    this.count(problem);
    this.phase = "done";
    if (better(this.score, this.save.done[id])) this.save.done[id] = structuredClone(this.score);
    this.save.current = null;
    this.at(this.now + OFFER, () => this.makeOffer());
    this.options.changed();
  }

  private leave(): void {
    if (this.phase === "roam") return;
    const over = this.phase === "done";
    this.incident = null;
    this.problems = [];
    this.index = 0;
    this.score = emptyScore(0);
    if (over) this.roam();
    else this.renew();
  }

  private renew(): void {
    this.world = this.options.create([]);
    this.options.adopt(this.world);
    this.roam();
  }

  private roam(): void {
    this.enter("roam");
    this.beginErrands();
    this.openTalks([]);
    this.at(this.now + OFFER, () => this.makeOffer());
    this.options.changed();
  }

  private makeOffer(): void {
    const { content } = this.options;
    const next = content.incidents.find(
      (i) => !(i.id in this.save.done) && isOpen(content, i, this.save),
    );
    this.offer = next?.id ?? null;
    this.options.changed();
  }

  /** Whatever was going to happen does not. */
  private enter(phase: Phase): number {
    this.phase = phase;
    this.rush = 0;
    this.offer = null;
    if (phase === "solved") this.queue = this.queue.filter((q) => q.talk);
    else {
      this.queue = [];
      for (const { busy, talk } of this.talks.values())
        if (busy) this.options.typing(talk.with, false);
      this.talks.clear();
    }
    return ++this.epoch;
  }

  // --- people ----------------------------------------------------------------------------------

  private at(at: number, run: () => void, talk = false): void {
    const place = this.queue.findIndex((q) => q.at > at);
    this.queue.splice(place < 0 ? this.queue.length : place, 0, { at, run, talk });
  }

  private emit(line: Omit<Said, "n" | "clock">): void {
    this.options.said({ ...line, n: ++this.numbers, clock: (this.midnight + this.now) % DAY });
  }

  /** Says lines one after the other, `first` seconds from now. Returns when the last one is said. */
  private speak(lines: readonly Line[], first: number): number {
    let at = this.now + first;
    for (const [i, line] of lines.entries()) {
      const { who, text, via = "chat", channel = "incidents" } = line;
      if (i > 0) at += line.after ?? GAP;
      const chat = via === "chat";
      if (chat) this.at(Math.max(this.now, at - TYPING), () => this.options.typing(who, true));
      const say = (): void => {
        if (chat) this.options.typing(who, false);
        this.emit({ who, text, via, ...(chat && { channel }) });
      };
      if (at <= this.now) say();
      else this.at(at, say);
    }
    return at;
  }

  /** Direct messages: the first after `delay` seconds. Returns when the last one is said. */
  private direct(who: string, lines: readonly string[], delay: number): number {
    let at = this.now + delay;
    if (lines.length === 0) return at;
    // Nobody types all the time that they let you wait.
    this.at(
      Math.max(this.now, at - Math.max(TYPING, delay / 2)),
      () => this.options.typing(who, true),
      true,
    );
    for (const [i, text] of lines.entries()) {
      if (i > 0) at += Math.min(4, SMALL_GAP + text.length / 40);
      this.at(
        at,
        () => {
          this.options.typing(who, i < lines.length - 1);
          this.emit({ who, text, via: "chat", dm: who });
        },
        true,
      );
    }
    return at;
  }

  private openTalks(own: readonly Talk[]): void {
    const { content } = this.options;
    const all = new Map<string, Open>();
    const add = (talk: Talk, matters: boolean): void =>
      void all.set(
        talk.id,
        this.talks.get(talk.id) ?? {
          talk,
          options: talk.options,
          matters,
          busy: false,
          over: false,
        },
      );
    for (const talk of own) add(talk, true);
    for (const { errand, step: now } of this.running())
      if ("talk" in now) add({ ...now.talk, id: `${errand.id}/${now.talk.id}` }, true);
    const taken = new Set([...all.values()].map((o) => o.talk.with));
    for (const talk of content.smalltalk) if (!taken.has(talk.with)) add(talk, false);
    this.talks = all;
  }

  private say(id: string, option: string): void {
    const open = this.talks.get(id);
    const chosen = open?.options.find((o) => o.id === option);
    if (!open || !chosen || open.busy || open.over || this.phase === "loading") return;
    const who = open.talk.with;
    this.emit({ who: "you", text: chosen.say, via: "chat", dm: who, mine: true });
    open.busy = true;
    const grants = chosen.grants ?? [];
    const end = this.direct(who, chosen.reply, chosen.delay ?? 4);
    this.at(
      end,
      () => {
        for (const right of grants) this.give(right);
        open.busy = false;
        open.over = !chosen.then && grants.length > 0;
        open.options = chosen.then ?? open.talk.options;
        this.errands((s) => "say" in s && s.say === option);
        this.options.changed();
      },
      true,
    );
    this.options.changed();
  }

  private give(right: Grant): void {
    grant({ cluster: this.world.cluster, user: this.options.user }, right);
  }

  // --- errands ---------------------------------------------------------------------------------

  /** Two at a time, the easy ones first. */
  private beginErrands(): void {
    const { errands } = this.options.content;
    const tier = tierOf(this.save);
    const free = 2 - [...this.running()].length;
    /** "donut-2" comes after "donut-1". */
    const waits = ({ id }: Errand): boolean => {
      const [, story, part] = /^(.+)-(\d+)$/.exec(id) ?? [];
      const before = errands.find((e) => e.id === `${story}-${Number(part) - 1}`);
      return before !== undefined && (this.save.errands[before.id] ?? 0) < before.steps.length;
    };
    const fresh = errands.filter(
      (e) => e.from <= tier && !(e.id in this.save.errands) && !waits(e),
    );
    for (const { id } of fresh.toSorted((a, b) => a.from - b.from).slice(0, Math.max(0, free)))
      this.save.errands[id] = 0;
  }

  private *running(): Generator<{ errand: Errand; step: ErrandStep }> {
    const { errands } = this.options.content;
    for (const errand of errands) {
      const done = this.save.errands[errand.id];
      const now = done === undefined ? undefined : errand.steps[done];
      if (now) yield { errand, step: now };
    }
  }

  private errands(matches: (step: ErrandStep) => boolean): void {
    let any = false;
    for (const { errand, step: now } of this.running()) {
      if (!matches(now)) continue;
      this.save.errands[errand.id] = this.save.errands[errand.id]! + 1;
      any = true;
    }
    if (!any) return;
    this.beginErrands();
    this.openTalks(this.phase === "broken" ? (this.problem?.talks ?? []) : []);
    this.options.changed();
  }
}
