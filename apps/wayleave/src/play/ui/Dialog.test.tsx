// @vitest-environment happy-dom
import { act as render } from "react";
import { createRoot } from "react-dom/client";
import { beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { Dialog } from "./Dialog";

beforeAll(() => vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true));

describe("a dialog", () => {
  it("keeps the focus when the focused button gives way to another page, or Escape is lost", () => {
    const host = document.body.appendChild(document.createElement("div"));
    const root = createRoot(host);
    const back = vi.fn();
    const page = (name: string) => (
      <Dialog label="Menu" className="" onBack={back}>
        <button type="button" key={name}>
          {name}
        </button>
      </Dialog>
    );
    render(() => root.render(page("Save")));
    // As a browser does when the focused element goes: the focus falls to the body. happy-dom does not by itself.
    host.querySelector("button")!.focus();
    host.querySelector("button")!.blur();
    render(() => root.render(page("Slot 1")));
    expect(document.activeElement).toBe(host.querySelector("button"));
    render(() => root.unmount());
    host.remove();
  });
});
