import { expect, test, vi } from "vite-plus/test";
import { createPad } from "./pad";

const pad = (...down: number[]) =>
  ({
    buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: down.includes(i), value: 0 })),
  }) as unknown as Gamepad;

test("in the air X changes the view once a press, View opens the photo mode", () => {
  let held: Gamepad | null = null;
  const press = vi.fn<(code: string) => void>();
  const { update } = createPad(() => held, { open: () => false, press });
  update(0.1);
  held = pad(2);
  for (let i = 0; i < 20; i++) update(0.1);
  expect(press.mock.calls).toEqual([["KeyV"]]);
  held = pad();
  update(0.1);
  held = pad(8);
  for (let i = 0; i < 20; i++) update(0.1);
  expect(press.mock.calls).toEqual([["KeyV"], ["KeyX"]]);
});

test("in the air the cross talks to the instructor, once a press", () => {
  let held: Gamepad | null = null;
  const press = vi.fn<(code: string) => void>();
  const { update } = createPad(() => held, { open: () => false, press });
  for (const button of [12, 13, 14, 15]) {
    held = pad(button);
    for (let i = 0; i < 20; i++) update(0.1);
    held = pad();
    update(0.1);
  }
  expect(press.mock.calls).toEqual([["KeyG"], ["KeyJ"], ["KeyT"], ["Enter"]]);
});

test("in the photo mode the cross saves no picture: A does, B leads back", () => {
  let held: Gamepad | null = null;
  const press = vi.fn<(code: string) => void>();
  const { update } = createPad(() => held, { open: () => false, photo: () => true, press });
  for (const button of [12, 13, 14, 15, 2, 0, 1]) {
    held = pad(button);
    update(0.1);
    held = pad();
    update(0.1);
  }
  expect(press.mock.calls).toEqual([["Enter"], ["KeyX"]]);
});

test("in a dialog A presses what has the focus, and the cross moves on while it is held", () => {
  class Fake extends EventTarget {
    click = vi.fn<() => void>();
  }
  const target = new Fake();
  const keys: string[] = [];
  target.addEventListener("keydown", (e) => keys.push((e as KeyboardEvent).key));
  vi.stubGlobal("HTMLElement", Fake);
  vi.stubGlobal("HTMLInputElement", Array);
  vi.stubGlobal("HTMLSelectElement", Array);
  vi.stubGlobal(
    "KeyboardEvent",
    class extends Event {
      key: string;
      constructor(type: string, init: { key: string }) {
        super(type);
        this.key = init.key;
      }
    },
  );
  vi.stubGlobal("document", { activeElement: target });
  let held = pad(0);
  const { update } = createPad(() => held, { open: () => true, press: () => {} });
  update(0.1);
  expect(target.click).toHaveBeenCalledTimes(1);
  held = pad(13);
  update(0.1);
  expect(keys).toEqual(["Tab"]);
  for (let i = 0; i < 10; i++) update(0.1);
  expect(keys.length).toBeGreaterThan(4);
  held = pad(1);
  update(0.1);
  expect(keys.at(-1)).toBe("Escape");
  vi.unstubAllGlobals();
});
