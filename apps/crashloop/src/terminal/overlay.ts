/** The screen of a machine over the picture: xterm.js, one per machine, kept while the page lives. */
import "@xterm/xterm/css/xterm.css";
import "./terminal.css";
import type { TerminalId } from "@vektor/incidents";
import { Terminal } from "@xterm/xterm";
import type { Terminal as Shell, TerminalIo } from "@vektor/cluster";
import type { ClusterClient } from "../cluster/client";
import { el } from "../dom";
import { createEditor } from "./editor";
import { createSession } from "./session";
import { themeOf } from "./themes";

/** Two Escapes within this many milliseconds leave the terminal. */
const TWICE = 600;
const COLS = 120;
const ROWS = 34;
const SIZES = { min: 12, max: 18 };
/** Width and height of a character in font sizes. */
const CELL = [0.61, 1.25] as const;

export interface Overlay {
  readonly open: TerminalId | null;
  show(id: TerminalId): void;
  hide(): void;
  /** What is wrong, for the header. */
  note(text: string): void;
  /** 0..1 of kubectl. Cheap: call it every frame. */
  progress(value: number): void;
  /** The room for it has changed. */
  fit(): void;
  /** Gives it the keys back. */
  focus(): void;
  /** Pixels of a letter, 0 for as large as fits. */
  size(pixels: number): void;
  /** The last rows on the screen of a machine that was used. */
  rows(id: TerminalId, count: number): string[] | null;
}

export interface OverlayEvents {
  leave(): void;
  /** Buttons in the header, for those who do not know the keys. */
  book(): void;
  phone(): void;
  /** Something was written on a screen. */
  written(id: TerminalId): void;
  ran(id: TerminalId, line: string): void;
  /** A command was not allowed. */
  forbidden(): void;
}

interface Machine {
  xterm: Terminal;
  body: HTMLElement;
}

export function createOverlay(
  root: HTMLElement,
  cluster: Pick<ClusterClient, "terminal">,
  on: OverlayEvents,
): Overlay {
  const title = el("span", "title");
  const note = el("span", "note");
  const loading = el("span", "loading");
  const close = el("button", "", "✕");
  close.setAttribute("aria-label", "Leave the terminal");
  const book = el("button", "", "Handbook F1");
  const phone = el("button", "", "Phone F2");
  const bodies = el("div", "bodies");
  const box = el(
    "div",
    "machine", // not "terminal": that is xterm's own class
    el(
      "header",
      "",
      title,
      note,
      loading,
      book,
      phone,
      el("span", "keys", "Esc Esc leaves"),
      close,
    ),
    bodies,
  );
  box.hidden = true;
  root.append(box);
  const editor = createEditor(box);
  const machines = new Map<TerminalId, Machine>();
  let open: TerminalId | null = null;
  let escape = -TWICE;
  let shown = -1;
  let chosen = 0;

  close.addEventListener("click", on.leave);
  book.addEventListener("click", on.book);
  phone.addEventListener("click", on.phone);

  const fit = ({ xterm }: Machine): void => {
    const [w, h] = [bodies.clientWidth - 16, bodies.clientHeight];
    const size = Math.floor(Math.min(w / COLS / CELL[0], h / ROWS / CELL[1]));
    xterm.options.fontSize = chosen || Math.max(SIZES.min, Math.min(SIZES.max, size));
    const font = xterm.options.fontSize;
    xterm.resize(
      Math.max(40, Math.floor(w / font / CELL[0])),
      Math.max(10, Math.floor(h / font / CELL[1])),
    );
  };

  const start = (id: TerminalId): Machine => {
    const body = el("div", "body");
    bodies.append(body);
    const xterm = new Terminal({
      cursorBlink: true,
      fontFamily: "ui-monospace, Menlo, Consolas, monospace",
      scrollback: 5000,
      theme: themeOf(id),
    });
    xterm.attachCustomKeyEventHandler((e) => {
      if (e.type !== "keydown") return true;
      if (e.key === "Escape") {
        e.stopPropagation(); // the second one must not pause the game as well
        if (e.timeStamp - escape < TWICE) on.leave();
        escape = e.timeStamp;
        return false;
      }
      // With a selection Ctrl-C copies, as people expect in a browser.
      if (e.ctrlKey && e.key === "c" && xterm.hasSelection()) return false;
      // The browser pastes; xterm must not send ^V.
      return !(e.ctrlKey && e.key === "v");
    });
    xterm.open(body);
    const machine = { xterm, body };
    const terminal = cluster.terminal(id);
    const told: Shell = Object.create(terminal, {
      run: {
        value(line: string, io?: TerminalIo) {
          if (line.trim()) on.ran(id, line);
          return terminal.run(
            line,
            io && {
              ...io,
              write(fd, text) {
                if (text.includes("Forbidden")) on.forbidden();
                io.write(fd, text);
              },
            },
          );
        },
      },
    });
    const session = createSession(told, xterm, async (name, text) => {
      const result = await editor.edit(name, text);
      xterm.focus();
      return result;
    });
    xterm.onWriteParsed(() => on.written(id));
    terminal.onReboot(() => {
      xterm.reset();
      session.start();
    });
    void terminal.opened.then(() => {
      session.start();
      xterm.onData((data) => session.data(data));
    });
    return machine;
  };

  addEventListener("resize", () => refit());

  const refit = (): void => {
    if (open) fit(machines.get(open)!);
  };
  return {
    fit: refit,
    focus: () => open && machines.get(open)?.xterm.focus(),
    size(pixels) {
      chosen = pixels;
      refit();
    },
    rows(id, count) {
      const xterm = machines.get(id)?.xterm;
      if (!xterm) return null;
      const { active } = xterm.buffer;
      const last = active.baseY + active.cursorY;
      return Array.from(
        { length: Math.min(count, last + 1) },
        (_, i, from = last + 1 - Math.min(count, last + 1)) =>
          active.getLine(from + i)?.translateToString(true) ?? "",
      );
    },
    get open() {
      return open;
    },
    show(id) {
      open = id;
      box.hidden = false;
      title.textContent = id;
      box.dataset["machine"] = id;
      escape = -TWICE;
      let machine = machines.get(id);
      if (!machine) machines.set(id, (machine = start(id)));
      for (const [other, { body }] of machines) body.hidden = other !== id;
      fit(machine);
      machine.xterm.focus();
    },
    hide() {
      if (open) machines.get(open)?.xterm.blur();
      open = null;
      box.hidden = true;
    },
    note(text) {
      if (note.textContent !== text) note.textContent = text;
    },
    progress(value) {
      const percent = Math.floor(value * 100);
      if (percent === shown) return;
      shown = percent;
      loading.textContent = percent < 100 ? `kubectl is loading: ${percent} %` : "";
    },
  };
}
