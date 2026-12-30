/** What the school says: one lesson for each thing that the buttons do, free of the DOM. The scenes and the judge are crates/football/src/school.rs. */
import { Drill, Lesson, Verdict } from "@vektor/football-wasm";
import type { KeyGroup, KeyRow } from "@vektor/shell";
import type { Device } from "../api";
import { keyName } from "../hud/logic";
import { type Action, read, type Settings, write } from "../settings";

/** One key on the display. `hold`: keep it down. */
export interface Cap {
  action: Action;
  hold?: boolean;
}
export interface Step {
  /** `{pass}` becomes the key, `{aim}` the arrows or the stick. */
  say: string;
  keys: readonly Cap[];
}
export interface Course {
  lesson: number;
  title: string;
  group: "With the ball" | "Against the ball" | "Set pieces";
  steps: readonly Step[];
  /** Instead of the usual words for what went wrong. */
  wrong?: Partial<Record<number, string>>;
  /** Its buttons are not on a touch screen. */
  noTouch?: true;
  /** By touch it goes another way. */
  touch?: string;
}

const cap = (action: Action, hold = false): Cap => (hold ? { action, hold } : { action });
const WAY = [cap("up"), cap("down"), cap("left"), cap("right")];

export const COURSES: readonly Course[] = [
  {
    lesson: Lesson.run,
    title: "Run with the ball",
    group: "With the ball",
    steps: [{ say: "Run into the ring with {aim}. The ball stays at your foot.", keys: WAY }],
  },
  {
    lesson: Lesson.sprint,
    title: "Sprint",
    group: "With the ball",
    steps: [
      {
        say: "Hold {sprint} and run into the ring on the right. Sprinting tires your player: watch the bar under the name.",
        keys: [cap("sprint", true), cap("right", true)],
      },
    ],
    wrong: { [Verdict.noSprint]: "There, but at a jog. Keep {sprint} down all the way." },
  },
  {
    lesson: Lesson.pass,
    title: "Short pass",
    group: "With the ball",
    steps: [
      {
        say: "Point at your mate in the ring and tap {pass}.",
        keys: [cap("right"), cap("pass")],
      },
      {
        say: "Now he is further up: point at him and tap {pass}.",
        keys: [cap("up"), cap("right"), cap("pass")],
      },
      {
        say: "And further down: point at him and tap {pass}.",
        keys: [cap("down"), cap("right"), cap("pass")],
      },
    ],
    wrong: { [Verdict.otherButton]: "He got it, but not with {pass}." },
  },
  {
    lesson: Lesson.longPass,
    title: "Long pass",
    group: "With the ball",
    steps: [
      {
        say: "A longer press goes further. Hold {pass} until the bar is full, past the near mate to the one in the ring.",
        keys: [cap("right"), cap("pass", true)],
      },
    ],
    wrong: { [Verdict.short]: "That was the near one. Hold {pass} longer." },
  },
  {
    lesson: Lesson.through,
    title: "Through ball",
    group: "With the ball",
    steps: [
      {
        say: "{through} plays the ball ahead of your mate, into his run. Point up and right at him.",
        keys: [cap("up"), cap("right"), cap("through")],
      },
      {
        say: "Once more to the other side: point down and right.",
        keys: [cap("down"), cap("right"), cap("through")],
      },
    ],
  },
  {
    lesson: Lesson.lob,
    title: "Lob and cross",
    group: "With the ball",
    steps: [
      {
        say: "Two rivals stand in the way. {loft} lifts the ball over them. From the wing the same key is your cross.",
        keys: [cap("right"), cap("loft", true)],
      },
    ],
  },
  {
    lesson: Lesson.shoot,
    title: "Shoot",
    group: "With the ball",
    steps: [
      {
        say: "Hold {shoot} for power and let go at about half the bar. Point at the side where the keeper is not. He only stands there in this lesson.",
        keys: [cap("up"), cap("down"), cap("right"), cap("shoot", true)],
      },
    ],
    wrong: {
      [Verdict.missed]: "No goal. Half the bar is enough: a full bar goes over.",
    },
  },
  {
    lesson: Lesson.placed,
    title: "Curled shot",
    group: "With the ball",
    steps: [
      {
        say: "Hold {finesse} as well and the shot curls into the corner: softer, but placed.",
        keys: [cap("finesse", true), cap("shoot", true)],
      },
    ],
    touch: "Swipe towards the goal in a curve: the shot bends into the corner.",
    wrong: {
      [Verdict.noFinesse]:
        "A goal, but a straight one. Keep {finesse} down until you let go of {shoot}.",
      [Verdict.missed]: "No goal. Point at the open side and press for about half the bar.",
    },
  },
  {
    lesson: Lesson.tricks,
    title: "Tricks",
    group: "With the ball",
    noTouch: true,
    steps: [
      {
        say: "Let go of everything else and tap {trick}: a step-over.",
        keys: [cap("trick")],
      },
      {
        say: "Up and {trick} together: the sole rolls the ball aside.",
        keys: [cap("up"), cap("trick")],
      },
      {
        say: "Back and {trick} together: a drag-back, away from the rival.",
        keys: [cap("left"), cap("trick")],
      },
    ],
    wrong: {
      [Verdict.otherTrick]: "That was another trick. Press both keys in the same moment.",
      [Verdict.away]: "You have run off. Stay in front of the rival.",
    },
  },
  {
    lesson: Lesson.sendAhead,
    title: "Send a mate ahead",
    group: "With the ball",
    noTouch: true,
    steps: [
      {
        say: "{call} sends a mate on a run. Tap it, then play {through} up and right into his way.",
        keys: [cap("call"), cap("up"), cap("right"), cap("through")],
      },
    ],
    wrong: { [Verdict.noCall]: "He got it standing still. Tap {call} first, then pass." },
  },
  {
    lesson: Lesson.switch,
    title: "Change player",
    group: "Against the ball",
    steps: [
      {
        say: "The other team has the ball. {switch} gives you the next man near it.",
        keys: [cap("switch")],
      },
      {
        say: "Point up as well and you get the one up there.",
        keys: [cap("up"), cap("switch")],
      },
      {
        say: "And the one further down.",
        keys: [cap("down"), cap("switch")],
      },
    ],
  },
  {
    lesson: Lesson.jockey,
    title: "Hold him up",
    group: "Against the ball",
    noTouch: true,
    steps: [
      {
        say: "Go towards him, then hold {finesse}: you face him and step sideways. Stay close until the bar is full.",
        keys: [...WAY, cap("finesse", true)],
      },
    ],
    wrong: {
      [Verdict.otherButton]: "You already have the ball! Here just stay in his way with {finesse}.",
    },
  },
  {
    lesson: Lesson.tackle,
    title: "Press and tackle",
    group: "Against the ball",
    steps: [
      {
        say: "Hold {pass}: your man runs between ball and goal by himself. When he is there, tap {shoot} to tackle.",
        keys: [cap("pass", true), cap("shoot")],
      },
    ],
    wrong: { [Verdict.otherButton]: "Won, but without a tackle. Tap {shoot} once you are close." },
  },
  {
    lesson: Lesson.slide,
    title: "Slide tackle",
    group: "Against the ball",
    steps: [
      {
        say: "Sprint at him and tap {loft} when you are two steps away. A slide reaches further, but if you miss you lie on the grass.",
        keys: [cap("sprint", true), ...WAY, cap("loft")],
      },
    ],
    wrong: { [Verdict.otherButton]: "Won, but without a slide. Tap {loft} a little earlier." },
  },
  {
    lesson: Lesson.help,
    title: "Call for help",
    group: "Against the ball",
    noTouch: true,
    steps: [
      {
        say: "Hold {call}: a second man goes for the ball too.",
        keys: [cap("call", true)],
      },
      {
        say: "He is through! Hold {keeper}: your keeper comes out.",
        keys: [cap("keeper", true)],
      },
    ],
    wrong: { [Verdict.otherButton]: "Won, but let the others do it here." },
  },
  {
    lesson: Lesson.freeKick,
    title: "Free kick",
    group: "Set pieces",
    steps: [
      {
        say: "The wall hides one corner. Aim up at the other one, the ring shows where. Then hold {shoot} and let go at half the bar.",
        keys: [cap("up"), cap("shoot", true)],
      },
      {
        say: "Now with a bend: aim down, then hold {sprint} and down as well to curl it, then {shoot}.",
        keys: [cap("down"), cap("sprint", true), cap("shoot", true)],
      },
    ],
    wrong: {
      [Verdict.noBend]: "A goal, but a straight one. Hold {sprint} and an arrow before you shoot.",
      [Verdict.missed]: "No goal. Aim longer to the open side, and press for about half the bar.",
    },
  },
  {
    lesson: Lesson.penalty,
    title: "Penalty",
    group: "Set pieces",
    steps: [
      {
        say: "This keeper dives. Move the ring up or down to a corner, then hold {shoot} and let go.",
        keys: [cap("up"), cap("down"), cap("shoot", true)],
      },
    ],
    wrong: { [Verdict.missed]: "Saved or missed. Aim closer to the post." },
  },
];

const USUAL: Partial<Record<number, string>> = {
  [Verdict.otherButton]: "It worked, but with another key.",
  [Verdict.missed]: "Did not get there. Once more.",
  [Verdict.away]: "The ball is gone. Once more.",
  [Verdict.late]: "He is past you. Once more.",
};
const PRAISE = ["Yes!", "That's it.", "Well played.", "Good."];

export const coursesFor = (device: Device): readonly Course[] =>
  device === "touch" ? COURSES.filter((c) => !c.noTouch) : COURSES;

/** The step after `score` successes. */
export const stepOf = (course: Course, score: number): Step =>
  course.steps[Math.min(score, course.steps.length - 1)]!;

export function verdictText(course: Course, verdict: number, tries: number): string {
  if (verdict === Verdict.none) return "";
  if (verdict === Verdict.right) return PRAISE[tries % PRAISE.length]!;
  return course.wrong?.[verdict] ?? USUAL[verdict] ?? "Once more.";
}

const ARROWS: Record<string, string> = {
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
};
const PAD = "A,B,X,Y,LB,RB,LT,RT,Back,Start,LS,RS,↑,↓,←,→".split(",");
/** On the touch screen: with the ball, and without it. */
const TOUCH: Partial<Record<Action, readonly [string, string]>> = {
  pass: ["Pass", "Press"],
  through: ["Through", "Through"],
  loft: ["Lob", "Slide"],
  shoot: ["Shoot", "Tackle"],
  sprint: ["Sprint", "Sprint"],
  switch: ["Switch", "Switch"],
};
const isWay = (a: Action): boolean => a === "up" || a === "down" || a === "left" || a === "right";

/** What is written on the key, the pad button or the touch button. */
export function capName(
  action: Action,
  device: Device,
  settings: Pick<Settings, "keys" | "pad">,
  defends = false,
): string {
  if (device === "keys") {
    const code = settings.keys[action];
    return ARROWS[code] ?? keyName(code);
  }
  if (isWay(action)) return { up: "↑", down: "↓", left: "←", right: "→" }[action as "up"];
  if (device === "pad") return PAD[settings.pad[action]] ?? "?";
  return TOUCH[action]?.[defends ? 1 : 0] ?? "?";
}

/** The words around the names of keys: every odd part is a key. */
export function phrase(
  say: string,
  device: Device,
  settings: Pick<Settings, "keys" | "pad">,
  defends = false,
): string[] {
  const own = settings.keys;
  const arrows = own.up === "ArrowUp" && own.left === "ArrowLeft";
  const aim =
    device !== "keys"
      ? "the stick"
      : arrows
        ? "the arrow keys"
        : [own.up, own.left, own.down, own.right].map(keyName).join(" ");
  return say
    .replaceAll("{aim}", aim)
    .split(/\{(\w+)\}/)
    .map((part, i) => (i % 2 ? capName(part as Action, device, settings, defends) : part));
}

const KEY = "floodlight.school";
/** The lessons that were passed, by `Lesson`. */
export function loadPassed(): Set<number> {
  const saved = read(KEY);
  return new Set(
    Array.isArray(saved) ? saved.filter((n) => COURSES.some((c) => c.lesson === n)) : [],
  );
}
export const savePassed = (passed: ReadonlySet<number>): void => write(KEY, [...passed]);

/** Where to go on: the first one that was not passed, from the beginning once all were. */
export const nextOf = (courses: readonly Course[], passed: ReadonlySet<number>): Course =>
  courses.find((c) => !passed.has(c.lesson)) ?? courses[0]!;

/** Everything on one page: what each key does with the ball and without it. */
export const SHEET: readonly (readonly [Action, string, string])[] = [
  ["sprint", "Sprint", "Sprint"],
  ["pass", "Pass: hold for a longer one", "Hold: press the man with the ball"],
  ["through", "Through ball into the run", "Hold: keeper comes out"],
  ["loft", "Lob, cross: hold for a longer one", "Slide tackle"],
  ["shoot", "Shoot: hold for power", "Tackle"],
  ["switch", "", "Change player, with an arrow the one there"],
  ["finesse", "Hold with a shot: curl. Alone: shield the ball", "Hold: stay in front of him"],
  ["trick", "Trick, with an arrow another one", ""],
  ["call", "Send a mate ahead", "Hold: a second man presses"],
  ["keeper", "", "Hold: keeper comes out"],
];
/** Keys together. */
export const COMBOS: readonly (readonly [readonly Action[], string])[] = [
  [["finesse", "pass"], "Hard, flat pass"],
  [["finesse", "loft"], "Hard, high pass"],
  [["call", "pass"], "One-two: pass and run on"],
  [["through", "shoot"], "Chip over the keeper"],
  [["shoot", "pass"], "Feint: start a shot, then press the second key"],
  [["sprint", "trick"], "Knock it past him, forwards at full speed"],
];

/** The page's query for the next lesson that was not passed, instead of `?learn`. */
export function lessonAddress(search: string): string {
  const q = new URLSearchParams(search);
  q.delete("learn");
  const touching = matchMedia("(pointer: coarse)").matches;
  const { lesson } = nextOf(coursesFor(touching ? "touch" : "keys"), loadPassed());
  const school = {
    drill: Drill.school,
    lesson,
    pads: "home,none",
    hour: 16,
    sky: "clear",
    skill: 0,
  };
  for (const [key, value] of Object.entries(school)) q.set(key, String(value));
  q.set("intro", "0");
  q.set("go", "1");
  return `?${q}`;
}

/** The same sheet for the page that `?` opens. */
export function keyGroups(settings: Pick<Settings, "keys" | "pad">): KeyGroup[] {
  const row = (actions: readonly Action[], what: string): KeyRow => ({
    what,
    keys: actions.map((a) => capName(a, "keys", settings)),
    pad: actions.map((a) => capName(a, "pad", settings)),
    touch: actions.map((a) => capName(a, "touch", settings)).filter((name) => name !== "?"),
  });
  const run = row(["left", "up", "down", "right"], "Run, and point where a kick goes");
  return [
    {
      title: "With the ball",
      rows: [
        { ...run, pad: "Left stick", touch: "Left thumb" },
        ...SHEET.filter(([, own]) => own).map(([action, own]) => row([action], own)),
      ],
    },
    {
      title: "Without it",
      rows: SHEET.filter(([, , other]) => other).map(([action, , other]) => row([action], other)),
    },
    {
      title: "Keys together",
      rows: COMBOS.map(([actions, what]) => {
        const all = row(actions, what);
        // Only where both buttons are there.
        return { ...all, touch: all.touch!.length === actions.length ? all.touch : [] };
      }) as KeyRow[],
    },
    {
      title: "Always",
      rows: [
        { what: "Pause", keys: ["Esc", "P"], pad: "Start", touch: "Pause" },
        { what: "These keys", keys: ["?", "F1"] },
      ],
    },
  ];
}
