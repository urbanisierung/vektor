import { expect, test } from "vite-plus/test";
import { probe } from "./tub";
import { BALL, type BoatName, HZ, TUB_NAMES, TUBS, type Twist, TWIST_NAMES } from "./tuning";
import { type Crew, World } from "./world";
import { Mind } from "./bot";

const you: Crew = { name: "a", boat: "tug" };
const alone = (
  tub: "rolltop" | "sink" = "rolltop",
  twist: Twist = "none",
  boat: BoatName = "tug",
): World => {
  // prettier-ignore
  const world = new World({ tub, twist, seed: 3, seconds: 0, teams: [[{ name: "a", boat }], []] });
  world.doing.tick = -1e9;
  world.balls[0]!.away = true;
  return world;
};
const run = (world: World, ticks: number, each?: (i: number) => void): void => {
  for (let i = 0; i < ticks; i++) {
    each?.(i);
    world.step();
    world.eventCount = 0;
  }
};
/** How high one gets by a hop. */
const height = (world: World, hop: (i: number) => boolean): number => {
  const b = world.boats[0]!;
  let top = 0;
  run(world, 150, (i) => {
    b.input.hop = hop(i);
    top = Math.max(top, b.y);
  });
  return top;
};

test("in every tub a wall is where it is said to be", () => {
  for (const name of TUB_NAMES) {
    const { shape } = TUBS[name];
    expect(probe(shape, 0, 2, 0)).toBeGreaterThan(1);
    expect(probe(shape, 0, 3, shape.wide + 0.5)).toBeLessThan(0);
    expect(probe(shape, shape.long + 0.5, 5.4, 9)).toBeLessThan(0);
    // The pipes are open.
    expect(probe(shape, shape.long + 1, 1, 0)).toBeGreaterThan(0);
    expect(probe(shape, -shape.long - 1, 1, 0)).toBeGreaterThan(0);
  }
});
const speed = (boost: boolean): number => {
  const world = alone();
  const b = world.boats[0]!;
  b.stand(-15, 0, 1, 0);
  b.foam = 100;
  run(world, 75, () => Object.assign(b.input, { y: 1, boost }));
  return b.speed;
};
test("a boat sails, and burns foam to be faster", () => {
  expect(speed(false)).toBeGreaterThan(9);
  expect(speed(true)).toBeGreaterThan(speed(false) + 3);
});
test("with speed one gets up the wall and comes down again", () => {
  const world = alone();
  const b = world.boats[0]!;
  b.stand(0, -6, 0, 1);
  let top = 0;
  run(world, 150, () => {
    b.input.y = 1;
    top = Math.max(top, b.wall > 0.5 ? b.y : 0);
  });
  expect(top).toBeGreaterThan(3);
  run(world, 240, () => (b.input.y = 0));
  expect(b.y).toBeLessThan(2.5);
});
test("a held hop goes higher than a short one, and one from a crest highest", () => {
  const short = height(alone(), (i) => i === 5);
  const long = height(alone(), (i) => i >= 5 && i < 40);
  const world = alone();
  const b = world.boats[0]!;
  b.stand(0, 0, 1, 0);
  world.water.crescent(-5, 0, 1, 0, 2, 6);
  const crest = height(
    world,
    (i) => i > 1 && (i > 60 || world.water.at(b.x, b.z) > 0.6 || !b.held),
  );
  expect(long).toBeGreaterThan(short + 0.5);
  expect(crest).toBeGreaterThan(long + 1);
  expect(b.tally.crests).toBeGreaterThan(0);
});
test("a thump carries the ball away without a touch", () => {
  const world = alone();
  const b = world.boats[0]!;
  const ball = world.balls[0]!;
  b.stand(0, 0, 1, 0);
  world.put(ball, 6, BALL.radius * 0.7, 0);
  let near = 9;
  run(world, 90, (i) => {
    b.input.thump = i === 30;
    near = Math.min(near, ball.x - b.x);
  });
  expect(ball.x).toBeGreaterThan(9);
  expect(near).toBeGreaterThan(5);
  expect(b.tally.waves).toBe(1);
});
test("a ball in the pipe is a goal for those who shoot that way", () => {
  // prettier-ignore
  const world = new World({ tub: "rolltop", twist: "none", seed: 3, seconds: 60, teams: [[you], [you]] });
  run(world, 200);
  expect(world.phase).toBe("play");
  const ball = world.balls[0]!;
  world.put(ball, 21, 1.4, 0);
  ball.vx = 14;
  run(world, 40);
  expect(world.score).toEqual([1, 0]);
  expect(world.phase).toBe("goal");
  // Then everybody is back in place.
  run(world, 160);
  expect(world.phase).toBe("count");
  expect(Math.abs(ball.x)).toBeLessThan(0.1);
  expect(world.boats[0]!.x).toBeCloseTo(-world.boats[1]!.x, 1);
});
/** A goal of the first boat's side that the second touched last, `shotAgo` ticks after the first. */
const goal = (shotAgo: number): World => {
  // prettier-ignore
  const world = new World({ tub: "rolltop", twist: "none", seed: 3, seconds: 60, teams: [[you], [you]] });
  run(world, 200);
  const ball = world.balls[0]!;
  world.put(ball, 21, 1.4, 0);
  ball.vx = 14;
  ball.touched = [1, 0];
  ball.when = [world.tick, world.tick - shotAgo];
  run(world, 40);
  expect(world.score).toEqual([1, 0]);
  return world;
};
test("a shot that a defender only brushes is still the shooter's goal", () => {
  const brushed = goal(60);
  expect([brushed.last.own, brushed.last.who]).toEqual([false, 0]);
  expect(brushed.boats[0]!.tally.goals).toBe(1);
  // Long after the last shot it is the defender's own.
  const own = goal(600);
  expect([own.last.own, own.last.who]).toEqual([true, 1]);
  expect(own.boats[0]!.tally.goals).toBe(0);
});
test("without a winner it goes on until the next goal", () => {
  // prettier-ignore
  const world = new World({ tub: "sink", twist: "none", seed: 3, seconds: 5, teams: [[you], [you]] });
  run(world, 8.1 * HZ);
  expect(world.golden).toBe(true);
  expect(world.phase).toBe("play");
  world.put(world.balls[0]!, -20, 1.4, 0);
  world.balls[0]!.vx = -14;
  run(world, 200);
  expect(world.phase).toBe("over");
  expect(world.score).toEqual([0, 1]);
});
const of = (twist: Twist): World =>
  new World({ tub: "hotel", twist, seed: 1, seconds: 60, teams: [[you], [you]] });

test("soap gets smaller, two balls are two, a giant is one", () => {
  // prettier-ignore
  const soap = of("soap");
  const before = soap.balls[0]!.radius;
  run(soap, 900);
  expect(soap.balls[0]!.radius).toBeLessThan(before - 0.15);
  expect(of("two").balls.length).toBe(2);
  expect(of("giant").balls[0]!.radius).toBeGreaterThan(2);
});
test("whatever is played, nothing leaves the tub and every number is one", () => {
  for (const [i, twist] of TWIST_NAMES.entries()) {
    const tub = TUB_NAMES[i % 5]!;
    // prettier-ignore
    const world = new World({ tub, twist, seed: i, seconds: 60, teams: [[you, { name: "b", boat: "sub" }], [{ name: "c", boat: "nut" }, { name: "d", boat: "sponge" }]] });
    const all = world.boats.map((b) => new Mind(b, 1 + (b.index % 3), i));
    const { long, wide, top } = world.tub.shape;
    run(world, 1500, () => {
      for (const m of all) m.think(world);
      for (const o of [...world.boats, ...world.balls]) {
        if ("away" in o && o.away) continue;
        if (!(Math.abs(o.x) < long + 7 && Math.abs(o.z) < wide + 1.2 && o.y > -3 && o.y < top + 1.5)) throw new Error(`${tub} ${twist}: ${o.x} ${o.y} ${o.z}`); // prettier-ignore
      }
    });
    expect(world.water.h.every((h) => Math.abs(h) < 6)).toBe(true);
  }
}, 60_000);
