import { afterEach, expect, test, vi } from "vite-plus/test";
import { createSound } from "./sound";

/** Stands for any node or parameter: every member is another, every call makes one. */
const anything = (): any => {
  const members = new Map<PropertyKey, unknown>();
  return new Proxy(function () {}, {
    get: (_, key) => members.get(key) ?? members.set(key, anything()).get(key),
    set: (_, key, value) => !!members.set(key, value),
    apply: () => anything(),
  });
};

afterEach(() => vi.unstubAllGlobals());

test("an interrupted context is resumed when a finger lifts", () => {
  const win = Object.assign(new EventTarget(), { document: new EventTarget() });
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", win.document);
  vi.stubGlobal("AudioParam", Array);
  const context = anything();
  context.state = "interrupted";
  context.sampleRate = 100;
  context.currentTime = 0;
  context.createBuffer = () => ({ duration: 3, getChannelData: () => new Float32Array(300) });
  const resume = vi.fn(async () => {});
  context.resume = resume;
  const close = vi.fn(async () => {});
  context.close = close;

  const sound = createSound(() => context);
  sound.unlock();
  win.dispatchEvent(new Event("touchend"));
  expect(resume).toHaveBeenCalledTimes(1);
  sound.dispose();
  win.dispatchEvent(new Event("touchend"));
  expect(resume).toHaveBeenCalledTimes(1);
});
