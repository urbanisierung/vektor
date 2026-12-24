import { expect, test } from "vite-plus/test";
import { defaultSettings, keyName, loadSettings, saveSettings } from "./settings";

const stored = (value: string) => ({ getItem: () => value });

test("nothing or rubbish stored gives the defaults", () => {
  for (const raw of ["", "{", "null", "7", '{"bindings":null}'])
    expect(loadSettings(stored(raw))).toEqual(defaultSettings());
  expect(loadSettings(null)).toEqual(defaultSettings());
});

test("saved settings come back", () => {
  const settings = defaultSettings();
  Object.assign(settings, { name: "Ada", side: "security", skill: 2, invertY: true, volume: 0 });
  settings.bindings.up = ["KeyR"];
  let kept = "";
  saveSettings(settings, { setItem: (key, value) => (kept = `${key}|${value}`) });
  expect(kept.startsWith("heist.settings|")).toBe(true);
  expect(loadSettings(stored(kept.slice(kept.indexOf("|") + 1)))).toEqual(settings);
});

test("each wrong field falls back on its own", () => {
  const raw = JSON.stringify({
    name: "x".repeat(40),
    side: "both",
    skill: 1.5,
    volume: 2,
    sensitivity: 0,
    tier: "extreme",
    bindings: { up: "Space", down: [1], map: [] },
  });
  const out = loadSettings(stored(raw));
  expect(out).toEqual({
    ...defaultSettings(),
    name: "x".repeat(16),
    bindings: { ...defaultSettings().bindings, map: [] },
  });
});

test("keys are named as printed", () => {
  expect(["KeyW", "Digit1", "ControlLeft", "ArrowUp", "Escape"].map(keyName)).toEqual([
    "W",
    "1",
    "Left Ctrl",
    "Up arrow",
    "Esc",
  ]);
});

test("the phone tier is a saved value", () => {
  expect(loadSettings({ getItem: () => '{"tier":"phone"}' }).tier).toBe("phone");
});
