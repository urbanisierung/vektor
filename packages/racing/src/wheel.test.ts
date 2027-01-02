import { expect, test } from "vite-plus/test";
import { createWheel, isWheel, type WheelMap } from "./wheel";

const pad = (...axes: number[]) => ({ id: "Logitech G29", axes }) as unknown as Gamepad;

test("knows wheels by name and by maker, and leaves controllers alone", () => {
  for (const id of [
    "Logitech G29 Driving Force Racing Wheel (Vendor: 046d Product: c24f)",
    "046d-c29b-G27 Racing Wheel",
    "Thrustmaster T300RS Racing wheel",
    "FANATEC CSL DD (Vendor: 0eb7 Product: 0020)",
    "MOZA R9 Base (Vendor: 346e Product: 0002)",
    "Unknown (Vendor: 044f Product: b66e)",
  ])
    expect(isWheel(id), id).toBe(true);
  for (const id of [
    "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)",
    "DualSense Wireless Controller (Vendor: 054c Product: 0ce6)",
    "Logitech Gamepad F310 (Vendor: 046d Product: c21d)",
    "T.16000M Joystick (Vendor: 044f Product: b10a)",
  ])
    expect(isWheel(id), id).toBe(false);
});

test("an untouched pedal is not half pressed", () => {
  const wheel = createWheel();
  wheel.read(pad(0, 0, 0, 0, 0, 0));
  expect([wheel.throttle, wheel.brake]).toEqual([0, 0]);
  // The first event brings every axis: pedals at their rest, whichever end that is.
  wheel.read(pad(0.1, 0, -1, 0, 0, 1));
  expect([wheel.throttle, wheel.brake]).toEqual([0, 0]);
  wheel.read(pad(0.1, 0, 1, 0, 0, 0));
  expect(wheel.throttle).toBe(1);
  expect(wheel.brake).toBeCloseTo(0.5, 1);
});

test("steering is linear and full at `lock` of the turn", () => {
  const wheel = createWheel();
  wheel.read(pad(0.225));
  expect(wheel.steer).toBeCloseTo(0.5, 1);
  wheel.read(pad(-0.9));
  expect(wheel.steer).toBe(-1);
  wheel.read(pad(0.001));
  expect(wheel.steer).toBe(0);
});

test("teaching takes the axis that moves furthest, and the map can be saved", async () => {
  const wheel = createWheel();
  const taught = wheel.teach("brake");
  // All zero until the first event, which must not count as a move.
  wheel.read(pad(0, 0, 0, 0));
  wheel.read(pad(0.01, -1, -1, 1));
  wheel.read(pad(0.05, -0.2, -1, 1));
  wheel.read(pad(0.05, 0.4, -0.9, 1));
  const map = await taught;
  expect(map.brake).toMatchObject({ axis: 1, rest: -1, full: 1 });
  const again = createWheel();
  again.use(JSON.parse(JSON.stringify(map)) as WheelMap);
  again.read(pad(0, 0, 0, 0));
  expect(again.brake).toBe(0);
  again.read(pad(0, -1, -1, 1));
  again.read(pad(0, 0, -1, 1));
  expect(again.brake).toBeCloseTo(0.5, 1);
});

test("teaching the wheel learns which way is right", async () => {
  const wheel = createWheel();
  const taught = wheel.teach("steer");
  wheel.read(pad(0, 0));
  wheel.read(pad(0, -0.4));
  expect((await taught).steer).toMatchObject({ axis: 1, full: -1 });
  wheel.read(pad(0, -0.45));
  expect(wheel.steer).toBeCloseTo(1, 5);
});

test("the share of the turn that is full lock can be the player's own, up to one to one", () => {
  const wheel = createWheel();
  wheel.read(pad(0.3));
  expect(wheel.turned(1)).toBeCloseTo(0.3, 5);
  expect(wheel.turned(0.6)).toBeCloseTo(0.5, 5);
  expect(wheel.turned(0.2)).toBe(1);
  // The map's own is untouched by it.
  expect(wheel.steer).toBeCloseTo(0.3 / 0.45, 5);
});
