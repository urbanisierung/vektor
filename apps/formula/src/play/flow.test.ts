import { type Desk, Phase, Pit } from "@vektor/formula-wasm";
import { expect, test, vi } from "vite-plus/test";
import { CIRCUITS } from "../circuits";
import { createFinish, createFlow, type FlowDeps, type Run } from "./flow";
import type { Theme } from "../sound";
import type { MenuView, Screen } from "./menu";
import { ROUNDS } from "./season";
import { createStore } from "./store";

function set(more: Partial<FlowDeps> = {}) {
  const calls: string[] = [];
  /** Help is told after each new session; kept apart so that the other calls read plainly. */
  const helps: string[] = [];
  /** The rest of the setup, which goes along with each `setup`, and how much damage. */
  const fits: string[] = [];
  const stricts: number[] = [];
  let screen: Screen | null = null;
  let focus = 0;
  const lessons: boolean[] = [];
  const toasts: (string | null)[] = [];
  const themes: Theme[] = [];
  const car = { pit: Pit.none as number };
  const view: MenuView = {
    show: (s, f) => ((screen = s), (focus = f)),
    hide: () => (screen = null),
    scroll: () => {},
    toast: (t) => void toasts.push(t),
  };
  const desk: Desk = {
    help: (bits) => void helps.push(`help ${bits}`),
    race: (...a) => void calls.push(`race ${a.join(" ")}`),
    trial: () => void calls.push("trial"),
    wet: () => {},
    autopilot: () => {},
    recover: () => {},
    qualify: (...a) => void calls.push(`qualify ${a.join(" ")}`),
    sky: (p) => void calls.push(`sky ${p}`),
    setup: (...a) => void calls.push(`setup ${a.join(" ")}`),
    box: (c) => void calls.push(`box ${c}`),
    driver: () => {},
    hold: () => {},
    settle: () => {},
    prop: () => {},
    brakes: (v) => void fits.push(`brakes ${v}`),
    differential: (...a) => void fits.push(`differential ${a.join(" ")}`),
    wings: (...a) => void fits.push(`wings ${a.join(" ")}`),
    chassis: (...a) => void fits.push(`chassis ${a.join(" ")}`),
    fuel: (v) => void fits.push(`fuel ${v}`),
    strict: (v) => void stricts.push(v),
  };
  const session = { paused: false };
  const store = createStore({ getItem: () => null, setItem: () => {} });
  const flow = createFlow({
    desk,
    session,
    store,
    view,
    changed: () => {},
    pit: () => car.pit,
    music: (t) => void themes.push(t),
    lesson: (on) => void lessons.push(on),
    ...more,
  });
  const labels = (): string[] => screen?.items.map((i) => i.label) ?? [];
  /** Walks to the item with this label by nav alone. */
  const go = (label: string): void => {
    const to = labels().indexOf(label);
    expect(labels()).toContain(label);
    const key = focus < to ? "down" : "up";
    for (let n = Math.abs(to - focus); n > 0; n--) flow.nav(key);
  };
  const choose = (label: string): void => (go(label), flow.nav("ok"));
  const flag = (): void =>
    flow.finished(
      Array.from({ length: 20 }, (_, i) => ({ car: i, time: i < 10 ? 200 + i : 0 })),
      9,
      70,
    );
  return {
    flow,
    calls,
    helps,
    fits,
    stricts,
    session,
    store,
    go,
    choose,
    flag,
    labels,
    screen: () => screen,
    lessons,
    toasts,
    themes,
    car,
  };
}

test("the first visit is on the grid; after the flag the result, then the menu", () => {
  const t = set();
  expect(t.flow.open).toBe(false);
  expect(t.calls.filter((c) => c.startsWith("race"))).toEqual([]);
  t.flag();
  expect(t.flow.open).toBe(true);
  expect(t.screen()!.table!.rows).toHaveLength(20);
  expect(t.screen()!.table!.rows[9]!.own).toBe(true);
  t.flow.nav("ok");
  expect(t.labels()).toEqual([
    "Quick race",
    "Learn to play",
    "Race weekend",
    "Championship",
    "Time trial",
    "Garage",
    "Credits",
  ]);
});

test("a quick race takes laps and skill by nav alone", () => {
  const t = set();
  t.flag();
  t.flow.nav("ok");
  t.choose("Quick race");
  t.go("Laps");
  t.flow.nav("right");
  t.flow.nav("right");
  t.go("Opponents");
  for (let i = 0; i < 9; i++) t.flow.nav("right");
  t.choose("Start");
  expect(t.calls.at(-1)).toBe("race 10 9 19 1");
  expect([t.flow.open, t.session.paused]).toEqual([false, false]);
});

test("pause: resume, restart and quit", () => {
  const t = set();
  t.flow.pause();
  expect([t.flow.open, t.session.paused]).toEqual([true, true]);
  t.flow.nav("back");
  expect([t.flow.open, t.session.paused]).toEqual([false, false]);
  t.flow.pause();
  t.choose("Restart from your grid place");
  expect(t.calls.at(-1)).toBe("race 3 9 19 0.25");
  t.flow.pause();
  t.choose("Quit");
  expect(t.labels()).toContain("Quick race");
});

test("the championship counts each flag once and ends with the trophy", () => {
  const t = set();
  t.flag();
  t.flow.nav("ok");
  t.choose("Championship");
  for (let i = 0; i < ROUNDS.length; i++) {
    t.choose("Start round");
    t.choose("Start qualifying");
    t.flag();
    expect(t.store.champ!.results).toHaveLength(i);
    t.choose("Start race");
    t.flag();
    t.flag();
    expect(t.store.champ!.results).toHaveLength(i + 1);
    t.flow.nav("ok");
    expect(t.screen()!.table!.rows[0]!.cells).toContain(String(30 * (i + 1)));
    t.flow.nav("ok");
  }
  t.choose("Championship");
  expect(t.labels()).toContain("New championship");
});

test("time trial laps make best times and medals; race laps do not", () => {
  const t = set();
  t.flow.lap(60);
  expect(t.store.best("spielberg")).toBe(0);
  t.flag();
  t.flow.nav("ok");
  t.choose("Time trial");
  t.choose("Start");
  expect(t.calls.at(-1)).toBe("trial");
  t.flow.lap(70);
  expect(t.store.best("spielberg")).toBe(70);
});

test("the lesson drives alone and in a race, without some help, and ends with a race or the menu", () => {
  const t = set();
  t.flow.pause();
  t.choose("Learn to play");
  expect(t.lessons).toEqual([true]);
  t.flow.drill.alone();
  t.flow.drill.without(16);
  expect([t.flow.open, t.session.paused, t.calls.at(-1)]).toEqual([false, false, "trial"]);
  expect(t.helps.at(-1)).toBe(`help ${t.store.settings.help - 16}`);
  t.flow.pause();
  expect(t.labels()).toEqual(["Resume", "End lesson"]);
  t.choose("Resume");
  t.flow.drill.among();
  expect(t.calls.at(-1)).toBe("race 5 19 19 0");
  expect(t.flow.canBox).toBe(true);
  t.flow.play();
  expect(t.lessons).toEqual([true, false]);
  expect(t.calls.at(-1)).toBe("race 3 9 19 0.25");
  t.flow.learn();
  t.flow.pause();
  t.choose("End lesson");
  expect(t.lessons).toEqual([true, false, true, false]);
  expect(t.helps.at(-1)).toBe(`help ${t.store.settings.help}`);
  expect(t.labels()).toContain("Quick race");
});

test("the garage changes help bit by bit and tells the car", () => {
  const t = set();
  t.flag();
  t.flow.nav("ok");
  t.choose("Garage");
  t.go("Steering");
  t.flow.nav("right");
  expect(t.store.settings.help).toBe(447 - 128);
  expect(t.helps.at(-1)).toBe("help 319");
  t.flow.nav("back");
  expect(t.labels()).toContain("Garage");
});

/** A qualifying result: the player is `place`th, from 0. */
const qualified = (t: ReturnType<typeof set>, place: number): void => {
  const cars = Array.from({ length: 20 }, (_, i) => i).filter((c) => c !== 0);
  cars.splice(place, 0, 0);
  t.flow.finished(
    cars.map((car, i) => ({ car, time: 0, best: 66 + i / 10 })),
    0,
    0,
  );
};

test("a race weekend: one lap for the grid, then the race from there", () => {
  const t = set();
  t.flag();
  t.flow.nav("ok");
  t.choose("Race weekend");
  t.go("Laps");
  t.flow.nav("right");
  t.go("Weather");
  t.flow.nav("right");
  t.flow.nav("right");
  t.go("Start tyre");
  t.flow.nav("right");
  t.choose("Car setup");
  t.go("Front wing");
  t.flow.nav("right");
  t.choose("Back");
  expect(t.screen()!.id).toBe("weekend");
  t.choose("Start qualifying");
  // Rain picks the inter; one step on is the rain tyre.
  expect(t.calls.slice(-3)).toEqual(["sky 2", "setup 4 0.5", "qualify 19 0.25"]);
  qualified(t, 4);
  expect(t.screen()!.title).toBe("Qualified P5");
  expect(t.screen()!.table!.rows[0]!.cells.at(-1)).toBe("1:06.000");
  expect(t.screen()!.table!.rows[4]!.cells.at(-1)).toBe("+0.400");
  t.choose("Start race");
  expect(t.calls.slice(-3)).toEqual(["sky 2", "setup 4 0.5", "race 10 255 19 0.25"]);
  // Again: the order of the sim is the race's by now, so the place is named.
  t.flow.pause();
  t.choose("Restart from your grid place");
  expect(t.calls.at(-1)).toBe("race 10 4 19 0.25");
});

test("the tyre follows the weather until one is picked, in a quick race too", () => {
  const t = set();
  t.flag();
  t.flow.nav("ok");
  t.choose("Quick race");
  t.go("Weather");
  t.flow.nav("right");
  t.flow.nav("right");
  t.choose("Start");
  expect(t.calls.slice(-3)).toEqual(["sky 2", "setup 3 0", "race 3 9 19 0.25"]);
});

test("box this lap and cancel, by the pause menu and by one press", () => {
  const t = set();
  t.flow.pause();
  t.go("Stop tyres");
  t.flow.nav("right");
  t.choose("Box this lap");
  expect(t.calls.at(-1)).toBe("box 2");
  expect([t.flow.open, t.toasts.at(-1)]).toEqual([false, "Box this lap: hard tyres"]);
  t.car.pit = Pit.called;
  t.flow.pause();
  t.choose("Cancel the stop");
  expect([t.calls.at(-1), t.toasts.at(-1)]).toEqual(["box null", "Stop cancelled"]);
  t.car.pit = Pit.none;
  t.flow.box();
  expect(t.calls.at(-1)).toBe("box 2");
  t.car.pit = Pit.called;
  t.flow.box();
  expect(t.calls.at(-1)).toBe("box null");
  t.car.pit = Pit.standing;
  t.flow.box();
  t.flow.pause();
  expect(t.calls.at(-1)).toBe("box null");
  expect(t.labels()).not.toContain("Box this lap");
  expect(t.labels()).not.toContain("Cancel the stop");
});

test("no stops in a time trial", () => {
  const t = set();
  t.flag();
  t.flow.nav("ok");
  t.choose("Time trial");
  t.choose("Start");
  t.flow.box();
  expect(t.calls.at(-1)).toBe("trial");
  t.flow.pause();
  expect(t.labels()).not.toContain("Box this lap");
});

test("music: menu, podium at results and standings, none on the road", () => {
  const t = set();
  t.flow.pause();
  expect(t.themes.at(-1)).toBe("menu");
  t.flow.nav("back");
  expect(t.themes.at(-1)).toBe("off");
  t.flag();
  expect(t.themes.at(-1)).toBe("podium");
  t.flow.nav("ok");
  expect(t.themes.at(-1)).toBe("menu");
});

test("a lost lap can be driven again, and a race can end before its flag", () => {
  const t = set();
  t.flag();
  t.flow.nav("ok");
  t.choose("Race weekend");
  t.choose("Start qualifying");
  qualified(t, 19);
  t.choose("Qualify again");
  expect(t.calls.at(-1)).toBe("qualify 19 0.25");
  qualified(t, 4);
  expect(t.screen()!.title).toBe("Qualified P5");
  t.choose("Start race");
  t.flow.finished(
    [
      { car: 1, time: 200 },
      { car: 0, time: 0 },
    ],
    0,
    0,
  );
  expect(t.screen()!.title).toBe("Out of the race");
});

test("penalties are shown in the result", () => {
  const t = set();
  t.flow.finished(
    [
      { car: 0, time: 200, penalty: 0 },
      { car: 1, time: 201, penalty: 5 },
    ],
    0,
    0,
  );
  expect(t.screen()!.table!.head).toContain("Penalty");
  expect(t.screen()!.table!.rows[1]!.cells.at(-1)).toBe("+5 s");
});

test("the camera has four places", () => {
  const t = set();
  t.flag();
  t.flow.nav("ok");
  t.choose("Garage");
  t.go("Camera");
  for (const camera of ["cockpit", "nose", "pod", "chase"]) {
    t.flow.nav("right");
    expect(t.store.settings.camera).toBe(camera);
  }
});

test("at the flag all are settled, and the classification is read a frame later", () => {
  const said: string[] = [];
  const see = createFinish(
    () => said.push("settle"),
    () => said.push("read"),
  );
  see(Phase.race);
  see(Phase.finished);
  expect(said).toEqual(["settle"]);
  see(Phase.finished);
  see(Phase.finished);
  expect(said).toEqual(["settle", "read"]);
});

test("another circuit is another page, and what was chosen begins there", () => {
  const gone: Run[] = [];
  const t = set({ travel: (run) => void gone.push(run) });
  t.flag();
  t.flow.nav("ok");
  t.choose("Quick race");
  t.go("Circuit");
  t.flow.nav("right");
  t.choose("Start");
  expect(gone).toEqual([expect.objectContaining({ track: 1, mode: "race", laps: 3 })]);
  expect(t.calls).toEqual([]);

  const there = set({ track: 1, arrive: gone[0]! });
  expect(there.calls.at(-1)).toContain("race 3 9 19");
  expect(there.flow.open).toBe(false);
  there.flow.pause();
  expect(there.screen()!.kicker).toContain(CIRCUITS[1]!.name);
});

test("the season goes from circuit to circuit", () => {
  const gone: Run[] = [];
  const t = set({ travel: (run) => void gone.push(run) });
  t.store.champ = { level: 0.25, own: 0, results: [Array.from({ length: 20 }, (_, i) => i)] };
  t.flag();
  t.flow.nav("ok");
  t.choose("Championship");
  t.choose("Start round");
  t.choose("Start qualifying");
  expect(gone[0]).toMatchObject({ track: 1, mode: "championship", qualify: true });
});

test("times count for the circuit they were driven on", () => {
  const t = set({ track: 2 });
  t.flag();
  t.flow.nav("ok");
  t.choose("Time trial");
  t.choose("Start");
  t.flow.lap(90);
  expect(t.store.best(CIRCUITS[2]!.folder)).toBe(90);
  expect(t.store.best(CIRCUITS[0].folder)).toBe(0);
});

test("the setup: a ready one or line by line, kept for its circuit, and on the car at the start", () => {
  const t = set();
  t.flag();
  t.flow.nav("ok");
  t.choose("Time trial");
  t.choose("Car setup");
  expect(t.labels()).toEqual([
    "Ready-made",
    "Front wing",
    "Rear wing",
    "Ride height",
    "Springs",
    "Brakes at the front",
    "Differential, braking",
    "Differential, throttle",
    "Back",
  ]);
  // Every line says what it does, and what it costs.
  for (const item of t.screen()!.items.slice(0, -1)) expect(item.hint!.length).toBeGreaterThan(20);
  t.go("Ready-made");
  t.flow.nav("right");
  expect(t.screen()!.items[0]!.value).toBe("Straights");
  t.go("Brakes at the front");
  t.flow.nav("right");
  expect(t.screen()!.items[5]!.value).toBe("57.0 %");
  expect(t.screen()!.items[0]!.value).toBe("Your own");
  t.flow.nav("back");
  t.go("Circuit");
  t.flow.nav("right");
  t.choose("Car setup");
  expect(t.screen()!.items[0]!.value).toBe("Balanced");
  t.flow.nav("back");
  t.go("Circuit");
  t.flow.nav("left");
  t.fits.length = 0;
  t.choose("Start");
  expect(t.calls.slice(-2)).toEqual(["setup 1 -1", "trial"]);
  expect(t.fits).toEqual([
    "wings -1 -1",
    "chassis 0 0.5",
    "brakes 0.1",
    "differential 0 0",
    "fuel 0",
  ]);
});

test("the brakes go to the front and back on the road, are said and kept; not in a menu or lesson", () => {
  const t = set();
  t.flow.brakes(1);
  expect([t.fits.at(-1), t.toasts.at(-1)]).toEqual(["brakes 0.1", "Brakes 57.0 % front"]);
  t.flow.brakes(-1);
  t.flow.brakes(-1);
  expect(t.store.setup(CIRCUITS[0]!.folder).brakes).toBe(-0.1);
  const before = t.fits.length;
  t.flow.pause();
  t.flow.brakes(1);
  t.flow.nav("back");
  t.flow.learn();
  t.flow.drill.alone();
  // The lesson's car is as it came.
  expect(t.fits.slice(before)).toEqual([
    "wings 0 0",
    "chassis 0 0",
    "brakes 0",
    "differential 0 0",
    "fuel 0",
  ]);
  t.flow.brakes(1);
  expect(t.fits.length).toBe(before + 5);
});

test("the setup in the pause menu holds at once, for the circuit under the wheels", () => {
  const t = set();
  t.flow.pause();
  t.choose("Car setup");
  expect(t.screen()!.lines![0]).toContain("now");
  t.go("Differential, throttle");
  t.flow.nav("right");
  expect(t.fits).toContain("differential 0 0.5");
  t.flow.nav("back");
  expect(t.screen()!.id).toBe("pause");
});

test("simulation: no help, all damage, and a tank to fill; the lesson stays kind", () => {
  const t = set();
  t.flag();
  t.flow.nav("ok");
  t.choose("Garage");
  t.go("Kind of driving");
  expect(t.screen()!.items.find((i) => i.label === "Kind of driving")!.value).toBe("Usual help");
  t.flow.nav("right");
  expect([t.helps.at(-1), t.stricts.at(-1)]).toEqual(["help 0", 1]);
  // Each help comes back alone, and then it is one's own mixture.
  t.go("Anti-lock");
  t.flow.nav("right");
  expect([t.helps.at(-1), t.stricts.at(-1)]).toEqual(["help 2", 1]);
  expect(t.screen()!.items.find((i) => i.label === "Kind of driving")!.value).toBe("Your own");
  t.flow.nav("back");
  t.choose("Quick race");
  t.choose("Car setup");
  t.go("Fuel");
  t.flow.nav("left");
  t.flow.nav("back");
  t.choose("Start");
  expect(t.fits.at(-1)).toBe("fuel -0.5");
  t.flow.learn();
  t.flow.drill.among();
  expect([t.fits.at(-1), t.stricts.at(-1)]).toEqual(["fuel 0", 0]);
  t.flow.play();
  expect([t.fits.at(-1), t.stricts.at(-1)]).toEqual(["fuel -0.5", 1]);
});

test("the last lap: from the pause menu, walked through place by place", () => {
  const n = 400;
  const lap = (time: number, slowFrom: number) => ({
    time,
    speed: new Float32Array(n).fill(50),
    feet: new Float32Array(n).fill(1),
    steer: new Float32Array(n),
    clock: Float32Array.from({ length: n }, (_, i) => i / 5 + (i > slowFrom ? 0.5 : 0)),
  });
  vi.stubGlobal("document", { createElementNS: () => ({ setAttribute() {}, innerHTML: "" }) });
  const both = { lap: lap(80.5, 200), best: lap(80, n) };
  const t = set({ trace: () => both, bends: [500, 1950, 3000] });
  t.flow.pause();
  t.choose("Your last lap");
  expect(t.screen()!.lines).toEqual([
    "This lap, violet: 180 km/h, throttle 100 %, straight",
    "Best, amber: 180 km/h, throttle 100 %, straight",
    "0.00 s ahead here",
  ]);
  const lost = t.screen()!.items.find((i) => i.label === "Where you lost most")!;
  expect(lost.hint).toBe("0.50 s at bend 2");
  t.choose("Where you lost most");
  expect(t.screen()!.lines![2]).toBe("0.50 s behind here");
  t.screen()!.chart!.at(0);
  expect(t.screen()!.lines![2]).toBe("0.00 s ahead here");
  t.flow.nav("back");
  expect(t.screen()!.id).toBe("pause");
  vi.unstubAllGlobals();
});

test("a steering wheel is asked for its three parts, and one can leave", async () => {
  const held: { ask?(role: "steer" | "throttle" | "brake"): void; done?(known: boolean): void } =
    {};
  const wheel = {
    here: false,
    cancel: vi.fn(),
    teach: (ask: NonNullable<typeof held.ask>) => {
      held.ask = ask;
      return new Promise<boolean>((done) => (held.done = done));
    },
  };
  const it = set({ wheel });
  it.flag();
  it.flow.nav("ok");
  it.choose("Garage");
  it.choose("Show it your wheel");
  expect(it.toasts.at(-1)).toContain("No wheel found");
  wheel.here = true;
  it.choose("Show it your wheel");
  expect(it.screen()!.lines![0]).toContain("to the right");
  held.ask!("brake");
  expect(it.screen()!.kicker).toBe("3 of 3");
  it.flow.nav("back");
  expect(wheel.cancel).toHaveBeenCalledOnce();
  it.choose("Show it your wheel");
  held.done!(true);
  await Promise.resolve();
  await Promise.resolve();
  expect(it.labels()).toContain("Show it your wheel");
  expect(it.toasts.at(-1)).toContain("known now");
});
