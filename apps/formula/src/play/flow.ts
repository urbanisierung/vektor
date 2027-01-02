/** Which screen is on and what every press does. Draws nothing itself: see `menu.ts`. */
import {
  Compound,
  type Desk,
  Help,
  Phase,
  Pit,
  Plan,
  QUALIFIED,
  USUAL_HELP,
} from "@vektor/formula-wasm";
import { learned, type Session } from "@vektor/shell";
import { CIRCUITS, type Circuit } from "../circuits";
import { DRIVERS, TEAMS, TROPHY, teamOf } from "../names";
import type { Theme } from "../sound";
import type { Show } from "../part";
import { clock } from "./clock";
import { prefs, savePrefs } from "../feel/prefs";
import type { Teacher } from "../feel/teach";
import { createMenu, type Item, type MenuView, type Screen, type Table } from "./menu";
import { addResult, isOver, newChampionship, ROUNDS, standings } from "./season";
import {
  BRAKE_STEP,
  fit,
  frontShare,
  MIDDLE,
  READY,
  readyOf,
  ROWS,
  type Setup,
  turned,
} from "./setup";
import { CAMERA_NAMES, HELMETS, medalFor, type Store, TEXT_SIZES } from "./store";
import { type Compared, EVERY, most } from "./trace";
import { drawTrace, readAt } from "./trace-view";
import type { Finisher, Mode, Nav, Settings } from "./types";

const TEACH = "Show it your wheel";

export interface FlowDeps {
  desk: Desk;
  /** Which of `CIRCUITS` this page is about. */
  track?: number;
  /** Leaves for the page of another circuit, where `run` begins by itself. */
  travel?(run: Run): void;
  /** Came from there. */
  arrive?: Run | null;
  session: Pick<Session, "paused">;
  store: Store;
  /** #hud. */
  root?: HTMLElement;
  /** Instead of the menu drawn into `root`. */
  view?: MenuView;
  /** The settings hold from now on: at once on creation, and after each change. */
  changed(settings: Settings): void;
  /** `pitOf` the player's car now. */
  pit?(): number;
  /** Television: a race behind the main menu, the flight along the grid, replays. */
  show?: Pick<Show, "watch" | "flight" | "replay" | "taped"> | null;
  /** The lesson begins, or it is over. */
  lesson?(on: boolean): void;
  /** The page of keys. */
  keys?(): void;
  /** The last whole lap against the best before it, and where the bends are, in metres. */
  trace?(): Compared | null;
  bends?: readonly number[];
  /** For a steering wheel whose axes lie elsewhere. */
  wheel?: Pick<Teacher, "here" | "teach" | "cancel">;
  /** What plays under the screen that is on, "off" on the road. */
  music?(theme: Theme): void;
}

export interface Flow {
  /** A menu is on the screen: it takes the presses, and the car gets none. */
  readonly open: boolean;
  readonly settings: Settings;
  nav(n: Nav): void;
  pause(): void;
  /** The main menu, from the race that nobody drives. */
  home(): void;
  finished(order: Finisher[], own: number, lapBest: number): void;
  /** A clean lap of the player. */
  lap(time: number): void;
  /** The one press on the road: box this lap for the tyre last chosen, or cancel the stop. */
  box(): void;
  /** "Learn to play": from the road, or from a menu. */
  learn(): void;
  /** Out of the lesson into a quick race. */
  play(): void;
  /** What the steps of the lesson are driven in. */
  readonly drill: {
    alone(): void;
    among(): void;
    without(bits: number): void;
  };
  /** A whole lap is over: where time went, if it was no better. */
  behind(it: Compared): void;
  /** One step of the brakes to the front (1) or to the rear (-1), on the road. */
  brakes(by: number): void;
  /** A line over the road for a few seconds. */
  say(text: string, seconds?: number): void;
  /** Whether that press does something now. */
  readonly canBox: boolean;
  update(dt: number): void;
}

const LAPS = [3, 5, 10, 20];
const WEEKEND_LAPS = [5, 10, 20];
const WEATHERS = ["Dry", "Shower", "Rain", "Drying"] as const satisfies readonly string[];
const TYRES = ["Soft", "Medium", "Hard", "Inter", "Rain"] as const;
const FUEL = ["Less", "Little less", "Just enough", "Little more", "More"] as const;
const SKILLS = ["Rookie", "Amateur", "Racer", "Pro", "Elite"];
/** On the grid from 0, and how many others. */
const GRID = 9;
const RIVALS = 19;

/** What is being driven. */
export interface Run {
  /** Which of `CIRCUITS`. */
  track: number;
  mode: Mode;
  laps: number;
  level: number;
  weather: number;
  tyre: number;
  /** -1..1 as in `Desk`; counts only with `strict`. The rest of the car is in the store, by circuit. */
  fuel: number;
  /** The lesson's car: as it came, and kind. */
  plain?: boolean;
  /** A weekend begins with `qualify` on, for one lap; then its race. */
  qualify: boolean;
  /** On the grid from 0, or as qualified. */
  place: number;
}

const HELPS: readonly (readonly [number, string, string])[] = [
  [Help.traction, "Traction", "Stops the rear wheels spinning out of bends."],
  [Help.brakes, "Anti-lock", "Keeps the wheels turning under hard braking."],
  [Help.balance, "Stability", "Catches the car when the tail steps out."],
  [Help.gears, "Gears", "Shifts up and down for you."],
  [Help.wings, "Wings", "Opens and closes the wings for you."],
  [Help.battery, "Battery", "Spends the battery where it is worth most."],
  [Help.slowing, "Braking", "Brakes for the bends by itself."],
  [Help.steering, "Steering", "Follows the ideal line; your hands add to it."],
  [Help.rack, "Steering limit", "Turns the front wheels no further than their tyres can use."],
];
/** One press for all of the above; `strict` with the last. */
const ALL_HELP = HELPS.reduce((all, [bit]) => all | bit, 0);
const KINDS: readonly (readonly [string, number, boolean])[] = [
  ["All help", ALL_HELP, false],
  ["Usual help", USUAL_HELP, false],
  ["Simulation", 0, true],
];

const CREDITS = [
  "Road centre lines and widths: racetrack-database, TU Munich, LGPL-3.0, made from OpenStreetMap. © OpenStreetMap contributors, ODbL.",
  "Where the circuits lie on the map: circuit data by bacinger, MIT licence.",
  "Heights: Terrain Tiles on AWS Open Data; in Austria from data.gv.at (CC BY).",
  "Heights of Lombardy, Ise Bay, Ardennes, Paulista, Saint Lawrence, North Sea, Gulf, Hill Country, Riviera, Mojave, Anahuac, Port Phillip and Klang Valley: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.",
  "Woods, fields, houses, roads and water around them: © OpenStreetMap contributors, Overture Maps Foundation, ODbL.",
  "All teams, drivers, sponsors and trophies are invented. Kerbs, run-off and barriers are our own, not measured.",
];

const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));
const wrap = (v: number, n: number): number => ((v % n) + n) % n;
const gapTo = (time: number, leader: number, first: boolean): string =>
  first ? clock(time) : `+${(time - leader).toFixed(3)}`;
const onOff = (on: boolean): string => (on ? "On" : "Off");
const button = (label: string, ok: () => void, primary = false): Item => ({ label, ok, primary });

/**
 * For the sim's phase of each frame: at the player's flag `settle`, and `read` the classification
 * in the frame after, when the sim has written it.
 */
export function createFinish(settle: () => void, read: () => void): (phase: number) => void {
  let was = -1;
  let due = false;
  return (phase) => {
    if (due && phase === Phase.finished) read();
    due = false;
    if (phase === was) return;
    was = phase;
    if (phase === Phase.finished) {
      settle();
      due = true;
    }
  };
}

export function createFlow(deps: FlowDeps): Flow {
  const { desk, session, store, changed, show } = deps;
  const settings = store.settings;
  const view = deps.view ?? createMenu(deps.root!, () => settings.text);

  let screen: (() => Screen) | null = null;
  let focus = 0;
  const here = deps.track ?? 0;
  /** The page starts on the grid of a race: see game.ts. */
  let run: Run = {
    track: here,
    mode: "race",
    laps: 3,
    level: 0.25,
    weather: Plan.dry,
    tyre: Compound.medium,
    fuel: 0,
    qualify: false,
    place: GRID,
  };
  let flagged = false;
  let lesson = false;
  let toast = 0;
  const quick = { laps: 0, level: 1 };
  /** What the next session is run in; `tyre` null: as the weather asks. */
  const chosen = { weather: 0, tyre: null as number | null, fuel: 0 };
  /** Which circuit the menu is about. */
  let track = here;
  const circuit = (): Circuit => CIRCUITS[track]!;
  let weekendLaps = 0;
  /** For the next stop, as last chosen. */
  let stop: number = Compound.medium;

  /** The circuit that the setup on the screen is for, and its car. */
  const setup = (): Setup => store.setup(circuit().folder);
  const dress = (next: Run): void => {
    fit(
      desk,
      next.plain ? MIDDLE : store.setup(CIRCUITS[next.track]!.folder),
      next.tyre,
      settings.strict && !next.plain ? next.fuel : 0,
    );
  };
  const aid = (): void => {
    desk.help(settings.help);
    desk.strict(settings.strict && !run.plain ? 1 : 0);
  };
  const apply = (): void => {
    aid();
    changed(settings);
  };

  const press = (index: number, n: Nav): void => {
    if (!screen) return;
    focus = index;
    act(n);
  };
  const draw = (): void => {
    if (!screen) return;
    const now = screen();
    deps.music?.(now.id === "result" || now.id === "standings" ? "podium" : "menu");
    view.show(now, focus, press);
  };
  const open = (next: () => Screen): void => {
    screen = next;
    focus = 0;
    if (next === main) {
      endLesson();
      show?.watch(true);
    }
    draw();
  };
  const endLesson = (): void => {
    if (!lesson) return;
    lesson = false;
    run.plain = false;
    aid();
    deps.lesson?.(false);
  };
  const drive = (): void => {
    screen = null;
    view.hide();
    deps.music?.("off");
    session.paused = false;
  };
  const start = (next: Run): void => {
    if (next.track !== here && deps.travel) return deps.travel(next);
    show?.watch(false);
    run = next;
    flagged = false;
    desk.sky(run.weather);
    dress(run);
    if (run.mode === "trial") desk.trial();
    else if (run.qualify) desk.qualify(RIVALS, run.level);
    else desk.race(run.laps, run.place, RIVALS, run.level);
    aid();
    drive();
  };
  const tyre = (): number =>
    chosen.tyre ?? (chosen.weather === Plan.rain || chosen.weather === Plan.drying ? 3 : 1);
  /** A session as chosen on the screens. */
  const enter = (mode: Mode, laps: number, level: number, qualify = false, where = track): void => {
    endLesson();
    start({
      track: where,
      mode,
      laps,
      level,
      qualify,
      weather: chosen.weather,
      tyre: tyre(),
      fuel: chosen.fuel,
      place: qualify ? QUALIFIED : GRID,
    });
  };
  /** Dry, medium tyres, just enough fuel: what medals are measured in. The setup is part of the art. */
  const alone = (where = track, plain = false): void =>
    start({
      ...run,
      track: where,
      mode: "trial",
      qualify: false,
      weather: Plan.dry,
      tyre: 1,
      fuel: 0,
      plain,
    });

  /** The first step puts the car on the road. */
  const learn = (): void => {
    endLesson();
    lesson = true;
    deps.lesson?.(true);
  };
  const teach = (): Item => button("Learn to play", learn, !learned("formula"));
  const keys = (): Item[] => (deps.keys ? [button("All keys", deps.keys)] : []);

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
    kicker: `${circuit().name} circuit`,
    items: [
      button("Quick race", () => open(quickRace), true),
      teach(),
      button("Race weekend", () => open(weekend)),
      button("Championship", () => open(championship)),
      button("Time trial", () => open(trial)),
      button("Garage", () => open(garage)),
      ...keys(),
      ...(show
        ? [
            button("Watch a race", () => {
              show.watch(true);
              screen = null;
              view.hide();
              deps.music?.("off");
            }),
          ]
        : []),
      button("Credits", () => open(credits)),
    ],
  });

  /** From the pause menu and the result, which come back afterwards. */
  const again = (label: string, kind: "replay" | "photo"): Item[] =>
    show?.taped
      ? [
          button(label, () => {
            view.hide();
            deps.music?.("off");
            show.replay(kind, draw);
          }),
        ]
      : [];

  const skill = (at: number, to: (v: number) => void): Item =>
    pick("Opponents", SKILLS[at]!, (n) => to(clamp(at + n, 0, SKILLS.length - 1)));

  const weather = (): Item =>
    pick("Weather", WEATHERS[chosen.weather]!, (n) => {
      chosen.weather = wrap(chosen.weather + n, WEATHERS.length);
    });
  const where = (): Item =>
    pick("Circuit", circuit().name, (n) => {
      track = wrap(track + n, CIRCUITS.length);
    });
  const carItems = (): Item[] => [
    weather(),
    pick("Start tyre", TYRES[tyre()]!, (n) => (chosen.tyre = wrap(tyre() + n, TYRES.length))),
    ...carSetup(),
  ];

  /** The way to the setup, and back to where it was opened. */
  const carSetup = (): Item[] => {
    const from = screen;
    const ready = READY[readyOf(setup())];
    return [
      {
        ...button("Car setup", () => open(tune(from ?? main))),
        hint: ready ? ready[0] : "Your own",
      },
    ];
  };
  const keep = (next: Setup): void => {
    store.keepSetup(circuit().folder, next);
    // Brakes and differential hold at once; the sim keeps the rest for the next start.
    if (track === run.track && !run.plain) dress(run);
  };
  const tune = (from: () => Screen) => (): Screen => {
    const now = setup();
    const ready = readyOf(now);
    return {
      id: "setup",
      title: "Car setup",
      kicker: `Kept for ${circuit().name}`,
      lines:
        session.paused && from === paused
          ? ["Brakes and differential change now, the rest with the next start."]
          : undefined,
      back: () => open(from),
      items: [
        pick(
          "Ready-made",
          READY[ready]?.[0] ?? "Your own",
          (n) => keep({ ...READY[ready < 0 ? 0 : wrap(ready + n, READY.length)]![2] }),
          { hint: READY[ready]?.[1] ?? "Press for a ready one." },
        ),
        ...ROWS.map(({ key, label, hint, step, says }) =>
          pick(label, says(now[key]), (n) => keep({ ...now, [key]: turned(now[key], n, step) }), {
            hint,
          }),
        ),
        ...(settings.strict && from !== paused
          ? [
              pick(
                "Fuel",
                FUEL[Math.round(chosen.fuel * 2) + 2]!,
                (n) => (chosen.fuel = turned(chosen.fuel, n, 0.5)),
                { hint: "Less is lighter and faster, but lift before the bends or it runs dry." },
              ),
            ]
          : []),
        back(from),
      ],
    };
  };

  /** Where in the lap one looks: into the places of `Compared`. */
  let cursor = 0;
  const lapScreen = (from: () => Screen) => (): Screen => {
    const it = deps.trace!()!;
    const last = it.lap.clock.length - 1;
    cursor = clamp(cursor, 0, last);
    const jump = (way: 1 | -1, label: string): Item[] => {
      const { at, seconds } = most(it, way);
      if (Math.abs(seconds) < 0.005) return [];
      return [
        {
          ...button(label, () => {
            cursor = at;
            draw();
          }),
          hint: `${Math.abs(seconds).toFixed(2)} s ${spot(at)}`,
        },
      ];
    };
    return {
      id: "lap",
      title: "Your last lap",
      kicker: it.best
        ? `${clock(it.lap.time)}, your best before ${clock(it.best.time)}`
        : clock(it.lap.time),
      chart: {
        node: drawTrace(it, cursor, deps.bends),
        at(share) {
          const to = Math.round(share * last);
          if (to === cursor) return;
          cursor = to;
          draw();
        },
      },
      lines: readAt(it, cursor),
      back: () => open(from),
      items: [
        pick("Place in the lap", `${cursor * EVERY} m`, (n) => {
          cursor = wrap(cursor + n * 2, last + 1);
        }),
        ...jump(1, "Where you lost most"),
        ...jump(-1, "Where you won most"),
        back(from),
      ],
    };
  };
  /** The bend that a place is at, in words. */
  const spot = (at: number): string => {
    const s = at * EVERY;
    const near = (deps.bends ?? []).findLastIndex((b) => b <= s + 60);
    return near < 0 ? "after the start" : `at bend ${near + 1}`;
  };
  const lapItem = (from: () => Screen): Item[] =>
    deps.trace?.() ? [button("Your last lap", () => open(lapScreen(from)))] : [];

  /** Before qualifying: a single race weekend, or with `round` one of the championship. */
  const weekend = (): Screen => ({
    id: "weekend",
    title: "Race weekend",
    kicker: `${circuit().name}: one lap for the grid, then the race`,
    back: () => open(main),
    items: [
      where(),
      pick("Laps", String(WEEKEND_LAPS[weekendLaps]), (n) => {
        weekendLaps = clamp(weekendLaps + n, 0, WEEKEND_LAPS.length - 1);
      }),
      skill(quick.level, (v) => (quick.level = v)),
      ...carItems(),
      button(
        "Start qualifying",
        () => enter("weekend", WEEKEND_LAPS[weekendLaps]!, quick.level / (SKILLS.length - 1), true),
        true,
      ),
      back(main),
    ],
  });

  const round = () => ROUNDS[Math.min(store.champ?.results.length ?? 0, ROUNDS.length - 1)]!;
  const champRound = (): Screen => ({
    id: "round",
    title: round().name,
    kicker: `One lap for the grid, then ${round().laps} laps`,
    back: () => open(championship),
    items: [
      ...carItems(),
      button(
        "Start qualifying",
        () => {
          const next =
            store.champ ?? (store.champ = newChampionship(champSkill / (SKILLS.length - 1)));
          enter("championship", round().laps, next.level, true, ROUNDS.indexOf(round()));
        },
        true,
      ),
      back(championship),
    ],
  });

  const quickRace = (): Screen => ({
    id: "quick",
    title: "Quick race",
    kicker: `${circuit().name}, 20 cars, tenth on the grid`,
    back: () => open(main),
    items: [
      where(),
      pick("Laps", String(LAPS[quick.laps]), (n) => {
        quick.laps = clamp(quick.laps + n, 0, LAPS.length - 1);
      }),
      skill(quick.level, (v) => (quick.level = v)),
      weather(),
      ...carSetup(),
      button(
        "Start",
        () => {
          // The tyre is the weekend's business: here it follows the weather.
          chosen.tyre = null;
          enter("race", LAPS[quick.laps]!, quick.level / (SKILLS.length - 1));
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
  let champSkill = 1;
  const championship = (): Screen => {
    const champ = store.champ;
    const done = champ?.results.length ?? 0;
    const over = champ !== null && isOver(champ);
    const fresh = button("New championship", () => {
      store.champ = null;
      focus = 0;
      draw();
    });
    const go = button("Start round", () => open(champRound), true);
    const items = over ? [fresh] : [go];
    if (!champ) items.push(skill(champSkill, (v) => (champSkill = v)));
    else if (!over) items.push(fresh);
    items.push(back(main));
    return {
      id: "championship",
      title: "Championship",
      kicker: over
        ? "Season complete"
        : `Round ${done + 1} of ${ROUNDS.length}: ${round().name}, ${round().laps} laps`,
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
      items: [button("Continue", () => open(isOver(champ) ? main : championship), true)],
    };
  };

  const trial = (): Screen => {
    const { medals } = circuit();
    const best = store.best(circuit().folder);
    const medal = medalFor(medals, best);
    return {
      id: "trial",
      title: "Time trial",
      kicker: `${circuit().name}, alone against the clock`,
      lines: [
        `Best lap ${clock(best)}${medal ? `, ${medal} medal` : ""}`,
        `Gold ${clock(medals.gold)}   Silver ${clock(medals.silver)}   Bronze ${clock(medals.bronze)}`,
      ],
      back: () => open(main),
      items: [
        where(),
        ...carSetup(),
        button(
          "Start",
          () => {
            alone();
          },
          true,
        ),
        back(main),
      ],
    };
  };

  /** The wheel is moved, then the pedals: what is asked now. */
  const WHEEL = {
    steer: "Turn the wheel to the right, then let it come back.",
    throttle: "Press the throttle all the way down, then let it go.",
    brake: "Press the brake all the way down, then let it go.",
  } as const;
  let asked: keyof typeof WHEEL = "steer";
  const teachWheel = (): Screen => ({
    id: "wheel",
    title: "Your steering wheel",
    kicker: `${Object.keys(WHEEL).indexOf(asked) + 1} of 3`,
    lines: [WHEEL[asked]],
    back: leaveWheel,
    items: [button("Stop, change nothing", leaveWheel)],
  });
  const fromWheel = (): void => {
    open(garage);
    const row = screen!().items.findIndex((it) => it.label === TEACH);
    focus = Math.max(0, row);
    draw();
  };
  const leaveWheel = (): void => {
    deps.wheel?.cancel();
    fromWheel();
  };
  const wheelRows = (): Item[] => {
    const { wheel } = deps;
    if (!wheel) return [];
    const begin = (): void => {
      if (!wheel.here) return say("No wheel found. Plug it in and press one of its buttons.");
      asked = "steer";
      view.toast(null);
      open(teachWheel);
      void wheel
        .teach((role) => {
          asked = role;
          draw();
        })
        .then((known) => {
          if (!known) return;
          fromWheel();
          say("Your wheel is known now.");
        });
    };
    return [
      {
        ...button(TEACH, begin),
        value: prefs.wheel ? "Known" : "",
        hint: "Turn the wheel and press the pedals once, if the car takes them wrongly.",
      },
    ];
  };

  const garage = (): Screen => {
    const s = settings;
    const team = TEAMS[s.team]!;
    const kind = (): number =>
      KINDS.findIndex(([, help, strict]) => help === s.help && strict === s.strict);
    /** A share of feel/, stepped by tenths. */
    const share = (
      label: string,
      key: "shake" | "blur" | "sensitivity" | "rumble",
      min: number,
      max: number,
      group?: string,
    ): Item =>
      pick(
        label,
        `${Math.round(prefs[key] * 100)} %`,
        (n) => {
          prefs[key] = clamp(Math.round(prefs[key] * 10) + n, min * 10, max * 10) / 10;
          savePrefs();
        },
        { group },
      );
    const toggle = (label: string, key: "calm" | "colourBlind", hint: string): Item =>
      pick(label, onOff(s[key]), () => set(key, !s[key]), { hint });
    const toggleDetails = (): Item =>
      pick("Page of the car", onOff(s.details), () => set("details", !s.details), {
        hint: "Every tyre, brakes and fuel. On the road: T, D-pad down, or a tap on the dials.",
      });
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
        pick(
          "Kind of driving",
          KINDS[kind()]?.[0] ?? "Your own",
          (n) => {
            const [, help, strict] = KINDS[kind() < 0 ? 1 : wrap(kind() + n, KINDS.length)]!;
            s.strict = strict;
            set("help", help);
          },
          {
            group: "Driving help",
            hint:
              kind() === 2
                ? "No help, all damage, gears by hand. Made for a controller or a wheel."
                : "All of the lines below at once.",
          },
        ),
        ...HELPS.map(([bit, label, hint]) =>
          pick(label, onOff((s.help & bit) !== 0), () => set("help", s.help ^ bit), {
            hint,
          }),
        ),
        pick("Damage and fuel", s.strict ? "Real" : "Kind", () => set("strict", !s.strict), {
          hint: "Real: blows cost what they cost the others, and the tank can run dry.",
        }),
        pick(
          "Camera",
          CAMERA_NAMES.find(([id]) => id === s.camera)![1],
          (n) => {
            const at = CAMERA_NAMES.findIndex(([id]) => id === s.camera);
            set("camera", CAMERA_NAMES[wrap(at + n, CAMERA_NAMES.length)]![0]);
          },
          { group: "Picture and sound" },
        ),
        toggle("Calm picture", "calm", "Less shake and movement."),
        share("Camera shake", "shake", 0, 1),
        share("Speed blur", "blur", 0, 1),
        share("Steering sensitivity", "sensitivity", 0.5, 1.5, "Hands and feel"),
        share("Rumble", "rumble", 0, 1),
        pick(
          "Steering wheel",
          `${Math.round(prefs.turn * 100)} %`,
          (n) => {
            prefs.turn = clamp(Math.round(prefs.turn * 20) + n, 2, 20) / 20;
            savePrefs();
          },
          { hint: "How much of your wheel's turn is all that the car's has." },
        ),
        pick("Phone steering", prefs.steerBy === "tilt" ? "Tilt" : "Thumb", () => {
          prefs.steerBy = prefs.steerBy === "tilt" ? "thumb" : "tilt";
          savePrefs();
        }),
        pick("Phone throttle", prefs.autoThrottle ? "Automatic" : "By pedal", () => {
          prefs.autoThrottle = !prefs.autoThrottle;
          savePrefs();
        }),
        pick("Display", s.reduced ? "Reduced" : "Full", () => set("reduced", !s.reduced), {
          hint: "Reduced shows only speed, gear, place and lap time.",
        }),
        toggleDetails(),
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
        ...wheelRows(),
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

  /** The stop can be called or cancelled: in a race, before the lane. */
  const inRace = (): boolean => run.mode !== "trial" && !run.qualify && !flagged;
  const stopNow = (): number | null => {
    const pit = deps.pit?.() ?? Pit.none;
    return inRace() && (pit === Pit.none || pit === Pit.called) ? pit : null;
  };
  const say = (text: string, seconds = 4): void => {
    view.toast(text);
    toast = seconds;
  };
  const call = (compound: number | null): void => {
    desk.box(compound);
    say(
      compound === null
        ? "Stop cancelled"
        : `Box this lap: ${TYRES[compound]!.toLowerCase()} tyres`,
    );
  };
  /** From the pause menu: back on the road, and said there. */
  const resumeAndCall = (compound: number | null) => (): void => {
    drive();
    call(compound);
  };
  const stops = (): Item[] => {
    const pit = stopNow();
    if (pit === null) return [];
    const items = [
      pick("Stop tyres", TYRES[stop]!, (n) => {
        stop = wrap(stop + n, TYRES.length);
        // Already called: the crew hears of the change at once.
        if (pit === Pit.called) desk.box(stop);
      }),
    ];
    items.push(
      pit === Pit.called
        ? button("Cancel the stop", resumeAndCall(null))
        : button("Box this lap", resumeAndCall(stop)),
    );
    return items;
  };

  /** Of the circuit that is driven, whatever the menus were about last. */
  const setupHere = (): Item[] => {
    track = run.track;
    return carSetup();
  };

  const paused = (): Screen => ({
    id: "pause",
    title: "Paused",
    kicker:
      run.mode === "trial"
        ? lesson
          ? "Learn to play"
          : "Time trial"
        : `${CIRCUITS[run.track]!.name}, ${run.qualify ? "qualifying" : `${run.laps} laps`}`,
    back: drive,
    items: [
      button("Resume", drive, true),
      // The lesson has its own way back and on.
      ...(lesson
        ? stops()
        : [
            ...stops(),
            ...again("Replay", "replay"),
            ...again("Photo mode", "photo"),
            ...lapItem(paused),
            ...setupHere(),
            button(
              run.mode === "trial" || run.qualify ? "Restart" : "Restart from your grid place",
              () => start(run),
            ),
            ...(learned("formula") ? [] : [teach()]),
          ]),
      ...keys(),
      button(lesson ? "End lesson" : "Quit", toMain),
    ],
  });

  const grid = (order: Finisher[], own: number) => (): Screen => {
    const pole = order[0]?.best ?? 0;
    return {
      id: "grid",
      title: `Qualified P${order.findIndex((f) => f.car === own) + 1}`,
      kicker: "Qualifying",
      table: {
        head: ["Pos", "Driver", "Team", "Time"],
        rows: order.map(({ car: at, best = 0 }, i) => ({
          cells: [
            String(i + 1),
            ...driver(at, own),
            best > 0 ? gapTo(best, pole, i === 0) : "No time",
          ],
          own: at === own,
        })),
      },
      items: [
        button(
          "Start race",
          () => {
            const { place } = run;
            start({ ...run, qualify: false, place: QUALIFIED });
            run.place = place;
            show?.flight();
          },
          true,
        ),
        // One lap over the line of the road must not decide a whole weekend.
        button("Qualify again", () => start(run)),
        button("Quit", () => open(main)),
      ],
    };
  };

  const leave = (): void => {
    session.paused = true;
    open(run.mode === "championship" ? table : main);
  };
  const result = (order: Finisher[], own: number, lapBest: number) => {
    const shown = (): Screen => classified(order, own, lapBest, shown);
    return shown;
  };
  const classified = (
    order: Finisher[],
    own: number,
    lapBest: number,
    itself: () => Screen,
  ): Screen => {
    const place = order.findIndex((f) => f.car === own);
    const out = !(order[place]!.time > 0);
    const leader = order[0]?.time ?? 0;
    const penalties = order.some((f) => (f.penalty ?? 0) > 0);
    const head = ["Pos", "Driver", "Team", "Gap"];
    if (penalties) head.push("Penalty");
    return {
      id: "result",
      title: place === 0 ? "You win" : out ? "Out of the race" : `Finished P${place + 1}`,
      kicker: "Classification",
      lines: lapBest > 0 ? [`Your best lap ${clock(lapBest)}`] : undefined,
      table: {
        head,
        rows: order.map(({ car: at, time, penalty = 0 }, i) => {
          const cells = [
            String(i + 1),
            ...driver(at, own),
            time > 0 ? gapTo(time, leader, i === 0) : "DNF",
          ];
          if (penalties) cells.push(penalty > 0 ? `+${penalty} s` : "");
          return { cells, own: at === own };
        }),
      },
      back: leave,
      items: [button("Continue", leave, true), ...again("Replay", "replay"), ...lapItem(itself)],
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
  if (deps.arrive) start(deps.arrive);

  const race = (): void =>
    enter("race", LAPS[quick.laps]!, quick.level / (SKILLS.length - 1), false, here);

  return {
    get open() {
      return screen !== null;
    },
    get canBox() {
      return screen === null && stopNow() !== null;
    },
    settings,
    nav(n) {
      if (screen) act(n);
    },
    learn,
    say,
    play() {
      chosen.tyre = null;
      race();
    },
    drill: {
      alone: () => alone(here, true),
      among: () =>
        start({
          track: here,
          mode: "race",
          laps: 5,
          level: 0,
          weather: Plan.dry,
          tyre: Compound.medium,
          fuel: 0,
          plain: true,
          qualify: false,
          place: RIVALS,
        }),
      without: (bits) => desk.help(settings.help & ~bits),
    },
    pause() {
      if (screen) return;
      session.paused = true;
      open(paused);
    },
    home: () => open(main),
    finished(order, own, lapBest) {
      if (flagged || run.mode === "trial") return;
      flagged = true;
      endLesson();
      // After a race the cars roll on behind the result; after qualifying waiting must not improve the lap.
      session.paused = run.qualify;
      if (run.qualify) {
        // For a restart of the race: the sim's order will be the race's by then.
        run.place = order.findIndex((f) => f.car === own);
        open(grid(order, own));
        return;
      }
      if (run.mode === "championship" && store.champ) {
        const cars = order.map((f) => f.car);
        store.champ = addResult({ ...store.champ, own }, cars);
      }
      open(result(order, own, lapBest));
    },
    lap(time) {
      if (run.mode !== "trial") return;
      const { best, medal } = store.record(CIRCUITS[here]!, time);
      if (!best) return;
      say(medal ? `${medal} medal, ${clock(time)}` : `New best lap ${clock(time)}`);
    },
    brakes(by) {
      if (screen || run.plain) return;
      const { folder } = CIRCUITS[run.track]!;
      const now = store.setup(folder);
      now.brakes = turned(now.brakes, by, BRAKE_STEP);
      store.keepSetup(folder, now);
      desk.brakes(now.brakes);
      // The page of the car says it itself.
      if (!settings.details || settings.reduced) say(`Brakes ${frontShare(now.brakes)} front`, 1.5);
    },
    behind(it) {
      if (run.mode !== "trial" || lesson || !it.best || it.lap.time <= it.best.time) return;
      const { at, seconds } = most(it, 1);
      const by = `+${(it.lap.time - it.best.time).toFixed(3)}`;
      say(seconds > 0.02 ? `${by}: ${seconds.toFixed(2)} s of it ${spot(at)}` : by);
    },
    box() {
      const pit = screen ? null : stopNow();
      if (pit !== null) call(pit === Pit.called ? null : stop);
    },
    update(dt) {
      if (toast > 0 && (toast -= dt) <= 0) view.toast(null);
    },
  };
}
