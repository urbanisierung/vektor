import { describe, expect, test } from "vite-plus/test";
import { defaultSettings } from "../settings";
import { createPad, deadzone, turnLook } from "./pad";

const pad = (down: readonly number[] = [], axes = [0, 0, 0, 0]): Gamepad =>
  ({
    axes,
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })),
  }) as unknown as Gamepad;

describe("gamepad", () => {
  test("small stick noise is no movement, and the travel stays continuous", () => {
    expect(deadzone(0.1)).toBe(0);
    expect(deadzone(1)).toBe(1);
    expect(deadzone(-1)).toBe(-1);
    expect(deadzone(0.17)).toBeLessThan(0.05);
  });

  test("the right stick turns the look, with sensitivity and invert", () => {
    const look = { yaw: 0, pitch: 0 };
    const settings = defaultSettings(false);
    turnLook(look, pad([], [0, 0, 1, 1]), 0.1, settings);
    expect(look.yaw).toBeLessThan(0);
    expect(look.pitch).toBeLessThan(0);
    const fast = { yaw: 0, pitch: 0 };
    turnLook(fast, pad([], [0, 0, 1, 1]), 0.1, { sensitivity: 2, invertY: true });
    expect(fast.yaw).toBeCloseTo(look.yaw * 2);
    expect(fast.pitch).toBeCloseTo(-look.pitch * 2);
    for (let i = 0; i < 100; i++) turnLook(look, pad([], [0, 0, 0, 1]), 0.1, settings);
    expect(look.pitch).toBe(-1.54);
  });

  test("a button is reported once per press", () => {
    let now: Gamepad | null = pad([0, 9]);
    const gamepad = createPad(() => [now]);
    expect(gamepad.read()).toBe(now);
    expect(gamepad.pressed()).toEqual(["use", "pause"]);
    expect(gamepad.pressed()).toEqual([]);
    now = pad([2, 3, 4, 5, 1]);
    expect(gamepad.pressed()).toEqual(["back", "phone", "book", "hint", "map"]);
    now = null;
    expect(gamepad.pressed()).toEqual([]);
  });
});
