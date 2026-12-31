/** The front gate, the garden map, the shed, the book, a break, and what became of a night. */
import { isPhone, learned } from "@vektor/shell";
import { CLEAN, clock, DONE, fit, isOpen, type Kept, nextLevel, type Outcome, QUICK, rosettes, today, toSpend, unfit } from "../core/keep"; // prettier-ignore
import { GARDENS, type Level, LEVELS } from "../core/levels";
import { HUNTERS, KINDS, PART_NAMES, PARTS } from "../core/tuning";
import type { World } from "../core/world";
import { TINT } from "../look/animals";
import { el } from "./dom";
import { GAME } from "./learn";
import { AFTER, reason, TASKS } from "./words";

/** What is being played. */
export type Run =
  | { kind: "level"; level: Level }
  | { kind: "day"; day: string; par: number }
  | { kind: "endless"; n: number }
  | { kind: "two"; level: Level; versus: boolean };

export interface Card {
  over: string;
  title: string;
  says: string;
  tip?: string | undefined;
  /** Animals that one meets for the first time. */
  meets: readonly (keyof typeof HUNTERS)[];
  par?: number | undefined;
}
export interface Menu {
  readonly open: boolean;
  home(): void;
  map(): void;
  pause(run: Run | null): void;
  /** Before a night. The button works once `ready` is called. */
  card(card: Card): { ready(): void };
  results(world: World, run: Run, outcome: Outcome): void;
  /** The work goes on, or a word about what is being done. */
  busy(text: string): void;
  close(): void;
}
interface Acts {
  level(level: Level): void;
  day(): void;
  endless(): void;
  /** The next garden of the endless night. */
  onward(): void;
  two(level: Level, versus: boolean): void;
  start(): void;
  learn(): void;
  keys(): void;
  resume(): void;
  leave(): void;
  again(): void;
  changed(): void;
  pressed(what?: "fit" | "rosette", n?: number): void;
}
const row = (...nodes: (Node | false | null | undefined)[]): HTMLElement =>
  el("div", { cls: "row" }, ...nodes.filter((n): n is Node => Boolean(n)));
const points = (n: number): string => n.toLocaleString("en");
const ROSETTES = [
  [DONE, "done"],
  [CLEAN, "never caught"],
  [QUICK, "quick"],
] as const;
const three = (bits: number, fresh = 0): HTMLElement =>
  el(
    "span",
    { cls: "three", aria: { label: `${ROSETTES.filter(([b]) => bits & b).length} of 3 rosettes` } }, // prettier-ignore
    ...ROSETTES.map(([b]) => el("i", { cls: `${bits & b ? "won" : ""} ${fresh & b ? "fresh" : ""}` })), // prettier-ignore
  );

export function createMenu(root: HTMLElement, kept: Kept, acts: Acts): Menu {
  const plate = el("div", { cls: "plate" });
  const all = el("div", { cls: "menu", hidden: true }, plate);
  root.append(all);
  let from = (): void => menu.home();
  let page = Math.floor(nextLevel(kept) / 8);
  let versus = false;
  const button = (
    text: string,
    run: () => void,
    cls = "",
    more: Partial<HTMLButtonElement> = {},
  ): HTMLButtonElement => {
    // prettier-ignore
    const b = el(
      "button",
      {
        type: "button",
        cls: `btn ${cls}`.trim(),
        onclick() {
          acts.pressed();
          run();
        },
      },
      text,
    );
    return Object.assign(b, more);
  };
  const show = (kind: string, ...nodes: (Node | string | false | null | undefined)[]): void => {
    plate.replaceChildren(...nodes.filter((n): n is Node => Boolean(n)));
    all.className = `menu ${kind}`;
    all.hidden = false;
    plate.scrollTop = 0;
    if (!isPhone()) plate.querySelector<HTMLElement>(".play:not(:disabled)")?.focus({ preventScroll: true }); // prettier-ignore
  };
  const slider = (name: "sound" | "music", text: string): HTMLElement =>
    el(
      "label",
      { cls: "slider" },
      text,
      el("input", {
        type: "range",
        min: "0",
        max: "1",
        step: "0.05",
        value: String(kept[name]),
        oninput(e) {
          kept[name] = Number((e.target as HTMLInputElement).value);
          acts.changed();
        },
      }),
    );
  const settings = (): void => {
    const calm = el("input", {
      type: "checkbox",
      checked: kept.calm,
      onchange() {
        kept.calm = calm.checked;
        acts.changed();
      },
    });
    show("paper", el("h2", {}, "Settings"), slider("sound", "Sound"), slider("music", "Music"), el("label", { cls: "tick" }, calm, "Calm camera, without leaning and shaking"), row(button("Back", () => from(), "play"))); // prettier-ignore
  };
  const more = (): HTMLElement => row(button("Keys", acts.keys, "quiet"), button("Garden book", book, "quiet"), button("Settings", settings, "quiet")); // prettier-ignore

  /** Who lives here, and what one has done. */
  const book = (): void => {
    const days = Object.entries(kept.days).toSorted().toReversed().slice(0, 5);
    show(
      "paper wide",
      el("h2", {}, "Garden book"),
      el(
        "div",
        { cls: "beasts" },
        ...KINDS.map((k) => {
          const met = kept.met.includes(k);
          const mark = el("i");
          mark.style.background = met ? `#${TINT[k].toString(16).padStart(6, "0")}` : "";
          return el(
            "div",
            { cls: met ? "beast" : "beast unmet" },
            el("b", {}, mark, met ? HUNTERS[k].name : "Not met yet"),
            met && el("p", {}, HUNTERS[k].says),
            met && el("p", { cls: "helps" }, HUNTERS[k].helps),
          );
        }),
      ),
      el("p", {}, `${points(kept.mown)} patches mown, ${points(kept.clips)} animals clipped, ${points(kept.nears)} narrow escapes. ${rosettes(kept)} of ${LEVELS.length * 3} rosettes.`), // prettier-ignore
      kept.endless > 0 && el("p", {}, `Endless night: ${points(kept.endless)} points, ${kept.nights} gardens.`), // prettier-ignore
      days.length > 0 &&
        el(
          "table",
          {},
          ...days.map(
            ([day, d]) =>
            el("tr", {}, el("th", {}, day), el("td", {}, d.won ? clock(d.time) : "not finished"), el("td", {}, points(d.points))), // prettier-ignore
          ),
        ),
      row(button("Back", () => from(), "play")),
    );
  };
  /** What rosettes are for. */
  const shed = (): void => {
    const left = toSpend(kept);
    show(
      "paper wide",
      el("h2", {}, "The shed"),
      el("p", {}, `${left} ${left === 1 ? "rosette" : "rosettes"} to spend. Take a part off again whenever you like, and you get them all back.`), // prettier-ignore
      el(
        "div",
        { cls: "parts" },
        ...PART_NAMES.map((p) => {
          const { name, costs, says } = PARTS[p];
          const n = kept.fitted[p];
          const cost = costs[n];
          return el(
            "div",
            { cls: `part ${n > 0 ? "on" : ""}` },
            el("b", {}, name),
            el("span", { cls: "pips", aria: { label: `${n} of ${costs.length}` } }, "●".repeat(n) + "○".repeat(costs.length - n)), // prettier-ignore
            el("p", {}, says[Math.min(n, says.length - 1)]!),
            row(
              cost !== undefined &&
                button(`Fit, ${cost}`, () => {
                  if (fit(kept, p)) acts.pressed("fit");
                  acts.changed();
                  shed();
                }, "small", { disabled: cost > left }), // prettier-ignore
              n > 0 &&
                button("Take off", () => {
                  unfit(kept, p);
                  acts.changed();
                  shed();
                }, "quiet"), // prettier-ignore
            ),
          );
        }),
      ),
      row(button("Back", () => menu.map(), "play")),
    );
  };
  /** The nights of one garden; `pick` says what a press does. */
  const nights = (pick: (level: Level) => void): Node[] => {
    const garden = GARDENS[page]!;
    const open = isOpen(kept, page * 8);
    const tabs = el(
      "div",
      { cls: "tabs", role: "tablist" },
      ...GARDENS.map((g, i) => {
        const b = button(g.name.replace("The ", ""), () => {
          page = i;
          from();
        }, `tab ${i === page ? "on" : ""}`, { role: "tab" }); // prettier-ignore
        b.setAttribute("aria-selected", String(i === page));
        if (!isOpen(kept, i * 8)) b.classList.add("shut");
        return b;
      }),
    );
    return [
      tabs,
      el("p", { cls: "says" }, garden.says, " ", el("em", {}, garden.rule)),
      open
        ? el(
            "div",
            { cls: "packets" },
            ...LEVELS.slice(page * 8, page * 8 + 8).map((level, i) => {
              const can = isOpen(kept, page * 8 + i);
              const score = kept.levels[level.id];
              return el(
                "button",
                {
                  type: "button",
                  cls: `packet ${page * 8 + i === nextLevel(kept) ? "play" : ""}`,
                  disabled: !can,
                  data: { goal: level.goal.kind },
                  onclick() {
                    acts.pressed();
                    pick(level);
                  },
                },
                el("small", {}, String(i + 1)),
                el("b", {}, level.name),
                el("span", {}, TASKS[level.goal.kind]),
                three(score?.rosettes ?? 0),
              );
            }),
          )
        : el("p", { cls: "locked" }, `Finish five nights in ${GARDENS[page - 1]!.name}, and the door opens.`), // prettier-ignore
    ];
  };
  const two = (): void => {
    from = two;
    const choose = (v: boolean) => (): void => {
      versus = v;
      two();
    };
    show(
      "paper wide",
      el("h2", {}, "Two at one screen"),
      el("div", { cls: "tabs" }, button("Together", choose(false), `tab ${versus ? "" : "on"}`), button("Against each other", choose(true), `tab ${versus ? "on" : ""}`)), // prettier-ignore
      el("p", { cls: "says" }, versus ? "The first rides, the second is the first animal of the garden and has to catch three times. Its button is its trick: the fox sprints, the boar charges, the goose calls the others." : "Two mowers, one garden, three hats between you."), // prettier-ignore
      el("p", { cls: "says" }, "First: W A S D and Space. Second: arrows and Enter, or a gamepad."),
      ...nights((level) => acts.two(level, versus)),
      row(button("Back", menu.home)),
    );
    if (versus) plate.querySelectorAll<HTMLButtonElement>(".packet").forEach((b, i) => {
      const level = LEVELS[page * 8 + i]!;
      const first = /[fhbgm]/.exec(level.maze as string)?.[0];
      if (!first || first === "h" || first === "m" || level.goal.kind === "great" || level.goal.kind === "dragon") b.disabled = true; // prettier-ignore
    }); // prettier-ignore
  };
  const share = (text: string): HTMLElement => {
    const said = el("p", { cls: "said", aria: { live: "polite" } });
    const send = async (): Promise<void> => {
      const url = location.origin + location.pathname;
      try {
        if (isPhone() && navigator.share) await navigator.share({ text, url });
        else {
          await navigator.clipboard.writeText(`${text}\n${url}`);
          said.textContent = "Copied.";
        }
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        // No clipboard here: then by hand.
        const field = el("input", { type: "text", value: `${text} ${url}`, readOnly: true });
        said.replaceChildren(field);
        field.select();
      }
    };
    return el(
      "div",
      { cls: "share" },
      button("Share the result", () => void send()),
      said,
    );
  };

  const menu: Menu = {
    get open() {
      return !all.hidden;
    },
    home() {
      from = menu.home;
      const i = nextLevel(kept);
      const level = LEVELS[i]!;
      const begun = rosettes(kept) > 0;
      const day = kept.days[today()];
      show(
        "home",
        el("h1", {}, "Short", el("em", {}, "cut")),
        el("p", {}, "The hedges have come alive, the grass stands high, and on Saturday the guests arrive. Mow."), // prettier-ignore
        row(
          button(begun ? `Mow on: ${level.name}` : "First night", () => acts.level(level), "play"), // prettier-ignore
          button("Learn to play", acts.learn, learned(GAME) ? "quiet" : ""),
        ),
        row(
          button("Gardens", menu.map),
          button(day ? "Garden of the day, again" : "Garden of the day", acts.day),
          button("Endless night", acts.endless),
          !isPhone() && button("Two players", two),
        ),
        day?.won ? el("p", { cls: "says" }, `Today: ${clock(day.time)}, ${points(day.points)} points. Tomorrow another garden grows.`) : null, // prettier-ignore
        more(),
      );
    },
    map() {
      from = menu.map;
      const left = toSpend(kept);
      show(
        "paper wide",
        el("h2", {}, "Gardens"),
        ...nights(acts.level),
        row(button(left > 0 ? `The shed, ${left} to spend` : "The shed", shed), button("Back", menu.home, "quiet")), // prettier-ignore
      );
    },
    pause(run) {
      from = () => menu.pause(run);
      show("paper", el("h2", {}, "A break"), run && run.kind !== "endless" && el("p", {}, run.kind === "day" ? "The garden of the day." : run.level.says), row(button("Ride on", acts.resume, "play"), run && run.kind !== "endless" && button("From the start", acts.again), button("Leave", acts.leave)), more()); // prettier-ignore
    },
    card({ over, title, says, tip, meets, par }) {
      const go = button("The garden wakes…", acts.start, "play", { disabled: true });
      show(
        "paper card",
        el("p", { cls: "over" }, over),
        el("h2", {}, title),
        el("p", { cls: "goal" }, says),
        ...meets.map((k) => {
          const mark = el("i");
          mark.style.background = `#${TINT[k].toString(16).padStart(6, "0")}`;
          return el("div", { cls: "beast" }, el("b", {}, mark, `New: ${HUNTERS[k].name}`), el("p", {}, HUNTERS[k].says), el("p", { cls: "helps" }, HUNTERS[k].helps)); // prettier-ignore
        }),
        tip && el("p", { cls: "tip" }, tip),
        par !== undefined && el("p", { cls: "says" }, `Rosettes: one for finishing, one if nobody catches you, one under ${clock(par).slice(0, -2)}.`), // prettier-ignore
        row(go, button("Back", acts.leave, "quiet")),
      );
      return {
        ready() {
          go.disabled = false;
          go.textContent = "Start the engine";
          if (!isPhone()) go.focus({ preventScroll: true });
        },
      };
    },
    results(world, run, outcome) {
      from = () => menu.results(world, run, outcome);
      const won = world.phase === "won";
      const facts = el(
        "dl",
        { cls: "facts" },
        ...[
          ["Time", clock(outcome.time) + (outcome.record ? ", your best" : "")],
          ["Points", points(world.points)],
          ["Longest chain", `×${world.best}`],
          ["Narrow escapes", String(world.nears)],
          ["Clipped", String(world.clips)],
        ].flatMap(([k, v]) => [el("dt", {}, k!), el("dd", {}, v!)]),
      );
      if (run.kind === "endless") {
        const n = run.n + 1;
        if (won) show("paper end", el("h2", {}, `Garden ${n} is short`), facts, row(button("On to the next", acts.onward, "play"), button("That's enough", acts.leave, "quiet"))); // prettier-ignore
        else show("paper end", el("h2", {}, run.n === 0 ? "The night was short" : `${run.n} ${run.n === 1 ? "garden" : "gardens"} in one night`), el("p", { cls: "total" }, points(world.points), outcome.record && el("em", {}, " your best")), facts, row(button("Once more", acts.endless, "play"), button("Menu", acts.leave)), share(`Shortcut, endless night: ${points(world.points)} points, ${run.n} gardens`)); // prettier-ignore
        return;
      }
      if (run.kind === "two") {
        const title = run.versus ? (won ? "The mower wins" : "The animal wins") : won ? "Two are quicker" : reason(world); // prettier-ignore
        show("paper end", el("h2", {}, title), facts, row(button("Once more", acts.again, "play"), button("Another garden", two), button("Menu", acts.leave, "quiet"))); // prettier-ignore
        return;
      }
      if (run.kind === "day") {
        const hats = "▲".repeat(world.lives - world.catches) + "△".repeat(world.catches);
        const text = `Shortcut, garden of ${run.day}: ${won ? clock(outcome.time) : "caught"} ${hats} ${points(world.points)} points`; // prettier-ignore
        show("paper end", el("h2", {}, won ? "Today's garden is done" : reason(world)), facts, row(button("Once more", acts.again, "play"), button("Menu", acts.leave)), share(text)); // prettier-ignore
        return;
      }
      const { level } = run;
      const i = LEVELS.indexOf(level);
      const next = LEVELS[i + 1];
      const last = i % 8 === 7;
      if (!won) {
        show("paper end", el("h2", {}, reason(world)), el("p", {}, `${Math.floor(world.done * 100)} % was done.`), level.tip && el("p", { cls: "tip" }, level.tip), row(button("Once more", acts.again, "play"), button("Gardens", menu.map), button("Menu", acts.leave, "quiet"))); // prettier-ignore
        return;
      }
      const list = el(
        "ul",
        { cls: "earned" },
        ...ROSETTES.map(([b, name], k) => {
          const got = (outcome.got & b) > 0;
          const li = el("li", { cls: got ? "won" : "" }, el("i"), b === QUICK ? `under ${clock(level.par).slice(0, -2)}` : name); // prettier-ignore
          if (got) {
            li.style.animationDelay = `${0.25 + k * 0.3}s`;
            setTimeout(() => !all.hidden && acts.pressed("rosette", k), 250 + k * 300);
          }
          return li;
        }),
      );
      const free = toSpend(kept);
      const cheap = Math.min(...PART_NAMES.map((p) => PARTS[p].costs[kept.fitted[p]] ?? Infinity));
      show(
        "paper end",
        el("h2", {}, last ? "The garden is yours" : level.goal.kind === "picture" ? "And from above" : "Neat"), // prettier-ignore
        last && el("p", {}, AFTER[level.garden]),
        list,
        facts,
        row(
          next && isOpen(kept, i + 1) && button(last ? `On to ${GARDENS[(i + 1) / 8]!.name}` : `Next: ${next.name}`, () => { // prettier-ignore
            page = Math.floor((i + 1) / 8);
            acts.level(next);
          }, "play"), // prettier-ignore
          button("Once more", acts.again, next ? "" : "play"),
          button("Gardens", menu.map, "quiet"),
        ),
        free >= cheap &&
          outcome.fresh > 0 &&
          row(button(`The shed, ${free} to spend`, shed, "quiet")),
      );
    },
    busy(text) {
      show("paper", el("h2", {}, text), el("p", { cls: "says" }, "One moment."));
    },
    close() {
      all.hidden = true;
    },
  };
  return menu;
}
