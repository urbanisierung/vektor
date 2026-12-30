import { expect, test } from "vite-plus/test";
import { brightness } from "../cards/memory";
import { openLibrary } from "../cards/library";
import { Button, createFlight, Fly, turnTo } from "../fly/flight";
import { createSea } from "../world/sea";
import type { World } from "../world";
import type { CardView } from "./card";
import { createChart } from "./chart";
import type { Hud } from "./hud";
import { keyGroups, lessonSet, lessonShelf, lessonSteps } from "./learn";
import { createRound, type RoundParts } from "./round";

const DT = 1 / 60;
const nothing = (): void => {};
const sea = createSea();
Object.assign(globalThis, { innerWidth: 960, innerHeight: 540 });

/** The real cards, round and flight. Only what is drawn is missing. */
async function evening() {
  const library = await openLibrary(lessonShelf, lessonSet);
  const sim = createFlight(sea.height);
  const world = {
    sea,
    calls: { places: new Float32Array(120), count: 0 },
    height: sea.height,
    spot: (site: number, place: number) => sea.land(site).lamps[place]!,
    show: (site: number) => void sea.raise(site, 1),
    light: nothing,
    hide: nothing,
    strength: nothing,
    stars: { show: nothing },
  } as unknown as World;
  const chart = createChart(library, world);
  let form = "";
  const engine = {
    camera: { position: [0, 0, 0], target: [0, 0, -1], fov: 0.9 },
    effects: { emit: nothing },
  } as unknown as RoundParts["engine"];
  const hud = new Proxy({} as Hud, { get: (_, k) => (k === "reading" ? false : nothing) });
  const round = createRound({
    engine,
    sim,
    world,
    chart,
    library,
    hud,
    marks: {
      middles: new Float32Array(9),
      gates: nothing,
      look: nothing,
      bottle: nothing,
    } as never,
    bird: { write: nothing } as never,
    chase: { look: null, rings: null, aspect: 1.6 } as never,
    play: nothing,
    now: Date.now,
    done: () => round.start(null),
  });
  round.card = {
    ask: (q: { form: string }) => void (form = q.form),
    verdict: nothing,
    close: () => void (form = ""),
  } as unknown as CardView;
  chart.sync(Date.now(), false);
  const steps = lessonSteps({ sim, round, library, chart, now: Date.now, cut: nothing });
  const step = (title: string) => steps.find((s) => s.title === title)!;
  const play = (title: string, hands: (t: number) => void, limit = 40): number => {
    step(title).begin!();
    for (let t = 0; t < limit; t += DT) {
      sim.setControls({ x: 0, y: 0, buttons: 0, yaw: 0, pitch: 0 });
      hands(t);
      sim.step();
      sim.view(1);
      round.update(DT);
      if (Number(step(title).done(DT)) >= 1) return t;
    }
    return limit;
  };
  const steer = (x: number, y = 0, buttons = 0): void =>
    sim.setControls({ x, y, buttons, yaw: 0, pitch: 0 });
  return { steps, play, steer, round, library, sim, chart, form: () => form };
}

test("every step is done by what it says, one after the other", async () => {
  const { play, steer, round, steps, form, sim, chart, library } = await evening();
  const answer = (): string => round.evening!.ask(round.evening!.open()[0]!).answer;
  const ring = (): void => {
    const { gates } = round.evening!.ask(round.evening!.open()[0]!);
    round.gate(gates!.indexOf(answer()));
  };
  /** Turns towards a place. */
  const turn = ({ x, z }: { x: number; z: number }): void => {
    const to = Math.atan2(sim.floats[0]! - x, sim.floats[2]! - z);
    steer(Math.max(-1, Math.min(1, turnTo(to, sim.floats[Fly.yaw]!) * 2)));
  };
  const visit = (at: string, run: () => unknown) => (): void => {
    if (form() === at) run();
    else if (sim.aim) turn(sim.aim);
  };
  const lit = (): { x: number; z: number } =>
    chart.spot(`${library.sets[0]!.id}/${library.sets[0]!.cards[2]!.id}`)!;
  const ways: [string, (t: number) => void][] = [
    ["Wings", () => steer(0, 0, Button.flap)],
    ["Steer", (t) => steer(t < 2 ? -1 : 1)],
    ["Dive", () => steer(0, 0, Button.dive)],
    ["A lamp that calls", () => sim.aim && turn(sim.aim)],
    ["A new card", visit("learn", () => round.seen())],
    ["Three rings", visit("gates", ring)],
    ["Say it", visit("say", () => round.judge("good"))],
    ["Write it", visit("write", () => round.typed(answer()))],
    [
      "Warm air",
      (t) => {
        // Away, and back over the lamp.
        if (t > 3) turn(lit());
      },
    ],
  ];
  expect(ways.map(([title]) => title)).toEqual(steps.map((s) => s.title));
  for (const [title, hands] of ways)
    expect([title, play(title, hands) < 40]).toEqual([title, true]);
});

test("no step is done by waiting, but the bird finds a lamp by itself", async () => {
  const { play, steps } = await evening();
  expect(play("A lamp that calls", nothing)).toBeLessThan(15);
  for (const { title } of steps)
    if (title !== "A lamp that calls")
      expect([title, play(title, nothing, 12)]).toEqual([title, 12]);
});

test("a wrong ring is no answer: the lamp asks again until it is right", async () => {
  const { play, round, form } = await evening();
  let wrong = 0;
  play("Three rings", () => {
    if (!round.evening) return;
    const q = round.evening.ask(round.evening.open()[0]!);
    if (form() === "gates" && !wrong++) {
      round.gate(q.gates!.findIndex((g) => g !== q.answer));
      round.next(false);
    } else if (form() === "write" || form() === "say") round.typed(q.answer);
  });
  expect(wrong).toBe(1);
});

test("the lesson has cards of its own and shows lamps of every brightness", async () => {
  const { library, steps } = await evening();
  steps[0]!.begin!();
  const glow = library.sets[0]!.cards.map((c) =>
    brightness(library.memories.get(`${library.sets[0]!.id}/${c.id}`), Date.now()),
  );
  expect(Math.max(...glow)).toBeGreaterThan(0.9);
  expect(Math.min(...glow)).toBe(0);
});

test("the page of keys names all that hands can do", () => {
  expect(keyGroups().flatMap((g) => g.rows).length).toBe(11);
});
