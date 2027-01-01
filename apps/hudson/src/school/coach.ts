/**
 * The instructor on screen, one card for everything: the step of a lesson with its hints and helps, what comes after it,
 * the landing trainer, the question "what do I do now?", and the offer of a first flight.
 */
import { type City, type Pilot, Plane } from "@vektor/hudson-wasm";
import type { Sim } from "@vektor/shell";
import type { Settings } from "../play/api";
import { assist } from "./cabin";
import "./coach.css";
import {
  advice,
  createRecorder,
  facts,
  type Landing,
  meanOf,
  picture,
  points,
  stars,
  verdict,
} from "./debrief";
import type { Doing } from "./demo";
import { type Field, fieldOf, type School } from "./fields";
import { advise, clearOver, havenOf, landHere } from "./guide";
import { HELPS, list, ORDER } from "./helps";
import { createInset } from "./inset";
import type { Aid, Air, Lesson } from "./lesson";
import { LESSONS, lessonsFor, nextOf } from "./lessons";
import type { LogbookKeeper } from "./logbook";
import { createSeen, type Hands, see } from "./seen";
import { createTeacher, type Run } from "./teacher";
import { nextLevel, trainingLesson, type Training } from "./trainer";
import { handNow, howFor, PAD_KEYS, unheld } from "./words";

export interface CoachHost {
  sim: Sim;
  pilot: Pilot;
  city: Pick<City, "ground" | "top" | "solid" | "cover" | "runways">;
  /** Null where nobody teaches: the guide comes along there, too. */
  school: School | null;
  /** Name of the city, for a licence. */
  place: string;
  settings: Settings;
  logbook: LogbookKeeper;
  /** What the page holds; the brake is written here. */
  hands: Hands;
  /** Moves the throttle. */
  throttle(share: number): void;
  touching(): boolean;
  /** The aircraft now, `Aircraft`. */
  aircraft(): number;
  /** The aircraft that a lesson needs. */
  board(aircraft: number): void;
  /** What a running task is called, or "". */
  task(): string;
  learned(lesson: string): boolean;
  /** Points of the best landing of a name, 0..100; `landing` keeps a better one. */
  best(id: string): number | undefined;
  landing(id: string, mark: number): void;
  /** A lesson begins or has ended: view, air and controls follow. */
  changed(): void;
  /** Rings around these elements. */
  mark(ids: readonly string[]): void;
  done(lesson: string): void;
}

const NOTHING: readonly string[] = [];
const NO_AIDS: readonly Aid[] = [];
/** The seconds that the good news of a step stays, that an answer does, and that a first flight is offered. */
const GOOD = 1.4;
const ANSWER = 14;
const OFFER = 40;
/** A check flight allows so many mistakes, and wants so good a landing. */
const FAULTS = 3;
const ENOUGH = 0.5;

const write = (node: HTMLElement, text: string): void => {
  if (node.textContent !== text) node.textContent = text;
  node.hidden = text === "";
};

/** Drawn in the card, the first of a step's aids that is one of them. */
const INSETS = ["wing", "spot", "wind"] as const;

export function createCoach(parent: HTMLElement, host: CoachHost) {
  const { sim, pilot, hands, settings, logbook } = host;
  const teacher = createTeacher(pilot, {
    throttle: host.throttle,
    brake: (on) => (hands.brake = on),
    ground: host.city.ground,
  });
  const recorder = createRecorder();
  const seen = createSeen();
  let field: Field | null = null;
  let ground = 0;
  let good = 0;
  let step = -1;
  let key = "";
  let shownShare = -1;
  let said = 0;
  let run: Run = {};
  /** The trainer: what is flown again and again, or null. */
  let training: Training | null = null;
  let level = 0;
  let landing: Landing | null = null;
  /** Besides lessons the card holds an answer or the offer, for so many seconds. */
  let kind: "" | "answer" | "offer" = "";
  let left = 0;
  let haven: Field | null = null;
  let praise = "";
  let passed = true;

  // ---- the card ----

  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className = "") => {
    const node = document.createElement(tag);
    node.className = className;
    card.append(node);
    return node;
  };
  const card = document.createElement("div");
  card.className = "sc-card";
  card.hidden = true;
  parent.prepend(card);
  const where = make("small");
  const inset = createInset(card);
  const say = make("p", "sc-say");
  say.setAttribute("role", "status");
  const keys = make("p", "sc-keys");
  const hint = make("p", "sc-hint");
  hint.setAttribute("role", "status");
  const debrief = make("div", "sc-debrief");
  const bar = make("i", "sc-bar");
  const row = make("div", "sc-row");
  const button = (press: () => void, className = ""): HTMLButtonElement => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = className;
    // Space brakes and Enter goes on: neither may press a button that was clicked before.
    b.tabIndex = -1;
    b.addEventListener("pointerdown", (e) => e.preventDefault());
    b.addEventListener("click", () => {
      b.blur();
      press();
    });
    row.append(b);
    return b;
  };
  const main = button(() => onward(), "sc-main");
  const second = button(() => {
    if (kind) dismiss();
    else if (teacher.finished) (training ? stop : again)();
    else show(!teacher.showing);
  });
  const third = button(() =>
    teacher.finished || teacher.lesson?.free ? stop() : teacher.repeat(),
  );
  const helps = button(() => handOver(), "sc-helps");
  const speak = (text: string): void => {
    const voice = globalThis.speechSynthesis;
    voice?.cancel();
    if (!settings.voice || !voice || text === "") return;
    const words = new SpeechSynthesisUtterance(text);
    words.lang = "en-US";
    words.rate = 1.02;
    words.volume = settings.volume.master;
    voice.speak(words);
  };

  // ---- the course ----

  const set = (lesson: Lesson, at: Field, how: Run = {}): void => {
    field = at;
    ground = host.city.ground(at.x, at.z);
    step = -1;
    key = "";
    good = 0;
    kind = "";
    landing = null;
    praise = "";
    run = how;
    debrief.replaceChildren();
    card.classList.remove("done");
    recorder.reset();
    pilot.autopilot(false);
    teacher.start(lesson, at, how);
    card.hidden = false;
    host.changed();
  };
  const begin = (lesson: Lesson, how: Run = {}): void => {
    const at = fieldOf(host.school, lesson.aircraft);
    if (!at) return;
    training = null;
    host.board(lesson.aircraft);
    set(lesson, at, how);
  };
  const train = (what: Training): void => {
    const aircraft = training ? teacher.lesson!.aircraft : host.aircraft();
    const at = fieldOf(host.school, aircraft);
    if (!at) return;
    if (!training) host.board(aircraft);
    training = what;
    const { count, level: now } = logbook.landings(aircraft);
    level = what.help < 0 ? now : what.help;
    set(trainingLesson(aircraft, what, level, count), at);
  };
  const following = (): Lesson | null => {
    const { lesson } = teacher;
    if (!lesson || run.only || lesson.free || training) return null;
    if (lesson.id === "kite-first") {
      const next = LESSONS.find((l) => l.id === "kite-cockpit")!;
      return next;
    }
    const all = lessonsFor(lesson.aircraft);
    return all[all.indexOf(lesson) + 1] ?? nextOf(lesson.aircraft, host.learned);
  };
  const hide = (): void => {
    card.hidden = true;
    card.classList.remove("done", "good");
    inset.show("");
    helps.hidden = true;
    bar.hidden = true;
    debrief.replaceChildren();
  };
  const stop = (): void => {
    dismiss();
    if (!teacher.lesson) return;
    if (teacher.finished) pilot.autopilot(false);
    teacher.stop();
    training = null;
    landing = null;
    hide();
    speak("");
    host.mark(NOTHING);
    host.changed();
  };
  const again = (): void => {
    if (!teacher.lesson) return;
    if (training) train(training);
    else begin(teacher.lesson, run);
  };
  /** Enter: what the first button does. */
  const onward = (): void => {
    if (kind === "offer") {
      dismiss();
      begin(LESSONS[0]!);
    } else if (kind === "answer") {
      if (haven) approach(haven);
      else dismiss();
    } else if (teacher.finished) {
      const next = following();
      if (training) again();
      else if (!passed) again();
      else if (next) begin(next);
      else stop();
    } else teacher.ask("");
  };
  const show = (on: boolean): void => {
    if (!teacher.lesson || teacher.finished || on === teacher.showing) return;
    teacher.show(on);
    key = "";
    // The instructor flies with wishes, also where the learner moves the rudders.
    host.changed();
  };
  /** The learner takes everything back, or, when nothing is held, gives one away. */
  const handOver = (): void => {
    if (!teacher.lesson || teacher.finished) return;
    const held = [...teacher.helps];
    if (held.length > 0) for (const h of held) teacher.help(h, false);
    else {
      const next = ORDER.find((h) => teacher.can.includes(h) && h !== "steady");
      if (next) teacher.help(next, true);
    }
    key = "";
    host.changed();
  };

  // ---- everywhere ----

  const nearest = (): Field | null => {
    const f = sim.floats;
    const [x, z, h] = [f[Plane.pos]!, f[Plane.pos + 2]!, f[Plane.heading]!];
    const wind = [f[Plane.wind]!, f[Plane.wind + 2]!] as const;
    return havenOf(host.city, host.aircraft(), x, z, h, wind);
  };
  const approach = (to: Field): void => {
    training = null;
    set(landHere(host.aircraft(), to, clearOver(host.city, to)), to);
  };
  const dismiss = (): void => {
    if (!kind) return;
    if (kind === "offer") logbook.greet();
    kind = "";
    haven = null;
    hide();
    host.mark(NOTHING);
  };
  /** G: "what do I do now?" Asked again it helps to land. */
  const ask = (): void => {
    if (teacher.lesson && !teacher.finished) {
      // In a lesson: what is wrong, or else the step once more.
      const wrong = teacher.lesson.check ? "" : teacher.wrong(seen);
      const words = wrong || say.textContent || "";
      if (wrong) write(hint, wrong);
      good = 0;
      said = 4;
      praise = wrong;
      speak(words);
      return;
    }
    if (teacher.lesson) stop();
    if (kind === "answer" && haven) return approach(haven);
    haven = nearest();
    const at: Field = haven ?? {
      name: "",
      x: 0,
      z: 0,
      heading: 0,
      long: 1000,
      side: 1,
      trip: [],
    };
    see(seen, sim.floats, sim.words, at, host.city.ground(at.x, at.z), hands);
    const answer = advise(seen, host.aircraft(), haven, host.task());
    if (!answer.lands) haven = null;
    kind = "answer";
    left = ANSWER;
    card.hidden = false;
    where.textContent = "Your instructor";
    write(say, answer.say);
    write(
      keys,
      howFor(
        answer.how,
        handNow(host.touching()),
        host.aircraft(),
        settings.invertY,
        settings.keys,
      ),
    );
    write(hint, "");
    bar.hidden = helps.hidden = third.hidden = true;
    main.hidden = second.hidden = false;
    main.textContent = answer.lands ? label("Help me land there", "G") : "Thanks";
    second.textContent = answer.lands ? "Thanks" : "";
    second.hidden = !answer.lands;
    speak(answer.say);
  };
  const label = (text: string, on: string): string => {
    const hand = handNow(host.touching());
    return hand === "touch" ? text : `${text} (${hand === "pad" ? PAD_KEYS[on] : on})`;
  };

  // ---- words ----

  const result = (lesson: Lesson): void => {
    const metric = settings.units === "metric";
    const free = !!lesson.free;
    const words: string[] = [];
    if (landing) {
      const mark = points(landing.marks);
      const id = training ? lesson.id : free ? "" : lesson.id;
      const before = id ? host.best(id) : undefined;
      const own = !landing.shown;
      if (id && own) host.landing(id, mark);
      const best = own ? Math.max(mark, before ?? 0) : before;
      words.push(
        own
          ? advice(landing) || verdict(landing.marks, lesson.aircraft)
          : "That landing was mine. The next one is yours.",
      );
      const top = document.createElement("p");
      top.className = "sc-mark";
      top.innerHTML = `<b>${stars(mark)}</b> ${mark} of 100${id && best !== undefined ? `<small>best ${best}</small>` : ""}`;
      const drawing = document.createElement("div");
      drawing.innerHTML = picture(landing, field!.long);
      const table = document.createElement("dl");
      for (const [name, value] of facts(landing, metric)) {
        const [dt, dd] = [document.createElement("dt"), document.createElement("dd")];
        dt.textContent = name;
        dd.textContent = value;
        table.append(dt, dd);
      }
      debrief.replaceChildren(top, drawing, table);
      if (training && own) {
        const entry = logbook.landings(lesson.aircraft);
        const next = nextLevel(entry.level, entry.last, mark);
        if (training.help < 0 && next !== entry.level)
          words.push(
            next > entry.level
              ? "Next time I help a little less."
              : "Next time I help a little more.",
          );
        entry.level = next;
        entry.last = mark;
        entry.count++;
        logbook.save();
      }
    } else
      words.push(
        lesson.id === "kite-cockpit" ? "You know your way around in here." : "Well flown.",
      );
    if (lesson.check) {
      const faults = [...teacher.faults];
      passed = faults.length <= FAULTS && (!landing || meanOf(landing.marks) >= ENOUGH);
      words.splice(
        0,
        words.length,
        passed
          ? "Congratulations, captain. The licence is yours: it stands in the menu, under Learn."
          : "Not yet, but not far. Once more?",
      );
      if (faults.length > 0) words.push(`I noted: ${faults[0]}`);
      if (passed) logbook.licence(lesson.id, host.place);
    } else passed = true;
    if (!training && !free) {
      logbook.flown(lesson.id, teacher.rough, run.only ? run.at : undefined);
      if (passed) host.done(lesson.id);
    }
    praise = words.slice(0, 2).join(" ");
  };

  const compose = (): void => {
    const { lesson } = teacher;
    if (!lesson) return;
    const hand = handNow(host.touching());
    if (teacher.finished) {
      const next = following();
      card.classList.add("done");
      inset.show("");
      where.textContent = training
        ? "Landing trainer"
        : lesson.check
          ? lesson.name
          : `${lesson.name}: done`;
      write(say, praise);
      speak(praise);
      write(keys, !training && passed && next ? `Next: ${next.name}` : "");
      write(hint, "");
      bar.hidden = helps.hidden = true;
      main.textContent = training
        ? label("Again", "Enter")
        : !passed
          ? "Once more"
          : next
            ? "Next lesson"
            : "Fly on";
      second.textContent = training ? "Enough" : "Once more";
      third.textContent = "Fly on";
      main.hidden = false;
      second.hidden = !!lesson.free || !passed;
      third.hidden = !!training || (passed && !next);
      return;
    }
    const now = teacher.step!;
    const { showing, teaches } = teacher;
    where.textContent = training
      ? "Landing trainer"
      : lesson.free
        ? lesson.name
        : `${lesson.name}, ${teacher.index + 1} of ${lesson.steps.length}`;
    const words = typeof now.say === "string" ? now.say : now.say(field!, seen, teacher.tally);
    if (step !== teacher.index && !now.live) speak(words);
    write(say, words);
    write(
      keys,
      showing
        ? teaches
          ? "Watch my hands. You take over by moving yours."
          : "Watch. Move the stick to take over."
        : howFor(
            unheld(now.how ?? "", teacher.helps.has("power")),
            hand,
            lesson.aircraft,
            settings.invertY,
            settings.keys,
          ),
    );
    write(hint, "");
    main.hidden = !now.read;
    main.textContent = label("Next", "Enter");
    second.hidden = !!now.read || !!lesson.check;
    second.textContent = showing ? "My turn" : label(lesson.free ? "You fly" : "Show me", "T");
    third.hidden = !lesson.free && (teacher.index === 0 || !!now.read || !!lesson.check);
    third.textContent = lesson.free ? "Thanks, I have it" : "Again";
    const held = teacher.helps;
    helps.hidden = showing || held.size === 0;
    if (held.size > 0) {
      // Short: what is held, and how to take it.
      const names = held.size > 1 ? `${held.size} controls` : HELPS[[...held][0]!];
      helps.textContent = label(`I hold: ${names}. Take`, "J");
      helps.setAttribute("aria-label", `The instructor holds ${list(held)}. Take over`);
    }
    host.mark(now.show ?? NOTHING);
    const { aids } = teacher;
    inset.show(INSETS.find((i) => aids.includes(i)) ?? "");
  };

  return {
    /** The lesson that is flown, or null. */
    get lesson(): Lesson | null {
      return teacher.lesson;
    },
    get finished(): boolean {
      return teacher.finished;
    },
    get index(): number {
      return teacher.index;
    },
    /** The instructor has the controls. */
    get showing(): boolean {
      return teacher.showing;
    },
    /** The instructor has the lever. */
    get levers(): boolean {
      return teacher.showing || teacher.helps.has("power");
    },
    /** A step waits until an element is looked up. */
    get reads(): boolean {
      return !!teacher.step?.read;
    },
    /** The controls are the rudders, or wishes; null outside a lesson. */
    get real(): boolean | null {
      if (teacher.lesson?.free) return teacher.showing || teacher.helps.size > 0 ? false : null;
      return teacher.lesson ? teacher.real : null;
    },
    get way() {
      return teacher.lesson ? teacher.way : null;
    },
    get aids(): readonly Aid[] {
      return teacher.lesson ? teacher.aids : NO_AIDS;
    },
    /** The wind of a lesson; undefined: that of the city blows. */
    get air(): Air | null | undefined {
      return teacher.lesson && !teacher.lesson.free ? teacher.air : undefined;
    },
    /** What the sign names, if the step has one. */
    get goal() {
      return teacher.step?.goal?.(field!) ?? null;
    },
    /** Out over the nose, or everything in the cockpit; null where the lesson does not mind. */
    get glance(): "ahead" | "all" | null {
      const now = teacher.step;
      if (!teacher.lesson || !now) return null;
      if (seen.carried && !now.way) return "all";
      const { aids } = teacher;
      const out = aids.includes("marker") || aids.includes("frames") || aids.includes("mark");
      return out || teacher.path ? "ahead" : "all";
    },
    get field(): Field | null {
      return field;
    },
    get ground(): number {
      return ground;
    },
    get trains(): boolean {
      return training !== null;
    },
    start(id: string, how: Run = {}): void {
      const lesson = LESSONS.find((l) => l.id === id);
      if (lesson) begin(lesson, how);
    },
    /** On final, again and again. */
    train(what: Training): void {
      training = null;
      train(what);
    },
    /** A small card for somebody who is new here; the flight goes on beside it. */
    offer(): void {
      if (teacher.lesson || kind || logbook.book.greeted || !fieldOf(host.school, 0)) return;
      kind = "offer";
      left = OFFER;
      card.hidden = false;
      where.textContent = "Never flown before?";
      write(say, "Three minutes with me, and you have flown and landed. Shall we?");
      write(keys, "");
      write(hint, "");
      bar.hidden = helps.hidden = third.hidden = true;
      main.hidden = second.hidden = false;
      main.textContent = label("Yes, let us fly", "Enter");
      second.textContent = "Not now";
    },
    stop,
    /** An element of the cockpit was looked up. */
    look: (id: string): void => teacher.ask(id),
    ask,
    show,
    /** True when the key was the instructor's. */
    press(code: string): boolean {
      if (code === "KeyG") ask();
      else if (code === "Enter" && (kind || teacher.lesson)) onward();
      else if (!teacher.lesson) return false;
      else if (code === "KeyT") show(!teacher.showing);
      else if (code === "KeyJ") handOver();
      else return false;
      return true;
    },
    /** What the instructor does now, on the controls that are not the learner's. */
    fly(stick: { roll: number; pitch: number; rudder: number; throttle: number }): Doing | null {
      if (!teacher.lesson || teacher.finished) return null;
      if (!teacher.showing && teacher.helps.size === 0) return null;
      const doing = teacher.fly(seen);
      assist(teacher, doing, stick, host.throttle, pilot, hands);
      return doing;
    },
    /** Once per frame, after `sim.view`; not while the flight rests. */
    update(dt: number): void {
      if (kind) {
        // What was said is old by then, and in the cockpit's way.
        if ((left -= dt) <= 0) dismiss();
        return;
      }
      const { lesson } = teacher;
      if (!lesson || !field) return;
      if (lesson.free && host.aircraft() !== lesson.aircraft) return stop();
      see(seen, sim.floats, sim.words, field, ground, hands);
      if (teacher.finished) return;
      recorder.update(seen, dt, teacher.showing);
      if (lesson.free && seen.ended) return stop();
      const { showing, helps: held, real } = teacher;
      const holds = held.size;
      if (teacher.update(seen, dt)) {
        good = GOOD;
        if (teacher.finished) {
          landing = lesson.marked
            ? recorder.landing(lesson.aircraft, lesson.steps.at(-1)!.air ?? null)
            : null;
          result(lesson);
          host.mark(NOTHING);
          // In the air she circles until the learner goes on; on the ground she stands.
          if (!seen.carried) pilot.autopilot(true);
          else if (lesson.aircraft === 0) hands.brake = true;
          host.changed();
        } else host.changed();
      }
      if (teacher.showing !== showing || teacher.helps.size !== holds || teacher.real !== real) {
        key = "";
        host.changed();
      }
      said -= dt;
      const now = `${lesson.id} ${teacher.index} ${teacher.finished} ${handNow(host.touching())} ${teacher.helps.size}`;
      if (step !== teacher.index || now !== key) {
        compose();
        step = teacher.index;
        key = now;
        said = 0.5;
      } else if (teacher.step?.live && said <= 0) {
        said = 0.5;
        const words = teacher.step.say;
        if (typeof words !== "string") write(say, words(field, seen, teacher.tally));
      }
      if (teacher.finished) return;
      if (good > 0) good -= dt;
      card.classList.toggle("good", good > 0);
      inset.update(seen, teacher.air ?? null);
      // A hint while something is wrong; what was asked; why this part is flown again; else a word of praise.
      const last = teacher.index > 0 ? lesson.steps[teacher.index - 1]!.good : undefined;
      write(
        hint,
        (teacher.showing ? "" : teacher.hint) ||
          (praise && said > 0 ? praise : "") ||
          teacher.note ||
          (good > 0 ? (last ?? "Good.") : ""),
      );
      const share = Math.round(teacher.share * 50) / 50;
      if (share !== shownShare) {
        shownShare = share;
        bar.style.setProperty("--share", String(share));
        bar.hidden = share === 0;
      }
    },
  };
}
export type Coach = ReturnType<typeof createCoach>;
