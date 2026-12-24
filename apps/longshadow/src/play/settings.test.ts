import { expect, test } from "vite-plus/test";
import { ACTIONS } from "./api";
import { defaultSettings, loadSettings, rebind, saveSettings } from "./settings";

const stored = (value: unknown) => loadSettings({ getItem: () => JSON.stringify(value) });

const broken = () => {
  throw new Error("private");
};

test("nothing, garbage and a broken storage give the defaults", () => {
  expect(loadSettings(null)).toEqual(defaultSettings());
  expect(loadSettings({ getItem: () => "{" })).toEqual(defaultSettings());
  expect(loadSettings({ getItem: broken })).toEqual(defaultSettings());
  for (const bad of [null, 3, "x", { volume: 3, toggle: 1, bindings: 2, pad: "a" }])
    expect(stored(bad)).toEqual(defaultSettings());
  expect(() => saveSettings(defaultSettings(), { setItem: broken })).not.toThrow();
});

test("every action has a key and no key or button is bound twice", () => {
  const { bindings, pad } = defaultSettings();
  for (const a of ACTIONS) expect(bindings[a].length).toBeGreaterThan(0);
  const codes = ACTIONS.flatMap((a) => bindings[a]);
  expect(new Set(codes).size).toBe(codes.length);
  const buttons = ACTIONS.flatMap((a) => pad[a]);
  expect(new Set(buttons).size).toBe(buttons.length);
});

test("valid values are kept under the game's key", () => {
  const settings = defaultSettings();
  Object.assign(settings, { tier: "low", sensitivity: 3, fov: 45, invertY: true, textScale: 1.6 });
  Object.assign(settings, {
    reducedMotion: true,
    toggle: { sprint: true, guard: true, hour: true },
  });
  settings.volume.music = 0;
  settings.bindings.jump = ["KeyJ"];
  settings.pad.jump = [];
  const map = new Map<string, string>();
  saveSettings(settings, { setItem: (k, v) => void map.set(k, v) });
  expect([...map.keys()]).toEqual(["longshadow.settings"]);
  expect(loadSettings({ getItem: (k) => map.get(k) ?? null })).toEqual(settings);
});

test("values out of range or of the wrong type fall back one by one", () => {
  const out = stored({
    tier: "max",
    sensitivity: 0,
    fov: 90,
    textScale: 2,
    volume: { master: -1, music: 0.5 },
    bindings: { jump: [1], use: ["KeyU"] },
    pad: { jump: [1.5], use: [99], lamp: [2] },
  });
  const d = defaultSettings();
  d.volume.music = 0.5;
  d.bindings.use = ["KeyU"];
  d.pad.lamp = [2];
  expect(out).toEqual(d);
});

test("rebinding moves a code so that one action has it", () => {
  const { bindings } = defaultSettings();
  rebind(bindings, "use", "Space");
  expect(bindings.use).toEqual(["Space"]);
  expect(bindings.jump).toEqual([]);
});

test("lock-on is its own action; the hour ring keeps Q", () => {
  const s = loadSettings(null);
  expect(s.bindings.lock).toEqual(["Mouse1", "KeyT"]);
  expect(s.bindings.hour).toEqual(["KeyQ"]);
  expect(s.pad.lock).toEqual([11]);
  // X does what E does, as the story reads it.
  expect(s.pad.use).toEqual([2]);
});

test("the phone's tier is a saved value everywhere", () => {
  expect(stored({ tier: "phone" }).tier).toBe("phone");
});
