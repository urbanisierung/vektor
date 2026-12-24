// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from "vite-plus/test";
import { createOverlay } from "./overlay";

/** Just enough of xterm: what was written, and who has the keys. */
vi.mock("@xterm/xterm", () => ({
  Terminal: class {
    static written = "";
    static focused = 0;
    options = {};
    cols = 80;
    rows = 24;
    textarea = document.createElement("textarea");
    buffer = { active: { cursorX: 0, cursorY: 0, baseY: 0 } };
    attachCustomKeyEventHandler() {}
    open() {}
    onWriteParsed() {}
    onData() {}
    reset() {}
    blur() {}
    resize() {}
    scrollLines() {}
    scrollToBottom() {}
    focus() {
      (this.constructor as unknown as { focused: number }).focused++;
    }
    write(text: string, done?: () => void) {
      (this.constructor as unknown as { written: string }).written += text;
      done?.();
    }
  },
}));

const spy = async () =>
  (await import("@xterm/xterm")).Terminal as unknown as { written: string; focused: number };

afterEach(() => document.body.replaceChildren());

async function setup() {
  const root = document.createElement("div");
  document.body.append(root);
  const terminal = {
    prompt: "$ ",
    opened: Promise.resolve(),
    onReboot() {},
    complete: async () => [],
    run: vi.fn(
      async (_line: string, io: { edit(name: string, text: string): Promise<string | null> }) => {
        await io.edit("web.yaml", "a: \n");
        return 0;
      },
    ),
  };
  const overlay = createOverlay(root, { terminal: () => terminal } as never, {
    leave() {},
    book() {},
    phone() {},
    written() {},
    ran() {},
    forbidden() {},
    touch: () => root.classList.contains("touching"),
  });
  overlay.show("laptop");
  const xterm = await spy();
  await vi.waitFor(() => expect(xterm.written).toContain("$ "));
  xterm.written = "";
  return { root, overlay, terminal, xterm };
}

test("one line is typed; several are only kept for Paste", async () => {
  const { overlay, terminal, xterm } = await setup();
  expect(overlay.type("kubectl get pods\n")).toBe(true);
  expect(xterm.written).toContain("kubectl get pods");
  expect(terminal.run).not.toHaveBeenCalled();
  xterm.written = "";
  expect(overlay.type("kubectl get nodes\nkubectl get pods\n")).toBe(false);
  expect(xterm.written).toBe("");
  expect(terminal.run).not.toHaveBeenCalled();
});

test("with the editor open, text goes into it at the cursor", async () => {
  const { root, overlay } = await setup();
  overlay.type("vi web.yaml");
  root.querySelector(".field")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
  const area = await vi.waitFor(() => root.querySelector<HTMLTextAreaElement>(".editor textarea")!);
  await vi.waitFor(() => expect(area).not.toBeNull());
  area.setSelectionRange(3, 3);
  expect(overlay.type("b: 1\nc: 2\n")).toBe(true);
  expect(area.value).toBe("a: b: 1\nc: 2\n\n");
});

test("the terminal gets the keys when fingers give way to keys", async () => {
  const { root, overlay, xterm } = await setup();
  const change = async (touching: boolean): Promise<void> => {
    root.classList.toggle("touching", touching);
    await new Promise((done) => setTimeout(done, 0));
  };
  await change(true);
  xterm.focused = 0;
  await change(false);
  expect(xterm.focused).toBe(1);
  await change(true);
  root.classList.add("with-side");
  xterm.focused = 0;
  await change(false);
  expect(xterm.focused).toBe(0);
  overlay.hide();
});
