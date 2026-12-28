import { expect, test } from "vite-plus/test";
import { block, foe, type Level, mover, pot } from "./level";
import { LEVELS } from "./levels";
import { solve } from "./solve";
import { BOIL, Button, S, TANK, World } from "./world";

/** Level ground with a hole at 20..24 and nothing on it. */
const plain = (more: Partial<Level> = {}): Level => ({
  id: "garden",
  name: "",
  start: [0, 0],
  goal: [90, 0],
  bottom: -5,
  left: -10,
  right: 100,
  solids: [block("bank", -10, 30, 0, -9), block("bank", 24, 76, 0, -9)],
  ledges: [],
  ramps: [],
  movers: [],
  pads: [],
  pots: [],
  gates: [],
  drafts: [],
  thorns: [],
  foes: [],
  drops: [],
  sugar: [
    [-100, 0],
    [-100, 0],
    [-100, 0],
  ],
  candles: [],
  hints: [],
  route: [],
  ...more,
});
const run = (w: World, ticks: number, x = 0, buttons = 0, y = 0): void => {
  Object.assign(w.input, { x, y, buttons });
  for (let i = 0; i < ticks; i++) w.step();
};
const kinds = (w: World): string[] => w.events!.splice(0).map((e) => e.kind);
/** Highest place of the feet while `ticks` go by. */
const highest = (w: World, ticks: number, buttons: number): number => {
  let top = -99;
  for (let i = 0; i < ticks; i++) {
    run(w, 1, 0, buttons);
    top = Math.max(top, w.state[S.y]!);
  }
  return top;
};

test("a jump held longer goes higher", () => {
  const w = new World(plain());
  run(w, 5);
  const held = highest(w, 60, Button.jump);
  run(w, 5);
  run(w, 4, 0, Button.jump);
  const tapped = highest(w, 60, 0);
  expect(held).toBeGreaterThan(3.2);
  expect(held).toBeLessThan(3.7);
  expect(tapped).toBeLessThan(2);
});

test("just after an edge one can still jump, and a jump pressed early counts on landing", () => {
  const w = new World(plain({ start: [19, 0] }));
  run(w, 2);
  while (w.state[S.on]! > 0) run(w, 1, 1);
  run(w, 3, 1);
  kinds(w);
  run(w, 1, 1, Button.jump);
  expect(kinds(w)).toContain("jump");
  const v = new World(plain());
  run(v, 2);
  run(v, 3, 0, Button.jump);
  while (v.state[S.y]! > 0.5 || v.state[S.vy]! > 0) run(v, 1);
  v.state[S.puffed] = 1;
  kinds(v);
  run(v, 10, 0, Button.jump);
  expect(kinds(v)).toEqual(["land", "jump"]);
});

test("a puff in the air costs a portion, and there is one only", () => {
  const w = new World(plain());
  run(w, 2);
  run(w, 10, 0, Button.jump);
  run(w, 1);
  run(w, 5, 0, Button.jump);
  run(w, 1);
  run(w, 5, 0, Button.jump);
  expect(kinds(w)).toEqual(["land", "jump", "puff"]);
  expect(w.state[S.water]).toBeCloseTo(TANK.start - 1, 5);
});

test("a full tank boils: nothing hurts, then it is half full", () => {
  const w = new World(plain({ foes: [foe("bristle", 3, 0, 1)], drops: [[1, 0.5]] }));
  w.state[S.water] = TANK.most - 0.2;
  run(w, 40, 1);
  expect(kinds(w)).toEqual(expect.arrayContaining(["drop", "boil", "blown"]));
  run(w, BOIL);
  expect(kinds(w)).toContain("cool");
  expect(w.state[S.water]).toBe(TANK.most / 2);
});

test("bristles spill water, and without water one goes back to the candle", () => {
  const w = new World(plain({ foes: [foe("bristle", 9, 0, 0.1)], candles: [[4, 0]] }));
  run(w, 62, 1);
  expect(kinds(w)).toEqual(expect.arrayContaining(["candle", "hurt"]));
  expect(w.state[S.water]).toBeLessThan(TANK.start - TANK.hit + 0.5);
  w.state[S.water] = w.state[S.safe] = 0;
  for (let i = 0; i < 100 && !w.state[S.gone]; i++) run(w, 1, 1);
  expect(kinds(w)).toContain("gone");
  run(w, 60);
  expect(w.state[S.x]).toBe(4);
  expect(w.state[S.falls]).toBe(1);
  expect(w.state[S.water]).toBeGreaterThanOrEqual(TANK.start);
});

test("a hole takes one back to the start", () => {
  const w = new World(plain({ start: [18, 0] }));
  run(w, 25, 1);
  run(w, 40);
  expect(kinds(w)).toContain("gone");
  run(w, 45);
  expect(w.state[S.x]).toBe(18);
});

test("a woodlouse curls up and throws one higher than any jump", () => {
  const w = new World(plain({ foes: [foe("louse", 0, 0, 0.01)], start: [0, 4] }));
  const first = highest(w, 45, 0);
  expect(first).toBeLessThan(4.1);
  expect(kinds(w)).toContain("stomp");
  expect(highest(w, 70, 0)).toBeGreaterThan(5.5);
  expect(kinds(w)).toContain("bounce");
});

test("steam breaks a jar that bars the way, a slam breaks the one below", () => {
  const w = new World(plain({ pots: [{ ...pot(3, 0, 1, 3, 0), wall: true }] }));
  run(w, 60, 1);
  expect(w.state[S.x]).toBeLessThan(3);
  run(w, 20, 1, Button.steam);
  expect(kinds(w)).toContain("crash");
  expect(w.state[S.x]).toBeGreaterThan(3);
  const v = new World(plain({ pots: [pot(-0.5, 0, 1, 1.5, 4)], start: [0, 1.5] }));
  run(v, 2);
  run(v, 20, 0, Button.jump);
  run(v, 60, 0, 0, -1);
  expect(kinds(v)).toEqual(expect.arrayContaining(["slam", "crash"]));
  expect(v.state[S.taken]).toBe(4);
});

test("a wheel opens its gate for good", () => {
  const w = new World(plain({ gates: [{ x: 6, y: 0, w: 1, h: 9, wx: 2, wy: 0.6 }] }));
  run(w, 80, 1);
  expect(w.state[S.x]).toBeLessThan(6);
  run(w, 50, -1);
  run(w, 12, 1, Button.steam);
  expect(kinds(w)).toContain("wheel");
  run(w, 80, 1);
  expect(w.state[S.x]).toBeGreaterThan(7);
});

test("a mover carries along", () => {
  const w = new World(plain({ movers: [mover("plank", -1, 3, 3, 5, 2, 4)], start: [0, 3] }));
  run(w, 120);
  expect(w.state[S.x]).toBeCloseTo(5, 1);
  expect(w.state[S.y]).toBeCloseTo(5, 1);
});

test("the same keys lead to the same end, and a copy of the state goes on like the original", () => {
  const level = LEVELS[0]!;
  const w = new World(level);
  run(w, 200, 1);
  const copy = new World(level);
  copy.state = w.state.slice();
  run(w, 200, 1, Button.jump);
  run(copy, 200, 1, Button.jump);
  expect(copy.state).toEqual(w.state);
});

for (const level of LEVELS) {
  test(`${level.id}: slow hands finish it with no more water than dew`, { timeout: 90_000 }, () => {
    const dry = { ...level, drops: [], pots: level.pots.map((p) => ({ ...p, drops: 0 })) };
    expect(solve(dry, level.route, { hold: 12 })).toHaveProperty("moves");
  });
  test(`${level.id}: all sugar can be had`, { timeout: 90_000 }, () => {
    const way = [...level.route, ...level.sugar].toSorted((a, b) => a[0] - b[0]);
    expect(solve(level, way, { hold: 12 })).toHaveProperty("moves");
  });
  test(`${level.id}: candles stand on something, and one can stand there`, () => {
    for (const [x, y] of level.candles) {
      const w = new World({ ...level, start: [x, y + 0.1], foes: [], candles: [] });
      run(w, 20);
      expect(w.state[S.x]).toBe(x);
      expect(w.state[S.y]).toBeCloseTo(y, 9);
    }
  });
}
