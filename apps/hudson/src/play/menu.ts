/** The menu: plain DOM, driven by mouse, touch and keys alone. It pauses the flight, see `flow.ts`. */
import { isPhone, type Tier } from "@vektor/engine";
import { SKIES, settle, type SkyKind, turnTo, type Weather } from "../weather";
import { addressOf, HERE, PLACES } from "../places";
import type { Settings, Volumes } from "./api";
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
}

const TABS = ["Aircraft", "Learn", "Place", "Hour", "Weather", "Tasks", "Settings"] as const;
type Tab = (typeof TABS)[number];
/** Lessons need an airfield that is prepared for them. */
const SHOWN = TABS.filter((name) => name !== "Learn" || HERE.id in SCHOOLS);

const MACHINES = ["Kite, light aircraft", "Heron, seaplane", "Wasp, small helicopter"];

const SKY_NAMES: Readonly<Record<SkyKind, string>> = {
  clear: "Clear",
  scattered: "Scattered clouds",
  overcast: "Overcast",
  fog: HERE.fog,
  rain: "Rain",
  snow: "Snow",
};

const FOCUSABLE = "button:not(:disabled), input, select, a[href]";

type Child = Node | string;
function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
const button = (label: string, press: () => void, disabled = false): HTMLButtonElement => {
  const b = el("button", { type: "button", textContent: label, disabled });
  b.addEventListener("click", press);
  return b;
};
const pressed = (b: HTMLButtonElement, on: boolean): HTMLButtonElement => {
  b.setAttribute("aria-pressed", String(on));
  return b;
};

const clock = (hour: number): string => {
  const minutes = Math.round(hour * 60) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
};

const slider = (
  label: string,
  value: number,
  min: number,
  max: number,
  step: number,
  say: (v: number) => string,
  set: (v: number) => void,
): HTMLLabelElement => {
  const input = el("input", { type: "range" });
  Object.assign(input, { min: String(min), max: String(max), step: String(step) });
  input.value = String(value);
  const out = el("output", { textContent: say(value) });
  input.addEventListener("input", () => {
    set(Number(input.value));
    out.textContent = say(Number(input.value));
  });
  // A finger that turns out to scroll has moved the slider on its way: put it back.
  let before = input.value;
  input.addEventListener("pointerdown", () => (before = input.value));
  input.addEventListener("pointercancel", () => {
    input.value = before;
    input.dispatchEvent(new Event("input"));
  });
  return el("label", {}, el("span", {}, label), input, out);
};

const select = <T extends string>(
  label: string,
  value: T,
  options: readonly (readonly [T, string])[],
  set: (v: T) => void,
): HTMLLabelElement => {
  const box = el("select");
  for (const [v, text] of options) box.append(el("option", { value: v, textContent: text }));
  box.value = value;
  box.addEventListener("change", () => set(box.value as T));
  return el("label", {}, el("span", {}, label), box);
};

const check = (label: string, value: boolean, set: (v: boolean) => void): HTMLLabelElement => {
  const input = el("input", { type: "checkbox", checked: value });
  input.addEventListener("change", () => set(input.checked));
  return el("label", {}, el("span", {}, label), input);
};

const percent = (v: number): string => `${Math.round(v * 100)} %`;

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
    Hour: () => {
      const w = host.weather;
      return [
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
      ];
    },
    Weather: () =>
      (Object.keys(SKIES) as SkyKind[]).map((sky) =>
        pressed(
          button(SKY_NAMES[sky], () => {
            turnTo(host.weather, sky);
            // At once, also while the flight rests.
            settle(host.weather);
            show("Weather", true);
          }),
          host.weather.sky === sky,
        ),
      ),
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
        seat(),
        check("Tilt the phone to steer", s.tilt, (v) => save("tilt", v)),
        check("Invert up and down", s.invertY, (v) => save("invertY", v)),
        slider("Sensitivity", s.sensitivity, 0.2, 3, 0.1, percent, (v) => save("sensitivity", v)),
        check("Reduced motion", s.reducedMotion, (v) => save("reducedMotion", v)),
        slider("Text size", s.textScale, 0.85, 1.6, 0.05, percent, (v) => save("textScale", v)),
        volume("Volume", "master"),
        volume("Engine", "engine"),
        volume("Wind and city", "world"),
        volume("Music volume", "music"),
        check("Music", s.music, (v) => save("music", v)),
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
    open(): void {
      box.hidden = false;
      map.textContent = touch.active ? "Map" : "Map (M)";
      show(tab);
      // By touch no ring around a tab.
      (touch.active ? box : tabButtons[SHOWN.indexOf(tab)]!).focus();
      if (touch.active) tabButtons[SHOWN.indexOf(tab)]!.scrollIntoView({ block: "nearest" });
    },
    close(): void {
      box.hidden = true;
    },
    get isOpen(): boolean {
      return !box.hidden;
    },
  };
}
