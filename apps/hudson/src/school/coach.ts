/** The instructor on screen: the card with the step, the hints, "Show me", and what comes after a lesson. */
import { type City, type Pilot, Plane } from "@vektor/hudson-wasm";
import type { Sim } from "@vektor/shell";
import type { Settings } from "../play/api";
import "./coach.css";
import type { Doing } from "./demo";
import { type Field, fieldOf, type School } from "./fields";
import { type Lesson, LESSONS, lessonsFor, verdict } from "./lessons";
import { createSeen, type Hands, see } from "./seen";
import { createTeacher } from "./teacher";

export interface CoachHost {
  sim: Sim;
  pilot: Pilot;
  city: Pick<City, "ground">;
  school: School;
  settings: Settings;
  /** What the page holds; the brake is written here. */
  hands: Hands;
  /** Moves the throttle. */
  throttle(share: number): void;
  touching(): boolean;
  /** The aircraft that a lesson needs. */
  board(aircraft: number): void;
  /** A lesson begins or has ended: view, air and controls follow. */
  changed(): void;
  /** Rings around these elements. */
  mark(ids: readonly string[]): void;
  done(lesson: string): void;
}

const NOTHING: readonly string[] = [];
/** The seconds that the good news of a step stays. */
const GOOD = 1.4;

const write = (node: HTMLElement, text: string): void => {
  if (node.textContent !== text) node.textContent = text;
  node.hidden = text === "";
};

export function createCoach(parent: HTMLElement, host: CoachHost) {
  const { sim, pilot, hands, settings } = host;
  const teacher = createTeacher(pilot, {
    throttle: host.throttle,
    brake: (on) => (hands.brake = on),
    ground: host.city.ground,
  });
  const seen = createSeen();
  let field: Field | null = null;
  let ground = 0;
  let showing = false;
  let good = 0;
  let step = -1;
  let key = "";
  let shownShare = -1;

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
  const say = make("p", "sc-say");
  say.setAttribute("role", "status");
  const keys = make("p", "sc-keys");
  const hint = make("p", "sc-hint");
  hint.setAttribute("role", "status");
  const bar = make("i", "sc-bar");
  const row = make("div", "sc-row");
  const button = (run: () => void): HTMLButtonElement => {
    const b = document.createElement("button");
    b.type = "button";
    // Space brakes and Enter goes on: neither may press a button that was clicked before.
    b.tabIndex = -1;
    b.addEventListener("pointerdown", (e) => e.preventDefault());
    b.addEventListener("click", () => {
      b.blur();
      run();
    });
    row.append(b);
    return b;
  };
  const main = button(() => onward());
  const second = button(() => (teacher.finished ? again() : show(!showing)));
  const third = button(() => (teacher.finished ? stop() : teacher.repeat()));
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

  const begin = (lesson: Lesson): void => {
    field = fieldOf(host.school, lesson.aircraft);
    ground = host.city.ground(field.x, field.z);
    showing = false;
    step = -1;
    key = "";
    good = 0;
    host.board(lesson.aircraft);
    pilot.autopilot(false);
    teacher.start(lesson.id, field);
    card.hidden = false;
    host.changed();
  };
  const following = (): Lesson | undefined => {
    const { lesson } = teacher;
    if (!lesson) return undefined;
    const all = lessonsFor(lesson.aircraft);
    return all[all.indexOf(lesson) + 1];
  };
  const stop = (): void => {
    if (!teacher.lesson) return;
    if (teacher.finished) pilot.autopilot(false);
    teacher.stop();
    showing = false;
    card.hidden = true;
    speak("");
    host.mark(NOTHING);
    host.changed();
  };
  const again = (): void => {
    if (teacher.lesson) begin(teacher.lesson);
  };
  /** Enter: what the first button does. */
  const onward = (): void => {
    if (teacher.finished) {
      const next = following();
      if (next) begin(next);
      else stop();
    } else teacher.ask("");
  };
  const show = (on: boolean): void => {
    if (!teacher.lesson || teacher.finished || on === showing) return;
    showing = on;
    key = "";
    // The instructor flies with wishes, also where the learner moves the rudders.
    host.changed();
  };

  const inverted = /\b(up|down|pull|push|forward)\b/i;
  const compose = (): void => {
    const { lesson } = teacher;
    if (!lesson) return;
    if (teacher.finished) {
      const f = sim.floats;
      const next = following();
      where.textContent = `${lesson.name.replace(/^\d+\. /, "")}: done`;
      const words = lesson.marked
        ? verdict(f.subarray(Plane.marks, Plane.marks + 4), lesson.aircraft)
        : "Well flown.";
      write(say, words);
      speak(words);
      write(keys, next ? `Next: ${next.name}` : "That was the whole course. The city is yours.");
      write(hint, "");
      bar.hidden = true;
      main.textContent = next ? "Next lesson" : "Fly on";
      second.textContent = "Once more";
      third.textContent = "Fly on";
      main.hidden = second.hidden = false;
      third.hidden = !next;
      return;
    }
    const now = teacher.step!;
    const touching = host.touching();
    where.textContent = `${lesson.name.replace(/^\d+\. /, "")}, ${teacher.index + 1} of ${lesson.steps.length}`;
    const words = typeof now.say === "string" ? now.say : now.say(field!);
    if (step !== teacher.index) speak(words);
    write(say, words);
    const how = (touching ? now.touch : now.keys) ?? "";
    const swapped =
      settings.invertY && inverted.test(how) && !/lever/i.test(how)
        ? " (up and down are swapped in your settings)"
        : "";
    write(keys, showing ? "Watch. Move the stick to take over." : how + swapped);
    write(hint, "");
    main.hidden = !now.read;
    main.textContent = touching ? "Next" : "Next (Enter)";
    second.hidden = !!now.read;
    second.textContent = showing ? "My turn" : touching ? "Show me" : "Show me (T)";
    third.hidden = teacher.index === 0 || !!now.read;
    third.textContent = "Again";
    host.mark(now.show ?? NOTHING);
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
      return showing;
    },
    /** A step waits until an element is looked up. */
    get reads(): boolean {
      return !!teacher.step?.read;
    },
    /** The controls are the rudders, or wishes; null outside a lesson. */
    get real(): boolean | null {
      return teacher.lesson ? !!teacher.lesson.real && !showing : null;
    },
    get way() {
      return teacher.lesson ? teacher.way : null;
    },
    get field(): Field {
      return field ?? fieldOf(host.school, 0);
    },
    get ground(): number {
      return ground;
    },
    start(id: string): void {
      const lesson = LESSONS.find((l) => l.id === id);
      if (lesson) begin(lesson);
    },
    stop,
    ask: (id: string): void => teacher.ask(id),
    show,
    /** True when the key was the instructor's. */
    press(code: string): boolean {
      if (!teacher.lesson) return false;
      if (code === "Enter") onward();
      else if (code === "KeyT") show(!showing);
      else return false;
      return true;
    },
    /** What the instructor does now. */
    fly: (): Doing => teacher.fly(seen),
    /** Once per frame, after `sim.view`; not while the flight rests. */
    update(dt: number): void {
      const { lesson } = teacher;
      if (!lesson || !field) return;
      see(seen, sim.floats, sim.words, field, ground, hands);
      if (teacher.update(seen, dt)) {
        good = GOOD;
        // One step is shown, then it is the learner's turn again.
        show(false);
        if (teacher.finished) {
          host.done(lesson.id);
          host.mark(NOTHING);
          // In the air she circles until the learner goes on; on the ground she stands.
          if (!seen.carried) pilot.autopilot(true);
          else if (lesson.aircraft === 0) hands.brake = true;
          host.changed();
        }
      }
      const now = `${lesson.id} ${teacher.index} ${teacher.finished} ${host.touching()}`;
      if (step !== teacher.index || now !== key) {
        compose();
        step = teacher.index;
        key = now;
      }
      if (teacher.finished) return;
      if (good > 0) good -= dt;
      card.classList.toggle("good", good > 0);
      // A hint while something is wrong; else why this part is flown again.
      write(hint, teacher.hint || (good > 0 ? "" : teacher.note));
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
