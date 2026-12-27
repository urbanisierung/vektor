import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import type { Engine } from "./api";
import { startLoop } from "./loop";

let frames: ((now: number) => void)[] = [];
let observed: (() => void)[] = [];
const tick = (now: number): void => {
  const due = frames;
  frames = [];
  for (const f of due) f(now);
};

beforeEach(() => {
  frames = [];
  observed = [];
  vi.stubGlobal("requestAnimationFrame", (f: (now: number) => void) => frames.push(f));
  vi.stubGlobal("cancelAnimationFrame", () => void (frames = []));
  vi.stubGlobal("devicePixelRatio", 3);
  vi.stubGlobal("performance", { now: () => 1000 });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(f: () => void) {
        observed.push(f);
      }
      observe(): void {}
      disconnect(): void {
        observed = [];
      }
    },
  );
});
afterEach(() => void vi.unstubAllGlobals());

const page = () => {
  const canvas = { clientWidth: 400, clientHeight: 300, width: 300, height: 150 };
  const rendered: number[] = [];
  const engine = {
    context: { quality: { renderScale: 1 } },
    stats: { gpu: new Map(), gpuSpan: 0 },
    resize: vi.fn((w: number, h: number) => void Object.assign(canvas, { width: w, height: h })),
    render: (dt: number) => void rendered.push(dt),
  };
  return { canvas, engine, rendered };
};
const start = (
  { canvas, engine }: ReturnType<typeof page>,
  update: (dt: number, time: number) => void = () => {},
) =>
  startLoop(engine as unknown as Engine, canvas as unknown as HTMLCanvasElement, update, {
    adaptive: false,
  });

test("sizes the picture before the first frame and when the canvas changes", () => {
  const p = page();
  start(p);
  expect(p.engine.resize.mock.calls).toEqual([[800, 600]]);
  observed[0]!();
  expect(p.engine.resize).toHaveBeenCalledTimes(1);
  p.canvas.clientWidth = 500;
  observed[0]!();
  expect(p.engine.resize).toHaveBeenLastCalledWith(1000, 600);
});

test("time never runs back and a hidden tab is no long frame", () => {
  const p = page();
  const seen: number[] = [];
  start(p, (dt) => void seen.push(dt));
  for (const now of [990, 1020, 9000]) tick(now);
  expect(seen[0]).toBe(0);
  expect(seen[1]).toBeCloseTo(0.03);
  expect(seen[2]).toBe(0.1);
  expect(p.rendered).toEqual(seen);
});

test("stop inside update draws nothing more", () => {
  const p = page();
  const loop = start(p, () => loop.stop());
  tick(1016);
  tick(1032);
  expect(p.rendered).toEqual([]);
});

test("a canvas without a size in CSS is an error, not a picture that grows for ever", () => {
  const p = page();
  p.engine.resize.mockImplementation((w) => void (p.canvas.clientWidth = w));
  expect(() => start(p)).toThrow("CSS");
});
