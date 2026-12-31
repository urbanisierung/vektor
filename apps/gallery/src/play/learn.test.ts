import { expect, test } from "vite-plus/test";
import { stops } from "../art/hang";
import { boxes, buildingBlocks } from "../build/solids";
import type { Hour } from "../build/hours";
import { CABIN, inCabin } from "../places/lift";
import { LIFT, local, roomAt, START } from "../plan";
import { createWalk, Walk } from "../walk/walk";
import { aimed } from "./aim";
import { createCloser } from "./closer";
import { createHunt, DETAILS } from "./hunt";
import { FACES, keyGroups, lessonSteps, type Visit } from "./learn";

const DT = 1 / 60;
const FOV = 1.1;

/** A visitor with real feet, eyes and hunt; lamps and voice are only switches here. */
function visit() {
  const sim = createWalk(boxes(buildingBlocks()), START);
  const closer = createCloser();
  const hunt = createHunt();
  const all = stops();
  const picture = all.find((s) => s.work.id === FACES)!;
  let yaw = 0;
  const own: { -readonly [K in keyof Visit]: Visit[K] } = {
    get x() {
      return sim.floats[Walk.pos]!;
    },
    get z() {
      return sim.floats[Walk.pos + 2]!;
    },
    metres: 0,
    get aim() {
      return aimed(all, roomAt(own.x, own.z), own.x, own.z, yaw)?.work.id ?? null;
    },
    get close() {
      return closer.stop?.work.id ?? null;
    },
    get distance() {
      return closer.distance;
    },
    speaking: false,
    huntOpen: false,
    found: hunt.found,
    hour: "day" as Hour,
    torch: false,
    get inLift() {
      return inCabin(LIFT, own.x, own.z);
    },
    stand() {
      closer.leave();
      tick(80);
      const [x, , z] = local([picture.at[0], 0, picture.at[2]], picture.yaw, 0, 0, 2);
      ({ yaw } = picture);
      sim.place({ at: [x, 0, z], yaw });
      sim.view(1);
    },
    open() {
      own.stand();
      closer.to(picture, FOV, 16 / 9, 900);
    },
    away() {
      closer.leave();
      tick(80);
    },
  };
  const eye = [new Float32Array(3), new Float32Array(3)] as const;
  const tick = (n = 1, ahead = 0): void => {
    for (let i = 0; i < n; i++) {
      sim.setControls({ x: 0, y: ahead, buttons: 0, yaw, pitch: 0 });
      sim.step();
      sim.view(1);
      own.metres = sim.floats[Walk.bob]!;
      closer.apply(DT, eye[0], eye[1]);
      if (closer.stop)
        hunt.look(
          DT,
          closer.stop.work.id,
          closer.u,
          closer.v,
          (closer.distance * Math.tan(FOV / 2)) / (2 * picture.half[1]),
          picture.half[0] / picture.half[1],
        );
    }
  };
  const walk = (...way: [number, number][]): void => {
    for (const [tx, tz] of way)
      for (let i = 0; i < 1200 && Math.hypot(tx - own.x, tz - own.z) > 0.4; i++) {
        yaw = Math.atan2(own.x - tx, own.z - tz);
        tick(1, 1);
      }
  };
  tick();
  const cat = DETAILS.find((d) => d.work === FACES)!;
  const deeds: (() => void)[] = [
    () => tick(150, 1),
    () => {
      walk([0, 2], [0, -8], [5, -18], [7, picture.at[2]]);
      ({ yaw } = picture);
      tick(30);
    },
    () => closer.to(picture, FOV, 16 / 9, 900),
    () => {
      closer.zoom(20);
      tick(120);
    },
    () => (own.speaking = true),
    () => (own.huntOpen = true),
    () => {
      own.huntOpen = false;
      closer.zoom(20);
      for (let i = 0; i < 200; i++) {
        closer.pan((cat.u - closer.u) * 0.2, (cat.v - closer.v) * 0.2, FOV);
        tick();
      }
    },
    () => (own.hour = "night"),
    () => (own.torch = !own.torch),
    () => {
      own.away();
      walk([5, -14], [0, -8], [0, 2], [-4, 5], [-7.6, 4.6]);
      const [x, , z] = local(
        [LIFT.at[0], 0, LIFT.at[2]],
        LIFT.yaw,
        0,
        0,
        (CABIN.back + CABIN.front) / 2,
      );
      walk([x, z]);
    },
  ];
  return { own, deeds, tick, steps: lessonSteps(own) };
}

test("the tour: every step waits for the visitor, and ends when it is done", () => {
  const { own, deeds, steps, tick } = visit();
  expect(steps).toHaveLength(deeds.length);
  for (const [i, step] of steps.entries()) {
    const [x, z] = [own.x, own.z];
    step.begin?.();
    if (i) {
      tick();
      expect(
        Math.hypot(own.x - x, own.z - z),
        `${step.title} goes on from where one is`,
      ).toBeLessThan(1);
    }
    for (let t = 0; t < 60; t++) {
      tick();
      expect(Number(step.done(DT)), `${step.title} waits`).toBeLessThan(1);
    }
    deeds[i]!();
    expect(Number(step.done(DT)), step.title).toBeGreaterThanOrEqual(1);
  }
});

test("each step can be begun by itself, right after the first", () => {
  for (let i = 1; i < 10; i++) {
    const { deeds, steps, tick } = visit();
    steps[0]!.begin?.();
    steps[i]!.begin?.();
    tick(5);
    expect(Number(steps[i]!.done(DT)), `${steps[i]!.title} waits`).toBeLessThan(1);
    deeds[i]!();
    expect(Number(steps[i]!.done(DT)), steps[i]!.title).toBeGreaterThanOrEqual(1);
  }
});

test("the page of keys knows every device", () => {
  const rows = keyGroups().flatMap((g) => g.rows);
  for (const device of ["keys", "pad", "touch"] as const)
    expect(rows.filter((r) => r[device]).length, device).toBeGreaterThan(7);
});
