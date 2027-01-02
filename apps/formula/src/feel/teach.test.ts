import { createWheel } from "@vektor/racing";
import { beforeEach, expect, test } from "vite-plus/test";
import { prefs } from "./prefs";
import { createTeacher } from "./teach";

beforeEach(() => void (prefs.wheel = null));

function desk(...axes: number[]) {
  const wheel = createWheel();
  const teacher = createTeacher();
  const asked: string[] = [];
  const pad = { id: "MOZA R9 Base", axes } as unknown as Gamepad;
  /** An axis goes there; the page looks. */
  const move = async (axis: number, to: number): Promise<void> => {
    axes[axis] = to;
    for (let i = 0; i < 3; i++) {
      wheel.read(pad);
      teacher.read(wheel, pad);
      await new Promise((done) => setTimeout(done));
    }
  };
  return { wheel, teacher, asked, move, ask: (role: string) => void asked.push(role) };
}

test("wheel and both pedals, wherever their axes are, and all of it is saved", async () => {
  // Steering on 3, throttle on 0 from 1 to -1, brake on 1 from -1 to 1.
  const t = desk(1, -1, 0, 0.01);
  expect(t.teacher.here).toBe(false);
  await t.move(3, 0.02);
  expect(t.teacher.here).toBe(true);
  const done = t.teacher.teach(t.ask);
  await t.move(3, 0.6);
  expect(t.asked).toEqual(["steer"]);
  await t.move(3, 0.02);
  expect(t.asked).toEqual(["steer", "throttle"]);
  await t.move(0, -1);
  // Still down: nothing new is asked.
  expect(t.asked).toHaveLength(2);
  await t.move(0, 1);
  // The same pedal once more is no brake.
  await t.move(0, -1);
  await t.move(0, 1);
  expect(t.asked).toEqual(["steer", "throttle", "brake", "brake"]);
  await t.move(1, 1);
  await t.move(1, -1);
  expect(await done).toBe(true);
  expect(prefs.wheel).toMatchObject({
    steer: { axis: 3, full: 1 },
    throttle: { axis: 0, rest: 1, full: -1 },
    brake: { axis: 1, rest: -1, full: 1 },
  });
  await t.move(1, 0);
  expect([t.wheel.throttle, t.wheel.brake]).toEqual([0, 0.5]);
});

test("who leaves in the middle keeps what they had", async () => {
  const t = desk(0.01, 0, 1, 0, 0, 1);
  await t.move(0, 0);
  const before = t.wheel.map;
  const done = t.teacher.teach(t.ask);
  await t.move(1, 0.9);
  t.teacher.cancel();
  expect(await done).toBe(false);
  expect(prefs.wheel).toBe(null);
  expect(t.wheel.map).toEqual(before);
});
