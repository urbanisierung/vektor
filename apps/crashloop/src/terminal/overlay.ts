/** The screen of a machine over the picture: xterm.js, one per machine, kept while the page lives. */
import "@xterm/xterm/css/xterm.css";
import "./terminal.css";
import type { TerminalId } from "@vektor/incidents";
import { Terminal } from "@xterm/xterm";
import type { Terminal as Shell, TerminalIo } from "@vektor/cluster";
import type { ClusterClient } from "../cluster/client";
import { el } from "../dom";
import { followViewport } from "../viewport";
import { createEditor } from "./editor";
import { createKeys, type Target } from "./keys";
import { createSession } from "./session";
import { themeOf } from "./themes";

/** Two Escapes within this many milliseconds leave the terminal. */
const TWICE = 600;
const COLS = 120;
const ROWS = 34;
const SIZES = { min: 12, max: 18 };
/** The columns of a narrow screen that pans, and what xterm's scroll bar takes. */
const PANNED = 100;
const BAR = 14;
/** Pixels of visible height under which the header goes. */
const LOW = 260;
const WRAP = "crashloop.wrap";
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
  /**
   * Puts text at the cursor: of the editor, else a line at the terminal's. False: several lines, which
   * are kept for the Paste key.
   */
  type(text: string): boolean;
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
  /** Played by touch: the phone's keyboard, not xterm's. */
  touch?(): boolean;
}

type Machine = Target;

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
  const book = el("button", "", "Handbook", el("span", "f", " F1"));
  const phone = el("button", "", "Phone", el("span", "f", " F2"));
  const wrap = el("button", "wrap", "Wrap");
  let wrapped = localStorage.getItem(WRAP) === "1";
  wrap.setAttribute("aria-label", "Wrap long lines");
  wrap.setAttribute("aria-pressed", String(wrapped));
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
      wrap,
      el("span", "keys", "Esc Esc leaves"),
      close,
    ),
    bodies,
  );
  box.hidden = true;
  root.append(box);
  const touching = (): boolean => on.touch?.() ?? false;
  const editor = createEditor(box, touching);
  const keys = createKeys(box, bodies, { leave: () => on.leave(), touch: touching });
  const machines = new Map<TerminalId, Machine>();
  let open: TerminalId | null = null;
  let escape = -TWICE;
  let shown = -1;
  let chosen = 0;

  close.addEventListener("click", on.leave);
  book.addEventListener("click", on.book);
  phone.addEventListener("click", on.phone);

  /** For thumbs: letters of 12 pixels or more, and on a narrow screen a wide one that pans. */
  const fitThumbs = ({ xterm, body }: Machine): void => {
    const [w, h] = [bodies.clientWidth - 12, bodies.clientHeight - 8];
    const size = Math.max(SIZES.min, chosen || (w > 600 ? 13 : 12));
    xterm.options.fontSize = size;
    const screen = body.querySelector<HTMLElement>(".xterm-screen");
    const cell = [
      (screen?.offsetWidth ?? 0) / xterm.cols || size * CELL[0],
      (screen?.offsetHeight ?? 0) / xterm.rows || size * CELL[1],
    ] as const;
    const across = Math.floor((w - BAR) / cell[0]);
    const cols = Math.max(20, wrapped ? across : Math.max(PANNED, across));
    xterm.resize(cols, Math.max(2, Math.floor(h / cell[1])));
    if (xterm.element) xterm.element.style.width = `${Math.ceil(cols * cell[0]) + BAR}px`;
    if (wrapped) body.scrollLeft = 0;
  };

  const fit = (machine: Machine): void => {
    const { xterm } = machine;
    const touch = touching();
    const was = xterm.textarea?.disabled ?? false;
    // A disabled field takes no focus, so the phone's keyboard is ours to open.
    if (xterm.textarea) xterm.textarea.disabled = touch;
    box.classList.toggle("low", touch && box.clientHeight < LOW);
    // Shorter words for a narrow header.
    book.firstChild!.textContent = touch ? "Book" : "Handbook";
    if (touch) {
      fitThumbs(machine);
      return keys.refresh();
    }
    keys.close();
    if (xterm.element) xterm.element.style.width = "";
    const [w, h] = [bodies.clientWidth - 16, bodies.clientHeight];
    const size = Math.floor(Math.min(w / COLS / CELL[0], h / ROWS / CELL[1]));
    xterm.options.fontSize = chosen || Math.max(SIZES.min, Math.min(SIZES.max, size));
    const font = xterm.options.fontSize;
    xterm.resize(
      Math.max(40, Math.floor(w / font / CELL[0])),
      Math.max(10, Math.floor(h / font / CELL[1])),
    );
    // Fingers gave way to keys: they type here again.
    if (was && !editor.open && !root.classList.contains("with-side")) xterm.focus();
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
    let ready = false;
    const session = createSession(told, xterm, async (name, text) => {
      keys.close();
      const result = await editor.edit(name, text);
      xterm.focus();
      return result;
    });
    const machine = { session, shell: terminal, xterm, body, ready: () => ready };
    keys.add(machine);
    xterm.onWriteParsed(() => on.written(id));
    terminal.onReboot(() => {
      xterm.reset();
      session.start();
    });
    void terminal.opened.then(() => {
      ready = true;
      session.start();
      xterm.onData((data) => session.data(data));
    });
    return machine;
  };

  const refit = (): void => {
    if (open) fit(machines.get(open)!);
  };
  addEventListener("resize", refit);
  followViewport(root, window, refit);
  // The class `touching` comes with the first finger, maybe while this is open.
  new MutationObserver(refit).observe(root, { attributeFilter: ["class"] });
  wrap.addEventListener("click", () => {
    wrapped = !wrapped;
    localStorage.setItem(WRAP, wrapped ? "1" : "0");
    wrap.setAttribute("aria-pressed", String(wrapped));
    refit();
  });

  return {
    fit: refit,
    type: (text) => open !== null && (editor.insert(text) || keys.type(text)),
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
      keys.close();
      fit(machine);
      keys.show(machine);
      machine.xterm.focus();
    },
    hide() {
      if (open) machines.get(open)?.xterm.blur();
      open = null;
      keys.close();
      box.hidden = true;
    },
    note(text) {
      if (note.textContent !== text) note.textContent = text;
    },
    progress(value) {
      keys.progress(value);
      const percent = Math.floor(value * 100);
      if (percent === shown) return;
      shown = percent;
      loading.textContent = percent < 100 ? `kubectl is loading: ${percent} %` : "";
    },
  };
}
