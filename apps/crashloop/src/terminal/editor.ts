/** `vi`, `nano` and `kubectl edit`: a plain text field with line numbers over the terminal. */
import { el } from "../dom";

export interface Editor {
  /** Resolves with the new text, null when cancelled. */
  edit(name: string, text: string, signal?: AbortSignal): Promise<string | null>;
}

export function createEditor(root: HTMLElement): Editor {
  return {
    edit(name, text, signal) {
      const numbers = el("pre", "numbers");
      const area = el("textarea");
      area.spellcheck = false;
      area.wrap = "off";
      area.value = text;
      area.setAttribute("aria-label", name);
      const save = el("button", "save", "Save (Ctrl-S)");
      const cancel = el("button", "", "Cancel (Esc)");
      const box = el(
        "div",
        "editor",
        el("header", "", el("span", "", name), save, cancel),
        el("div", "page", numbers, area),
      );
      const count = (): void => {
        const lines = area.value.split("\n").length;
        numbers.textContent = Array.from({ length: lines }, (_, i) => i + 1).join("\n");
        numbers.scrollTop = area.scrollTop;
      };
      area.addEventListener("input", count);
      area.addEventListener("scroll", () => (numbers.scrollTop = area.scrollTop));
      root.append(box);
      count();
      area.focus();
      area.setSelectionRange(0, 0);

      return new Promise((done) => {
        const finish = (result: string | null): void => {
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
