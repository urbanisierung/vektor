/** Small DOM helpers, what the screens share, and focus that moves by direction. */
import type { TeamPlan } from "@vektor/football-wasm";
import { crestOf } from "../../clubs/crests";
import { toSvg } from "../../clubs/drawing";
import type { Club } from "../../clubs/list";
import type { Stage } from "../../part";
import type { Input } from "../api";
import type { Settings } from "../settings";
import type { Choice, Eleven } from "./logic";

export interface View {
  name: string;
  title: string;
  body: (Node | string)[];
}
export type Screen = (m: Menu) => View;
export interface Draft {
  home: string;
  away: string;
  hour: number;
  sky: string;
  minutes: number;
  skill: number;
  pads: string;
  /** Which side a tap on the map sets. */
  side: "home" | "away";
}
export interface Menu {
  readonly stage: Stage;
  readonly settings: Settings;
  readonly input: Input;
  draft: Draft;
  /** The manager's side of the running match. */
  team: 0 | 1;
  lineups: [Eleven, Eleven];
  plans: [TeamPlan, TeamPlan];
  open(screen: Screen): void;
  back(): void;
  /** The next key or gamepad button; the menu keeps its hands off meanwhile. */
  capture: Input["capture"];
  /** Draws the screen again; focus and scroll stay. */
  refresh(): void;
  /** Keeps the settings and applies them. */
  save(): void;
  play(choice: Choice): void;
  resume(): void;
  restart(): void;
  quit(): void;
  photo(): void;
  /** Back to the front menu after a match, the given screen on top. */
  front(screen?: Screen): void;
}

type Props = Record<string, unknown>;
type Child = Node | string | false | undefined;

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props | string = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  const all = typeof props === "string" ? { class: props } : props;
  for (const [key, value] of Object.entries(all)) {
    if (value === undefined || value === false) continue;
    if (key.startsWith("on")) el.addEventListener(key.slice(2), value as EventListener);
    else el.setAttribute(key, value === true ? "" : String(value));
  }
  el.append(...children.filter((c): c is Node | string => !!c || c === ""));
  return el;
}

export const button = (go: string, run: () => void, cls: string, ...label: Child[]) =>
  h("button", { type: "button", "data-go": go, class: cls, onclick: run }, ...label);

/** One of several; `key` names the buttons for tests: `data-go="key:value"`. */
export function chips<T extends string | number | boolean>(
  m: Menu,
  key: string,
  label: string,
  options: readonly (readonly [T, string])[],
  current: T,
  set: (value: T) => void,
): HTMLElement {
  return h(
    "div",
    { class: "row", role: "group", "aria-label": label },
    h("span", "label", label),
    h(
      "div",
      "chips",
      ...options.map(([value, text]) => {
        const chip = button(
          `${key}:${value}`,
          () => {
            set(value);
            m.refresh();
          },
          "chip",
          text,
        );
        chip.setAttribute("aria-pressed", String(value === current));
        return chip;
      }),
    ),
  );
}

export function slider(
  key: string,
  label: string,
  value: number,
  set: (value: number) => void,
): HTMLElement {
  const input = h("input", {
    type: "range",
    min: 0,
    max: 1,
    step: 0.1,
    "data-go": key,
    "aria-label": label,
    oninput: () => set(Number(input.value)),
  });
  input.value = String(value);
  return h("label", "row", h("span", "label", label), input);
}

export function crest(club: Club, size = 36): HTMLElement {
  const el = h("span", { class: "crest", "aria-hidden": "true" });
  // Our own paths, see clubs/crests.ts.
  el.innerHTML = toSvg(crestOf(club), size);
  return el;
}

const focusables = (root: HTMLElement): HTMLElement[] =>
  [...root.querySelectorAll<HTMLElement>("button:not(:disabled), input")].filter(
    (el) => el.getClientRects().length > 0,
  );

function centre(el: HTMLElement): [number, number] {
  const r = el.getBoundingClientRect();
  return [r.x + r.width / 2, r.y + r.height / 2];
}

/** To the nearest control that way. */
export function move(root: HTMLElement, dx: number, dy: number): void {
  const all = focusables(root);
  const from = document.activeElement as HTMLElement | null;
  if (!from || !all.includes(from)) return all[0]?.focus();
  if (from instanceof HTMLInputElement && from.type === "range" && dx !== 0) {
    if (dx > 0) from.stepUp();
    else from.stepDown();
    from.dispatchEvent(new Event("input"));
    return;
  }
  const [x, y] = centre(from);
  let best: HTMLElement | undefined;
  let least = Infinity;
  for (const el of all) {
    const [ex, ey] = centre(el);
    const along = (ex - x) * dx + (ey - y) * dy;
    const across = Math.abs((ex - x) * dy - (ey - y) * dx);
    const cost = along + 2.5 * across;
    if (el !== from && along > 4 && cost < least) {
      least = cost;
      best = el;
    }
  }
  best?.focus();
  best?.scrollIntoView({ block: "nearest", inline: "nearest" });
}
