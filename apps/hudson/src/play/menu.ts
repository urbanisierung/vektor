/** The menu: plain DOM, driven by mouse, touch and keys alone. It pauses the flight, see `flow.ts`. */
import { isPhone, type Tier } from "@vektor/engine";
import { AIRS, airOf, airText } from "./air";
import {
  KIND_NAMES,
  dailyAddress,
  dailyCode,
  dayText,
  jobAddress,
  offers,
  stars,
} from "./jobs/board";
import { type Job, readCode } from "./jobs/job";
import { AWARDS, type Award, type Book, dateOf, dayOf, RANKS, rankOf } from "./jobs/logbook";
import { SKIES, settle, type SkyKind, turnTo, type Weather } from "../weather";
import { addressOf, HERE, PLACES } from "../places";
import type { Settings, Volumes } from "./api";
import { ACTION_NAMES, ACTIONS, bind, canBind, keyFor, keyName } from "./bindings";
import { button, check, type Child, clock, el, pressed, select, SKY_NAMES, slider } from "./forms";
import { wrap } from "./display";
import { type Route, routeOf, ROUTES, stageOf } from "./route";
import { tierChoices } from "./settings";
import { SCHOOLS } from "../school/fields";
import { lessonsFor } from "../school/lessons";
import { allTasks, bestText, needs } from "./tasks";
import "./menu.css";
import { QUIET_SIGHTS, SIGHTS } from "./sights";
import { touch } from "./touch";

export interface MenuHost {
  /** Changed in place, then `changed` is called. */
  settings: Settings;
  changed(): void;
  weather: Weather;
  /** Starts again at one of `STARTS` in crates/hudson. */
  restart(start: number): void;
  found(id: string): boolean;
  /** `Aircraft` of @vektor/hudson-wasm. */
  aircraft(): number;
  fly(aircraft: number): void;
  /** Index in `TASKS` of the one that runs, or -1. */
  running(): number;
  start(task: number): void;
  stop(): void;
  /** A stage of a long way, from 0; on another page if its place is another. */
  stage(way: Route, stage: number): void;
  /** The autopilot flies on. */
  handOver(): void;
  best(id: string): { medal?: number; time?: number; mark?: number };
  /** The lesson that is flown, or "". */
  lesson(): string;
  learned(lesson: string): boolean;
  /** A lesson by its id; "" ends the one that is flown. */
  learn(lesson: string): void;
  /** On the ground with the engine off, without an instructor. */
  stand(): void;
  /** Where that is, for the aircraft chosen. */
  field(): string;
  openMap(): void;
  resume(): void;
  book: Book;
  /** What a job of this place is. */
  look(code: string): Job | null;
  /** Code of the one that is flown, or "". */
  job(): string;
  /** Takes it; `day`: as the flight of that day. */
  take(code: string, day: number | null): void;
  dropJob(): void;
}

const TABS = ["Aircraft", "Jobs", "Learn", "Place", "Sky", "Tasks", "Logbook", "Settings"] as const;
type Tab = (typeof TABS)[number];
/** Lessons need an airfield that is prepared for them. */
const SHOWN = TABS.filter((name) => name !== "Learn" || HERE.id in SCHOOLS);

const MACHINES = ["Kite, light aircraft", "Heron, seaplane", "Wasp, small helicopter"];

const FOCUSABLE = "button:not(:disabled), input, select, a[href]";

/** What a setting does, under it. */
const hint = (text: string): HTMLElement => el("small", {}, text);

const hours = (seconds: number): string => {
  const m = Math.floor(seconds / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
};

const percent = (v: number): string => `${Math.round(v * 100)} %`;

const fact = (what: string, says: string): Child[] => [el("dt", {}, what), el("dd", {}, says)];

export function createMenu(root: HTMLElement, host: MenuHost) {
  const box = el("div", { className: "hd-menu", hidden: true });
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", "Menu");
  box.tabIndex = -1;
  const tabs = el("nav");
  tabs.setAttribute("role", "tablist");
  const panel = el("section");
  panel.setAttribute("role", "tabpanel");
  const map = button("Map (M)", () => host.openMap());
  const resume = button("Fly on", () => host.resume());
  const credit = el("a", {
    href: "https://www.openstreetmap.org/copyright",
    target: "_blank",
    rel: "noopener",
    textContent: "© OpenStreetMap contributors, Overture Maps Foundation",
  });
  box.append(
    el("div", { className: "hd-panel" }, tabs, panel, el("footer", {}, map, resume), credit),
  );
  root.append(box);

  let tab: Tab = "Aircraft";
  /** How often other jobs were asked for. */
  let turn = 0;
  /** Takes the next key for an action; false: another one, please. */
  let waiting: ((code: string) => boolean) | null = null;
  const s = host.settings;
  const tabButtons = SHOWN.map((name) => {
    const b = button(name, () => show(name));
    b.setAttribute("role", "tab");
    tabs.append(b);
    return b;
  });

  const save = <K extends keyof Settings>(key: K, value: Settings[K]): void => {
    s[key] = value;
    host.changed();
  };
  const volume = (label: string, key: keyof Volumes) =>
    slider(label, s.volume[key], 0, 1, 0.1, percent, (v) => {
      s.volume[key] = v;
      host.changed();
    });

  const seat = () =>
    select(
      "Fly from",
      s.cockpit ? "inside" : "outside",
      [
        ["outside", "Outside, behind the aircraft"],
        ["inside", "Inside, in the cockpit"],
      ],
      (v) => save("cockpit", v === "inside"),
    );

  /** Which key does what, each one to be changed. */
  const keys = (): Child[] => [
    el("h3", {}, "Keys"),
    hint("Press a button, then the key you want. All keys at a glance: ?"),
    ...ACTION_NAMES.map((action) => {
      const b = button(keyFor(s.keys, action), () => {
        b.textContent = "Press a key";
        waiting = (code) => {
          if (code === "Escape") b.textContent = keyFor(s.keys, action);
          else if (!canBind(code)) {
            b.textContent = `${keyName(code)} is taken`;
            return false;
          } else {
            save("keys", bind(s.keys, action, code));
            show("Settings", true);
            panel.querySelector<HTMLElement>(`[aria-label="${ACTIONS[action].what}"]`)?.focus();
          }
          return true;
        };
      });
      b.setAttribute("aria-label", ACTIONS[action].what);
      return el("label", {}, el("span", {}, ACTIONS[action].what), b);
    }),
    button("All keys as they were", () => {
      save("keys", {});
      show("Settings", true);
    }),
  ];

  const content: Record<Tab, () => Child[]> = {
    Aircraft: () => [
      ...MACHINES.map((name, i) =>
        pressed(
          button(name, () => {
            host.fly(i);
            host.resume();
          }),
          host.aircraft() === i,
        ),
      ),
      seat(),
    ],
    Learn: () => {
      const flown = host.lesson();
      const go = (id: string) => (): void => {
        host.learn(id);
        host.resume();
      };
      const count = MACHINES.reduce((n, _, i) => n + lessonsFor(i).length, 0);
      const done = MACHINES.reduce(
        (n, _, i) => n + lessonsFor(i).filter((l) => host.learned(l.id)).length,
        0,
      );
      return [
        el(
          "p",
          {},
          `Learn to fly from the pilot's seat, from turning the key to the landing. Nothing can go wrong for good: a mistake repeats only the last part. ${done} of ${count} done.`,
        ),
        ...(flown ? [button("End this lesson", go(""))] : []),
        check("Hear the instructor", s.voice, (v) => save("voice", v)),
        ...MACHINES.flatMap((machine, i) => [
          el("h3", {}, machine),
          ...lessonsFor(i).map((lesson) => {
            const b = button("", go(lesson.id));
            b.className = "hd-lesson";
            b.append(
              el("b", {}, lesson.name),
              el("small", {}, host.learned(lesson.id) ? "Done" : ""),
              el("span", {}, lesson.about),
            );
            return pressed(b, flown === lesson.id);
          }),
        ]),
        el("h3", {}, "On your own"),
        el("p", {}, `${host.field()}, engine off. Nobody helps, nobody marks.`),
        button("Stand there", () => {
          host.stand();
          host.resume();
        }),
      ];
    },
    Place: () => [
      ...ROUTES.map((way) =>
        button(`Fly from Karlsruhe to ${way.name}`, () => {
          host.stage(way, 0);
          host.resume();
        }),
      ),
      ...HERE.starts.map(({ index, name }) =>
        button(name, () => {
          host.restart(index);
          host.resume();
        }),
      ),
      el("h3", {}, "Fly elsewhere"),
      ...PLACES.map((place) => {
        const go = button(place.name, () => {
          if (place === HERE) host.resume();
          else location.assign(addressOf(place, location.href));
        });
        return pressed(go, place === HERE);
      }),
      ...ROUTES.flatMap((way) => [
        el("h3", {}, `Karlsruhe to ${way.name}`),
        el(
          "p",
          {},
          `${way.kilometres.at(-1)} km ${way.about}. The aircraft flies by itself until you touch the stick. Begin here with any stage.`,
        ),
        ...way.stages.map((place, i) => {
          const go = button(`${i + 1}. ${place.name}`, () => {
            host.stage(way, i);
            host.resume();
          });
          // Karlsruhe stands in every list.
          go.setAttribute("aria-label", `To ${way.name}, stage ${i + 1}: ${place.name}`);
          return go;
        }),
      ]),
    ],
    Jobs: () => {
      const { data } = host.book;
      const today = dayOf(Date.now());
      const rank = rankOf(data.points);
      const next = RANKS[rank + 1];
      const flown = host.job();
      const entry = (code: string, day: number | null): HTMLElement => {
        const says = readCode(code)!;
        const here = says.place === HERE;
        // Another place's land is not here: it only says what kind of job it is.
        const job = here ? host.look(code) : null;
        const b = button("", () => {
          if (here) {
            host.take(code, day);
            host.resume();
          } else
            location.assign(
              day === null ? jobAddress(code, location.href) : dailyAddress(day, location.href),
            );
        });
        b.className = "hd-lesson";
        const best = day === null ? undefined : data.days[day];
        b.append(
          el("b", {}, job?.title ?? `${KIND_NAMES[says.kind]} at ${says.place.name}`),
          el("small", {}, best ? stars(best.medal) : `Level ${says.level}`),
          el(
            "span",
            {},
            `${job?.about ?? `Opens ${says.place.name}.`} ${MACHINES[says.aircraft]!.split(",")[0]}${
              job ? `, ${SKY_NAMES[job.sky].toLowerCase()}, ${clock(job.hour)}` : ""
            }${best ? `. Your best: ${best.score} of 100` : ""}`,
          ),
        );
        return pressed(b, flown === code);
      };
      return [
        el(
          "p",
          {},
          `${RANKS[rank]!.name}, ${data.points} points.${
            next ? ` ${next.name} from ${next.from}, with harder jobs.` : ""
          }`,
        ),
        ...(flown
          ? [
              button("Give this job back", () => {
                host.dropJob();
                host.resume();
              }),
            ]
          : []),
        el("h3", {}, `Flight of the day, ${dayText(today)}`),
        el("p", {}, "The same for everybody today. The result can be passed on as text."),
        entry(dailyCode(today), today),
        el("h3", {}, "On the board"),
        ...offers(HERE, host.aircraft(), data, turn).map((code) => entry(code, null)),
        button("Other jobs", () => {
          turn++;
          show("Jobs", true);
        }),
      ];
    },
    Logbook: () => {
      const { data } = host.book;
      const all = data.seconds[0] + data.seconds[1] + data.seconds[2];
      const metric = s.units === "metric";
      const facts = el(
        "dl",
        {},
        ...fact("Rank", `${RANKS[rankOf(data.points)]!.name}, ${data.points} points`),
        ...fact("In the air", hours(all)),
        ...MACHINES.flatMap((name, i) =>
          fact(
            name.split(",")[0]!,
            `${hours(data.seconds[i as 0 | 1 | 2])}, ${data.landings[i as 0 | 1 | 2]} landings`,
          ),
        ),
        ...fact(
          "Way flown",
          metric ? `${Math.round(data.metres / 1000)} km` : `${Math.round(data.metres / 1852)} NM`,
        ),
        ...fact(
          "Softest touch-down",
          data.softest > 0
            ? metric
              ? `${data.softest.toFixed(2)} m/s`
              : `${Math.round(data.softest * 196.85)} ft/min`
            : "none yet",
        ),
        ...fact(
          "Landed at",
          PLACES.filter((p) => data.places.includes(p.id))
            .map((p) => p.name)
            .join(", ") || "nowhere yet",
        ),
        ...fact("Jobs", String(data.jobs)),
        ...fact("Flights of the day", String(Object.keys(data.days).length)),
      );
      return [
        facts,
        el("h3", {}, "Awards"),
        ...(Object.keys(AWARDS) as Award[]).map((id) => {
          const row = el(
            "p",
            { className: host.book.has(id) ? "hd-award won" : "hd-award" },
            el("b", {}, AWARDS[id].name),
            ` ${AWARDS[id].rule}`,
          );
          if (host.book.has(id)) row.append(" ", el("small", {}, "Yours"));
          return row;
        }),
        ...(data.lines.length > 0 ? [el("h3", {}, "Last jobs")] : []),
        ...data.lines.map((line) =>
          el(
            "p",
            {},
            `${dateOf(line.day)} · ${line.title} · ${PLACES.find((p) => p.id === line.place)!.name} · ${stars(line.medal)} ${line.score}`,
          ),
        ),
        hint("The logbook is kept in this browser only."),
      ];
    },
    Sky: () => {
      const w = host.weather;
      const says = el("p", {}, airText(w, s.air, s.units));
      const about = hint(airOf(s.air).about);
      const air = (v: number): void => {
        save("air", v);
        says.textContent = airText(w, v, s.units);
        about.textContent = airOf(v).about;
      };
      const level = slider("Wind and bumps", s.air, 0, 1.5, 0.05, percent, (v) => {
        air(v);
        mark();
      });
      const presets = AIRS.map(({ name, share }) =>
        button(name, () => {
          air(share);
          const input = level.querySelector("input")!;
          input.value = String(share);
          level.querySelector("output")!.textContent = percent(share);
          mark();
        }),
      );
      const mark = (): void =>
        presets.forEach((b, i) => pressed(b, Math.abs(AIRS[i]!.share - s.air) < 0.01));
      mark();
      return [
        el(
          "div",
          { className: "hd-row" },
          ...(Object.keys(SKIES) as SkyKind[]).map((sky) =>
            pressed(
              button(SKY_NAMES[sky], () => {
                turnTo(w, sky);
                // At once, also while the flight rests.
                settle(w);
                show("Sky");
                panel.querySelector<HTMLElement>(".hd-row [aria-pressed=true]")?.focus();
              }),
              w.sky === sky,
            ),
          ),
        ),
        slider(`Time in ${HERE.name}`, w.hour, 0, 23.75, 0.25, clock, (v) => {
          w.hour = v;
          settle(w);
        }),
        select(
          "Clock",
          w.pace > 0 ? "60" : "0",
          [
            ["0", "Stands"],
            ["60", "A minute each second"],
          ],
          (v) => (w.pace = Number(v)),
        ),
        el("h3", {}, "Air"),
        el("div", { className: "hd-row" }, ...presets),
        level,
        says,
        about,
      ];
    },
    Tasks: () => {
      const found = SIGHTS.filter((sight) => host.found(sight.id));
      const running = host.running();
      return [
        ...allTasks().flatMap((task) => {
          const { medal, time, mark } = host.best(task.id);
          const best = bestText(medal, time, mark);
          const other = needs(task, host.aircraft());
          const go = button(running === task.index ? "Stop" : "Start", () => {
            if (running === task.index) host.stop();
            else {
              if (other) host.fly(other.aircraft);
              host.start(task.index);
            }
            host.resume();
          });
          go.setAttribute("aria-label", `${go.textContent} ${task.name}`);
          const route = routeOf(task.index);
          const way: Child[] = [];
          if (running === task.index && route) {
            const next = stageOf(route, HERE) + 1;
            way.push(
              button("Let it fly by itself", () => {
                host.handOver();
                host.resume();
              }),
            );
            if (next < route.stages.length)
              way.push(
                button(`Skip to ${route.stages[next]!.name}`, () => {
                  host.stage(route, next);
                  host.resume();
                }),
              );
          }
          return [
            el("h3", {}, task.name),
            el("p", {}, task.about),
            ...(other ? [el("p", {}, `${other.text}. Start changes over.`)] : []),
            ...(best ? [el("p", {}, `Best: ${best}`)] : []),
            go,
            ...way,
          ];
        }),
        el("p", {}, `Sights found: ${found.length} of ${SIGHTS.length}`),
        ...[...found, ...QUIET_SIGHTS].flatMap((sight) => [
          el("h3", {}, sight.name),
          el("p", {}, sight.text),
        ]),
      ];
    },
    Settings: () => {
      const reload = button("Reload now", () => location.reload());
      reload.hidden = true;
      return [
        select<Tier | "auto">(
          "Picture quality (after reload)",
          s.tier ?? "auto",
          tierChoices(isPhone()),
          (v) => {
            save("tier", v === "auto" ? null : v);
            reload.hidden = false;
          },
        ),
        reload,
        hint("Automatic measures this device. A step lower if the picture stutters."),
        select(
          "Units",
          s.units,
          [
            ["aviation", "Knots and feet"],
            ["metric", "km/h and metres"],
          ],
          (v) => save("units", v),
        ),
        select(
          "Controls",
          s.assist,
          [
            ["easy", "Easy"],
            ["real", "Real"],
          ],
          (v) => save("assist", v),
        ),
        hint(
          "Easy: the stick asks for bank and climb, and the aircraft keeps itself out of a stall. Real: the stick moves the rudders.",
        ),
        seat(),
        check("Tilt the phone to steer", s.tilt, (v) => save("tilt", v)),
        check("Invert up and down", s.invertY, (v) => save("invertY", v)),
        slider("Sensitivity", s.sensitivity, 0.2, 3, 0.1, percent, (v) => save("sensitivity", v)),
        hint("How far the aircraft answers to the same push of stick, key or thumb."),
        check("Reduced motion", s.reducedMotion, (v) => save("reducedMotion", v)),
        hint("No shaking or leaning of the picture."),
        slider("Text size", s.textScale, 0.85, 1.6, 0.05, percent, (v) => save("textScale", v)),
        volume("Volume", "master"),
        volume("Engine", "engine"),
        volume("Wind and city", "world"),
        volume("Music volume", "music"),
        check("Music", s.music, (v) => save("music", v)),
        ...(touch.active ? [] : keys()),
      ];
    },
  };

  /** `keep`: the focus stays on the same place in the panel. */
  const show = (next: Tab, keep = false): void => {
    const at = [...panel.children].indexOf(document.activeElement!);
    tab = next;
    tabButtons.forEach((b, i) => {
      b.setAttribute("aria-selected", String(SHOWN[i] === next));
      b.tabIndex = SHOWN[i] === next ? 0 : -1;
    });
    panel.setAttribute("aria-label", next);
    panel.replaceChildren(...content[next]());
    if (keep) (panel.children[at] as HTMLElement | undefined)?.focus();
    else panel.scrollTop = 0;
  };

  const focusables = (): HTMLElement[] =>
    [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (n) => n.offsetParent !== null && n.tabIndex >= 0,
    );
  // Before everything else that listens, the page's own keys, too.
  box.addEventListener(
    "keydown",
    (e) => {
      if (!waiting) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (waiting(e.code)) waiting = null;
    },
    { capture: true },
  );
  box.addEventListener(
    "pointerdown",
    () => {
      waiting?.("Escape");
      waiting = null;
    },
    { capture: true },
  );
  box.addEventListener("keydown", (e) => {
    const target = e.target as HTMLElement;
    const across = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    const down = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (across && target.getAttribute("role") === "tab") {
      const next = wrap(SHOWN.indexOf(tab), across, SHOWN.length);
      show(SHOWN[next]!);
      tabButtons[next]!.focus();
    } else if (e.key === "Tab" || (down && !(target instanceof HTMLSelectElement))) {
      // The focus stays inside.
      const all = focusables();
      const by = e.key === "Tab" ? (e.shiftKey ? -1 : 1) : (down as 1 | -1);
      all[wrap(all.indexOf(target), by, all.length)]?.focus();
    } else return;
    e.preventDefault();
  });

  return {
    open(at: Tab = tab): void {
      tab = at;
      box.hidden = false;
      map.textContent = touch.active ? "Map" : "Map (M)";
      show(tab);
      // By touch no ring around a tab.
      (touch.active ? box : tabButtons[SHOWN.indexOf(tab)]!).focus();
      if (touch.active) tabButtons[SHOWN.indexOf(tab)]!.scrollIntoView({ block: "nearest" });
    },
    close(): void {
      waiting = null;
      box.hidden = true;
    },
    get isOpen(): boolean {
      return !box.hidden;
    },
  };
}
