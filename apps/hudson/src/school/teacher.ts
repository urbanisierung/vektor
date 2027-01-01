/**
 * Runs a lesson: where one is, what is said, when it goes on, when a part is flown again, and which controls the
 * instructor holds. It adapts: after trouble it says why, then holds a control, then shows it once; after ease it lets go.
 * No page: see `coach.ts`.
 */
import type { Pilot } from "@vektor/hudson-wasm";
import { createDoing, type Doing, rest } from "./demo";
import { type Field, placeOn } from "./fields";
import { type Help, list, ORDER } from "./helps";
import type { Air, Aid, From, Lesson, Step, Tally } from "./lesson";
import { LESSONS } from "./lessons";
import { FEET, KNOTS, type Seen, STANDS, turnOf } from "./seen";
import { APART, createFollow, frames, glide, WAYS } from "./ways";

/** Seconds that a mistake lasts before it is named, and that a hint stays. */
const PATIENCE = 1.2;
const STAYS = 3;
/** Seconds between the end of a flight and the new try. */
const PAUSE = 1.2;
/** Seconds in a step after which the instructor lends a hand, if it does not say otherwise, and between two of them. */
const LONG = 80;
const MORE = 25;
/** Tries of one part after which a control is held, and after which it is shown. */
const LEND = 2;
const SHOW = 3;
/** Steps in a row without a hint after which a held control is given back. */
const EASE = 2;
/** What is given if a lesson does not say. */
const USUAL: readonly Help[] = ["power", "pedals", "nose", "wings"];
const NONE: readonly Aid[] = [];

/** What the teacher moves besides the sim. */
export interface Desk {
  /** The levers that the page holds. */
  throttle(share: number): void;
  brake(on: boolean): void;
  /** Metres above the sea. */
  ground(x: number, z: number): number;
}

export interface Run {
  /** From this step; only to the end of its part, for a refresher. */
  at?: number;
  only?: boolean;
}

const corner = (way: string): number => (way === "taxi" ? 6 : 420);

export function createTeacher(
  pilot: Pick<Pilot, "stand" | "put" | "flaps" | "settle" | "engine">,
  desk: Desk,
) {
  let lesson: Lesson | null = null;
  let field: Field;
  let at = 0;
  let last = 0;
  let held = 0;
  let ended = 0;
  let wrong = 0;
  let hinted = 0;
  let hint = "";
  let note = "";
  let finished = false;
  let retries = 0;
  let wayOf: Step["way"];
  /** One was put to where the step begins. */
  let placed = false;
  /** The part has just been set up: what is seen is still from before. */
  let fresh = 0;
  let heading = 0;
  /** Tries of the part that is flown, and the first step of that part. */
  let tries = 0;
  let part = 0;
  /** The instructor flies: asked for, or to show a part that would not work; then until which step. */
  let showing = false;
  let shows = -1;
  let easy = 0;
  let slipped = false;
  let lent = 0;
  /** The learner has moved something in this step: somebody is there. */
  let tried = false;
  /** Held now; what the learner has taken for good; what was lent after trouble. */
  const helps = new Set<Help>();
  const taken = new Set<Help>();
  const given = new Set<Help>();
  /** Steps at which something went wrong, for the logbook, and mistakes of a check flight. */
  const rough = new Set<number>();
  const faults = new Set<string>();
  const doing = createDoing();
  const tally: Tally = {
    time: 0,
    feet: 0,
    heading: 0,
    tried: 0,
    round: 0,
    asked: "",
    way: null,
  };

  const step = (): Step => lesson!.steps[at]!;
  /** Where the part begins in which a step lies. */
  const startOf = (index: number): number => {
    while (index > 0 && !lesson!.steps[index]!.from) index--;
    return index;
  };
  const can = (): readonly Help[] => (lesson!.check ? [] : (step().can ?? lesson!.can ?? USUAL));

  const put = (from: From): void => {
    if (from.on) {
      pilot.stand(
        field.x + Math.sin(field.heading) * 30,
        field.z - Math.cos(field.heading) * 30,
        field.heading,
        from.engine,
      );
      desk.throttle(0);
      desk.brake(from.brake);
      return;
    }
    // More time to set it right after a second failure: further out on the same way down.
    const back =
      step().way === "final" && from.turned === undefined
        ? Math.min(2, Math.max(0, tries - 1)) * 600
        : 0;
    const along = from.along - back;
    const feet = back > 0 ? Math.max(from.feet, glide(along) * FEET) : from.feet;
    const [x, z] = placeOn(field, along, (from.off ?? 0) * field.side);
    const y = desk.ground(field.x, field.z) + feet / FEET + STANDS;
    // Over hills it begins higher.
    const least = desk.ground(x, z) + 90;
    pilot.put(
      x,
      from.feet > 400 ? Math.max(y, least) : y,
      z,
      field.heading + ((from.turned ?? 0) * Math.PI) / 180,
    );
    pilot.flaps(from.flaps ?? 0);
    pilot.settle(from.knots / KNOTS);
    desk.throttle(from.throttle);
    desk.brake(false);
  };
  const setHelps = (): void => {
    helps.clear();
    if (lesson!.check) return;
    for (const h of step().helps ?? []) if (!taken.has(h)) helps.add(h);
    for (const h of given) if (can().includes(h)) helps.add(h);
  };
  const begin = (index: number, flown: boolean): void => {
    at = index;
    held = ended = wrong = hinted = 0;
    lent = 0;
    tried = false;
    slipped = false;
    hint = "";
    tally.time = tally.tried = tally.round = 0;
    tally.asked = "";
    fresh = 2;
    const { way, from, jump, quiet } = step();
    const moved = flown || !!jump;
    if (from) {
      if (index !== part) tries = 0;
      part = index;
    }
    // The frames stay as long as the same way is flown, unless one is put to its start. Those that begin where one is wait.
    if (way !== wayOf || moved) {
      wayOf = way;
      tally.way =
        typeof way === "string"
          ? createFollow(frames(WAYS[way](field), APART[way], corner(way)))
          : null;
    }
    placed = moved && !!from;
    if (moved && from) put(typeof from === "function" ? from(field) : from);
    if (quiet) pilot.engine(false);
    setHelps();
  };
  const give = (which: Help): void => {
    taken.delete(which);
    given.add(which);
    helps.add(which);
    easy = 0;
  };
  const lend = (): Help | null => {
    const next = ORDER.find((h) => can().includes(h) && !helps.has(h));
    if (next) give(next);
    return next ?? null;
  };
  const again = (why: string): void => {
    if (lesson!.free) return;
    const back = startOf(at);
    rough.add(back);
    retries++;
    tries = back === part ? tries + 1 : 1;
    const reached = at;
    showing = false;
    shows = -1;
    let words = why;
    if (!lesson!.check) {
      if (tries >= LEND) {
        const next = lend();
        if (next) words = `${why} This time I hold ${list([next])}.`;
      }
      // Whatever it takes: nobody stays in the same part for good.
      if (tries > SHOW + 1) for (const h of can()) give(h);
      if (tries === SHOW) {
        words = "Watch me once. Then it is your turn again.";
        showing = true;
        shows = reached;
      }
    }
    const count = tries;
    begin(back, true);
    tries = count;
    note = words;
  };

  return {
    get lesson() {
      return lesson;
    },
    get step(): Step | null {
      return lesson && !finished ? step() : null;
    },
    get index() {
      return at;
    },
    get finished() {
      return finished;
    },
    /** Why the last part is flown again, or "". Stays for that step. */
    get note() {
      return note;
    },
    get hint() {
      return hint;
    },
    /** Of `hold`, 0..1. */
    get share(): number {
      const hold = lesson && !finished ? step().hold : undefined;
      return hold ? Math.min(1, held / hold) : 0;
    },
    get retries() {
      return retries;
    },
    get rough(): ReadonlySet<number> {
      return rough;
    },
    get faults(): ReadonlySet<string> {
      return faults;
    },
    get field() {
      return field;
    },
    get way() {
      return finished || !step().aids?.includes("frames") ? null : tally.way;
    },
    /** The way of the step, also where no frames mark it. */
    get path() {
      return tally.way;
    },
    get tally(): Readonly<Tally> {
      return tally;
    },
    get aids(): readonly Aid[] {
      return lesson && !finished && !lesson.check ? (step().aids ?? NONE) : NONE;
    },
    get air(): Air | null {
      return (lesson && !finished && step().air) || null;
    },
    /** What the instructor holds. */
    get helps(): ReadonlySet<Help> {
      return helps;
    },
    /** What may be held in this step. */
    get can(): readonly Help[] {
      return lesson && !finished ? [...new Set([...(step().helps ?? []), ...can()])] : [];
    },
    /** The instructor flies. */
    get showing() {
      return showing;
    },
    /** Shows a part because it did not work, not because it was asked for. */
    get teaches() {
      return shows >= 0;
    },
    show(on: boolean): void {
      if (!lesson || finished || lesson.check) return;
      showing = on;
      shows = -1;
      if (on) rough.add(startOf(at));
    },
    /** The controls are the rudders. */
    get real(): boolean {
      if (!lesson || finished) return false;
      return !!step().raw || (!!lesson.real && !showing && !helps.has("steady"));
    },
    /** The learner takes a control back, or gives it away. */
    help(which: Help, on: boolean): void {
      if (!lesson || finished || lesson.check) return;
      if (on) give(which);
      else {
        given.delete(which);
        taken.add(which);
        helps.delete(which);
      }
      easy = 0;
    },
    /** `run`: another lesson than one of the list. */
    start(what: string | Lesson, where: Field, run: Run = {}): void {
      lesson = typeof what === "string" ? (LESSONS.find((l) => l.id === what) ?? null) : what;
      field = where;
      finished = showing = false;
      note = "";
      retries = tries = easy = 0;
      shows = -1;
      wayOf = undefined;
      tally.way = null;
      for (const set of [helps, taken, given, rough, faults]) set.clear();
      if (!lesson) return;
      const first = run.at === undefined ? 0 : startOf(Math.min(run.at, lesson.steps.length - 1));
      last = lesson.steps.length;
      if (run.only) {
        const next = lesson.steps.findIndex((s, i) => i > first && s.jump);
        if (next > 0) last = next;
      }
      part = first;
      begin(first, !lesson.free);
    },
    stop(): void {
      lesson = null;
      finished = showing = false;
      wayOf = undefined;
      tally.way = null;
      helps.clear();
    },
    /** An element of the cockpit was looked up; "" goes on with the one that is explained. */
    ask(id: string): void {
      if (!lesson || finished) return;
      const { read, show } = step();
      // Another dial looked up in between changes nothing.
      if (!read || (id && id !== show![0])) return;
      tally.asked = show![0]!;
    },
    /** The part from its last start. */
    repeat(): void {
      if (lesson && !finished) {
        again("");
        note = showing ? note : "";
      }
    },
    /** What is wrong right now, or "": for whoever asks. */
    wrong(s: Seen): string {
      return lesson && !finished
        ? (step().hints?.find((h) => h.when(s, tally, field))?.text ?? "")
        : "";
    },
    /** Once a frame. True when a step or the lesson is done. */
    update(s: Seen, dt: number): boolean {
      if (!lesson || finished) return false;
      const now = step();
      if (fresh > 0) {
        // The sim has moved it by the next frame.
        if (--fresh === 0) {
          tally.feet = s.feet;
          tally.heading = heading = s.heading;
          if (typeof now.way === "function" && !tally.way)
            tally.way = createFollow(frames(now.way(field, s), 330));
          else if (placed) tally.way?.join(s.along, s.off);
        }
        return false;
      }
      tally.time += dt;
      tally.round += turnOf(s.heading - heading);
      heading = s.heading;
      tried ||= Math.abs(s.roll) + Math.abs(s.pull) + Math.abs(s.rudder) > 0.2;
      if (now.quiet && s.engine) pilot.engine(false);
      if (s.ended || ended > 0) {
        ended += dt;
        if (ended > PAUSE) again("That was too close. We go on from a little before.");
        return false;
      }
      tally.way?.update(s.along, s.off);
      const why = lesson.free ? null : now.fail?.(s, tally, field);
      if (why) {
        again(why);
        return false;
      }
      if (now.done(s, tally, field)) held += dt;
      else held = Math.max(0, held - dt * 2);
      if (held > 0 && held >= (now.hold ?? 0)) {
        note = "";
        easy = slipped || showing ? 0 : easy + 1;
        // One step is shown, or a part until where it went wrong: then it is the learner's turn again.
        if (shows >= 0 && at >= shows) {
          showing = false;
          shows = -1;
          const count = tries;
          begin(startOf(at), true);
          tries = count;
          note = "Now you. The same again, and I stay on it with you.";
          return false;
        }
        if (shows < 0) showing = false;
        if (easy >= EASE && given.size > 0) {
          // Lent in trouble, given back in ease.
          const back = [...given].at(-1)!;
          given.delete(back);
          note = `That went well. You have ${list([back])} again.`;
          easy = 0;
        }
        if (at + 1 >= last) finished = true;
        else {
          const words = note;
          begin(at + 1, false);
          note = words;
        }
        if (finished) helps.clear();
        return true;
      }
      const slip = now.hints?.find((h) => h.when(s, tally, field));
      if (slip) {
        wrong += dt;
        if (wrong > PATIENCE) {
          if (lesson.check) faults.add(slip.text);
          else {
            hint = slip.text;
            slipped = true;
          }
          hinted = STAYS;
        }
      } else wrong = 0;
      if (hint && (hinted -= dt) <= 0) hint = "";
      if (
        !showing &&
        !now.read &&
        !lesson.check &&
        tally.time > (now.patience ?? LONG) + lent * MORE
      ) {
        lent++;
        const next = lend();
        if (next) {
          note = `Shall we do it together? I hold ${list([next])}.`;
          rough.add(startOf(at));
        } else if (tried) {
          // Nothing left to hold: the step is shown.
          showing = true;
          note = "Watch how I do it.";
        }
      }
      return false;
    },
    /** How the instructor would fly this moment. Reused: do not keep it. */
    fly(s: Seen): Doing {
      rest(doing);
      if (lesson && !finished && (fresh === 0 || typeof step().way !== "function"))
        step().fly(doing, s, tally, field);
      return doing;
    },
  };
}
export type Teacher = ReturnType<typeof createTeacher>;
