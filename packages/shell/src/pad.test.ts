import { expect, test, vi } from "vite-plus/test";
import { createPad, padPrefs, RANGE, setPadPrefs, stick, type PadSpec } from "./pad";

/** Just enough of the DOM: the package has no DOM environment. */
class El extends EventTarget {
  children: El[] = [];
  parent: El | null = null;
  className = "";
  textContent = "";
  hidden = false;
  type = "";
  style: Record<string, string> = {};
  dataset: Record<string, string> = {};
  attributes: Record<string, string> = {};
  classList = {
    add: (c: string) => this.classList.toggle(c, true),
    remove: (c: string) => this.classList.toggle(c, false),
    contains: (c: string) => this.className.split(" ").includes(c),
    toggle: (c: string, on: boolean) => {
      const set = new Set(this.className.split(" ").filter(Boolean));
      if (on) set.add(c);
      else set.delete(c);
      this.className = [...set].join(" ");
    },
  };
  constructor(readonly ownerDocument: { defaultView: unknown; createElement(): El }) {
    super();
  }
  append(...kids: El[]) {
    for (const kid of kids) {
      kid.parent = this;
      this.children.push(kid);
    }
  }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
  }
  setAttribute(name: string, value: string) {
    this.attributes[name] = value;
  }
  setPointerCapture() {}
  getBoundingClientRect() {
    return { left: 0, top: 0 };
  }
  find(c: string): El | undefined {
    if (this.classList.contains(c)) return this;
    for (const kid of this.children) {
      const found = kid.find(c);
      if (found) return found;
    }
    return undefined;
  }
}

function fire(target: EventTarget, type: string, props: object = {}) {
  const event = Object.assign(new Event(type, { cancelable: true }), props);
  target.dispatchEvent(event);
  return event;
}
const at = (pointerId: number, clientX = 0, clientY = 0) => ({ pointerId, clientX, clientY });

function setup(spec: PadSpec, coarse = true) {
  const win = Object.assign(new EventTarget(), { matchMedia: () => ({ matches: coarse }) });
  const doc = { defaultView: win, createElement: (): El => new El(doc) };
  const root = doc.createElement();
  const pad = createPad(root as unknown as HTMLElement, spec);
  const q = (c: string) => root.find(c)!;
  return { win, root, pad, q };
}

const spec: PadSpec = {
  stick: "Move",
  look: "Look",
  holds: [
    { name: "jump", label: "Jump", bit: 1 },
    { name: "use", label: "Use", bit: 2, turns: false },
  ],
};

test("the floating stick follows a thumb past its rim", () => {
  expect(stick(100, 100, 100 + RANGE / 2, 100)).toMatchObject({ ax: 100, x: 0.5, y: 0 });
  expect(stick(100, 100, 100, 0)).toMatchObject({ ay: RANGE, x: 0, y: 1 });
});

test("one thumb moves, another holds and turns", () => {
  const { pad, q } = setup(spec);
  fire(q("pad-move"), "pointerdown", at(1, 100, 100));
  fire(q("pad-move"), "pointerdown", at(9, 300, 300));
  fire(q("pad-move"), "pointermove", at(1, 100, 100 - RANGE));
  fire(q("jump"), "pointerdown", at(2, 10, 10));
  fire(q("jump"), "pointermove", at(2, 15, 7));
  expect(pad).toMatchObject({ x: 0, y: 1, buttons: 1, lookX: 5, lookY: -3 });
  fire(q("use"), "pointerdown", at(3));
  fire(q("use"), "pointermove", at(3, 50, 50));
  expect(pad).toMatchObject({ buttons: 3, lookX: 5 });
  fire(q("pad-move"), "pointercancel", at(1));
  fire(q("jump"), "pointerup", at(2));
  expect(pad).toMatchObject({ x: 0, y: 0, buttons: 2 });
});

test("a button stays down until its last finger lifts", () => {
  const { pad, q } = setup(spec);
  fire(q("jump"), "pointerdown", at(1));
  fire(q("jump"), "pointerdown", at(2));
  fire(q("jump"), "pointerup", at(1));
  expect(pad.buttons).toBe(1);
  fire(q("jump"), "lostpointercapture", at(2));
  expect(pad.buttons).toBe(0);
});

test("a hidden hold is let go", () => {
  const { pad, q } = setup(spec);
  fire(q("jump"), "pointerdown", at(1));
  pad.setHolds("jump", false);
  expect([q("jump").hidden, pad.buttons]).toEqual([true, 0]);
  fire(q("jump"), "pointermove", at(1, 40, 40));
  expect(pad.lookX).toBe(0);
  pad.setHolds("jump", true);
  expect(q("jump").hidden).toBe(false);
});

test("without a stick or look there is none, and holds do not turn", () => {
  const { pad, root, q } = setup({ holds: [{ name: "go", label: "Go", bit: 4 }] });
  expect([root.find("pad-move"), root.find("pad-look")]).toEqual([undefined, undefined]);
  fire(q("go"), "pointerdown", at(1));
  fire(q("go"), "pointermove", at(1, 9, 9));
  expect(pad).toMatchObject({ buttons: 4, lookX: 0 });
});

test("buttons are labelled and taps run", () => {
  const run = vi.fn();
  const { q } = setup({ ...spec, taps: [{ name: "pause", label: "Pause", run }] });
  fire(q("pause"), "pointerup");
  expect(run).toHaveBeenCalledOnce();
  expect([q("pause"), q("jump")].map((b) => b.attributes["aria-label"])).toEqual(["Pause", "Jump"]);
});

test("shown for fingers, hidden for keys and gamepads", () => {
  const { win, root, pad, q } = setup(spec, false);
  const touching = () => [pad.shown, root.classList.contains("touching")];
  expect(touching()).toEqual([false, false]);
  fire(win, "pointerdown", { pointerType: "mouse" });
  expect(pad.shown).toBe(false);
  fire(win, "pointerdown", { pointerType: "touch" });
  expect(touching()).toEqual([true, true]);
  fire(q("jump"), "pointerdown", at(1));
  fire(win, "keydown");
  expect([...touching(), pad.buttons]).toEqual([false, false, 0]);
  fire(win, "pointerdown", { pointerType: "touch" });
  pad.sync(false, { buttons: [{ pressed: false }] } as unknown as Gamepad);
  expect(pad.shown).toBe(true);
  pad.sync(false, { buttons: [{ pressed: true }] } as unknown as Gamepad);
  expect(pad.shown).toBe(false);
});

test("a menu, blur and contextmenu", () => {
  const { win, pad, q } = setup(spec);
  for (const let_go of [() => pad.sync(true, null), () => fire(win, "blur")]) {
    fire(q("use"), "pointerdown", at(1));
    let_go();
    expect(pad.buttons).toBe(0);
  }
  expect(fire(q("pad"), "contextmenu").defaultPrevented).toBe(true);
});

test("destroy takes everything away", () => {
  const { win, root, pad } = setup(spec);
  pad.destroy();
  expect([root.children.length, root.classList.contains("touching")]).toEqual([0, false]);
  fire(win, "pointerdown", { pointerType: "touch" });
  expect(root.classList.contains("touching")).toBe(false);
});

test("size and hand are kept and reach a pad that is already there", () => {
  const stored = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => stored.get(k) ?? null,
    setItem: (k: string, v: string) => void stored.set(k, v),
  });
  try {
    expect(padPrefs()).toEqual({ size: "medium", hand: "right" });
    const { q } = setup(spec);
    setPadPrefs({ hand: "left" });
    setPadPrefs({ size: "large" });
    expect(padPrefs()).toEqual({ size: "large", hand: "left" });
    expect(q("pad").dataset).toMatchObject({ size: "large", hand: "left" });
    stored.set("vektor.pad", "nonsense");
    expect(padPrefs()).toEqual({ size: "medium", hand: "right" });
  } finally {
    vi.unstubAllGlobals();
  }
});
