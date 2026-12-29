/** The school on screen: the ring on the grass, and a card with the task, the keys that do it and what came of it. */
import { Count, Drill, Lesson, Match, NONE, Now, Verdict } from "@vektor/football-wasm";
import type { Part, Stage } from "../../part";
import type { Input } from "../api";
import { project } from "../hud/logic";
import type { Action, Settings } from "../settings";
import {
  capName,
  type Course,
  coursesFor,
  loadPassed,
  nextOf,
  phrase,
  savePassed,
  stepOf,
  verdictText,
} from "./lessons";
import "./school.css";

export interface School extends Part {
  /** The one that is on. */
  readonly lesson: number;
  /** To this lesson, from its beginning. */
  go(lesson: number): void;
  /** Set by the menu: the last lesson is passed. */
  onEnd: () => void;
}

/** Seconds for which a passed lesson is praised before the next one. */
const PRAISED = 2.2;
const POINTS = 28;

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, name: string, to: Element) => {
  const el = document.createElement(tag);
  el.className = name;
  to.append(el);
  return el;
};

export function createSchool(stage: Stage, settings: Settings, input: Input): School | null {
  const { seen, session, engine, fixture, board, params, still } = stage;
  if (fixture.drill !== Drill.school || still) return null;
  const passed = loadPassed();
  const asked = params.has("lesson") ? Number(params.get("lesson")) : NaN;
  const all = (): readonly Course[] => coursesFor(input.device);
  let course = all().find((c) => c.lesson === asked) ?? nextOf(all(), passed);
  /** The sim has not yet said that it is there. */
  let waits = true;
  let praise = 0;
  let ended = false;
  /** Not while the page still loads: its progress stands there. */
  let begun = false;

  const hud = document.getElementById("hud")!;
  const root = make("div", "sl", hud);
  const ground = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  ground.setAttribute("class", "sl-ground");
  const ring = document.createElementNS("http://www.w3.org/2000/svg", "path");
  ground.append(ring);
  root.append(ground);
  const card = make("section", "sl-card", root);
  const head = make("div", "sl-head", card);
  const count = make("small", "", head);
  const title = make("b", "", head);
  const dots = make("span", "sl-dots", head);
  const task = make("div", "sl-task", card);
  const caps = make("div", "sl-caps", task);
  const say = make("p", "sl-say", task);
  say.setAttribute("aria-live", "polite");
  const share = make("i", "sl-share", card);
  const foot = make("div", "sl-foot", card);

  const go = (lesson: number): void => {
    course = all().find((c) => c.lesson === lesson) ?? course;
    waits = true;
    ended = false;
    praise = 0;
    board.learn(course.lesson);
  };
  const by = (n: number): void => {
    const list = all();
    const to = list[list.indexOf(course) + n];
    if (to) go(to.lesson);
    else if (n > 0) {
      ended = true;
      api.onEnd();
    }
  };
  const press = (label: string, run: () => void): void => {
    const button = make("button", "", foot);
    button.type = "button";
    button.textContent = label;
    // Never the focus: Space changes the player, it must not press this again.
    button.tabIndex = -1;
    button.addEventListener("pointerdown", (e) => e.preventDefault());
    button.addEventListener("click", run);
  };
  press("Back", () => by(-1));
  press("Skip", () => by(1));
  const verdict = make("p", "sl-verdict", foot);
  const keys = make("small", "", foot);
  addEventListener("keydown", (e) => {
    if (session.paused || e.repeat || Object.values(settings.keys).includes(e.code)) return;
    if (e.code === "Enter") by(1);
    else if (e.code === "Backspace") by(-1);
  });

  /** What the card shows now; it is written again only when this changes. */
  let shown = "";
  let shownVerdict = "";
  let shownRing = "";
  const lit: { el: HTMLElement; action: Action }[] = [];

  const write = (score: number, need: number): void => {
    const list = all();
    const { device } = input;
    const defends = course.group === "Against the ball";
    const step = stepOf(course, score);
    count.textContent = `${list.indexOf(course) + 1} / ${list.length}`;
    title.textContent = course.title;
    dots.replaceChildren(
      ...Array.from({ length: need }, (_, i) => {
        const dot = document.createElement("i");
        if (i < score) dot.className = "done";
        return dot;
      }),
    );
    dots.setAttribute("aria-label", `${score} of ${need}`);
    lit.length = 0;
    caps.replaceChildren();
    const swipes = device === "touch" && course.touch;
    // On a screen the buttons themselves are there.
    if (device !== "touch")
      for (const { action, hold } of step.keys) {
        const el = make("kbd", hold ? "hold" : "", caps);
        el.textContent = capName(action, device, settings, defends);
        lit.push({ el, action });
      }
    speak(say, swipes || step.say, defends);
    keys.textContent = device === "keys" ? "Enter skips · Esc: all lessons" : "";
  };
  const speak = (into: HTMLElement, words: string, defends: boolean): void => {
    into.replaceChildren(
      ...phrase(words, input.device, settings, defends).map((part, i) => {
        if (i % 2 === 0) return part;
        const key = document.createElement("kbd");
        key.textContent = part;
        return key;
      }),
    );
  };

  const point = new Float32Array(2);
  /** The ring lies on the grass, so it is drawn point by point. */
  const encircle = (): void => {
    const x = seen.floats[Match.ring]!;
    const z = seen.floats[Match.ring + 1]!;
    const r = seen.floats[Match.ring + 2]!;
    let path = "";
    if (r > 0)
      for (let i = 0; i < POINTS; i++) {
        const a = (i / POINTS) * Math.PI * 2;
        const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
        if (!project(point, engine.camera, root.clientWidth, root.clientHeight, px, 0, pz)) {
          path = "";
          break;
        }
        path += `${i ? "L" : "M"}${point[0]!.toFixed(1)} ${point[1]!.toFixed(1)}`;
      }
    if (path === shownRing) return;
    shownRing = path;
    ring.setAttribute("d", path && `${path}Z`);
  };

  const api: School = {
    get lesson() {
      return course.lesson;
    },
    go,
    onEnd: () => {},
    update(dt) {
      begun ||= dt > 0;
      // Back from the end by "Resume": the last one again.
      if (ended && !session.paused) go(course.lesson);
      const on = begun && !session.paused && !seen.replay;
      root.hidden = !on;
      root.classList.toggle("by-touch", input.device === "touch");
      if (!on) return;
      const { words, floats } = seen;
      if (waits) {
        // The page may have been made before the match: say it until it is so.
        if (words[Now.lesson] !== course.lesson || words[Now.leads] === NONE) {
          board.learn(course.lesson);
          return;
        }
        waits = false;
      }
      const need = words[Now.need]!;
      const score = Math.min(words[Now.score]!, need);
      const tries = words[Now.counts + Count.shots]!;
      const key = `${course.lesson} ${score} ${input.device}`;
      if (key !== shown) {
        shown = key;
        write(score, need);
      }
      const code = tries > 0 ? words[Now.verdict]! : Verdict.none;
      const said = `${course.lesson} ${code} ${tries} ${input.device}`;
      if (said !== shownVerdict) {
        shownVerdict = said;
        const done = score >= need;
        speak(
          verdict,
          done ? "Lesson passed." : verdictText(course, code, tries),
          course.group === "Against the ball",
        );
        card.dataset["verdict"] = code === Verdict.right ? "good" : code ? "bad" : "";
        // Begins the little animation anew.
        verdict.getAnimations().forEach((a) => {
          a.currentTime = 0;
          a.play();
        });
      }
      if (score >= need) {
        if (praise === 0) {
          passed.add(course.lesson);
          savePassed(passed);
          praise = PRAISED;
        }
        praise -= dt;
        if (praise <= 0) return by(1);
      }
      const { now } = input;
      for (const { el, action } of lit) el.classList.toggle("down", now(action));
      const held = floats[Match.share]!;
      share.hidden = course.lesson !== Lesson.jockey;
      share.style.setProperty("--share", held.toFixed(2));
      encircle();
    },
  };
  board.learn(course.lesson);
  return api;
}
