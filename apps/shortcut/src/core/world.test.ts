import { expect, test } from "vite-plus/test";
import { Mode } from "./beast";
import { playOut } from "./bot";
import { LEVELS, nightOf } from "./levels";
import { BARE, BLADES, SCENT, sec, SPRINKLER } from "./tuning";
import { type Night, World } from "./world";

const make = (maze: string, more: Partial<Night> = {}): World =>
  new World({ maze, goal: { kind: "mow" }, seed: 3, ...more });
/** Holds the stick for so many steps. */
function hold(w: World, x: number, y: number, steps: number, button = false): string[] {
  const said: string[] = [];
  Object.assign(w.mowers[0]!.input, { x, y, button });
  for (let i = 0; i < steps; i++) {
    w.step();
    for (let k = 0; k < w.eventCount; k++) said.push(w.events[k]!.what);
    w.eventCount = 0;
  }
  return said;
}
const ROOM = `
###########
#@ . . . .#
# - - - - #
#. . . . .#
###########`;

test("long grass is slow, short grass is quick", () => {
  const w = make(ROOM);
  hold(w, 1, 0, 240);
  const there = w.mowers[0]!.x;
  expect(there).toBeGreaterThan(2);
  const long = w.tick;
  while (w.mowers[0]!.x > 0.01) hold(w, -1, 0, 1);
  expect(w.tick - long).toBeLessThan(long * 0.75);
});
test("a corner that is asked for early or a little late is taken", () => {
  const lanes = ROOM.replace("# - - - - #", "# --- --- #");
  // The way down is at 0, 2 and 4: asked for between, it is remembered until the corner.
  for (const [asked, taken] of [
    [0.3, 0],
    [1.72, 2],
    [2.3, 2],
    [3.75, 4],
  ] as const) {
    const w = make(lanes);
    while (w.mowers[0]!.x < asked) hold(w, 1, 0, 1);
    hold(w, 0, 1, 90);
    expect([w.mowers[0]!.x, w.mowers[0]!.y], `asked at ${asked}`).toEqual([taken, 1]);
  }
  const w = make(ROOM);
  while (w.mowers[0]!.x < 3.65) hold(w, 1, 0, 1);
  hold(w, 0, 1, 60);
  expect([w.mowers[0]!.x, w.mowers[0]!.y > 0.5]).toEqual([4, true]);
});
test("hidden in long grass, seen on short", () => {
  const w = make(ROOM);
  hold(w, 1, 0, 40);
  expect(w.mowers[0]!.hidden).toBe(true);
  hold(w, -1, 0, 90);
  expect(w.mowers[0]!.hidden).toBe(false);
});
const HIDEOUT = `
#############
#@ . . . . f#
# - - - - - #
#. . . . . .#
#############`;
/** Blades up in the second patch, and the fox stands so far away, hunting. */
function hide(far: number): [World, string[]] {
  const w = make(HIDEOUT);
  w.calm = true;
  hold(w, 1, 0, 30, true);
  const b = w.beasts[0]!;
  b.stand(w.mowers[0]!.next + far);
  b.mode = Mode.hunt;
  b.wait = sec(1);
  return [w, hold(w, 1, 0, 1, true)];
}
test("one vanishes in long grass, unless somebody is right behind", () => {
  const [near] = hide(3);
  near.mowers[0]!.deep = false;
  near.beasts[0]!.x = near.mowers[0]!.x + 1;
  near.beasts[0]!.y = near.mowers[0]!.y;
  near.step();
  expect([near.mowers[0]!.deep, near.mowers[0]!.watched]).toEqual([false, true]);
  const [w] = hide(3);
  expect([w.mowers[0]!.deep, w.mowers[0]!.noise]).toEqual([true, 0]);
  hold(w, 0, 0, 1);
  expect(w.mowers[0]!.deep).toBe(false);
});
test("whoever has vanished is walked past, and the hunt is lost", () => {
  const [w] = hide(3);
  const b = w.beasts[0]!;
  b.stand(w.mowers[0]!.at);
  const said = hold(w, 0, 0, 1, true);
  expect(said).toContain("lose");
  expect(said).toContain("pass");
  expect([w.catches, b.mode]).toEqual([0, Mode.look]);
  // The mole feels where one is.
  const m = make(HIDEOUT.replace("f#", "m#"));
  m.calm = true;
  hold(m, 1, 0, 30, true);
  m.beasts[0]!.stand(m.mowers[0]!.at);
  m.beasts[0]!.mode = Mode.look;
  expect(hold(m, 0, 0, 1, true)).toContain("caught");
});
test("the engine coughs after a while, and that gives it away", () => {
  const [w] = hide(3);
  const said = hold(w, 0, 0, sec(12), true);
  expect(said).toContain("cough");
  expect(w.mowers[0]!.watched || w.mowers[0]!.deep).toBe(true);
});
test("blades up cut nothing, leave no track and are quiet", () => {
  const w = make(ROOM);
  hold(w, 1, 0, 100, true);
  expect(w.mown).toBe(0);
  expect(Math.max(...w.scent)).toBe(0);
  expect(w.mowers[0]!.noise).toBeLessThan(2);
});
test("the whetstone gives sharp blades, a clip makes them blunter", () => {
  const w = make(`
###########
#@ S . f .#
# - - - - #
#. . . . .#
###########`);
  const said = hold(w, 1, 0, 45);
  expect(said).toContain("sharp");
  const m = w.mowers[0]!;
  const b = w.beasts[0]!;
  const before = m.sharp;
  b.stand(m.at);
  expect(hold(w, 1, 0, 1)).toContain("clip");
  expect(before - m.sharp).toBeGreaterThanOrEqual(BLADES.clip);
  expect(b.ball).toBeGreaterThan(sec(9));
  hold(w, 0, 0, BLADES.ball + 5);
  expect(b.ball).toBe(0);
});
test("three catches end it, and the grass stays mown in between", () => {
  const w = make(ROOM.replace(". . . . .#\n####", "f . . . .#\n####"));
  hold(w, 1, 0, 90);
  const { mown } = w;
  expect(mown).toBeGreaterThan(0);
  for (let i = 1; i <= 3; i++) {
    w.mowers[0]!.spared = 0;
    w.beasts[0]!.mode = Mode.roam;
    w.beasts[0]!.stand(w.mowers[0]!.at);
    hold(w, 0, 0, 1);
    expect(w.catches).toBe(i);
    hold(w, 0, 0, sec(2));
    expect(w.mown).toBe(mown);
    if (i < 3) hold(w, 1, 0, 1);
  }
  expect(w.phase).toBe("lost");
});
test("the fox follows a track and water washes it away", () => {
  const track = `
#################
#. . . . . . w .#
# ------------- #
#@ . . . . . . .#
#################`;
  const w = make(track);
  hold(w, 1, 0, 200);
  const fresh = [...w.scent].filter((s) => s > w.tick - SCENT).length;
  expect(fresh).toBeGreaterThan(3);
  hold(w, 0, 0, SPRINKLER.cycle);
  expect(w.scent[8 + 6]).toBe(0);
});
test("a boar goes through a thin hedge and not through a wall", () => {
  const w = make(`
#########
#. .|. b#
# - - - #
#@ . . .#
#########`);
  const b = w.beasts[0]!;
  Object.assign(b, { hurry: true, mode: Mode.hunt, face: 2 });
  const said = hold(w, 1, 0, 60);
  expect(said).toContain("break");
  expect(w.maze.open[1]! & 1).toBe(1);
  expect(w.breaks).toBe(1);
});
test("flowers that fall end a picture", () => {
  const w = make(`
###########
#@ * * . .#
# - - - - #
#. . . . .#
###########`, { goal: { kind: "picture", spare: 1 } }); // prettier-ignore
  hold(w, 1, 0, 200);
  expect([w.flowersLost, w.phase]).toEqual([2, "lost"]);
});
test("the bumper saves once", () => {
  const w = make(ROOM.replace(". . . . .#\n####", ". . . . f#\n####"), { fitted: { ...BARE, bumper: 1 } }); // prettier-ignore
  hold(w, 1, 0, 1);
  w.beasts[0]!.stand(w.mowers[0]!.at);
  expect(hold(w, 1, 0, 1)).toContain("bump");
  expect(w.catches).toBe(0);
});
test("all 40 nights are finished by the computer, without any part, the same each time", () => {
  for (const [i, l] of LEVELS.entries()) {
    let [won, first] = [false, 0];
    for (let s = 0; s < 6 && !won; s++) {
      const w = new World(nightOf(l, { seed: s * 131 + 7 }));
      first = playOut(w);
      won = w.phase === "won";
      if (won && i % 8 === 0) expect(playOut(new World(nightOf(l, { seed: s * 131 + 7 })))).toBe(first); // prettier-ignore
    }
    expect(won, l.id).toBe(true);
  }
}, 60_000);
test("whoever hides is caught less", () => {
  let [hides, shows] = [0, 0];
  for (const id of ["parterre-5", "kitchen-5", "kitchen-7", "terraces-6", "glasshouse-5", "lawn-7"])
    for (let s = 0; s < 5; s++)
      for (const vanishes of [true, false]) {
        const w = new World(
          nightOf(
            LEVELS.find((l) => l.id === id)!,
            { seed: s * 131 + 7 },
          ),
        );
        playOut(w, { hides: vanishes });
        if (vanishes) hides += w.catches;
        else shows += w.catches;
      }
  expect(hides).toBeLessThan(shows * 0.75);
}, 60_000);
/** How far a led fox comes in 50 steps. */
function dash(button: boolean): number {
  const w = make(HIDEOUT, { led: true });
  const b = w.beasts[0]!;
  hold(w, 0, 1, 1);
  Object.assign(b.input, { x: -1, y: 0, button });
  hold(w, 0, 0, 50);
  return 5 - b.x;
}
test("a fox that a player leads sprints at its button", () => {
  expect(dash(true)).toBeGreaterThan(dash(false) * 1.2);
});
test("whoever leads the animal can catch the mower, also one that has vanished", () => {
  const w = make(HIDEOUT, { led: true });
  hold(w, 1, 0, 30, true);
  w.beasts[0]!.stand(w.mowers[0]!.at);
  expect(hold(w, 0, 0, 1, true)).toContain("caught");
});
