/** Small helpers for the page around the world. */
import type { Case } from "../rules/bpmn";
import type { Door } from "../rules/play";

export const el = <T extends HTMLElement>(html: string): T => {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild as T;
};
export const escape = (text: string): string =>
  text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export function button(className: string, html: string, run: () => void): HTMLButtonElement {
  const b = el<HTMLButtonElement>(`<button type="button" class="${className}">${html}</button>`);
  b.addEventListener("click", (e) => {
    run();
    if (e.detail) b.blur();
  });
  return b;
}

/** What a shape without a name is called. */
export function nameOf(c: Case, id: string): string {
  const { name, kind } = c.nodes.get(id)!;
  if (name) return name;
  if (kind === "xor" || kind === "and") return "The gateway";
  if (kind === "end") return "The end";
  return kind === "start" ? "The start" : "The next place";
}
export const chooseText = (c: Case, ways: readonly Door[]): string =>
  `${ways.length} ways are open: ${ways.map((d, i) => `${i + 1} ${d.flow.name || nameOf(c, d.to)}`).join(", ")}. Run into the one you want.`;

export const ICONS = {
  map: "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14",
  undo: "M9 7H5V3M5 7c4-5 14-4 14 4s-7 9-12 6",
  wait: "M7 4h10M7 20h10M8 4c0 6 8 6 8 16M16 4c0 6-8 6-8 16",
  swap: "M4 9h14l-4-4M20 15H6l4 4",
  hint: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3 11v1h6v-1a6 6 0 0 0-3-11z",
  turn: "M5 12a7 7 0 0 1 12-5l2 2M19 4v5h-5M19 12a7 7 0 0 1-12 5l-2-2M5 20v-5h5",
  pull: "M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3",
  svg: (d: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`,
} as const;
