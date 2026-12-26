import { describe, expect, it } from "vite-plus/test";
import { createRepeat, navOfKey, NavBit, padNav } from "./input";

describe("keys in a menu", () => {
  it("move, confirm and go back", () => {
    expect(navOfKey("ArrowUp")).toBe("up");
    expect(navOfKey("KeyA")).toBe("left");
    expect(navOfKey("Space")).toBe("ok");
    expect(navOfKey("Enter")).toBe("ok");
    expect(navOfKey("Backspace")).toBe("back");
    expect(navOfKey("Escape")).toBe("back");
    expect(navOfKey("KeyC")).toBeNull();
  });
});

const buttons = (...down: number[]) =>
  Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) }));

describe("gamepad in a menu", () => {
  it("reads d-pad, stick, A, B and Start", () => {
    expect(padNav(buttons(12), [0, 0])).toBe(NavBit.up);
    expect(padNav(buttons(), [0.9, 0])).toBe(NavBit.right);
    expect(padNav(buttons(), [0.2, 0.9])).toBe(NavBit.down);
    expect(padNav(buttons(0), [0, 0])).toBe(NavBit.ok);
    expect(padNav(buttons(9), [0, 0])).toBe(NavBit.back);
  });
  it("fires once, repeats directions only, and ignores what was held before", () => {
    const got: string[] = [];
    const repeat = createRepeat();
    const emit = (nav: string) => got.push(nav);
    repeat(NavBit.down | NavBit.ok, 0, emit);
    repeat(NavBit.down | NavBit.ok, 0.2, emit);
    expect(got).toEqual(["down", "ok"]);
    repeat(NavBit.down | NavBit.ok, 0.45, emit);
    repeat(NavBit.down | NavBit.ok, 0.6, emit);
    expect(got).toEqual(["down", "ok", "down", "down"]);
    repeat(0, 0.7, emit);
    repeat(NavBit.ok, 0.8, emit);
    expect(got.at(-1)).toBe("ok");
  });
});
