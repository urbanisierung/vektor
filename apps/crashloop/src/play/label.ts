/** The label of the machine the player looks at: what it is and how it is, never what to do about it. */
import { el } from "../dom";
import type { Info } from "../machines";

export interface Label {
  readonly element: HTMLElement;
  show(info: Info | null): void;
  /** Stands at this point of the page, as far as the screen allows; `y` null: under the crosshair. */
  at(x: number, y: number | null): void;
}

const EDGE = 8;
/** Room for the finger between the point and the label. */
const ABOVE = 16;

const inset = (side: string): string => `env(safe-area-inset-${side}, 0px) + ${EDGE}px`;

/** The corner of a label of `w` x `h` at a point: above it, or below when there is no room. */
export function placeLabel(
  x: number,
  y: number,
  w: number,
  h: number,
  width: number,
  height: number,
): { left: number; top: number } {
  const within = (v: number, most: number): number => Math.max(EDGE, Math.min(v, most - EDGE));
  const above = y - h - ABOVE;
  return {
    left: within(x - w / 2, width - w),
    top: within(above < EDGE ? y + ABOVE : above, height - h),
  };
}

export function createLabel(): Label {
  const title = el("strong", "label-title");
  const kind = el("span", "label-kind");
  const state = el("span", "label-state");
  const element = el("div", "label", title, kind, state);
  element.hidden = true;
  let shown = "";
  let point: readonly [number, number] | null = null;
  const place = (): void => {
    if (!point) return void element.removeAttribute("style");
    element.style.transform = "none";
    const { left, top } = placeLabel(
      ...point,
      element.offsetWidth,
      element.offsetHeight,
      window.innerWidth,
      window.innerHeight,
    );
    element.style.left = `max(${inset("left")}, ${left}px)`;
    element.style.top = `max(${inset("top")}, ${top}px)`;
  };
  return {
    element,
    at(x, y) {
      point = y === null ? null : [x, y];
      place();
    },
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
      // Its size is known now.
      if (point) place();
    },
  };
}
