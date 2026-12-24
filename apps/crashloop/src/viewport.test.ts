import { expect, test } from "vite-plus/test";
import { followViewport } from "./viewport";

function page() {
  const set = new Map<string, string>();
  const visual = Object.assign(new EventTarget(), { offsetTop: 0, height: 700 });
  const win = Object.assign(new EventTarget(), {
    visualViewport: visual,
    scrollY: 0,
    scrollTo: () => void (win.scrollY = 0),
  });
  const root = { style: { setProperty: (k: string, v: string) => void set.set(k, v) } };
  return { set, visual, win, root };
}

test("keeps the part that the keyboard leaves free on the root, and the page still", () => {
  const { set, visual, win, root } = page();
  let changes = 0;
  const stop = followViewport(root as never, win as never, () => changes++);
  expect(Object.fromEntries(set)).toEqual({ "--view-top": "0px", "--view-height": "700px" });
  Object.assign(visual, { height: 420, offsetTop: 30 });
  win.scrollY = 200;
  visual.dispatchEvent(new Event("resize"));
  expect(set.get("--view-height")).toBe("420px");
  expect(set.get("--view-top")).toBe("30px");
  expect(win.scrollY).toBe(0);
  visual.offsetTop = 0;
  visual.dispatchEvent(new Event("scroll"));
  expect(set.get("--view-top")).toBe("0px");
  expect(changes).toBe(2);
  stop();
  visual.dispatchEvent(new Event("resize"));
  expect(changes).toBe(2);
});
