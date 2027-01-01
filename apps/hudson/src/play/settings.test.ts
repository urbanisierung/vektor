import { expect, test } from "vite-plus/test";
import { defaultSettings, loadSettings, safeStorage, saveSettings, tierChoices } from "./settings";

const stored = (value: unknown) => loadSettings({ getItem: () => JSON.stringify(value) });
const broken = () => {
  throw new Error("private");
};

test("easy mode and music are on at first", () => {
  expect(defaultSettings()).toMatchObject({ assist: "easy", music: true, tilt: false });
});

test("nothing, garbage and a broken storage give the defaults", () => {
  expect(loadSettings(null)).toEqual(defaultSettings());
  expect(loadSettings({ getItem: () => "{" })).toEqual(defaultSettings());
  expect(loadSettings({ getItem: broken })).toEqual(defaultSettings());
  for (const bad of [null, 3, "x", { volume: 3 }]) expect(stored(bad)).toEqual(defaultSettings());
  expect(() => saveSettings(defaultSettings(), { setItem: broken })).not.toThrow();
  expect(() => safeStorage()).not.toThrow();
});

test("valid values are kept under the game's key", () => {
  const s = defaultSettings();
  Object.assign(s, { tier: "low", units: "metric", assist: "real", tilt: true, invertY: true });
  Object.assign(s, { sensitivity: 3, reducedMotion: true, textScale: 1.6, music: false });
  s.volume = { master: 0, engine: 0.1, world: 0.2, music: 0.3 };
  const map = new Map<string, string>();
  saveSettings(s, { setItem: (k, v) => void map.set(k, v) });
  expect([...map.keys()]).toEqual(["hudson.settings"]);
  expect(loadSettings({ getItem: (k) => map.get(k) ?? null })).toEqual(s);
});

test("values out of range or of the wrong type fall back one by one", () => {
  const out = stored({
    tier: "max",
    units: "furlongs",
    assist: 1,
    tilt: "yes",
    sensitivity: 0,
    textScale: 2,
    music: 0,
    volume: { master: -1, engine: "1", music: 0.5 },
  });
  const d = defaultSettings();
  d.volume.music = 0.5;
  expect(out).toEqual(d);
});

test('the tier "phone" is kept and offered on phones only', () => {
  expect(stored({ tier: "phone" }).tier).toBe("phone");
  expect(tierChoices(true).map(([v]) => v)).toEqual([
    "auto",
    "phone",
    "low",
    "medium",
    "high",
    "ultra",
  ]);
  expect(tierChoices(false).map(([v]) => v)).not.toContain("phone");
});

const airFrom = (text: string) => loadSettings({ getItem: () => text }).air;
test("the air is light until one wants more, also with settings from before", () => {
  expect(airFrom('{"units":"metric"}')).toBe(0.4);
  expect(airFrom('{"air":1.2}')).toBe(1.2);
  expect(airFrom('{"air":9}')).toBe(0.4);
});
