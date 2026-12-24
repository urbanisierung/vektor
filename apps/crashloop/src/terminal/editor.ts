/** `vi`, `nano` and `kubectl edit`: a plain text field with line numbers over the terminal. */
import { el } from "../dom";
import { key } from "./keys";
import * as yaml from "./lines";
import { normalise } from "./words";

/** How many steps the thumbs' undo goes back. */
const UNDO = 100;

export interface Editor {
  /** Resolves with the new text, null when cancelled. */
  edit(name: string, text: string, signal?: AbortSignal): Promise<string | null>;
  readonly open: boolean;
  /** Puts text at the cursor of the open one. False: none is open. */
  insert(text: string): boolean;
}

export function createEditor(root: HTMLElement, touch: () => boolean = () => false): Editor {
  let insert: ((text: string) => void) | null = null;
  return {
    get open() {
      return insert !== null;
    },
    insert(text) {
      insert?.(text);
      return insert !== null;
    },
    edit(name, text, signal) {
      const numbers = el("pre", "numbers");
      const area = el("textarea");
      area.spellcheck = false;
      area.wrap = "off";
      area.value = text;
      area.setAttribute("aria-label", name);
      const thumbs = touch();
      const save = el("button", "save", "Save", el("span", "f", " (Ctrl-S)"));
      const cancel = el("button", "", "Cancel", el("span", "f", " (Esc)"));
      const count = (): void => {
        const lines = area.value.split("\n").length;
        numbers.textContent = Array.from({ length: lines }, (_, i) => i + 1).join("\n");
        numbers.scrollTop = area.scrollTop;
      };
      area.setAttribute("autocapitalize", "none");
      area.setAttribute("autocorrect", "off");
      area.setAttribute("autocomplete", "off");

      // The browser's own undo does not know of the bar's changes.
      const past: yaml.Edit[] = [];
      const now = (): yaml.Edit => ({
        text: area.value,
        start: area.selectionStart,
        end: area.selectionEnd,
      });
      const keep = (): void => {
        if (past.at(-1)?.text === area.value) return;
        past.push(now());
        if (past.length > UNDO) past.shift();
      };
      const set = (edit: yaml.Edit): void => {
        const { start, end } = edit;
        area.value = edit.text;
        area.setSelectionRange(start, end);
        count();
        // Keeps the cursor's line in sight.
        const high = parseFloat(getComputedStyle(area).lineHeight) || 24;
        const at = (edit.text.slice(0, start).split("\n").length - 1) * high;
        area.scrollTop = Math.max(at + high * 2 - area.clientHeight, Math.min(area.scrollTop, at));
      };
      const change = (by: (edit: yaml.Edit) => yaml.Edit): void => {
        const next = by(now());
        if (next.text !== area.value) keep();
        set(next);
      };
      const tidy = (): void => {
        const value = normalise(area.value);
        if (value === area.value) return;
        const at = (p: number): number => normalise(area.value.slice(0, p)).length;
        set({ text: value, start: at(area.selectionStart), end: at(area.selectionEnd) });
      };
      area.addEventListener("beforeinput", () => {
        if (thumbs) keep();
      });
      area.addEventListener("input", (e) => {
        if (thumbs && !(e as InputEvent).isComposing) tidy();
      });
      area.addEventListener("compositionend", () => {
        if (thumbs) tidy();
      });
      const act = (label: string, title: string, by: (edit: yaml.Edit) => yaml.Edit) =>
        key(label, title, () => change(by));
      const bar = el(
        "div",
        "bar",
        key("⌨", "Keyboard", () => (document.activeElement === area ? area.blur() : area.focus())),
        act("⇥", "Indent", yaml.indent),
        act("⇤", "Outdent", yaml.outdent),
        ...(
          [
            ["←", "left"],
            ["→", "right"],
            ["↑", "up"],
            ["↓", "down"],
          ] as const
        ).map(([label, way]) => act(label, way, (edit) => yaml.arrow(edit, way))),
        ...[":", "-", '"', "/"].map((c) => act(c, c, (edit) => yaml.put(edit, c))),
        key("undo", "Undo", () => {
          const last = past.pop();
          if (last) set(last);
        }),
        act("dup", "Duplicate line", yaml.duplicate),
        act("del", "Delete line", yaml.remove),
        act("⤒", "Move line up", yaml.up),
        act("⤓", "Move line down", yaml.down),
      );
      const box = el(
        "div",
        "editor",
        el("header", "", el("span", "", name), save, cancel),
        el("div", "page", numbers, area),
        bar,
      );
      area.addEventListener("input", count);
      area.addEventListener("scroll", () => (numbers.scrollTop = area.scrollTop));
      root.append(box);
      insert = (typed) => change((edit) => yaml.put(edit, typed));
      count();
      // For thumbs the keyboard opens with a tap into the text.
      if (!thumbs) area.focus();
      area.setSelectionRange(0, 0);

      return new Promise((done) => {
        const finish = (result: string | null): void => {
          insert = null;
          box.remove();
          done(result);
        };
        save.addEventListener("click", () => finish(area.value));
        cancel.addEventListener("click", () => finish(null));
        signal?.addEventListener("abort", () => finish(null), { once: true });
        box.addEventListener("keydown", (e) => {
          e.stopPropagation(); // neither the game nor the terminal
          const command = e.ctrlKey || e.metaKey;
          if (e.key === "Escape") finish(null);
          else if (command && e.key === "s") finish(area.value);
          else if (e.key === "Tab" && !e.shiftKey && e.target === area) {
            // YAML knows no tabs. `insertText` keeps the browser's undo.
            document.execCommand("insertText", false, "  ");
          } else return;
          e.preventDefault();
        });
      });
    },
  };
}
