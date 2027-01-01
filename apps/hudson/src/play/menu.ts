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
import { aircraftPicture, badge, colourOf, placePicture, skyPicture, waysMap } from "./drawings";
import { nextBox } from "./focus";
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

const TABS = ["Fly", "Learn", "Tasks", "Jobs", "Logbook", "Settings"] as const;
/** What the tickets of "Fly" open. */
const TICKETS = ["Place", "Aircraft", "Sky", "Journeys"] as const;
type Tab = (typeof TABS)[number] | (typeof TICKETS)[number];
const isTicket = (tab: Tab): boolean => (TICKETS as readonly string[]).includes(tab);
/** Lessons need an airfield that is prepared for them. */
const SHOWN = TABS.filter((name) => name !== "Learn" || HERE.id in SCHOOLS);

const MACHINES = ["Kite, light aircraft", "Heron, seaplane", "Wasp, small helicopter"];
const ABOUT = [
  "On wheels, for runways and grass. The easiest to begin with.",
  "On floats: it starts and lands on rivers, lakes and the sea.",
  "Stands still in the air, and lands on roofs and piers.",
] as const;

const FOCUSABLE = "button:not(:disabled), input, select, a[href]";

/** What a setting does, under it. */
const hint = (text: string): HTMLElement => el("small", {}, text);

const hours = (seconds: number): string => {
  const m = Math.floor(seconds / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
};

const percent = (v: number): string => `${Math.round(v * 100)} %`;

const fact = (what: string, says: string): Child[] => [el("dt", {}, what), el("dd", {}, says)];

/** A card with a picture: the name, and what there is to say about it. */
const card = (name: string, about: string, picture: Node, press: () => void): HTMLButtonElement => {
  const b = button("", press);
  b.className = "hd-card-button";
  b.append(picture, el("b", {}, name), el("span", {}, about));
  b.setAttribute("aria-label", name);
  b.setAttribute("aria-description", about);
  return b;
};

export function createMenu(root: HTMLElement, host: MenuHost) {
  const box = el("div", { className: "hd-menu hd-desk", hidden: true });
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", "Menu");
  box.tabIndex = -1;
  const tabs = el("nav");
  tabs.setAttribute("role", "tablist");
  const panel = el("section");
  panel.setAttribute("role", "tabpanel");
  const map = button("Map (M)", () => host.openMap());
  const resume = button("Fly on", () => host.resume());
  resume.className = "hd-go";
  const credit = el("a", {
    href: "https://www.openstreetmap.org/copyright",
    target: "_blank",
    rel: "noopener",
    textContent: "© OpenStreetMap contributors, Overture Maps Foundation",
  });
  box.append(
    el("div", { className: "hd-panel" }, tabs, panel, el("footer", {}, resume, map, credit)),
  );
  root.append(box);

  let tab: Tab = "Fly";
  /** The long way that the map shows. */
  let way = Math.max(
    0,
    ROUTES.findIndex((r) => stageOf(r, HERE) > 0),
  );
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

  /** The way back from what a ticket opened. */
  const head = (title: string): HTMLElement =>
    el(
      "header",
      {},
      button("Back", () => {
        show("Fly");
        panel.querySelector<HTMLElement>(`[aria-label="${title}"]`)?.focus();
      }),
      el("h2", {}, title),
    );
  const ticket = (name: (typeof TICKETS)[number], value: string, picture: Node): HTMLElement => {
    const b = button("", () => {
      show(name);
      panel.querySelector<HTMLElement>("button")?.focus();
    });
    b.className = "hd-ticket";
    b.append(picture, el("small", {}, name), el("b", {}, value));
    b.setAttribute("aria-label", name);
    b.setAttribute("aria-description", value);
    return b;
  };

  const content: Record<Tab, () => Child[]> = {
    Fly: () => [
      el(
        "div",
        { className: "hd-tickets" },
        ticket("Place", HERE.name, placePicture(HERE)),
        ticket("Aircraft", MACHINES[host.aircraft()]!, aircraftPicture(host.aircraft())),
        ticket(
          "Sky",
          `${clock(host.weather.hour)}, ${SKY_NAMES[host.weather.sky].toLowerCase()}`,
          skyPicture(host.weather.sky, host.weather.hour),
        ),
        ticket("Journeys", ROUTES.map((r) => r.name).join(", "), waysMap(ROUTES, -1)),
      ),
    ],
    Aircraft: () => [
      head("Aircraft"),
      el(
        "div",
        { className: "hd-grid" },
        ...MACHINES.map((name, i) =>
          pressed(
            card(name, ABOUT[i]!, aircraftPicture(i), () => {
              host.fly(i);
              host.resume();
            }),
            host.aircraft() === i,
          ),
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
      head("Place"),
      el("h3", {}, `Begin over ${HERE.name}`),
      el(
        "div",
        { className: "hd-row" },
        ...HERE.starts.map(({ index, name }) =>
          button(name, () => {
            host.restart(index);
            host.resume();
          }),
        ),
      ),
      el("h3", {}, "Or fly elsewhere"),
      el(
        "div",
        { className: "hd-grid" },
        ...PLACES.map((place) =>
          pressed(
            card(
              place.name,
              place === HERE ? "You are here" : `${place.sights.length} sights`,
              placePicture(place),
              () => {
                if (place === HERE) host.resume();
                else location.assign(addressOf(place, location.href));
              },
            ),
            place === HERE,
          ),
        ),
      ),
    ],
    Journeys: () => {
      const route = ROUTES[way]!;
      const go = (stage: number) => (): void => {
        host.stage(route, stage);
        host.resume();
      };
      const pick = (next: number): void => {
        way = next;
        show("Journeys", true);
      };
      return [
        head("Journeys"),
        el(
          "div",
          { className: "hd-row" },
          ...ROUTES.map((r, i) => {
            const b = pressed(
              button(r.name, () => pick(i)),
              i === way,
            );
            b.setAttribute("aria-label", `Journey to ${r.name}`);
            b.style.setProperty("--way", colourOf(i));
            b.classList.add("hd-way-button");
            return b;
          }),
        ),
        waysMap(ROUTES, way, pick),
        el(
          "p",
          {},
          `${route.kilometres.at(-1)} km ${route.about}. The aircraft flies by itself until you touch the stick.`,
        ),
        button(`Fly from Karlsruhe to ${route.name}`, go(0)),
        el("h3", {}, "Or begin with a stage"),
        el(
          "div",
          { className: "hd-row" },
          ...route.stages.map((place, i) => {
            const b = button(`${i + 1}. ${place.name}`, go(i));
            // Karlsruhe stands in every list.
            b.setAttribute("aria-label", `To ${route.name}, stage ${i + 1}: ${place.name}`);
            return b;
          }),
        ),
      ];
    },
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
        b.className = "hd-lesson hd-slip";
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
        el(
          "div",
          { className: "hd-slips" },
          ...offers(HERE, host.aircraft(), data, turn).map((code) => entry(code, null)),
        ),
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
      const awards = (Object.keys(AWARDS) as Award[]).map((id) => {
        const won = host.book.has(id);
        const row = el(
          "div",
          { className: won ? "hd-award won" : "hd-award" },
          badge(id),
          el("b", {}, AWARDS[id].name),
          el("span", {}, AWARDS[id].rule),
        );
        if (won) row.append(el("small", {}, "Yours"));
        return row;
      });
      return [
        el(
          "div",
          { className: "hd-book" },
          el("div", {}, facts),
          el(
            "div",
            {},
            el("h3", {}, "Last jobs"),
            ...(data.lines.length > 0
              ? data.lines
                  .slice(0, 12)
                  .map((line) =>
                    el(
                      "p",
                      {},
                      `${dateOf(line.day)} · ${line.title} · ${PLACES.find((p) => p.id === line.place)!.name} · ${stars(line.medal)} ${line.score}`,
                    ),
                  )
              : [el("p", {}, "None yet. The first one waits on the board, under Jobs.")]),
          ),
          el(
            "div",
            { className: "hd-awards" },
            el("h3", {}, "Awards"),
            el("div", { className: "hd-grid" }, ...awards),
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
      let picture = skyPicture(w.sky, w.hour);
      return [
        head("Sky"),
        picture,
        el(
          "div",
          { className: "hd-row hd-skies" },
          ...(Object.keys(SKIES) as SkyKind[]).map((sky) =>
            pressed(
              button(SKY_NAMES[sky], () => {
                turnTo(w, sky);
                // At once, also while the flight rests.
                settle(w);
                show("Sky");
                panel.querySelector<HTMLElement>(".hd-skies [aria-pressed=true]")?.focus();
              }),
              w.sky === sky,
            ),
          ),
        ),
        slider(`Time in ${HERE.name}`, w.hour, 0, 23.75, 0.25, clock, (v) => {
          w.hour = v;
          settle(w);
          const next = skyPicture(w.sky, v);
          picture.replaceWith(next);
          picture = next;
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
          const further: Child[] = [];
          if (running === task.index && route) {
            const next = stageOf(route, HERE) + 1;
            further.push(
              button("Let it fly by itself", () => {
                host.handOver();
                host.resume();
              }),
            );
            if (next < route.stages.length)
              further.push(
                button(`Skip to ${route.stages[next]!.name}`, () => {
                  host.stage(route, next);
                  host.resume();
                }),
              );
          }
          return [
            el(
              "article",
              { className: running === task.index ? "on" : "" },
              el(
                "div",
                {},
                el("h3", {}, task.name),
                el("p", {}, task.about),
                ...(other ? [el("p", {}, `${other.text}. Start changes over.`)] : []),
                ...(best ? [el("p", { className: "hd-best" }, `Best: ${best}`)] : []),
              ),
              go,
              ...further,
            ),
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

  const inPanel = (): HTMLElement[] => [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)];
  /** `keep`: the focus and the scrolling stay where they are in the panel. */
  const show = (next: Tab, keep = false): void => {
    const at = inPanel().indexOf(document.activeElement as HTMLElement);
    const scrolled = panel.scrollTop;
    tab = next;
    const top = isTicket(next) ? "Fly" : next;
    tabButtons.forEach((b, i) => {
      b.setAttribute("aria-selected", String(SHOWN[i] === top));
      b.tabIndex = SHOWN[i] === top ? 0 : -1;
    });
    panel.setAttribute("aria-label", next);
    panel.dataset["page"] = next;
    panel.replaceChildren(...content[next]());
    if (keep) inPanel()[at]?.focus({ preventScroll: true });
    panel.scrollTop = keep ? scrolled : 0;
    // What had the focus may be gone: the keys go on.
    if (!box.contains(document.activeElement)) box.focus();
  };
  const tabOf = (): number => SHOWN.indexOf(isTicket(tab) ? "Fly" : (tab as (typeof TABS)[number]));

  const focusables = (): HTMLElement[] =>
    [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (n) => n.offsetParent !== null && n.tabIndex >= 0,
    );
  /** What lies beside or below what has the focus: first in the panel, then around it. */
  const beside = (from: HTMLElement, dx: number, dy: number): HTMLElement | undefined => {
    const near = (all: HTMLElement[]): HTMLElement | undefined =>
      all[
        nextBox(
          from.getBoundingClientRect(),
          all.map((n) => n.getBoundingClientRect()),
          dx,
          dy,
        )
      ];
    const all = focusables().filter((n) => n !== from);
    const inside = all.filter((n) => panel.contains(n));
    return (panel.contains(from) ? near(inside) : undefined) ?? (dx ? undefined : near(all));
  };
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
      const next = wrap(tabOf(), across, SHOWN.length);
      show(SHOWN[next]!);
      tabButtons[next]!.focus();
    } else if (
      across &&
      !(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)
    )
      beside(target, across, 0)?.focus();
    else if (e.key === "Tab" || (down && !(target instanceof HTMLSelectElement))) {
      // The focus stays inside.
      const all = focusables();
      const by = e.key === "Tab" ? (e.shiftKey ? -1 : 1) : (down as 1 | -1);
      const next = down ? beside(target, 0, down) : undefined;
      (next ?? all[wrap(all.indexOf(target), by, all.length)])?.focus();
    } else return;
    e.preventDefault();
  });

  return {
    /** The first page, if not told another. */
    open(at: Tab = "Fly"): void {
      tab = at;
      box.hidden = false;
      map.textContent = touch.active ? "Map" : "Map (M)";
      show(tab);
      // By touch no ring around a tab.
      (touch.active ? box : tabButtons[tabOf()]!).focus();
      if (touch.active) tabButtons[tabOf()]!.scrollIntoView({ block: "nearest" });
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
