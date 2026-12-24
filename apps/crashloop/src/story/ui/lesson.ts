/** The first minutes: one thing to try at a time, in one line at the lower left. */
import { el } from "../../dom";
import { press } from "../../play/tap";
import type { SoundName } from "../../sound/names";
import "./lesson.css";

export const LESSON_STEPS = [
  "walk",
  "look",
  "run",
  "laptop",
  "pods",
  "leave",
  "page",
  "handbook",
  "talk",
  "board",
] as const;
export type LessonStep = (typeof LESSON_STEPS)[number];

const TEXTS: Readonly<Record<LessonStep, readonly [keys: readonly string[], text: string]>> = {
  walk: [["W", "A", "S", "D"], "Walk. Your legs are the only thing here with 100% uptime."],
  look: [["Mouse"], "Look around. Somebody has to, the monitoring will not."],
  run: [["Shift"], "Run. In production this is called incident response."],
  laptop: [["E"], "Go to your laptop and sit down. It has stickers, so it works."],
  pods: [[], "Type kubectl get pods -n console. The traditional first move."],
  leave: [["Esc", "Esc"], "Stand up again. Yes, twice. The terminal is clingy."],
  page: [["E"], "Take a page from a shelf. Documentation: rare, but it exists."],
  handbook: [["B"], "Open your handbook. Reading before typing is legal."],
  talk: [["F"], "Open the phone and talk to a colleague. They cannot hang up on text."],
  board: [["M"], "Find the incident board in the NOC. The map knows the way."],
};

const TOUCH_TEXTS: typeof TEXTS = {
  walk: [["Stick"], "Hold the left half and push. Your legs have 100% uptime."],
  look: [["Drag"], "Drag the right half to look. The monitoring will not."],
  run: [["Stick"], "Push it to the rim to run. That is called incident response."],
  laptop: [["Use"], "Go to your laptop and tap Use. It has stickers, so it works."],
  pods: [[], "Tap the words: kubectl, get, pods, -n, console. The traditional first move."],
  leave: [["✕"], "Stand up again. Once will do. The terminal is clingy."],
  page: [["Use"], "Take a page from a shelf. Documentation: rare, but it exists."],
  handbook: [["Handbook"], "Open your handbook. Reading before typing is legal."],
  talk: [["Phone"], "Talk to a colleague. They cannot hang up on text."],
  board: [["Map"], "Find the incident board in the NOC. The map knows the way."],
};

export const lessonText = (step: LessonStep, touch: boolean): (typeof TEXTS)[LessonStep] =>
  (touch ? TOUCH_TEXTS : TEXTS)[step];

export interface LessonState {
  /** In the order of `LESSON_STEPS`. */
  done: readonly LessonStep[];
  /** The one to show, null when all is done. */
  step: LessonStep | null;
}

export function lessonStart(done: readonly string[]): LessonState {
  const known = LESSON_STEPS.filter((s) => done.includes(s));
  return { done: known, step: LESSON_STEPS.find((s) => !known.includes(s)) ?? null };
}

/** Any step counts, also one that is not asked for yet. */
export const lessonDid = (state: LessonState, step: LessonStep): LessonState =>
  state.done.includes(step) ? state : lessonStart([...state.done, step]);

export interface Lesson {
  readonly element: HTMLElement;
  did(step: LessonStep): void;
  readonly over: boolean;
  /** The game calls this for the key X. */
  dismiss(): void;
  /** Words for fingers, or for keys. */
  touch(on: boolean): void;
}

/** How long the tick stays. */
const TICK = 1100;

export function createLesson(
  done: readonly string[],
  out: {
    /** All steps done so far, at every change; all of them after dismissing. To be kept. */
    finished(steps: string[]): void;
    sound(name: SoundName): void;
  },
): Lesson {
  let state = lessonStart(done);
  let shown: LessonStep | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let fingers = false;

  const keys = el("span", "lesson-keys");
  const text = el("span", "lesson-text");
  const counter = el("span", "lesson-count");
  const skip = el("button", "lesson-skip", el("kbd", "lesson-key", "X"), "skip");
  skip.type = "button";
  skip.setAttribute("aria-label", "Skip the introduction");
  const element = el("div", "lesson-line", keys, text, counter, skip);
  element.setAttribute("role", "status");

  function show(): void {
    shown = state.step;
    element.classList.remove("lesson-ticked");
    element.hidden = shown === null;
    if (shown === null) return;
    const [caps, words] = lessonText(shown, fingers);
    keys.replaceChildren(...caps.map((c) => el("kbd", "lesson-key", c)));
    keys.hidden = caps.length === 0;
    text.textContent = words;
    counter.textContent = `${state.done.length + 1}/${LESSON_STEPS.length}`;
  }

  function dismiss(): void {
    if (state.step === null) return;
    state = lessonStart(LESSON_STEPS);
    clearTimeout(timer);
    out.finished([...state.done]);
    show();
  }
  press(skip, dismiss);
  show();

  return {
    element,
    did(step) {
      const next = lessonDid(state, step);
      if (next === state) return;
      state = next;
      out.finished([...state.done]);
      // Only the step on screen gets a tick; others are silently done.
      if (step !== shown) return;
      element.classList.add("lesson-ticked");
      out.sound("button");
      clearTimeout(timer);
      timer = setTimeout(show, TICK);
    },
    get over() {
      return state.step === null;
    },
    dismiss,
    touch(on) {
      if (on === fingers) return;
      fingers = on;
      // A tick that is showing stays; what follows has the new words.
      if (!element.classList.contains("lesson-ticked")) show();
    },
  };
}
