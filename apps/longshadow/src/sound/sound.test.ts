import { afterEach, expect, test, vi } from "vite-plus/test";
import { createSound } from "./sound";

/** Any part of Web Audio: everything can be called, read and set. */
function anything(): unknown {
  const made = new Map<PropertyKey, unknown>();
  return new Proxy(function () {}, {
    get(_, key) {
      if (key === Symbol.toPrimitive) return () => 0;
      if (!made.has(key)) made.set(key, anything());
      return made.get(key);
    },
    set(_, key, value) {
      made.set(key, value);
      return true;
    },
    apply: () => anything(),
    construct: () => anything() as object,
  });
}

afterEach(() => vi.unstubAllGlobals());

test("sound that iOS interrupted comes back at the next touch", () => {
  let state = "running";
  const resume = vi.fn(() => Promise.resolve());
  const listeners = new Map<string, () => void>();
  const listen = (type: string, f: () => void) => void listeners.set(type, f);
  const document = { addEventListener: listen, visibilityState: "visible", hidden: false };
  vi.stubGlobal("document", document);
  vi.stubGlobal("window", { addEventListener: listen, document });
  const real = anything() as Record<string, unknown>;
  vi.stubGlobal("AudioContext", function () {
    return new Proxy(real, {
      get: (of, key) =>
        key === "state"
          ? state
          : key === "resume"
            ? resume
            : key === "sampleRate"
              ? 8000
              : key === "currentTime"
                ? 0
                : of[key as string],
    });
  });
  const volume = { master: 1, effects: 1, ambience: 1, music: 1 };
  createSound({ plants: [], streams: [] } as never, volume).resume();
  resume.mockClear();
  state = "interrupted";
  listeners.get("pointerup")!();
  expect(resume).toHaveBeenCalledOnce();
});
