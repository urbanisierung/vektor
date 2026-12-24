// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from "vite-plus/test";
import { el } from "../dom";
import { createKeys, type Target } from "./keys";

afterEach(() => vi.unstubAllGlobals());

function setup() {
  const bodies = el("div", "");
  bodies.setPointerCapture = () => {};
  const scrollLines = vi.fn();
  const keys = createKeys(el("div", ""), bodies, { leave() {}, touch: () => true });
  const target = {
    session: { line: { text: "", cursor: 0, search: false }, onLine() {} },
    xterm: { rows: 10, cols: 80, scrollLines },
    body: el("div", ""),
    ready: () => false,
  } as unknown as Target;
  keys.add(target);
  keys.show(target);
  let now = 0;
  const finger = (type: string, y: number): void => {
    const event = new PointerEvent(type, { pointerId: 1, clientY: y });
    Object.defineProperty(event, "timeStamp", { value: (now += 16) });
    bodies.dispatchEvent(event);
  };
  return { finger, scrollLines };
}

test.each(["pointerup", "pointercancel"])("after %s the finger scrolls no more", (end) => {
  vi.stubGlobal("requestAnimationFrame", () => 0);
  const { finger, scrollLines } = setup();
  finger("pointerdown", 0);
  finger("pointermove", 60);
  finger(end, 60);
  const before = scrollLines.mock.calls.length;
  finger("pointermove", 200);
  expect(scrollLines.mock.calls.length).toBe(before);
});

test("the output runs on after the finger has lifted", () => {
  const frames: (() => void)[] = [];
  vi.stubGlobal("requestAnimationFrame", (frame: () => void) => frames.push(frame));
  const { finger, scrollLines } = setup();
  finger("pointerdown", 0);
  finger("pointermove", 120);
  finger("pointerup", 120);
  const before = scrollLines.mock.calls.length;
  frames.shift()!();
  expect(scrollLines.mock.calls.length).toBeGreaterThan(before);
});
