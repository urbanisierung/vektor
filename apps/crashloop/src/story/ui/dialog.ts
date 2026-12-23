/** What the full screen dialogs share: focus goes in, stays in and comes back, Escape leaves. */
import { el } from "../../dom";

export interface Dialog {
  /** Hidden until `open`. */
  readonly element: HTMLElement;
  readonly isOpen: boolean;
  /** `first` gets the focus, by default the first control. */
  open(first?: HTMLElement | null): void;
  close(): void;
}

const CONTROLS = 'button:not([disabled]), [href], input, [tabindex]:not([tabindex="-1"])';

export function dialog(className: string, label: string, escape: () => void): Dialog {
  const element = el("div", className);
  element.setAttribute("role", "dialog");
  element.setAttribute("aria-modal", "true");
  element.setAttribute("aria-label", label);
  element.tabIndex = -1;
  element.hidden = true;
  let before: Element | null = null;

  element.addEventListener("keydown", (event) => {
    // The game must not walk or open things while a dialog is read.
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      escape();
      return;
    }
    if (event.key !== "Tab") return;
    const controls = [...element.querySelectorAll<HTMLElement>(CONTROLS)].filter(
      (c) => c.closest("[hidden], [inert]") === null,
    );
    const at = controls.indexOf(document.activeElement as HTMLElement);
    const next = at + (event.shiftKey ? -1 : 1);
    if (at < 0 || next < 0 || next >= controls.length) {
      event.preventDefault();
      controls.at(event.shiftKey ? -1 : 0)?.focus();
    }
  });

  return {
    element,
    get isOpen() {
      return !element.hidden;
    },
    open(first) {
      if (element.hidden) before = document.activeElement;
      element.hidden = false;
      (first ?? element.querySelector<HTMLElement>(CONTROLS) ?? element).focus({
        preventScroll: true,
      });
    },
    close() {
      if (element.hidden) return;
      element.hidden = true;
      if (before instanceof HTMLElement && before.isConnected)
        before.focus({ preventScroll: true });
      before = null;
    },
  };
}
