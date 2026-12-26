/** Which screen is on and what every press does. Draws nothing itself: see `menu.ts`. */
import { type Desk, Help } from "@vektor/formula-wasm";
import type { Session } from "@vektor/shell";
import { DRIVERS, TEAMS, TROPHY, teamOf } from "../names";
import { clock } from "./clock";
import { LESSON } from "./learn";
import { createMenu, type Item, type MenuView, type Screen, type Table } from "./menu";
import { addResult, isOver, newChampionship, ROUNDS, standings } from "./season";
import { HELMETS, medalFor, MEDALS, type Store, TEXT_SIZES } from "./store";
import type { Finisher, Mode, Nav, Settings } from "./types";

export interface FlowDeps {
  desk: Desk;
  session: Pick<Session, "paused">;
  store: Store;
  /** #hud. */
  root?: HTMLElement;
  /** Instead of the menu drawn into `root`. */
  view?: MenuView;
  /** The settings hold from now on: at once on creation, and after each change. */
  changed(settings: Settings): void;
}

export interface Flow {
  /** A menu is on the screen: it takes the presses, and the car gets none. */
  readonly open: boolean;
  readonly settings: Settings;
  nav(n: Nav): void;
  pause(): void;
  finished(order: Finisher[], own: number, lapBest: number): void;
  /** A clean lap of the player. */
  lap(time: number): void;
  update(dt: number): void;
}

const LAPS = [3, 5, 10, 20];
const SKILLS = ["Rookie", "Amateur", "Racer", "Pro", "Elite"];
/** On the grid from 0, and how many others. */
const GRID = 9;
const RIVALS = 19;
const TRACK = ROUNDS[0];

const HELPS: readonly (readonly [number, string, string])[] = [
  [Help.traction, "Traction", "Stops the rear wheels spinning out of bends."],
  [Help.brakes, "Anti-lock", "Keeps the wheels turning under hard braking."],
  [Help.balance, "Stability", "Catches the car when the tail steps out."],
  [Help.gears, "Gears", "Shifts up and down for you."],
  [Help.wings, "Wings", "Opens and closes the wings for you."],
  [Help.battery, "Battery", "Spends the battery where it is worth most."],
  [Help.slowing, "Braking", "Brakes for the bends by itself."],
  [Help.steering, "Steering", "Follows the ideal line; your hands add to it."],
];

const CREDITS = [
  "Road centre line and widths: racetrack-database, TU Munich, LGPL-3.0, made from OpenStreetMap. © OpenStreetMap contributors, ODbL.",
  "Where the circuit lies on the map: circuit data by bacinger, MIT licence.",
  "Heights: Terrain Tiles on AWS Open Data; in Austria from data.gv.at (CC BY).",
  "All teams, drivers, sponsors and trophies are invented. Kerbs, run-off and barriers are our own, not measured.",
];

const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));
const wrap = (v: number, n: number): number => ((v % n) + n) % n;
const onOff = (on: boolean): string => (on ? "On" : "Off");
const button = (label: string, ok: () => void, primary = false): Item => ({ label, ok, primary });

export function createFlow(deps: FlowDeps): Flow {
  const { desk, session, store, changed } = deps;
  const settings = store.settings;
  const view = deps.view ?? createMenu(deps.root!, () => settings.text);

  let screen: (() => Screen) | null = null;
  let focus = 0;
  /** What is being driven. The page starts on the grid of a race: see game.ts. */
  let run = { mode: "race" as Mode, laps: 3, level: 0.6 };
  let flagged = false;
  /** Step of the lesson, or -1. */
  let lesson = -1;
  let toast = 0;
  const quick = { laps: 0, level: 2 };

  const apply = (): void => {
    desk.help(settings.help);
    changed(settings);
  };

  const press = (index: number, n: Nav): void => {
    if (!screen) return;
    focus = index;
    act(n);
  };
  const draw = (): void => {
    if (screen) view.show(screen(), focus, press);
  };
  const open = (next: () => Screen): void => {
    screen = next;
    focus = 0;
    view.lesson(null);
    draw();
  };
  const step = (): void => {
    const at = LESSON[lesson];
    view.lesson(at ? { ...at, at: lesson, of: LESSON.length, next: advance } : null);
  };
  const advance = (): void => {
    lesson = lesson + 1 < LESSON.length ? lesson + 1 : -1;
    step();
  };
  const drive = (): void => {
    screen = null;
    view.hide();
    session.paused = false;
    step();
  };
  const start = (mode: Mode, laps = 0, level = 0): void => {
    run = { mode, laps, level };
    flagged = false;
    desk.help(settings.help);
    if (mode === "trial") desk.trial();
    else desk.race(laps, GRID, RIVALS, level);
    drive();
  };

  const back = (to: () => Screen): Item => button("Back", () => open(to));
  const pick = (
    label: string,
    value: string,
    by: (n: number) => void,
    more: Partial<Item> = {},
  ): Item => ({
    label,
    value,
    step: (n) => {
      by(n);
      draw();
    },
    ...more,
  });
  const set = <K extends keyof Settings>(key: K, value: Settings[K]): void => {
    settings[key] = value;
    store.save();
    apply();
  };

  const main = (): Screen => ({
    id: "main",
    title: "Purple Sector",
    kicker: `${TRACK.name} circuit`,
    items: [
      button("Quick race", () => open(quickRace), true),
      button("Championship", () => open(championship)),
      button("Time trial", () => open(trial)),
      button("Garage", () => open(garage)),
      button("How to drive", () => {
        lesson = 0;
        start("trial");
      }),
      button("Credits", () => open(credits)),
    ],
  });

  const skill = (at: number, to: (v: number) => void): Item =>
    pick("Opponents", SKILLS[at]!, (n) => to(clamp(at + n, 0, SKILLS.length - 1)));

  const quickRace = (): Screen => ({
    id: "quick",
    title: "Quick race",
    kicker: `${TRACK.name}, 20 cars, tenth on the grid`,
    back: () => open(main),
    items: [
      pick("Laps", String(LAPS[quick.laps]), (n) => {
        quick.laps = clamp(quick.laps + n, 0, LAPS.length - 1);
      }),
      skill(quick.level, (v) => (quick.level = v)),
      button(
        "Start",
        () => {
          lesson = -1;
          start("race", LAPS[quick.laps]!, quick.level / (SKILLS.length - 1));
        },
        true,
      ),
      back(main),
    ],
  });

  const driver = (car: number, mine: number) => {
    const team = TEAMS[teamOf(car, mine, settings.team)]!;
    const who = DRIVERS[car]!;
    return car === mine ? ["You", team.name] : [`${who.first} ${who.last}`, team.name];
  };
  const points = (): Table => {
    const champ = store.champ!;
    return {
      head: ["Pos", "Driver", "Team", "Points"],
      rows: standings(champ).map(({ car, points: total }, i) => ({
        cells: [String(i + 1), ...driver(car, champ.own), String(total)],
        own: car === champ.own,
      })),
    };
  };

  /** Level chosen for a championship not yet begun. */
  let champSkill = 2;
  const championship = (): Screen => {
    const champ = store.champ;
    const done = champ?.results.length ?? 0;
    const over = champ !== null && isOver(champ);
    const round = ROUNDS[Math.min(done, ROUNDS.length - 1)]!;
    const fresh = button("New championship", () => {
      store.champ = null;
      focus = 0;
      draw();
    });
    const go = button(
      "Start round",
      () => {
        const next =
          store.champ ?? (store.champ = newChampionship(champSkill / (SKILLS.length - 1)));
        lesson = -1;
        start("championship", round.laps, next.level);
      },
      true,
    );
    const items = over ? [fresh] : [go];
    if (!champ) items.push(skill(champSkill, (v) => (champSkill = v)));
    else if (!over) items.push(fresh);
    items.push(back(main));
    return {
      id: "championship",
      title: "Championship",
      kicker: over
        ? "Season complete"
        : `Round ${done + 1} of ${ROUNDS.length}: ${round.name}, ${round.laps} laps`,
      lines: [`${TROPHY.name}. ${TROPHY.story}`],
      table: champ && done > 0 ? points() : undefined,
      back: () => open(main),
      items,
    };
  };

  const toMain = (): void => open(main);
  const table = (): Screen => {
    const champ = store.champ!;
    const first = standings(champ)[0]!.car;
    return {
      id: "standings",
      title: isOver(champ) ? TROPHY.name : "Standings",
      kicker: isOver(champ)
        ? first === champ.own
          ? "You are the champion"
          : `Champion: ${driver(first, champ.own)[0]}`
        : `After round ${champ.results.length} of ${ROUNDS.length}`,
      lines: isOver(champ) ? [TROPHY.story] : undefined,
      trophy: isOver(champ),
      table: points(),
      back: toMain,
      items: [button("Continue", toMain, true)],
    };
  };

  const trial = (): Screen => {
    const best = store.best(TRACK.track);
    const medal = medalFor(best);
    return {
      id: "trial",
      title: "Time trial",
      kicker: `${TRACK.name}, alone against the clock`,
      lines: [
        `Best lap ${clock(best)}${medal ? `, ${medal} medal` : ""}`,
        `Gold ${clock(MEDALS.gold)}   Silver ${clock(MEDALS.silver)}   Bronze ${clock(MEDALS.bronze)}`,
      ],
      back: () => open(main),
      items: [
        button(
          "Start",
          () => {
            lesson = -1;
            start("trial");
          },
          true,
        ),
        back(main),
      ],
    };
  };

  const garage = (): Screen => {
    const s = settings;
    const team = TEAMS[s.team]!;
    const toggle = (label: string, key: "calm" | "colourBlind", hint: string): Item =>
      pick(label, onOff(s[key]), () => set(key, !s[key]), { hint });
    return {
      id: "garage",
      title: "Garage",
      back: () => open(main),
      items: [
        pick("Team", team.name, (n) => set("team", wrap(s.team + n, TEAMS.length)), {
          hint: team.story,
        }),
        pick("Car number", String(s.number), (n) => set("number", 2 + wrap(s.number - 2 + n, 98))),
        pick(
          "Helmet",
          `${s.helmet + 1} of ${HELMETS.length}`,
          (n) => set("helmet", wrap(s.helmet + n, HELMETS.length)),
          { swatch: HELMETS[s.helmet] },
        ),
        ...HELPS.map(([bit, label, hint], i) =>
          pick(label, onOff((s.help & bit) !== 0), () => set("help", s.help ^ bit), {
            hint,
            group: i === 0 ? "Driving help" : undefined,
          }),
        ),
        pick(
          "Camera",
          s.camera === "chase" ? "Chase" : "Helmet",
          () => set("camera", s.camera === "chase" ? "cockpit" : "chase"),
          { group: "Picture and sound" },
        ),
        toggle("Calm picture", "calm", "Less shake and movement."),
        pick("Display", s.reduced ? "Reduced" : "Full", () => set("reduced", !s.reduced), {
          hint: "Reduced shows only speed, gear, place and lap time.",
        }),
        toggle("Colour-blind colours", "colourBlind", "Colours that differ without red and green."),
        pick(
          "Text size",
          ["Small", "Normal", "Large"][TEXT_SIZES.findIndex((v) => v === s.text)]!,
          (n) => {
            const at = TEXT_SIZES.findIndex((v) => v === s.text);
            set("text", TEXT_SIZES[clamp(at + n, 0, TEXT_SIZES.length - 1)]!);
          },
        ),
        pick("Volume", `${Math.round(s.volume * 10)} of 10`, (n) =>
          set("volume", clamp(Math.round(s.volume * 10) + n, 0, 10) / 10),
        ),
        back(main),
      ],
    };
  };

  const credits = (): Screen => ({
    id: "credits",
    title: "Credits",
    back: () => open(main),
    // Each is a stop for the keys, so that all can be read on a small screen.
    items: [...CREDITS.map((label) => ({ label, text: true })), back(main)],
  });

  const paused = (): Screen => ({
    id: "pause",
    title: "Paused",
    kicker: run.mode === "trial" ? "Time trial" : `${TRACK.name}, ${run.laps} laps`,
    back: drive,
    items: [
      button("Resume", drive, true),
      button("Restart", () => start(run.mode, run.laps, run.level)),
      button("Quit", () => {
        lesson = -1;
        open(main);
      }),
    ],
  });

  const leave = (): void => {
    session.paused = true;
    open(run.mode === "championship" ? table : main);
  };
  const result = (order: Finisher[], own: number, lapBest: number) => (): Screen => {
    const place = order.findIndex((f) => f.car === own);
    const leader = order[0]?.time ?? 0;
    return {
      id: "result",
      title: place === 0 ? "You win" : `Finished P${place + 1}`,
      kicker: "Classification",
      lines: lapBest > 0 ? [`Your best lap ${clock(lapBest)}`] : undefined,
      table: {
        head: ["Pos", "Driver", "Team", "Gap"],
        rows: order.map(({ car, time }, i) => ({
          cells: [
            String(i + 1),
            ...driver(car, own),
            !(time > 0) ? "on track" : i === 0 ? clock(time) : `+${(time - leader).toFixed(3)}`,
          ],
          own: car === own,
        })),
      },
      back: leave,
      items: [button("Continue", leave, true)],
    };
  };

  const act = (n: Nav): void => {
    const now = screen!();
    const item = now.items[focus];
    if (n === "back") now.back?.();
    else if (n === "ok") {
      if (item?.ok) item.ok();
      else item?.step?.(1);
    } else if (n === "left" || n === "right") item?.step?.(n === "left" ? -1 : 1);
    else {
      const by = n === "up" ? -1 : 1;
      const to = clamp(focus + by, 0, now.items.length - 1);
      // At either end the page itself moves on: a long table above the only button.
      if (to === focus) view.scroll(by);
      else {
        focus = to;
        draw();
      }
    }
  };

  apply();

  return {
    get open() {
      return screen !== null;
    },
    settings,
    nav(n) {
      if (screen) act(n);
      else if (lesson >= 0 && n === "ok") advance();
      else if (lesson >= 0 && n === "back") {
        lesson = -1;
        step();
      }
    },
    pause() {
      if (screen) return;
      session.paused = true;
      open(paused);
    },
    finished(order, own, lapBest) {
      if (flagged || run.mode === "trial") return;
      flagged = true;
      if (run.mode === "championship" && store.champ) {
        const cars = order.map((f) => f.car);
        store.champ = addResult({ ...store.champ, own }, cars);
      }
      lesson = -1;
      // The cars roll on behind the result.
      session.paused = false;
      open(result(order, own, lapBest));
    },
    lap(time) {
      if (run.mode !== "trial") return;
      const { best, medal } = store.record(TRACK.track, time);
      if (!best) return;
      view.toast(medal ? `${medal} medal, ${clock(time)}` : `New best lap ${clock(time)}`);
      toast = 4;
    },
    update(dt) {
      if (toast > 0 && (toast -= dt) <= 0) view.toast(null);
    },
  };
}
