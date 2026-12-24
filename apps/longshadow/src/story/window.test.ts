import { expect, test } from "vite-plus/test";
import { createWindow } from "./window";

/** Just enough of the DOM. */
class El {
  children: El[] = [];
  hidden = false;
  textContent = "";
  className = "";
  scrollTop = 0;
  focused = false;
  listeners: Record<string, (e: unknown) => void> = {};
  constructor(readonly tag: string) {}
  append(...of: (El | string)[]) {
    for (const c of of) if (typeof c !== "string") this.children.push(c);
  }
  replaceChildren(...of: El[]) {
    this.children = of;
  }
  setAttribute() {}
  addEventListener(type: string, f: (e: unknown) => void) {
    this.listeners[type] = f;
  }
  focus() {
    this.focused = true;
  }
  blur() {
    this.focused = false;
  }
  all(): El[] {
    return [this, ...this.children.flatMap((c) => c.all())];
  }
}

test("choices are real buttons, and clicking one does not also advance", () => {
  const host = new El("div");
  const doc = { createElement: (tag: string) => new El(tag) };
  const calls: unknown[] = [];
  const view = createWindow(
    host as unknown as HTMLElement,
    {
      next: (i) => calls.push(["next", i]),
      pick: (i) => calls.push(["pick", i]),
      leave: () => calls.push(["leave"]),
    },
    doc as unknown as Document,
  );
  view.talk("Bram", "one", ["go", "stay"]);
  const buttons = host.all().filter((e) => e.className === "story-choice");
  expect(buttons).toHaveLength(2);
  expect(buttons[0]!.focused).toBe(true);
  let stopped = false;
  buttons[1]!.listeners["click"]!({ stopPropagation: () => (stopped = true) });
  expect(calls).toEqual([["next", 1]]);
  expect(stopped).toBe(true);
  view.talk(null);
  expect(host.all().find((e) => e.className.includes("story-talk"))!.hidden).toBe(true);
});

const opened = () => {
  const host = new El("div");
  const doc = { createElement: (tag: string) => new El(tag) };
  const calls: unknown[] = [];
  const view = createWindow(
    host as unknown as HTMLElement,
    { next: (i) => calls.push(i), pick: () => {}, leave: () => {} },
    doc as unknown as Document,
  );
  view.talk("Bram", "one", ["go", "stay"]);
  const of = (name: string) => host.all().filter((e) => e.className.split(" ")[0] === name);
  return { calls, choice: of("story-choice")[1]!, box: of("story-talk")[0]! };
};

const event = (timeStamp: number, x = 0, pointerType = "touch") => ({
  timeStamp,
  pointerType,
  pointerId: 2,
  clientX: x,
  clientY: 0,
  stopPropagation() {},
});

test("a finger chooses when it lifts, and the click that may follow counts for nothing", () => {
  const { calls, choice, box } = opened();
  choice.listeners["pointerdown"]!(event(0));
  choice.listeners["pointerup"]!(event(50, 4));
  expect(calls).toEqual([1]);
  choice.listeners["click"]!(event(60));
  box.listeners["click"]!(event(60));
  expect(calls).toEqual([1]);
  // The keys later.
  choice.listeners["click"]!(event(2000));
  expect(calls).toEqual([1, 1]);
});

test("a finger that dragged, or a mouse, does not go on when it lifts", () => {
  const { calls, box } = opened();
  box.listeners["pointerdown"]!(event(0));
  box.listeners["pointerup"]!(event(50, 30));
  box.listeners["pointerdown"]!(event(100, 0, "mouse"));
  box.listeners["pointerup"]!(event(150, 0, "mouse"));
  expect(calls).toEqual([]);
  box.listeners["click"]!(event(160));
  expect(calls).toEqual([undefined]);
});
