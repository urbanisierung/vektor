import { afterEach, expect, test, vi } from "vite-plus/test";
import { loadPrefs, prefs, savePrefs } from "./prefs";

const store = new Map<string, string>();
const storage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
};
afterEach(() => {
  vi.unstubAllGlobals();
  store.clear();
  loadPrefs();
});

test("survives a browser without storage", () => {
  vi.stubGlobal("localStorage", undefined);
  expect(() => savePrefs()).not.toThrow();
  loadPrefs();
  expect(prefs).toEqual({
    steerBy: "thumb",
    autoThrottle: true,
    sensitivity: 1,
    rumble: 1,
    shake: 1,
    blur: 1,
    turn: 0.45,
    wheel: null,
  });
});

test("keeps what is good of what was saved, field by field", () => {
  vi.stubGlobal("localStorage", storage);
  store.set(
    "purple.feel",
    JSON.stringify({ steerBy: "tilt", autoThrottle: "no", sensitivity: 9, rumble: 0.3, wheel: {} }),
  );
  loadPrefs();
  expect(prefs).toMatchObject({
    steerBy: "tilt",
    autoThrottle: true,
    sensitivity: 1.5,
    rumble: 0.3,
    shake: 1,
    wheel: null,
  });
  const axis = { axis: 1, rest: -1, full: 1, taught: true };
  prefs.wheel = { lock: 0.5, steer: axis, throttle: axis, brake: axis };
  savePrefs();
  prefs.wheel = null;
  loadPrefs();
  expect(prefs.wheel).toEqual({ lock: 0.5, steer: axis, throttle: axis, brake: axis });
  store.set("purple.feel", "nonsense");
  expect(() => loadPrefs()).not.toThrow();
});
