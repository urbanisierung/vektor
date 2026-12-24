import { expect, test, vi } from "vite-plus/test";
import { askLandscape, buzz, holdStill, isPhone, keepAwake, resumeSound } from "./phone";

class El extends EventTarget {
  children: El[] = [];
  parent: El | null = null;
  className = "";
  textContent = "";
  type = "";
  classList = {
    add: (c: string) => void (this.className = `${this.className} ${c}`.trim()),
    remove: (c: string) => void (this.className = this.className.replace(c, "").trim()),
  };
  constructor(readonly ownerDocument: unknown) {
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
}

function fire(target: EventTarget, type: string, props: object = {}) {
  const event = Object.assign(new Event(type, { cancelable: true }), props);
  target.dispatchEvent(event);
  return event;
}

const media = (matches: boolean) => Object.assign(new EventTarget(), { matches });

function fake(phone = true, portrait = true) {
  const hover = media(phone);
  const upright = media(portrait);
  const doc = Object.assign(new EventTarget(), {
    visibilityState: "visible",
    createElement: (): El => new El(doc),
    documentElement: undefined as unknown as El,
    body: undefined as unknown as El,
  });
  doc.documentElement = new El(doc);
  doc.body = new El(doc);
  const win = Object.assign(new EventTarget(), {
    document: doc,
    matchMedia: (q: string) => (q.includes("orientation") ? upright : hover),
    navigator: {} as object,
    screen: {} as object,
  });
  const turn = (on: boolean) => {
    upright.matches = on;
    fire(upright, "change");
  };
  return { win, w: win as unknown as Window, doc, turn };
}

test("phones and tablets are coarse and cannot hover", () => {
  expect(isPhone(fake(true).w)).toBe(true);
  expect(isPhone(fake(false).w)).toBe(false);
  expect(isPhone({} as Window)).toBe(false);
});

test("holding still stops zoom and the long press, but not in fields", () => {
  const { doc } = fake();
  const root = doc.createElement();
  const stop = holdStill(root as unknown as HTMLElement);
  expect([root.className, doc.documentElement.className]).toEqual(["still", "still"]);
  expect(fire(doc, "gesturestart").defaultPrevented).toBe(true);
  expect(fire(root, "contextmenu").defaultPrevented).toBe(true);
  const field = new Event("contextmenu", { cancelable: true });
  Object.defineProperty(field, "target", { value: { closest: () => ({}) } });
  root.dispatchEvent(field);
  expect(field.defaultPrevented).toBe(false);
  expect(fire(root, "touchmove").defaultPrevented).toBe(false);
  stop();
  expect(root.className).toBe("");
  expect(fire(doc, "gesturestart").defaultPrevented).toBe(false);
});

test("an upright phone is asked to turn, until turned or dismissed", () => {
  const { w, win, doc, turn } = fake();
  const lock = vi.fn(() => Promise.reject(new Error("no")));
  win.screen = { orientation: { lock } };
  const stop = askLandscape("Turn it", w);
  expect(lock).toHaveBeenCalledWith("landscape");
  const notice = doc.body.children[0]!;
  expect(notice.children[0]!.textContent).toBe("Turn it");
  turn(false);
  expect(doc.body.children).toEqual([]);
  turn(true);
  expect(doc.body.children).toEqual([notice]);
  fire(notice.children[1]!, "click");
  turn(true);
  expect(doc.body.children).toEqual([]);
  stop();
});

test("no notice on a desktop, and none without the APIs", () => {
  const desk = fake(false);
  askLandscape("Turn it", desk.w);
  expect(desk.doc.body.children).toEqual([]);
  askLandscape("Turn it", fake().w)();
});

test("the screen is asked to stay on again when the page returns", async () => {
  const { w, win, doc } = fake();
  keepAwake(w)();
  const release = vi.fn(() => Promise.resolve());
  const request = vi.fn(() => Promise.resolve({ release }));
  win.navigator = { wakeLock: { request } };
  const stop = keepAwake(w);
  await Promise.resolve();
  doc.visibilityState = "hidden";
  fire(doc, "visibilitychange");
  doc.visibilityState = "visible";
  fire(doc, "visibilitychange");
  expect(request).toHaveBeenCalledTimes(2);
  await Promise.resolve();
  stop();
  expect(release).toHaveBeenCalled();
  fire(doc, "visibilitychange");
  expect(request).toHaveBeenCalledTimes(2);
});

test("sound is resumed on the next touch, key or return", () => {
  const { w, win, doc } = fake();
  const resume = vi.fn(() => Promise.resolve());
  const context = { state: "running", resume };
  const stop = resumeSound(context as unknown as AudioContext, w);
  fire(win, "pointerup");
  expect(resume).not.toHaveBeenCalled();
  context.state = "suspended";
  for (const type of ["pointerup", "touchend", "keydown"]) fire(win, type);
  context.state = "interrupted";
  fire(doc, "visibilitychange");
  expect(resume).toHaveBeenCalledTimes(4);
  stop();
  fire(win, "keydown");
  expect(resume).toHaveBeenCalledTimes(4);
});

test("buzz shakes where it can and is silent where not", () => {
  const vibrate = vi.fn();
  buzz(30, { navigator: { vibrate } } as unknown as Window);
  expect(vibrate).toHaveBeenCalledWith(30);
  buzz(30, {
    navigator: { vibrate, userActivation: { hasBeenActive: false } },
  } as unknown as Window);
  expect(vibrate).toHaveBeenCalledTimes(1);
  expect(() => buzz(30, { navigator: {} } as unknown as Window)).not.toThrow();
});
