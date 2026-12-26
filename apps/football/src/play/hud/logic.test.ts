import { describe, expect, it, test } from "vite-plus/test";
import {
  clockText,
  keyName,
  kicksOf,
  nextTeach,
  project,
  restartHint,
  Teach,
  teachText,
  scoredOf,
} from "./logic";
import { DEFAULTS } from "../settings";

test("clock runs in mm:ss and stops at the end of a half in added time", () => {
  expect(clockText(0, 0, 0)).toBe("00:00");
  expect(clockText(754.9, 0, 0)).toBe("12:34");
  expect(clockText(2790, 0, 2)).toBe("45:00 +2");
  expect(clockText(2750, 1, 0)).toBe("45:50");
  expect(clockText(5460, 1, 3)).toBe("90:00 +3");
  expect(clockText(6310, 2, 0)).toBe("105:00 +1");
});

test("a point in front of the camera lands on the screen, one behind it nowhere", () => {
  const camera = { position: [0, 0, 10], target: [0, 0, 0], fov: Math.PI / 2, roll: 0 };
  const out = new Float32Array(2);
  expect(project(out, camera, 800, 400, 0, 0, 0)).toBe(true);
  expect([...out]).toEqual([400, 200]);
  project(out, camera, 800, 400, 10, 10, 0);
  expect(out[0]).toBeCloseTo(600);
  expect(out[1]).toBeCloseTo(0);
  expect(project(out, camera, 800, 400, 0, 0, 20)).toBe(false);
});

test("restart hints name the buttons of the device", () => {
  expect(restartHint(2, "keys", DEFAULTS)).toBe("Throw-in: aim with the arrows, S throws");
  expect(restartHint(4, "pad", DEFAULTS)).toBe(
    "Corner: aim with the stick, B or X crosses, A plays short",
  );
  expect(restartHint(6, "touch", DEFAULTS)).toBe(
    "Penalty: aim with the stick, hold Shoot and let go",
  );
  expect(restartHint(1, "keys", DEFAULTS)).toBeNull();
});

test("on a touch screen the long ball has a button of its own", () => {
  expect(restartHint(4, "touch", DEFAULTS)).toBe(
    "Corner: aim with the stick, Lob crosses, Pass plays short",
  );
  expect(restartHint(3, "touch", DEFAULTS)).toBe("Goal kick: Pass short, Lob long");
});

test("key names are words", () => {
  expect(["KeyS", "ShiftLeft", "ArrowUp", "Digit2", "Space"].map(keyName)).toEqual([
    "S",
    "Shift",
    "Up",
    "2",
    "Space",
  ]);
});

test("shootout dots show the last five kicks", () => {
  expect(kicksOf(0)).toEqual(["", "", "", "", ""]);
  expect(kicksOf(2 | (0b10 << 8))).toEqual(["miss", "in", "", "", ""]);
  expect(kicksOf(6 | (0b100001 << 8))).toEqual(["miss", "miss", "miss", "miss", "in"]);
});

test("each first-match hint comes once, at its moment", () => {
  expect(nextTeach(0, "theirs", false)).toBeNull();
  expect(nextTeach(0, "mine", false)).toBe(1);
  expect(nextTeach(1, "mine", false)).toBeNull();
  expect(nextTeach(1, "mine", true)).toBe(2);
  expect(nextTeach(0, "theirs", false, true)).toBe(4);
  expect(nextTeach(4, "theirs", false, true)).toBeNull();
});

describe("the first match's hints", () => {
  it("do not begin with a button that reads as a word", () => {
    expect(teachText(Teach.pass, "pad", DEFAULTS)).toBe("Press A to pass to a mate");
    expect(teachText(Teach.defend, "keys", DEFAULTS)).toBe(
      "Lost it: press D to tackle, Space to change player",
    );
    expect(teachText(Teach.pass, "touch", DEFAULTS)).toBe("Tap Pass to find a mate");
  });
});

it("counts the penalties that went in", () => {
  // Three taken: in, miss, in.
  expect(scoredOf(3 | (0b101 << 8))).toBe(2);
  expect(scoredOf(0)).toBe(0);
});
