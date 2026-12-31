import { expect, test } from "vite-plus/test";
import { build, type Thing } from "./hall";
import { BIT, fence, type Keys, play, press } from "./solve";
import { FALL_COSTS, HZ } from "./tuning";
import { setOut, type What, World } from "./world";

const { right, left, up, down, leap, careful, ember } = BIT;
const world = (map: string, legend: Record<string, Thing> = {}, minute = 5, runs = false): World =>
  new World(build({ id: "lesson", name: "", map, legend: { S: { kind: "start" }, ...legend } }), setOut({ time: minute * 60, runs })); // prettier-ignore
/** What happened while keys were held. */
const heard = (w: World, keys: Keys): Set<What> => {
  const all = new Set<What>();
  play(w, keys, () => {
    for (let i = 0; i < w.eventCount; i++) all.add(w.events[i]!.what);
    w.eventCount = 0;
  });
  return all;
};
/** A gap of so many metres after a run-up of ten, over a deep pit. */
const gap = (wide: number): string =>
  `S${" ".repeat(24 + wide)}\n${"#".repeat(12)}${" ".repeat(wide)}${"#".repeat(13)}\n${`${"#".repeat(12)}${" ".repeat(wide)}${"#".repeat(13)}\n`.repeat(9)}`;

test("a careful step never goes over an edge, from wherever one takes it", () => {
  for (let i = 0; i < 40; i++) {
    const w = world(gap(4));
    play(w, [[right, 60 + i], [0, 30], [right | careful, 700]]); // prettier-ignore
    expect(w.hero.y, `run-up ${i}`).toBe(10);
    expect(w.hero.x).toBeLessThanOrEqual(12.3);
    expect(w.hero.x).toBeGreaterThan(11);
  }
});
test("a leap from a run carries over four metres, and at five the edge is caught", () => {
  for (const [wide, state] of [
    [3, "over"],
    [4, "over"],
    [5, "hang"],
  ] as const) {
    const w = world(gap(wide));
    let caught = false;
    while (w.hero.x < 11.3) play(w, [[right, 1]]);
    play(w, [[right | leap, 6], [right, 90]], () => (caught ||= w.hero.state === "hang")); // prettier-ignore
    expect(w.hero.state, `${wide}`).not.toBe("lost");
    if (state === "over")
      expect(w.hero.y >= 10 && w.hero.x > 12 + wide - 0.3, `${wide}`).toBe(true);
    else expect(caught).toBe(true);
  }
});
test("a leap that is asked for too early waits for the edge", () => {
  let over = 0;
  for (let early = 0; early < 11; early++) {
    const w = world(gap(4));
    // The edge is reached after about 150 steps.
    let n = 0;
    while (w.hero.x < 11.9 && n++ < 400) {
      press(w.input, right);
      w.step();
    }
    const again = world(gap(4));
    play(again, [[right, n - 1 - early], [right | leap, 5], [right, 90]]); // prettier-ignore
    if (again.hero.x > 15.7 && again.hero.y >= 10) over++;
  }
  expect(over).toBe(11);
});
test("one lets oneself down at an edge, hangs, and pulls up again", () => {
  const w = world("S       \n####    \n####    \n####    \n####    \n########");
  play(w, [
    [right, 40],
    [0, 40],
    [right | careful, 200],
    [0, 10],
    [down, 4],
    [0, 60],
  ]);
  expect(w.hero.state).toBe("hang");
  play(w, [
    [up, 5],
    [0, 80],
  ]);
  expect(w.hero.y).toBe(5);
  expect(w.hero.state).toBe("stand");
});
/** A step so many metres high. */
const drop = (deep: number): string =>
  `S       \n####    \n${"####    \n".repeat(deep - 1)}########`;
test("a deep fall hurts, a deeper one costs a quarter of a minute and nothing else", () => {
  const a = world(drop(3), {}, 5, true);
  play(a, [[right, 150]]);
  expect(a.run.warmth).toBeGreaterThan(0.9);
  const b = world(drop(5), {}, 5, true);
  expect(
    heard(b, [
      [right, 100],
      [0, 60],
    ]).has("hard"),
  ).toBe(true);
  const c = world(drop(8), {}, 5, true);
  const said = heard(c, [
    [right, 90],
    [0, 200],
  ]);
  expect(said.has("lost") && said.has("back")).toBe(true);
  expect(c.run.time).toBeCloseTo(5 * 60 + FALL_COSTS + 290 / HZ, 3);
  expect(c.hero.x).toBe(0.5);
  const d = world(drop(8), {}, 5, true);
  d.run.gentle = true;
  play(d, [
    [right, 90],
    [0, 200],
  ]);
  expect(d.run.time).toBeCloseTo(5 * 60 + 290 / HZ, 3);
});
const THIN = { f: { kind: "floor", crack: 0, to: 40 } } as const;
test("thin ice holds a careful step and breaks under a run; at its minute it is gone by itself", () => {
  const map = "S           \n####fff#####\n#          #\n############";
  const a = world(map, THIN);
  play(a, [[right | careful, 1100]]);
  expect(a.hero.y).toBe(3);
  expect(a.hero.x).toBeGreaterThan(7);
  const b = world(map, THIN);
  expect(heard(b, [[right, 200]]).has("break")).toBe(true);
  const c = world(map, THIN, 41);
  play(c, [
    [right, 90],
    [0, 60],
  ]);
  expect(c.hero.y).toBe(1);
});
test("the ember melts thin ice and gets smaller; a fire feeds it", () => {
  const w = world("       \n    i  \n    i  \n    i  \nSB  i  \n#######", { i: { kind: "ice", thin: true }, B: { kind: "brazier" } }); // prettier-ignore
  play(w, [
    [right, 130],
    [0, 30],
  ]);
  const before = w.run.ember;
  expect(w.hero.x).toBeLessThan(4);
  const said = heard(w, [
    [ember, 200],
    [0, 10],
  ]);
  expect(said.has("melted")).toBe(true);
  expect(w.run.ember).toBeLessThan(before);
  play(w, [[right, 60]]);
  expect(w.hero.x).toBeGreaterThan(4.3);
  play(w, [
    [left, 75],
    [0, 130],
  ]);
  expect(w.run.ember).toBeGreaterThan(0.95);
});
test("by a fire one can sit until it is later, and not beyond the hour", () => {
  const w = world("SB  \n####", { B: { kind: "brazier" } }, 5, true);
  play(w, [
    [right, 14],
    [0, 20],
    [ember, 24 + 1200],
  ]);
  expect(w.hero.state).toBe("rest");
  expect(w.minute).toBeGreaterThan(14);
  while (w.hero.state === "rest") play(w, [[ember, 1]]);
  expect(w.minute).toBeGreaterThan(58);
  expect(w.minute).toBeLessThan(59.5);
});
const GUARD = { P: { kind: "foe", foe: "pike" } } as const;
const YARD = "S         P  \n#############";
test("who wards and then thrusts beats a guard, who only stands there does not", () => {
  const w = world(YARD, GUARD);
  for (let i = 0; i < 3600 && w.foes[0]!.doing !== "gone"; i++) {
    press(w.input, w.against >= 0 ? fence(w) : right);
    w.step();
  }
  expect(w.foes[0]!.doing).toBe("gone");
  expect(w.run.falls).toBe(0);
  const idle = world(YARD, GUARD);
  play(idle, [
    [right, 120],
    [0, 3000],
  ]);
  expect(idle.run.falls).toBeGreaterThan(0);
});
test("with the hour the last moment comes, once", () => {
  const w = world("S   \n####", {}, 59.99, true);
  const said = heard(w, [[0, 120]]);
  expect(said.has("dawn")).toBe(true);
  expect(w.minute).toBe(60);
  expect(w.run.runs).toBe(false);
});
test("the same keys lead to the same end, and a copy goes on like the first", () => {
  const go: Keys = [[right, 100], [right | leap, 8], [right, 60], [0, 30], [left, 50], [ember, 70]]; // prettier-ignore
  const [a, b, c] = [world(gap(3)), world(gap(3)), world(gap(3))];
  play(a, go);
  play(b, go);
  c.copy(a);
  expect(b.hero).toEqual(a.hero);
  play(a, go);
  play(c, go);
  expect(c.hero).toEqual(a.hero);
  expect(c.run.ember).toBe(a.run.ember);
});
