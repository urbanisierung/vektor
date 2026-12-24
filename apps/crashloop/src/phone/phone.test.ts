// @vitest-environment happy-dom
import { EXAMPLE } from "@vektor/incidents/example";
import { describe, expect, it, vi } from "vite-plus/test";
import { contentOf } from "../story/content";
import { createPhone } from "./phone";

const toast = () => {
  const open = vi.fn();
  const phone = createPhone(contentOf([EXAMPLE]), { deed() {}, sound() {}, open });
  phone.take({ who: "bob", via: "chat", to: "you", text: "hi", clock: 0, mine: false } as never);
  return { open, node: phone.toasts.querySelector("button")! };
};
const up = (node: HTMLElement, pointerType: string) =>
  node.dispatchEvent(new PointerEvent("pointerup", { pointerType, bubbles: true }));

describe("toasts", () => {
  it("open at the lift of a second finger, once", () => {
    const { open, node } = toast();
    up(node, "touch");
    node.click();
    expect(open).toHaveBeenCalledTimes(1);
    const end = new Event("touchend", { cancelable: true });
    node.dispatchEvent(end);
    expect(end.defaultPrevented).toBe(true);
  });

  it("still open by click with a mouse", () => {
    const { open, node } = toast();
    up(node, "mouse");
    expect(open).not.toHaveBeenCalled();
    node.click();
    expect(open).toHaveBeenCalledTimes(1);
  });
});
