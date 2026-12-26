import { expect, test } from "vite-plus/test";
import { createRumble, type Feeling } from "./rumble";

const calm = (): Feeling => ({ kerb: 0, slip: 0, lock: 0, rough: 0, hit: 0, shift: 0 });

function fake(effects?: string[]) {
  const played: { type: string; params: Record<string, number> }[] = [];
  let resets = 0;
  const actuator = {
    effects,
    playEffect(type: string, params: Record<string, number>) {
      played.push({ type, params: { ...params } });
      return Promise.reject(new Error("no"));
    },
    reset() {
      resets++;
      return Promise.resolve();
    },
  };
  const pad = { vibrationActuator: actuator } as unknown as Gamepad;
  return { pad, played, resets: () => resets };
}

test("nothing is sent while all is still", () => {
  const rumble = createRumble();
  const it = fake();
  for (let i = 0; i < 20; i++) rumble.update(1 / 60, it.pad, calm(), 1);
  expect(it.played).toEqual([]);
  expect(it.resets()).toBe(0);
});

test("sends about every 80 ms, a little longer than that, and stops once", () => {
  const rumble = createRumble();
  const it = fake();
  for (let i = 0; i < 60; i++) rumble.update(1 / 60, it.pad, { ...calm(), slip: 1 }, 1);
  expect(it.played.length).toBeGreaterThanOrEqual(10);
  expect(it.played.length).toBeLessThanOrEqual(13);
  expect(it.played[0]!.type).toBe("dual-rumble");
  expect(it.played[0]!.params["duration"]).toBeGreaterThan(80);
  expect(it.played[0]!.params["weakMagnitude"]).toBeGreaterThan(0);
  expect(it.played[0]!.params["strongMagnitude"]).toBe(0);
  for (let i = 0; i < 60; i++) rumble.update(1 / 60, it.pad, calm(), 1);
  expect(it.resets()).toBe(1);
});

test("a hit is a kick that dies away, felt at once", () => {
  const rumble = createRumble();
  const it = fake();
  rumble.update(1 / 60, it.pad, { ...calm(), slip: 0.2 }, 1);
  rumble.update(1 / 60, it.pad, { ...calm(), hit: 1 }, 1);
  expect(it.played).toHaveLength(2);
  expect(it.played[1]!.params["strongMagnitude"]).toBeGreaterThan(0.8);
  for (let i = 0; i < 60; i++) rumble.update(1 / 60, it.pad, calm(), 1);
  expect(it.resets()).toBe(1);
});

test("triggers carry wheelspin on the right and lock-up on the left", () => {
  const rumble = createRumble();
  const it = fake(["dual-rumble", "trigger-rumble"]);
  rumble.update(1 / 60, it.pad, { ...calm(), slip: 1 }, 0.5);
  expect(it.played[0]!.type).toBe("trigger-rumble");
  expect(it.played[0]!.params["rightTrigger"]).toBeGreaterThan(0);
  expect(it.played[0]!.params["leftTrigger"]).toBe(0);
});

test("strength 0, no pad and no actuator are all silent", () => {
  const rumble = createRumble();
  const it = fake();
  rumble.update(1 / 60, it.pad, { ...calm(), hit: 1 }, 0);
  rumble.update(1 / 60, null, { ...calm(), hit: 1 }, 1);
  rumble.update(1 / 60, {} as Gamepad, { ...calm(), hit: 1 }, 1);
  expect(it.played).toEqual([]);
});
