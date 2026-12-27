import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { createSurface } from "./surface";

beforeEach(() => void vi.spyOn(console, "warn").mockImplementation(() => {}));
afterEach(() => void vi.restoreAllMocks());

/** `heals`: which configuring makes the canvas work, the first being that at the start. */
function setup(heals: number) {
  let configured = 0;
  let clock = 0;
  let sized = 0;
  let size = 300;
  const gone = vi.fn<(why: string) => void>();
  const canvas = {
    height: 150,
    get width() {
      return size;
    },
    set width(w: number) {
      sized++;
      size = w;
    },
    getContext: () => ({
      configure: () => void configured++,
      getCurrentTexture: () => ({ createView: () => "view" }),
    }),
  } as unknown as HTMLCanvasElement;
  const device = {
    pushErrorScope() {},
    popErrorScope: () =>
      Promise.resolve(
        configured >= heals ? null : { message: "GPUCanvasContext is not configured correctly" },
      ),
  } as unknown as GPUDevice;
  const surface = createSurface(canvas, device, "bgra8unorm", gone, () => clock);
  return {
    surface,
    canvas,
    gone,
    configured: () => configured,
    sized: () => sized,
    async draw(seconds: number) {
      for (let i = 0; i < seconds * 60; i++) {
        surface.view();
        await Promise.resolve();
        await Promise.resolve();
        clock += 1000 / 60;
      }
    },
  };
}

test("a canvas that works is configured once", async () => {
  const it = setup(1);
  await it.draw(10);
  expect(it.configured()).toBe(1);
});

test("a broken canvas is configured again until it works, and keeps its size", async () => {
  const it = setup(4);
  await it.draw(10);
  expect(it.configured()).toBe(4);
  expect(it.canvas.width).toBe(300);
  expect(it.gone).not.toHaveBeenCalled();
});

test("one that never works is given up once", async () => {
  const it = setup(Infinity);
  await it.draw(60);
  expect(it.gone).toHaveBeenCalledTimes(1);
  expect(it.configured()).toBe(9);
});

test("errors that nobody caught count when they are about the canvas", async () => {
  const it = setup(1);
  it.surface.heard("Binding size is too small");
  await it.draw(1);
  expect(it.configured()).toBe(1);
  it.surface.heard("RenderPassEncoder.endPass failure, error = device mismatch");
  it.surface.heard("RenderPassEncoder.endPass failure, error = device mismatch");
  await it.draw(1);
  expect(it.configured()).toBe(2);
});

test("the same size makes no new textures", () => {
  const it = setup(1);
  it.surface.resize(300, 150);
  expect(it.sized()).toBe(0);
  it.surface.resize(400, 150);
  expect(it.canvas.width).toBe(400);
});
