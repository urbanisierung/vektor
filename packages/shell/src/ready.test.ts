import type { Engine } from "@vektor/engine";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { whenReady } from "./ready";

let loading = false;
const shown = new Set<{ textContent: string }>();
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("requestAnimationFrame", (f: () => void) => setTimeout(f, 16));
  vi.stubGlobal("document", {
    getElementById: () => (loading ? {} : null),
    createElement: () => {
      const note = {
        style: {},
        textContent: "",
        setAttribute() {},
        remove: () => shown.delete(note),
      };
      return note;
    },
    body: { append: (note: { textContent: string }) => shown.add(note) },
  });
});
afterEach(() => {
  loading = false;
  shown.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const waiting = () => {
  let done!: () => void;
  const ready = new Promise<void>((resolve) => (done = resolve));
  const submit = vi.fn();
  const engine = { ready: () => ready, context: { device: { queue: { submit } } } };
  return { engine: engine as unknown as Engine, done, submit };
};
const said = (): string[] => Array.from(shown, (note) => note.textContent);

test("the menu goes on and a line says what we wait for", async () => {
  const { engine, done, submit } = waiting();
  const update = vi.fn();
  const over = whenReady(engine, update);
  expect(update).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(300);
  expect(said()).toEqual([]);
  await vi.advanceTimersByTimeAsync(200);
  expect(said()).toEqual(["Preparing the graphics"]);
  expect(update.mock.calls.length).toBeGreaterThan(20);
  expect(submit).toHaveBeenCalled();
  done();
  await vi.advanceTimersByTimeAsync(16);
  await over;
  expect(said()).toEqual([]);
});

test("a loading picture says it already", async () => {
  loading = true;
  const { engine, done } = waiting();
  const over = whenReady(engine);
  await vi.advanceTimersByTimeAsync(1000);
  expect(said()).toEqual([]);
  done();
  await vi.advanceTimersByTimeAsync(16);
  await over;
});
