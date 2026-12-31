import { beforeEach, describe, expect, it } from "vite-plus/test";
import { draw } from "../core/hand";
import { World } from "../core/world";
import { BOW, Show } from "./show";

let world: World;
let show: Show;
/** Seconds go by; says how often the hand pressed on the train. */
const wait = (seconds: number, busy = false): { shown: number; pressed: number } => {
  let [shown, pressed] = [0, 0];
  for (let i = 0; i < seconds * 60; i++) {
    world.step();
    for (const event of world.events) show.saw(event);
    world.events.length = 0;
    show.update(1 / 60, busy);
    if (show.on) shown++;
    if (show.on && show.down) pressed++;
  }
  return { shown, pressed };
};
const tapTrain = (): void => {
  const at = world.trains[0]!.bodies[0]!.pos;
  world.tap([at[0]!, 20, at[2]!], [0, -1, 0]);
};

beforeEach(() => {
  world = new World();
  world.events.length = 0;
  show = new Show(world);
});

describe("the hand that shows how", () => {
  it("draws a line from the end of the track until the child draws one", () => {
    expect(wait(1).shown).toBe(0);
    expect(wait(20).shown).toBeGreaterThan(300);
    expect(show.step).toBe("draw");
    draw(world, [...BOW]);
    wait(0.1);
    expect(show.step).toBe("tap");
  });

  it("then taps on the train, wherever it drives, until the child does", () => {
    draw(world, [...BOW]);
    // First one sees that the train sets off.
    expect(wait(2).shown).toBe(0);
    expect(wait(8).pressed).toBeGreaterThan(20);
    const at = world.trains[0]!.bodies[0]!.pos;
    show.update(0, false);
    if (show.on) expect(Math.hypot(show.at[0] - at[0]!, show.at[2] - at[2]!)).toBeLessThan(0.1);
    expect(show.step).toBe("tap");
    tapTrain();
    wait(0.1);
    expect(show.step).toBe("ride");
  });

  it("then points at the button to get in, and is done for good", () => {
    draw(world, [...BOW]);
    tapTrain();
    wait(5);
    expect(show.step).toBe("ride");
    expect(show.done).toBe(false);
    show.rode();
    expect(show.step).toBeNull();
    expect(show.done).toBe(true);
    expect(wait(10).shown).toBe(0);
  });

  it("stays away while the child does something", () => {
    expect(wait(20, true).shown).toBe(0);
    expect(wait(3).shown).toBe(0);
    expect(wait(8).shown).toBeGreaterThan(0);
  });

  it("does not show what the child has found out alone", () => {
    show.rode();
    tapTrain();
    wait(0.1);
    draw(world, [...BOW]);
    wait(0.1);
    expect(show.done).toBe(true);
  });

  it("shows only the first line in an empty room to one who knows the rest", () => {
    show = new Show(world, true);
    expect(show.step).toBe("draw");
    draw(world, [...BOW]);
    wait(0.1);
    expect(show.step).toBeNull();
  });

  it("begins again when a grown-up asks for it", () => {
    show = new Show(world, true);
    draw(world, [...BOW]);
    wait(0.1);
    show.again();
    expect(show.step).toBe("draw");
    expect(show.done).toBe(false);
  });
});
