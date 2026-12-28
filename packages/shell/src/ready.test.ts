import type { Engine } from "@vektor/engine";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";

const said = vi.hoisted(() => [] as string[]);
vi.mock("./start", () => ({
  startPhase: (phase: string) => said.push(phase),
  endStart: () => said.push("over"),
}));
import { whenReady } from "./ready";

const canvas = { style: { opacity: "" } };
beforeEach(() => {
  said.length = 0;
  vi.useFakeTimers();
  vi.stubGlobal("requestAnimationFrame", (f: () => void) => setTimeout(f, 16));
  vi.stubGlobal("document", { getElementById: () => canvas });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const waiting = () => {
  let done!: () => void;
  const ready = new Promise<void>((resolve) => (done = resolve));
  const submit = vi.fn();
  const engine = {
    ready: () => ready,
    context: { device: { queue: { submit } } },
    unfinished: true,
    busy: false,
    render: vi.fn(),
  };
  return { engine, asEngine: engine as unknown as Engine, done, submit };
};

test("the menu goes on while shaders compile, then the light comes behind a hidden canvas", async () => {
  const { engine, asEngine, done, submit } = waiting();
  const update = vi.fn();
  const over = whenReady(asEngine, update);
  expect(update).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(500);
  expect(said).toEqual(["compile"]);
  expect(update.mock.calls.length).toBeGreaterThan(20);
  expect(submit).toHaveBeenCalled();
  expect(engine.render).not.toHaveBeenCalled();
  done();
  await vi.advanceTimersByTimeAsync(100);
  expect(said).toEqual(["compile", "light"]);
  expect(canvas.style.opacity).toBe("0");
  engine.busy = true;
  const drawn = engine.render.mock.calls.length;
  expect(drawn).toBeGreaterThan(2);
  await vi.advanceTimersByTimeAsync(100);
  // A GPU that is busy is left alone.
  expect(engine.render).toHaveBeenCalledTimes(drawn);
  engine.unfinished = false;
  await vi.advanceTimersByTimeAsync(16);
  await over;
  expect([said.at(-1), canvas.style.opacity]).toEqual(["over", ""]);
});

test("light that never gets finished does not keep the player waiting", async () => {
  const { asEngine, done } = waiting();
  const over = whenReady(asEngine);
  done();
  await vi.advanceTimersByTimeAsync(7000);
  await over;
  expect(said.at(-1)).toBe("over");
});

test("nothing is updated for graphics that are held or lost", async () => {
  const { engine, asEngine, submit } = waiting();
  const update = vi.fn();
  engine.busy = true;
  void whenReady(asEngine, update);
  await vi.advanceTimersByTimeAsync(500);
  expect([update.mock.calls.length, submit.mock.calls.length]).toEqual([1, 0]);
});
