import { describe, expect, test } from "vite-plus/test";
import { createPad } from "./pad";

function fake(mapping: GamepadMappingType = "standard") {
  const axes = [0, 0, 0, 0];
  const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
  const set = (i: number, value: number) => {
    buttons[i]!.value = value;
    buttons[i]!.pressed = value > 0.5;
  };
  return { pad: { axes, buttons, mapping, connected: true } as unknown as Gamepad, axes, set };
}

describe("pad", () => {
  test("sleeps until the first input, then stays awake until told", () => {
    const f = fake();
    const pad = createPad(() => [null, f.pad]);
    f.axes[0] = 0.1;
    expect(pad.poll(0.016).active).toBe(false);
    f.set(0, 1);
    expect(pad.poll(0.016).active).toBe(true);
    f.set(0, 0);
    expect(pad.poll(0.016).active).toBe(true);
    pad.idle();
    expect(pad.poll(0.016).active).toBe(false);
  });

  test("sticks have a round dead zone and a squared curve", () => {
    const f = fake();
    const pad = createPad(() => [f.pad]);
    f.axes.splice(0, 4, 0.1, 0.1, 0, -0.14);
    let s = pad.poll(0.016);
    expect([s.panX, s.panY, s.turn, s.tilt]).toEqual([0, 0, 0, 0]);
    f.axes.splice(0, 4, 0.575, 0, 0, -1);
    s = pad.poll(0.016);
    expect(s.panX).toBeCloseTo(0.25);
    expect(s.tilt).toBeCloseTo(-1);
    f.axes.splice(0, 4, 1, 1, -1, 0);
    s = pad.poll(0.016);
    expect(Math.hypot(s.panX, s.panY)).toBeCloseTo(1);
    expect(s.panY).toBeCloseTo(s.panX);
    expect(s.turn).toBeCloseTo(-1);
  });

  test("the right trigger comes nearer", () => {
    const f = fake();
    const pad = createPad(() => [f.pad]);
    f.set(7, 1);
    expect(pad.poll(0.016).zoom).toBe(-1);
    f.set(7, 0);
    f.set(6, 0.4);
    expect(pad.poll(0.016).zoom).toBeCloseTo(0.4);
  });

  test("use is held with its two edges", () => {
    const f = fake();
    const pad = createPad(() => [f.pad]);
    const read = () => {
      const s = pad.poll(0.016);
      return [s.use, s.useStarted, s.useEnded];
    };
    f.set(0, 1);
    expect(read()).toEqual([true, true, false]);
    expect(read()).toEqual([true, false, false]);
    f.set(0, 0);
    expect(read()).toEqual([false, false, true]);
    expect(read()).toEqual([false, false, false]);
  });

  test("the other buttons speak once a press", () => {
    const f = fake();
    const pad = createPad(() => [f.pad]);
    const names = ["back", "undo", "faster", "previous", "next", "pause"] as const;
    [1, 2, 3, 4, 5, 9].forEach((button, i) => {
      f.set(button, 1);
      const first = pad.poll(0.016);
      expect(names.filter((n) => first[n])).toEqual([names[i]]);
      expect(pad.poll(0.016)[names[i]!]).toBe(false);
      f.set(button, 0);
      pad.poll(0.016);
    });
  });

  test("a pad that goes lets go; other mappings are ignored; the state is reused", () => {
    const f = fake();
    const odd = fake("");
    let pads: (Gamepad | null)[] = [f.pad];
    const pad = createPad(() => pads);
    f.set(0, 1);
    f.axes[0] = 1;
    const first = pad.poll(0.016);
    odd.set(0, 1);
    pads = [odd.pad];
    const gone = pad.poll(0.016);
    expect(gone).toBe(first);
    expect([gone.use, gone.useEnded, gone.panX]).toEqual([false, true, 0]);
  });
});
