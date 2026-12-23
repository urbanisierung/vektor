/** The label of the machine the player looks at: what it is and how it is, never what to do about it. */
import { el } from "../dom";
import type { Info } from "../machines";

export interface Label {
  readonly element: HTMLElement;
  show(info: Info | null): void;
}

export function createLabel(): Label {
  const title = el("strong", "label-title");
  const kind = el("span", "label-kind");
  const state = el("span", "label-state");
  const element = el("div", "label", title, kind, state);
  element.hidden = true;
  let shown = "";
  return {
    element,
    show(info) {
      const key = info ? `${info.kind}/${info.namespace}/${info.title}/${info.state}` : "";
      if (key === shown) return;
      shown = key;
      element.hidden = !info;
      if (!info) return;
      title.textContent = info.title;
      kind.textContent = info.namespace ? `${info.kind} in ${info.namespace}` : info.kind;
      state.textContent = info.state;
      element.classList.toggle("bad", info.bad);
    },
  };
}
