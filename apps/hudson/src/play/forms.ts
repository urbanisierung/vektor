/** Plain DOM for the menu and the photo mode: buttons, sliders, choices. */
import { HERE } from "../places";
import type { SkyKind } from "../weather";

export const SKY_NAMES: Readonly<Record<SkyKind, string>> = {
  clear: "Clear",
  scattered: "Scattered clouds",
  overcast: "Overcast",
  fog: HERE.fog,
  rain: "Rain",
  snow: "Snow",
};

export type Child = Node | string;
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
export const button = (label: string, press: () => void, disabled = false): HTMLButtonElement => {
  const b = el("button", { type: "button", textContent: label, disabled });
  b.addEventListener("click", press);
  return b;
};
export const pressed = (b: HTMLButtonElement, on: boolean): HTMLButtonElement => {
  b.setAttribute("aria-pressed", String(on));
  return b;
};

export const clock = (hour: number): string => {
  const minutes = Math.round(hour * 60) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
};

export const slider = (
  label: string,
  value: number,
  min: number,
  max: number,
  step: number,
  say: (v: number) => string,
  set: (v: number) => void,
): HTMLLabelElement => {
  const input = el("input", { type: "range" });
  Object.assign(input, { min: String(min), max: String(max), step: String(step) });
  input.value = String(value);
  const out = el("output", { textContent: say(value) });
  input.addEventListener("input", () => {
    set(Number(input.value));
    out.textContent = say(Number(input.value));
  });
  // A finger that turns out to scroll has moved the slider on its way: put it back.
  let before = input.value;
  input.addEventListener("pointerdown", () => (before = input.value));
  input.addEventListener("pointercancel", () => {
    input.value = before;
    input.dispatchEvent(new Event("input"));
  });
  return el("label", {}, el("span", {}, label), input, out);
};

export const select = <T extends string>(
  label: string,
  value: T,
  options: readonly (readonly [T, string])[],
  set: (v: T) => void,
): HTMLLabelElement => {
  const box = el("select");
  for (const [v, text] of options) box.append(el("option", { value: v, textContent: text }));
  box.value = value;
  box.addEventListener("change", () => set(box.value as T));
  return el("label", {}, el("span", {}, label), box);
};

export const check = (
  label: string,
  value: boolean,
  set: (v: boolean) => void,
): HTMLLabelElement => {
  const input = el("input", { type: "checkbox", checked: value });
  input.addEventListener("change", () => set(input.checked));
  return el("label", {}, el("span", {}, label), input);
};
