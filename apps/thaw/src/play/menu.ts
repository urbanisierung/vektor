/** The beginning, a break, and what became of the hour. */
import { isPhone, learned } from "@vektor/shell";
import { BIRDS, GUESTS, hallOf, type PlanId } from "../core/halls";
import { type Ending, ENDINGS, count, type Journey } from "../core/journey";
import { beginnings, type Kept, known, LIGHTS, lightsOf, type Outcome, today } from "../core/keep";
import { MEDALS, medalOf, medals, TRIALS } from "../core/trial";
import { el } from "./dom";
import { clockText } from "./hud";
import { GAME } from "./learn";

export type Mode = "hour" | "calm" | "trial" | "climb" | "lesson";
export interface Menu {
  readonly open: boolean;
  home(): void;
  /** `journey`: of which one may go back to an earlier hall. */
  pause(mode: Mode, journey: Journey | null): void;
  ending(ending: Ending, outcome: Outcome | null, falls: number): void;
  timed(mode: "trial" | "climb", hall: PlanId | null, steps: number, before: number): void;
  close(): void;
}
interface Acts {
  goOn(): void;
  setOut(minute: number): void;
  calm(hall: PlanId, minute: number): void;
  trial(hall: PlanId): void;
  climb(): void;
  learn(): void;
  keys(): void;
  resume(): void;
  /** Back to the last fire, for whoever has got into a corner. */
  fire(): void;
  back(at: number): void;
  leave(): void;
  again(): void;
  changed(): void;
  pressed(): void;
}
const row = (...nodes: (Node | null | false)[]): HTMLElement => el("div", { cls: "row" }, ...nodes);
const seconds = (steps: number): string => clockText(steps / 60);
/** What a hall is called, by minute. */
export const light = (minute: number): string => (minute < 20 ? "Night" : minute < 40 ? "Rose" : "Gold"); // prettier-ignore
const TITLES: Readonly<Record<string, readonly [string, string]>> = {
  two: ["Two sets of footprints", "Sunniva and Eskil walk home through the wood. Behind them it has begun to rain, only under the roof."], // prettier-ignore
  "two+": [
    "Three sets of footprints",
    "Two go home. A third goes north, a tall one without a crown.",
  ],
  sleigh: [
    "The full sleighs",
    "Who was a statue at midnight now asks for a blanket and something hot.",
  ],
  "sleigh+": [
    "The reins",
    "The guests are in the sleighs. He who froze them drives the first one.",
  ],
  feast: [
    "One long table",
    "Nobody was left in the ice. They break the last of the palace into their glasses.",
  ],
  "feast+": ["The last guest", "All are at the table. At its end one more plate stands in the shade, and somebody sits down to it."], // prettier-ignore
  flood: ["The river has it", "The hour is over, and the palace is a river. The ice around Eskil went with it, and somewhere downstream it will thaw."], // prettier-ignore
};

export function createMenu(root: HTMLElement, kept: Kept, acts: Acts): Menu {
  const plate = el("div", { cls: "plate" });
  const all = el("div", { cls: "menu", hidden: true }, plate);
  root.append(all);
  let from = (): void => menu.home();
  let minute = 20;
  const button = (text: string, run: () => void, cls = ""): HTMLButtonElement =>
    el("button", { type: "button", cls: `btn ${cls}`.trim(), onclick() {
      acts.pressed();
      run();
    } }, text); // prettier-ignore
  const show = (kind: string, ...nodes: (Node | false | null | undefined)[]): void => {
    plate.replaceChildren(...nodes.filter((n): n is Node => Boolean(n)));
    all.className = `menu ${kind}`;
    all.hidden = false;
    plate.scrollTop = 0;
    if (!isPhone()) plate.querySelector<HTMLElement>(".play")?.focus({ preventScroll: true });
  };
  const slider = (name: "sound" | "music", text: string): HTMLElement =>
    el("label", { cls: "slider" }, text, el("input", { type: "range", min: "0", max: "1", step: "0.05", value: String(kept[name]), oninput(e) {
      kept[name] = Number((e.target as HTMLInputElement).value);
      acts.changed();
    } })); // prettier-ignore
  const tick = (name: "gentle" | "shake", text: string, says: string): HTMLElement =>
    el("label", { cls: "tick" }, el("input", { type: "checkbox", checked: kept[name], onchange(e) {
      kept[name] = (e.target as HTMLInputElement).checked;
      acts.changed();
    } }), el("span", {}, el("b", {}, text), says)); // prettier-ignore
  const settings = (): void => {
    const open = lightsOf(kept);
    show(
      "",
      el("h2", {}, "Settings"),
      slider("sound", "Sound"),
      slider("music", "Music"),
      tick("gentle", "A gentler palace", " Guards strike more slowly, and a fall costs nothing."),
      tick("shake", "The picture shakes", " when something heavy falls."),
      el("h3", {}, "The light in the lantern"),
      el("div", { cls: "lights" }, ...LIGHTS.map((l, i) => {
        const b = el("button", { type: "button", cls: `light ${kept.light === i ? "on" : ""}`, disabled: i >= open, aria: { pressed: String(kept.light === i) }, onclick() {
          acts.pressed();
          kept.light = i;
          acts.changed();
          settings();
        } }, el("i"), l.name, i >= open ? el("small", {}, `${l.needs} birds`) : null);
        b.style.setProperty("--own", `rgb(${l.colour.map((c) => Math.round(Math.min(255, 90 + c * 110))).join(" ")})`);
        return b;
      })), // prettier-ignore
      row(button("Back", () => from(), "play")),
    );
  };
  const records = (): void => {
    const days = Object.entries(kept.climbs).toSorted().toReversed().slice(0, 6);
    show(
      "wide",
      el("h2", {}, "What there was"),
      el("p", {}, kept.runs ? `${kept.runs} ${kept.runs === 1 ? "hour" : "hours"} in the palace. ${kept.quickest ? `The quickest way to the heart took ${kept.quickest.toFixed(1)} minutes.` : ""}` : "The palace is still waiting."), // prettier-ignore
      el("p", {}, `${count(kept.birds)} of ${BIRDS} glass birds. ${count(kept.guests)} of ${GUESTS} guests have been thawed at one time or another.`), // prettier-ignore
      el("h3", {}, "Ways in which it ended"),
      el("ul", { cls: "goals" }, ...ENDINGS.map((e) => el("li", { cls: kept.endings.includes(e) ? "done" : "" }, kept.endings.includes(e) ? TITLES[e]![0] : "Not seen yet"))), // prettier-ignore
      days.length > 0 && el("h3", {}, "The climb of the day"),
      days.length > 0 && el("table", {}, ...days.map(([d, t]) => el("tr", {}, el("th", {}, d), el("td", {}, seconds(t))))), // prettier-ignore
      row(button("Back", () => from(), "play")),
    );
  };
  const more = (): HTMLElement =>
    row(button("Keys", acts.keys, "quiet"), button("Settings", settings, "quiet"), button("Records", records, "quiet")); // prettier-ignore
  const begin = (): void => {
    from = begin;
    const list = beginnings(kept);
    show(
      "",
      el("h2", {}, "Set out"),
      el(
        "p",
        {},
        "The hour runs while you play and stands still in a break. It is saved as you go.",
      ),
      kept.run && el("p", { cls: "says" }, `The hour that you are in, ${hallOf(kept.run.hall).name} at minute ${Math.floor(kept.run.run.time / 60)}, ends with this.`), // prettier-ignore
      ...list.map((m, i) => button(m === 0 ? "At midnight, minute 0" : `Late: at minute ${m}, ${light(m) === "Night" ? "before the dawn" : "in the rose light"}`, () => acts.setOut(m), i ? "" : "play")), // prettier-ignore
      list.length === 1 && el("p", { cls: "says" }, "Once you have been through, you may also come late, when other ways are open."), // prettier-ignore
      row(button("Back", menu.home, "quiet")),
    );
  };
  const halls = (run: (id: PlanId) => void, says: (id: PlanId) => string): HTMLElement =>
    el("div", { cls: "halls" }, ...known(kept).map((id) => el("button", { type: "button", cls: "hall", onclick() {
      acts.pressed();
      run(id);
    } }, el("b", {}, hallOf(id).name), el("span", {}, says(id))))); // prettier-ignore
  const calm = (): void => {
    from = calm;
    const text = el("b", {}, "");
    const say = (): void =>
      void (text.textContent = `Minute ${minute}, ${light(minute).toLowerCase()}`);
    say();
    show(
      "wide",
      el("h2", {}, "The unhurried hour"),
      el("p", {}, "The clock stands where you set it. Look at a hall as it is at any minute, and go on from there."), // prettier-ignore
      el("label", { cls: "slider" }, text, el("input", { type: "range", min: "0", max: "59", step: "1", value: String(minute), aria: { label: "Minute" }, oninput(e) {
        minute = Number((e.target as HTMLInputElement).value);
        say();
      } })), // prettier-ignore
      halls(
        (id) => acts.calm(id, minute),
        () => "",
      ),
      kept.runs === 0 &&
        el("p", { cls: "says" }, "Halls that you come to on your way are added here."),
      row(button("Back", menu.home, "quiet")),
    );
  };
  const trials = (): void => {
    from = trials;
    show(
      "wide",
      el("h2", {}, "Against the clock"),
      el("p", {}, "One hall, always at the same minute, from its door to the next."),
      halls(acts.trial, (id) => {
        const best = kept.trials[id];
        const [a, b, c] = medals(id);
        const at = best ? medalOf(id, best) : 3;
        return best ? `${seconds(best)}${at < 3 ? `, ${MEDALS[at]}` : ""}${at > 0 ? `. ${MEDALS[at - 1]} is ${seconds([a, b, c][at - 1]!)}` : ""}` : `Minute ${TRIALS[id as "gate"][0]}. Gold is ${seconds(a)}`; // prettier-ignore
      }),
      row(button("Back", menu.home, "quiet")),
    );
  };
  const menu: Menu = {
    get open() {
      return !all.hidden;
    },
    close() {
      all.hidden = true;
    },
    home() {
      from = menu.home;
      const first = !learned(GAME) && !kept.run && kept.runs === 0;
      const run = kept.run;
      const best = kept.climbs[today()];
      show(
        "home",
        el("h1", {}, "Thaw"),
        el("p", { cls: "lead" }, "A palace of ice, built for one night. Your brother is in its heart, and the sun is coming up."),
        run && button(`Go on: ${hallOf(run.hall).name}, minute ${Math.floor(run.run.time / 60)}`, acts.goOn, "play"),
        first && button("Learn to play", acts.learn, "play"),
        button("Set out", run || kept.runs > 0 ? begin : () => acts.setOut(0), run || first ? "" : "play"),
        el("div", { cls: "modes" },
          button("The unhurried hour", calm),
          button("Against the clock", trials),
          button(best ? `Climb of the day: ${seconds(best)}` : "Climb of the day", acts.climb),
          !first && button("Learn to play", acts.learn),
        ),
        more(),
      ); // prettier-ignore
    },
    pause(mode, journey) {
      from = () => menu.pause(mode, journey);
      const list = journey && journey.arrivals.length > 1 ? journey.arrivals : [];
      show(
        "",
        el("h2", {}, mode === "hour" ? "The hour stands still" : "A break"),
        button("Go on", acts.resume, "play"),
        row(button("Back to the last fire", acts.fire), mode === "trial" || mode === "climb" ? button("From the start", acts.again) : null), // prettier-ignore
        list.length > 0 &&
          el("details", {}, el("summary", {}, "Back to an earlier hall"), el("p", { cls: "says" }, "With the minute and the ember that you had there. What came after has not been."), el("div", { cls: "halls" }, ...list.map((a, i) => el("button", { type: "button", cls: "hall", onclick() {
            acts.pressed();
            acts.back(i);
          } }, el("b", {}, hallOf(a.hall).name), el("span", {}, `Minute ${Math.floor(a.run.time / 60)}`))))), // prettier-ignore
        row(button("Learn to play", acts.learn, "quiet"), button("Keys", acts.keys, "quiet"), button("Settings", settings, "quiet")), // prettier-ignore
        row(button(mode === "hour" ? "Save and leave" : "Leave", acts.leave, "quiet")),
      );
    },
    ending(ending, outcome, falls) {
      from = menu.home;
      const [title, says] = TITLES[ending.id + (ending.spared ? "+" : "")]!;
      show(
        "",
        el("h2", {}, title),
        el("p", {}, says),
        el("table", {}, ...([
          ["Minute", ending.id === "flood" ? "60" : `${ending.minute.toFixed(1)}, ${light(ending.minute).toLowerCase()}`],
          ["Guests thawed", `${ending.guests} of ${GUESTS}`],
          ["Falls", String(falls)],
        ] as const).map(([a, b]) => el("tr", {}, el("th", {}, a), el("td", {}, b)))), // prettier-ignore
        outcome?.fresh && el("p", { cls: "opened" }, `A way to end that you had not seen. ${kept.endings.length} of ${ENDINGS.length}.`), // prettier-ignore
        outcome?.quicker && el("p", { cls: "opened" }, "Your quickest way to the heart."),
        outcome?.first && el("p", { cls: "opened" }, "From now on you may also set out late, and every hall is open to the unhurried hour and the clock."), // prettier-ignore
        row(button("To the door", menu.home, "play"), button("Set out again", begin)),
      );
    },
    timed(mode, hall, steps, before) {
      from = menu.home;
      const better = !before || steps < before;
      const at = hall ? medalOf(hall, steps) : 3;
      show(
        "",
        el("h2", {}, hall ? hallOf(hall).name : "The top of the tower"),
        el("p", { cls: "total" }, seconds(steps)),
        el("p", {}, before ? (better ? `Better than your ${seconds(before)}.` : `Your best is ${seconds(before)}.`) : "Your first time."), // prettier-ignore
        hall && at < 3 && el("p", { cls: "opened" }, `${MEDALS[at]}${at > 0 ? `. ${MEDALS[at - 1]} is ${seconds(medals(hall)[at - 1]!)}` : ""}`), // prettier-ignore
        mode === "climb" && el("p", { cls: "says" }, "Tomorrow the tower has other floors."),
        row(button("Once more", acts.again, "play"), mode === "trial" ? button("Other halls", trials) : null, button("To the door", menu.home, "quiet")), // prettier-ignore
      );
    },
  };
  return menu;
}
