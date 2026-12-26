import type { Desk } from "@vektor/formula-wasm";
import { expect, test } from "vite-plus/test";
import { createFlow } from "./flow";
import type { Card, MenuView, Screen } from "./menu";
import { ROUNDS } from "./season";
import { createStore } from "./store";

function set() {
  const calls: string[] = [];
  let screen: Screen | null = null;
  let focus = 0;
  let card: Card | null = null;
  const view: MenuView = {
    show: (s, f) => ((screen = s), (focus = f)),
    hide: () => (screen = null),
    scroll: () => {},
    lesson: (c) => (card = c),
    toast: () => {},
  };
  const desk: Desk = {
    help: (bits) => void calls.push(`help ${bits}`),
    race: (...a) => void calls.push(`race ${a.join(" ")}`),
    trial: () => void calls.push("trial"),
    wet: () => {},
    autopilot: () => {},
    recover: () => {},
    qualify: () => {},
    sky: () => {},
    setup: () => {},
    box: () => {},
    driver: () => {},
    hold: () => {},
    settle: () => {},
    prop: () => {},
  };
  const session = { paused: false };
  const store = createStore({ getItem: () => null, setItem: () => {} });
  const flow = createFlow({ desk, session, store, view, changed: () => {} });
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
    session,
    store,
    go,
    choose,
    flag,
    labels,
    screen: () => screen,
    card: () => card,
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
    "Championship",
    "Time trial",
    "Garage",
    "How to drive",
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
  t.choose("Restart");
  expect(t.calls.at(-1)).toBe("race 3 9 19 0.6");
  t.flow.pause();
  t.choose("Quit");
  expect(t.labels()).toContain("Quick race");
});

test("the championship counts each flag once and ends with the trophy", () => {
  const t = set();
  t.flag();
  t.flow.nav("ok");
  for (let i = 0; i < ROUNDS.length; i++) {
    t.choose("Championship");
    t.choose("Start round");
    t.flag();
    t.flag();
    expect(t.store.champ!.results).toHaveLength(i + 1);
    t.flow.nav("ok");
    expect(t.screen()!.table!.rows[0]!.cells).toContain("30");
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

test("the lesson runs on the road and ok steps through it", () => {
  const t = set();
  t.flag();
  t.flow.nav("ok");
  t.choose("How to drive");
  expect([t.flow.open, t.session.paused, t.calls.at(-1)]).toEqual([false, false, "trial"]);
  expect(t.card()!.at).toBe(0);
  for (let i = 0; i < 5; i++) t.flow.nav("ok");
  expect(t.card()).toBeNull();
});

test("the garage changes help bit by bit and tells the car", () => {
  const t = set();
  t.flag();
  t.flow.nav("ok");
  t.choose("Garage");
  t.go("Steering");
  t.flow.nav("right");
  expect(t.store.settings.help).toBe(63 | 128);
  expect(t.calls.at(-1)).toBe("help 191");
  t.flow.nav("back");
  expect(t.labels()).toContain("Garage");
});
