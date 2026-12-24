/**
 * The terminal for thumbs: a field that brings up the phone's keyboard and mirrors the line, the next
 * words, the keys a phone lacks, and fingers on the output. Seen under `#hud.touching` only.
 */
import type { Terminal as Shell } from "@vektor/cluster";
import type { Terminal } from "@xterm/xterm";
import { el } from "../dom";
import type { Session } from "./session";
import { applyChip, createSuggest, type Chip, type Row, type Suggest } from "./suggest";
import { diff, insertWord, normalise, wordAt } from "./words";

/** What the keys work on: one machine's screen. */
export interface Target {
  session: Session;
  shell: Pick<Shell, "complete" | "prompt">;
  xterm: Terminal;
  /** Holds the xterm, and pans. */
  body: HTMLElement;
  /** The machine has answered. */
  ready(): boolean;
}

export interface Keys {
  add(target: Target): void;
  show(target: Target): void;
  /** Touch mode may have begun. */
  refresh(): void;
  /** Closes the keyboard. */
  close(): void;
  /** 0..1 of kubectl. */
  progress(value: number): void;
  /** Puts a line at the cursor. Several lines would run: they are only kept for Paste, and false. */
  type(text: string): boolean;
}

/** Two Escapes within this many milliseconds leave. */
const TWICE = 600;
/** A tap moves less than this many pixels and is shorter than this many milliseconds. */
const TAP = { pixels: 10, time: 400 };
const CONTROLS = "CDLRAEUW";
const control = (letter: string): string =>
  String.fromCharCode(letter.toUpperCase().charCodeAt(0) - 64);
const isControl = (letter: string): boolean =>
  letter.length === 1 && CONTROLS.includes(letter.toUpperCase());

/** A button that leaves the keyboard open, and works for a second finger too. */
export function key(label: string, name: string, act: () => void): HTMLButtonElement {
  const button = el("button", "", label);
  button.type = "button";
  button.setAttribute("aria-label", name);
  button.addEventListener("pointerdown", (e) => e.preventDefault());
  button.addEventListener("pointerup", (e) => {
    if (e.button === 0) act();
  });
  return button;
}

export function createKeys(
  box: HTMLElement,
  bodies: HTMLElement,
  on: { leave(): void; touch(): boolean },
): Keys {
  const field = el("input", "field");
  field.type = "text";
  for (const [name, value] of Object.entries({
    autocomplete: "off",
    autocorrect: "off",
    autocapitalize: "none",
    spellcheck: "false",
    enterkeyhint: "go",
    "aria-label": "Command line",
  }))
    field.setAttribute(name, value);

  const suggests = new WeakMap<Target, { suggest: Suggest; busy: boolean }>();
  let target: Target | null = null;
  let loading = 0;
  let ctrl = false;
  let escape = -TWICE;
  let composing = false;
  /** Inside the field's own `input`: its composition is not to be disturbed. */
  let typing = false;
  /** The last text put from outside, for paste without a clipboard. */
  let copied = "";
  let row: Row = { chips: [] };
  let shown = "";

  const send = (data: string): void => {
    if (target?.ready()) target.session.data(data);
  };
  const paste = (text: string): void => send(text.replaceAll(/\r?\n/g, "\r"));

  const chips = el("div", "chips");
  const draw = (): void => {
    const list: Chip[] = ctrl ? Array.from(CONTROLS, (label) => ({ label })) : row.chips;
    const note = ctrl ? "" : (row.note ?? "");
    const next = JSON.stringify([note, list]);
    if (next === shown) return;
    shown = next;
    chips.replaceChildren(
      ...(note ? [el("span", "note", note)] : []),
      ...list.map((chip) => {
        const button = key(chip.label, chip.label, () => tap(chip));
        button.className = chip.flag ? "flag" : chip.line === undefined ? "" : "recent";
        return button;
      }),
    );
    chips.scrollLeft = 0;
  };
  const arm = (yes: boolean): void => {
    ctrl = yes;
    ctrlKey.setAttribute("aria-pressed", String(yes));
    draw();
  };
  const tap = (chip: Chip): void => {
    if (ctrl) {
      arm(false);
      return send(control(chip.label));
    }
    if (!target?.ready()) return;
    const { text, cursor } = target.session.line;
    const next = applyChip(chip, text, cursor);
    target.session.edit(next.text, next.cursor);
  };

  const mirror = (): void => {
    if (!target || (typing && composing)) return;
    const { text, cursor } = target.session.line;
    if (field.value !== text) field.value = text;
    // iOS may focus a field whose selection is set.
    // A selection in the field is left alone: it is about to be typed over.
    if (composing || field.ownerDocument.activeElement !== field) return;
    if (field.selectionStart === field.selectionEnd) field.setSelectionRange(cursor, cursor);
  };
  const open = (): void => {
    field.focus({ preventScroll: true });
    mirror();
  };

  /** Brings the cursor into view. */
  const reveal = ({ xterm, body }: Target): void => {
    const screen = body.querySelector<HTMLElement>(".xterm-screen");
    if (!screen) return;
    xterm.scrollToBottom();
    const at = (xterm.buffer.active.cursorX * screen.offsetWidth) / xterm.cols;
    if (at < body.scrollLeft + 8 || at > body.scrollLeft + body.clientWidth - 32)
      body.scrollLeft = Math.max(0, at - body.clientWidth * 0.7);
  };

  const changed = (of: Target): void => {
    const state = suggests.get(of)!;
    const { busy } = of.session;
    if (busy && !state.busy) of.body.scrollLeft = 0;
    if (!busy && state.busy) state.suggest.ran();
    const started = busy && !state.busy;
    state.busy = busy;
    // With a keyboard no words are offered, and completion is not asked.
    if (of !== target || !on.touch()) return;
    mirror();
    go.textContent = busy ? "■" : "▶";
    go.setAttribute("aria-label", busy ? "Stop (Ctrl-C)" : "Enter");
    const { text, cursor } = of.session.line;
    state.suggest.update(text.slice(0, cursor), busy);
    // After xterm has taken what was written.
    if (!started && !busy) of.xterm.write("", () => reveal(of));
  };

  const esc = (): void => {
    if (ctrl) return arm(false);
    const now = performance.now();
    if (now - escape < TWICE) on.leave();
    escape = now;
  };
  const enter = (): void => {
    arm(false);
    send(target?.session.busy ? "\x03" : "\r");
  };

  field.addEventListener("compositionstart", () => (composing = true));
  field.addEventListener("compositionend", () => {
    composing = false;
    mirror();
  });
  field.addEventListener("input", () => {
    if (!target?.ready()) return;
    const { session } = target;
    const value = normalise(field.value);
    const { removed, added } = diff(session.line.text, value);
    if (ctrl && isControl(added)) {
      arm(false);
      session.data(control(added));
      return mirror();
    }
    // A search takes what is typed, and the field shows what it finds.
    if (session.line.search) return session.data("\x7f".repeat(removed) + added);
    typing = true;
    session.edit(value, normalise(field.value.slice(0, field.selectionStart ?? 0)).length);
    typing = false;
  });
  field.addEventListener("paste", (e) => {
    const text = e.clipboardData?.getData("text") ?? "";
    if (!text.includes("\n")) return;
    e.preventDefault();
    paste(text);
  });
  field.addEventListener("keydown", (e) => {
    e.stopPropagation(); // the game would take it for a hardware keyboard
    const arrows: Record<string, string> = { ArrowUp: "\x1b[A", ArrowDown: "\x1b[B" };
    if (e.key === "Enter") {
      arm(false);
      send("\r");
    } else if (e.key === "Tab") send("\t");
    else if (e.key === "Escape") esc();
    else if (arrows[e.key]) send(arrows[e.key]!);
    else if (e.ctrlKey && isControl(e.key)) send(control(e.key));
    else return;
    e.preventDefault();
  });
  // The cursor was moved in the field, by the space bar or a tap.
  field.ownerDocument.addEventListener("selectionchange", () => {
    if (!target || composing || field.ownerDocument.activeElement !== field) return;
    const { text, cursor } = target.session.line;
    const at = field.selectionStart ?? cursor;
    if (at === field.selectionEnd && field.value === text && at !== cursor)
      target.session.edit(text, at);
  });

  const keyboard = key("⌨", "Keyboard", () =>
    field.ownerDocument.activeElement === field ? field.blur() : open(),
  );
  const ctrlKey = key("Ctrl", "Control", () => arm(!ctrl));
  const bar = el(
    "div",
    "bar",
    keyboard,
    key("Tab", "Tab", () => send("\t")),
    key("←", "Left", () => send("\x1b[D")),
    key("→", "Right", () => send("\x1b[C")),
    key("↑", "Earlier command", () => send("\x1b[A")),
    key("↓", "Later command", () => send("\x1b[B")),
    ctrlKey,
    ...["-", "/", "|"].map((c) => key(c, c, () => send(c))),
    key("paste", "Paste", () => {
      const read = navigator.clipboard?.readText() ?? Promise.resolve("");
      void read.catch(() => "").then((text) => paste(text || copied));
    }),
    key("Esc", "Escape", esc),
  );
  const go = key("▶", "Enter", enter);
  go.className = "go";
  box.append(el("div", "thumbs", el("div", "rows", chips, bar), go), field);

  // --- fingers on the output --------------------------------------------------------------------
  let finger: {
    id: number;
    x: number;
    y: number;
    at: number;
    lastY: number;
    lastX: number;
    lastAt: number;
    speed: number;
    rest: number;
    moved: boolean;
  } | null = null;
  let gliding = 0;
  const height = (of: Target): number =>
    (of.body.querySelector<HTMLElement>(".xterm-screen")?.offsetHeight ?? 0) / of.xterm.rows || 15;
  /** `from` keeps what is less than a line. */
  const scroll = (from: { rest: number }, by: number): void => {
    if (!target) return;
    from.rest += by;
    const lines = Math.trunc(from.rest / height(target));
    if (lines === 0) return;
    from.rest -= lines * height(target);
    target.xterm.scrollLines(-lines);
  };

  const flash = (of: Target, left: number, top: number, width: number, high: number): void => {
    const mark = el("div", "flash");
    const body = of.body.getBoundingClientRect();
    Object.assign(mark.style, {
      left: `${left - body.left + of.body.scrollLeft}px`,
      top: `${top - body.top + of.body.scrollTop}px`,
      width: `${width}px`,
      height: `${high}px`,
    });
    of.body.append(mark);
    setTimeout(() => mark.remove(), 300);
  };

  /** A word goes into the line; the line's own row opens the keyboard at that place. */
  const pick = (of: Target, x: number, y: number): void => {
    const screen = of.body.querySelector(".xterm-screen")?.getBoundingClientRect();
    if (!screen || !of.ready()) return;
    const { cols, rows } = of.xterm;
    const [w, h] = [screen.width / cols, screen.height / rows];
    const col = Math.floor((x - screen.left) / w);
    const down = Math.floor((y - screen.top) / h);
    if (col < 0 || col >= cols || down < 0 || down >= rows) return;
    const buffer = of.xterm.buffer.active;
    const first = (at: number): number => {
      while (at > 0 && buffer.getLine(at)?.isWrapped) at--;
      return at;
    };
    const tapped = buffer.viewportY + down;
    const start = first(tapped);
    let text = buffer.getLine(start)?.translateToString(false) ?? "";
    for (let i = start + 1; buffer.getLine(i)?.isWrapped; i++)
      text += buffer.getLine(i)!.translateToString(false);
    const index = (tapped - start) * cols + col;
    const { line, busy } = of.session;
    if (!busy && start === first(buffer.baseY + buffer.cursorY)) {
      const at = line.search ? line.text.length : index - [...of.shell.prompt].length;
      of.session.edit(line.text, at);
      return open();
    }
    const found = wordAt(text, index);
    if (!found) return;
    const next = insertWord(line.text, line.cursor, found.word);
    of.session.edit(next.text, next.cursor);
    flash(
      of,
      screen.left + (found.start % cols) * w,
      screen.top + (start + Math.floor(found.start / cols) - buffer.viewportY) * h,
      Math.min(found.word.length, cols - (found.start % cols)) * w,
      h,
    );
  };

  bodies.addEventListener("pointerdown", (e) => {
    if (!on.touch()) return;
    e.preventDefault();
    cancelAnimationFrame(gliding);
    bodies.setPointerCapture(e.pointerId);
    const { clientX: x, clientY: y, timeStamp: at } = e;
    finger = {
      id: e.pointerId,
      x,
      y,
      at,
      lastX: x,
      lastY: y,
      lastAt: at,
      speed: 0,
      rest: 0,
      moved: false,
    };
  });
  bodies.addEventListener("pointermove", (e) => {
    if (!target || finger?.id !== e.pointerId) return;
    const { clientX: x, clientY: y, timeStamp: at } = e;
    finger.moved ||= Math.hypot(x - finger.x, y - finger.y) >= TAP.pixels;
    if (!finger.moved) return;
    target.body.scrollLeft -= x - finger.lastX;
    scroll(finger, y - finger.lastY);
    finger.speed = (y - finger.lastY) / Math.max(1, at - finger.lastAt);
    Object.assign(finger, { lastX: x, lastY: y, lastAt: at });
  });
  bodies.addEventListener("pointercancel", (e) => {
    if (finger?.id === e.pointerId) finger = null;
  });
  bodies.addEventListener("pointerup", (e) => {
    if (!target || finger?.id !== e.pointerId) return;
    const lifted = finger;
    finger = null;
    if (!lifted.moved) {
      if (e.timeStamp - lifted.at < TAP.time) pick(target, e.clientX, e.clientY);
      return;
    }
    // It runs on, unless the finger had stopped.
    let speed = e.timeStamp - lifted.lastAt < 80 ? lifted.speed : 0;
    const glide = (): void => {
      if (Math.abs(speed) < 0.05) return;
      scroll(lifted, speed * 16);
      speed *= 0.94;
      gliding = requestAnimationFrame(glide);
    };
    glide();
  });

  return {
    add(of) {
      const suggest = createSuggest(
        {
          complete: (line) => of.shell.complete(line),
          history: () => of.session.history,
          loading: () => loading,
          context: () => of.shell.prompt,
        },
        (next) => {
          if (of !== target) return;
          row = next;
          draw();
        },
      );
      suggests.set(of, { suggest, busy: false });
      of.session.onLine(() => changed(of));
    },
    show(of) {
      cancelAnimationFrame(gliding);
      target = of;
      finger = null;
      escape = -TWICE;
      row = { chips: [] };
      arm(false);
      field.value = of.session.line.text;
      if (of.ready()) changed(of);
    },
    refresh() {
      if (target?.ready()) changed(target);
    },
    close: () => field.blur(),
    progress(value) {
      const was = Math.floor(loading * 100);
      loading = value;
      if (Math.floor(value * 100) !== was && target?.ready()) changed(target);
    },
    type(text) {
      copied = text;
      const line = text.replace(/[\r\n]+$/, "");
      if (line.includes("\n")) return false;
      paste(line);
      return true;
    },
  };
}
