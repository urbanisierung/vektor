import { describe, expect, test } from "vite-plus/test";
import {
  clampView,
  createGestures,
  mapLayout,
  panView,
  sheetPoint,
  type View,
  wheelFactor,
  zoomView,
} from "./map-view";

const E = 2000;
const whole = (): View => ({ zoom: 1, x: 0, z: 0 });

describe("view", () => {
  test("a point of the sheet in metres", () => {
    expect(sheetPoint(whole(), E, 400, 0, 0)).toEqual({ x: -1000, z: -1000 });
    expect(sheetPoint({ zoom: 2, x: 100, z: 0 }, E, 400, 200, 400)).toEqual({ x: 100, z: 500 });
  });

  test("zooms about the fingers, from 1 to 4 times", () => {
    const at = sheetPoint(whole(), E, 400, 100, 300);
    const near = zoomView(whole(), E, 400, 100, 300, 2);
    expect(near.zoom).toBe(2);
    expect(sheetPoint(near, E, 400, 100, 300)).toEqual(at);
    expect(zoomView(near, E, 400, 0, 0, 10).zoom).toBe(4);
    expect(zoomView(near, E, 400, 200, 200, 0.1)).toEqual(whole());
  });

  test("never shows beyond the sheet", () => {
    expect(clampView({ zoom: 1, x: 300, z: -300 }, E)).toEqual(whole());
    expect(panView({ zoom: 2, x: 0, z: 0 }, E, 400, 4000, -4000)).toEqual({
      zoom: 2,
      x: -500,
      z: 500,
    });
    expect(panView({ zoom: 2, x: 0, z: 0 }, E, 400, 40, 0).x).toBe(-100);
  });

  test("the wheel zooms in when turned up", () => {
    expect(wheelFactor(-100)).toBeGreaterThan(1);
    expect(wheelFactor(100)).toBeLessThan(1);
    expect(wheelFactor(-100) * wheelFactor(100)).toBeCloseTo(1);
  });
});

describe("gestures", () => {
  test("a short still touch is a tap", () => {
    const g = createGestures();
    g.down(1, 10, 10, 0, true);
    expect(g.move(1, 15, 14)).toBeUndefined();
    expect(g.up(1, 399)).toEqual({ x: 10, y: 10, touch: true });
  });

  test("a long touch or a moved one is none", () => {
    const g = createGestures();
    g.down(1, 10, 10, 0, true);
    expect(g.up(1, 400)).toBeUndefined();
    g.down(1, 10, 10, 0, true);
    expect(g.move(1, 20, 10)).toEqual({ dx: 10, dy: 0, factor: 1, x: 20, y: 10 });
    g.move(1, 10, 10);
    expect(g.up(1, 100)).toBeUndefined();
  });

  test("a mouse may rest before it lets go", () => {
    const g = createGestures();
    g.down(1, 10, 10, 0, false);
    expect(g.up(1, 2000)).toEqual({ x: 10, y: 10, touch: false });
  });

  test("two fingers pinch about their middle, and neither is a tap", () => {
    const g = createGestures();
    g.down(1, 100, 100, 0, true);
    g.down(2, 200, 100, 0, true);
    expect(g.move(2, 300, 100)).toEqual({ dx: 50, dy: 0, factor: 2, x: 200, y: 100 });
    expect(g.up(2, 50)).toBeUndefined();
    expect(g.move(1, 100, 110)).toEqual({ dx: 0, dy: 10, factor: 1, x: 100, y: 110 });
    expect(g.up(1, 60)).toBeUndefined();
  });

  test("what is cancelled or unknown does nothing", () => {
    const g = createGestures();
    expect(g.move(7, 0, 0)).toBeUndefined();
    g.down(1, 10, 10, 0, true);
    g.cancel(1);
    expect(g.up(1, 10)).toBeUndefined();
  });
});

describe("layout", () => {
  test("a desktop's sheet is as it was", () => {
    expect(mapLayout(1280, 720, false)).toEqual({ css: 604, side: false });
    expect(mapLayout(1200, 450, false)).toEqual({ css: 378, side: false });
  });

  test("a wide and low phone has the buttons beside the sheet", () => {
    for (const [w, h] of [
      [667, 375],
      [874, 402],
      [956, 440],
    ] as const) {
      const { css, side } = mapLayout(w, h, true);
      expect(side).toBe(true);
      expect(css).toBeLessThanOrEqual(h - 16);
      // Two columns of buttons stand beside it.
      expect(w - css).toBeGreaterThanOrEqual(280);
    }
  });

  test("an upright phone has them below", () => {
    expect(mapLayout(402, 874, true)).toEqual({ css: 377, side: false });
  });
});
