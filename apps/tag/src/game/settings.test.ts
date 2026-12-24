import { expect, test } from "vite-plus/test";
import { defaultSettings, loadSettings, saveSettings } from "./settings";

const stored = (value: unknown) => loadSettings({ getItem: () => JSON.stringify(value) });

test("nothing, garbage and non-objects give the defaults", () => {
  expect(loadSettings(null)).toEqual(defaultSettings());
  expect(loadSettings({ getItem: () => "{" })).toEqual(defaultSettings());
  for (const bad of [null, 3, "x"]) expect(stored(bad)).toEqual(defaultSettings());
  expect(defaultSettings()).toMatchObject({ sensitivity: 1, fov: 72, bots: 5, skill: 1 });
});

test("valid values are kept", () => {
  const value = {
    name: "Ada",
    tier: "low",
    volume: 0,
    sensitivity: 3,
    fov: 55,
    invertY: true,
    headBob: false,
    mode: 1,
    bots: 7,
    skill: 2,
  };
  expect(stored(value)).toMatchObject(value);
});

test("values out of range or of the wrong type fall back", () => {
  const bad = {
    name: 4,
    tier: "max",
    volume: 2,
    sensitivity: 0,
    fov: 120,
    invertY: "yes",
    headBob: 0,
    mode: 2,
    bots: 0,
    skill: 1.5,
    bindings: { jump: [3], crouch: "KeyC" },
  };
  expect(stored(bad)).toEqual(defaultSettings());
  expect(stored({ name: "x".repeat(40) }).name).toHaveLength(16);
  expect(stored({ bindings: null })).toEqual(defaultSettings());
});

test("what is saved is loaded again", () => {
  const map = new Map<string, string>();
  const settings = defaultSettings();
  settings.bindings.jump = ["Mouse2"];
  saveSettings(settings, { setItem: (k, v) => void map.set(k, v) });
  expect(loadSettings({ getItem: (k) => map.get(k) ?? null }).bindings.jump).toEqual(["Mouse2"]);
  expect([...map.keys()]).toEqual(["tag.settings"]);
});

test("the phone tier is accepted as a saved value", () => {
  const saved = JSON.stringify({ tier: "phone" });
  expect(loadSettings({ getItem: () => saved }).tier).toBe("phone");
});
