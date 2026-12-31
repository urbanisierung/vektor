/** The school in the menus: the list of lessons, what comes after the last one, and all keys on one page. */
import { Drill } from "@vektor/football-wasm";
import { choiceOf } from "../menu/front";
import { button, h, type Menu, type Screen } from "../menu/ui";
import { capName, COMBOS, coursesFor, loadPassed, nextOf, SHEET } from "./lessons";

/** By day, in dry weather, against nobody in a hurry. */
export function learn(m: Menu, lesson?: number): void {
  const courses = coursesFor(m.input.device);
  const to = lesson ?? nextOf(courses, loadPassed()).lesson;
  if (m.school) {
    m.school.go(to);
    m.resume();
    return;
  }
  m.play(
    choiceOf(m, {
      pads: "home,none",
      drill: Drill.school,
      lesson: to,
      hour: 16,
      sky: "clear",
      skill: 0,
    }),
  );
}

export const progress = (m: Menu): string => {
  const courses = coursesFor(m.input.device);
  const passed = loadPassed();
  const n = courses.filter((c) => passed.has(c.lesson)).length;
  return n ? `${n} of ${courses.length} lessons passed` : "All the keys, one by one";
};

export const lessons: Screen = (m) => {
  const courses = coursesFor(m.input.device);
  const passed = loadPassed();
  const n = courses.filter((c) => passed.has(c.lesson)).length;
  const groups = [...new Set(courses.map((c) => c.group))];
  return {
    name: "lessons",
    title: "Learn to play",
    body: [
      button(
        "learn",
        () => learn(m),
        "primary",
        n === 0 ? "Start" : n < courses.length ? "Go on" : "Once more",
      ),
      ...groups.flatMap((group) => [
        h("h2", {}, group),
        h(
          "div",
          "lessons",
          ...courses
            .filter((c) => c.group === group)
            .map((c) =>
              button(
                `lesson:${c.lesson}`,
                () => learn(m, c.lesson),
                passed.has(c.lesson) ? "tile passed" : "tile",
                h("span", {}, `${courses.indexOf(c) + 1}. ${c.title}`),
                passed.has(c.lesson) ? h("small", {}, "Passed") : "",
              ),
            ),
        ),
      ]),
      m.input.device === "touch"
        ? ""
        : button("controls", () => m.open(controls), "chip", "All controls on one page"),
    ],
  };
};

/** After the last lesson. */
export const graduated: Screen = (m) => ({
  name: "graduated",
  title: "You know them all",
  body: [
    h(
      "p",
      "note",
      m.input.device === "touch"
        ? "Try them in a match. It is an easy one."
        : "Try them in a match. It is an easy one, and the pause shows all controls again.",
    ),
    h(
      "div",
      "list",
      button(
        "match",
        () => m.play(choiceOf(m, { pads: "home,none", skill: 0 })),
        "primary",
        "Play an easy match",
      ),
      button("lessons", () => m.open(lessons), "tile", "All lessons"),
      button("menu", () => m.quit(), "tile", "Menu"),
    ),
  ],
});

export const controls: Screen = (m) => {
  // A page of touch buttons would say nothing: they carry their names.
  const device = m.input.device === "pad" ? "pad" : "keys";
  const key = (action: Parameters<typeof capName>[0]) =>
    h("kbd", {}, capName(action, device, m.settings));
  return {
    name: "controls",
    title: "Controls",
    body: [
      h(
        "table",
        "keys",
        h("tr", {}, h("th", {}, "Key"), h("th", {}, "With the ball"), h("th", {}, "Without it")),
        h(
          "tr",
          {},
          h("td", {}, ...(["left", "up", "down", "right"] as const).map(key)),
          h("td", {}, "Run, and point where a kick goes"),
          h("td", {}, "Run"),
        ),
        ...SHEET.map(([action, own, other]) =>
          h("tr", {}, h("td", {}, key(action)), h("td", {}, own), h("td", {}, other)),
        ),
      ),
      h("h2", {}, "Keys together"),
      h(
        "table",
        "keys",
        ...COMBOS.map(([actions, what]) =>
          h("tr", {}, h("td", {}, ...actions.map(key)), h("td", {}, what)),
        ),
      ),
      h(
        "p",
        "note",
        "Other keys: Settings, Controls. Esc or P stops the match, ? shows its keys at any time.",
      ),
    ],
  };
};
