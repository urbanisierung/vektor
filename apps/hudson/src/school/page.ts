/** The Learn page of the menu: what comes next, the landing trainer, the skills of each aircraft, the licences. */
import { fieldOf, type School } from "./fields";
import type { Lesson } from "./lesson";
import { LESSONS, lessonsFor, nextOf, SKILLS } from "./lessons";
import type { LogbookKeeper } from "./logbook";
import { stars } from "./debrief";
import { type Distance, LEVELS, type Training, trainingId, type WindName } from "./trainer";
import "./page.css";

export interface LearnHost {
  school: School;
  logbook: LogbookKeeper;
  aircraft(): number;
  /** The lesson that is flown, or "". */
  lesson(): string;
  learned(lesson: string): boolean;
  best(id: string): number | undefined;
  /** `step`: only that part of it, once more. */
  learn(lesson: string, step?: number): void;
  end(): void;
  train(what: Training): void;
  /** On the ground with the engine off, without an instructor. */
  stand(): void;
  /** The same page anew. */
  renew(): void;
}

const MACHINES = ["Kite, light aircraft", "Heron, seaplane", "Wasp, small helicopter"];
const LICENCES = ["Aeroplane licence", "Seaplane licence", "Helicopter licence"];

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...children);
  return node;
};
const button = (
  className: string,
  run: () => void,
  ...children: (Node | string)[]
): HTMLButtonElement => {
  const b = el("button", className, ...children);
  b.type = "button";
  b.addEventListener("click", run);
  return b;
};
/** A few choices side by side: seen at once, unlike a list that has to be opened. */
const choice = <T extends string | number>(
  label: string,
  value: T,
  options: readonly (readonly [T, string])[],
  set: (v: T) => void,
): HTMLElement => {
  const row = el("div", "lp-choice", el("span", "", label));
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", label);
  for (const [v, text] of options) {
    const b = button("", () => set(v), text);
    b.setAttribute("aria-pressed", String(v === value));
    row.append(b);
  }
  return row;
};
const minutes = (l: Lesson): string => (l.minutes ? `about ${l.minutes} min` : "");
const dated = (day: string): string =>
  day
    ? new Date(`${day}T12:00:00`).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

export function learnPage(host: LearnHost): HTMLElement[] {
  const { school, logbook, learned } = host;
  const flown = host.lesson();
  const own = host.aircraft();
  const taught = [0, 1, 2].filter((i) => fieldOf(school, i));
  const all = taught.flatMap(lessonsFor);
  const done = all.filter((l) => learned(l.id)).length;
  const page: HTMLElement[] = [];

  if (flown) page.push(button("", host.end, "End this lesson"));

  // What comes next, for the aircraft one sits in, if it is taught here.
  const now = taught.includes(own) ? own : taught[0]!;
  const next = nextOf(now, learned) ?? taught.map((i) => nextOf(i, learned)).find((l) => l) ?? null;
  if (next)
    page.push(
      button(
        "lp-next",
        () => host.learn(next.id),
        el("small", "", done === 0 ? "Start here" : "Next for you"),
        el("b", "", next.name),
        el("i", "", minutes(next)),
        el("span", "", next.about),
      ),
    );
  else page.push(el("p", "", "Every lesson flown. What is left is practice, and the view."));
  for (const { id, step } of logbook.refresh(all.map((l) => l.id))) {
    const lesson = LESSONS.find((l) => l.id === id)!;
    page.push(
      button(
        "lp-refresh",
        () => host.learn(id, step),
        el("b", "", `Refresh: ${lesson.name}`),
        el("span", "", "Only the part that gave you trouble."),
      ),
    );
  }

  // The trainer.
  const t = logbook.book.training as Training;
  const set =
    <K extends keyof Training>(k: K) =>
    (v: Training[K]): void => {
      t[k] = v;
      logbook.save();
      host.renew();
    };
  const best = host.best(trainingId(now, t));
  const { count, level } = logbook.landings(now);
  page.push(
    el(
      "div",
      "lp-trainer",
      el("h3", "", "Landing trainer"),
      el(
        "p",
        "",
        `${MACHINES[now]!.split(",")[0]} on final, again and again. After each landing we look at your way down. ` +
          (count > 0 ? `${count} landing${count === 1 ? "" : "s"} so far` : "") +
          (best === undefined ? "" : `, best in this wind ${best} of 100 ${stars(best)}`) +
          (count > 0 ? "." : ""),
      ),
      choice<Distance>(
        "From",
        t.distance,
        [
          ["short", "Near"],
          ["usual", "Usual"],
          ["long", "Far out"],
        ],
        set("distance"),
      ),
      choice<WindName>(
        "Wind",
        t.wind,
        [
          ["calm", "None"],
          ["head", "Ahead"],
          ["left", "Left"],
          ["right", "Right"],
          ["gusty", "Gusts"],
        ],
        set("wind"),
      ),
      choice<number>(
        "Help",
        t.help,
        [
          [-1, `As you go (${LEVELS[level]!.name.toLowerCase()})`],
          ...LEVELS.map((l, i) => [i, l.name] as const),
        ],
        set("help"),
      ),
      button("lp-go", () => host.train(t), "Put me on final"),
    ),
  );

  for (const i of taught) {
    const field = fieldOf(school, i)!;
    const mine = lessonsFor(i);
    const check = mine.find((l) => l.check);
    const licence = check && logbook.book.licences[check.id];
    const learnt = mine.filter((l) => learned(l.id)).length;
    page.push(
      el(
        "div",
        "lp-machine",
        el("h3", "", MACHINES[i]!),
        el("small", "", `${field.name}. ${learnt} of ${mine.length} learned`),
      ),
    );
    if (licence)
      page.push(
        el(
          "div",
          "lp-licence",
          el("b", "", LICENCES[i]!),
          el("span", "", `${dated(licence.day)}${licence.place ? `, ${licence.place}` : ""}`),
        ),
      );
    const tree = el("div", "lp-tree");
    for (const { name, lessons } of SKILLS[i]!) {
      const group = el("div", "lp-skill", el("h4", "", name));
      for (const id of lessons) {
        const lesson = LESSONS.find((l) => l.id === id)!;
        const entry = Object.hasOwn(logbook.book.lessons, id) ? logbook.book.lessons[id] : null;
        const mark = host.best(id);
        const b = button(
          "lp-lesson",
          () => host.learn(id),
          el("b", "", lesson.name),
          el(
            "small",
            "",
            learned(id) ? (mark === undefined ? "✓" : `✓ ${stars(mark)}`) : minutes(lesson),
          ),
          el("span", "", lesson.about),
        );
        if (learned(id)) b.classList.add("done");
        if (lesson === next) b.classList.add("next");
        if (entry?.day) b.title = `Last flown ${dated(entry.day)}`;
        b.setAttribute("aria-pressed", String(flown === id));
        group.append(b);
      }
      tree.append(group);
    }
    page.push(tree);
  }

  if (taught.includes(own))
    page.push(
      el("h3", "", "On your own"),
      el(
        "p",
        "",
        `${fieldOf(school, own)!.name}, engine off. Nobody helps, nobody marks. G asks the instructor, wherever you are.`,
      ),
      button("", host.stand, "Stand there"),
    );
  return page;
}
