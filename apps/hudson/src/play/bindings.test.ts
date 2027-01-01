import { expect, test } from "vite-plus/test";
import { ACTIONS, bind, canBind, codesOf, inOwnKeys, keyFor, parseKeys } from "./bindings";

test("nothing changed: both keys of the stick work", () => {
  expect(codesOf({}).up).toEqual(ACTIONS.up.codes);
});

test("a key that is given away stops doing what it did", () => {
  const keys = bind({}, "flapsOut", "KeyW");
  expect(codesOf(keys).flapsOut).toEqual(["KeyW"]);
  expect(codesOf(keys).down).toEqual(["ArrowUp"]);
  const again = bind(keys, "brakes", "KeyW");
  expect(codesOf(again).flapsOut).toEqual(["KeyF"]);
  expect(bind(again, "brakes", "Space")).toEqual({});
});

test("no key ever does two things", () => {
  let keys = {};
  for (const [action, code] of [
    ["left", "KeyF"],
    ["flapsOut", "ArrowLeft"],
    ["more", "KeyQ"],
    ["rudderLeft", "KeyF"],
  ] as const)
    keys = bind(keys, action, code);
  const all = Object.values(codesOf(keys)).flat();
  expect(new Set(all).size).toBe(all.length);
});

test("the page's own keys cannot be taken, also not by an old save", () => {
  for (const code of ["KeyM", "Escape", "Enter", "Digit1", "F1", "Tab"])
    expect(canBind(code)).toBe(false);
  expect(parseKeys({ up: "KeyM", down: "KeyU", nose: "KeyY", left: 3 })).toEqual({ down: "KeyU" });
  for (const bad of [null, 3, "x", []]) expect(parseKeys(bad)).toEqual({});
});

test("keys are called as they are printed", () => {
  expect(keyFor({}, "up")).toBe("↓");
  expect(keyFor({ up: "KeyU" }, "up")).toBe("U");
  // Its only key is another's now.
  expect(keyFor({ up: "KeyF" }, "flapsOut")).toBe("none");
});

test("a text names the keys that the player has chosen", () => {
  const text = "{more}, then {up}. {stick} steer, {flapsOut} or M. {nothing}";
  expect(inOwnKeys(text, {})).toBe("Shift, then ↓. Arrows steer, F or M. {nothing}");
  const own = bind(bind({}, "more", "KeyU"), "up", "KeyJ");
  expect(inOwnKeys(text, own)).toBe("U, then J. ↑ J ← → steer, F or M. {nothing}");
});
