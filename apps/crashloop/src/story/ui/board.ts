/** The incident board in the NOC: ten index cards on a pin board, with string between them. */
import { INCIDENTS, type Incident } from "@vektor/incidents";
import { el } from "../../dom";
import type { SoundName } from "../../sound/names";
import { type Content, isOpen, problemsOf } from "../content";
import { type Deed, type Score, STARS, starsOf, type StoryView } from "../view";
import { dialog } from "./dialog";
import { starRow, toastRow } from "./icons";
import { rich } from "./text";
import "./board.css";

export interface Place {
  /** 0 is left. */
  column: number;
  /** In card heights, 0 is the top. May be between two. */
  row: number;
}

/** A column for each step of the longest way to it; in a column as near to what it needs as fits. */
export function boardLayout(
  incidents: Readonly<Record<string, { number: number; after: readonly string[] }>>,
): Map<string, Place> {
  const column = (id: string): number =>
    Math.max(0, ...incidents[id]!.after.map((before) => column(before) + 1));
  const ids = Object.keys(incidents).toSorted(
    (a, b) => incidents[a]!.number - incidents[b]!.number,
  );
  const columns: string[][] = [];
  for (const id of ids) (columns[column(id)] ??= []).push(id);
  const rows = Math.max(...columns.map((c) => c.length));
  const places = new Map<string, Place>();
  columns.forEach((members, x) => {
    const wish = (id: string): number => {
      const before = incidents[id]!.after;
      if (before.length === 0) return (rows - 1) / 2;
      return before.reduce((sum, b) => sum + places.get(b)!.row, 0) / before.length;
    };
    const sorted = members.toSorted(
      (a, b) => wish(a) - wish(b) || incidents[a]!.number - incidents[b]!.number,
    );
    // Spread them around the middle of their wishes, then keep them on the board.
    const found = sorted.map(wish);
    for (let i = 1; i < found.length; i++) found[i] = Math.max(found[i]!, found[i - 1]! + 1);
    const shift =
      sorted.reduce((sum, id, i) => sum + wish(id) - found[i]!, 0) / Math.max(1, sorted.length);
    const low = -found[0]!;
    const high = rows - 1 - found.at(-1)!;
    const by = Math.min(high, Math.max(low, shift));
    sorted.forEach((id, i) => places.set(id, { column: x, row: found[i]! + by }));
  });
  return places;
}

export type CardState = "open" | "locked" | "solved" | "current" | "unwritten";

export function cardState(content: Content, view: StoryView, id: string): CardState {
  const incident = content.incidents.find((i) => i.id === id);
  if (!incident) return "unwritten";
  if (view.incident === id && view.phase !== "done") return "current";
  if (view.save.current?.incident === id) return "current";
  if (id in view.save.done) return "solved";
  return isOpen(content, incident, view.save) ? "open" : "locked";
}

export interface Board {
  readonly element: HTMLElement;
  open(view: StoryView): void;
  close(): void;
  update(view: StoryView): void;
}

const needs = (content: Content, incident: Incident, view: StoryView): string =>
  incident.after
    .filter((id) => !(id in view.save.done))
    .flatMap((id) => content.incidents.find((i) => i.id === id)?.title ?? [])
    .join(" and ");

const stars = (score: Score): HTMLElement => starRow(starsOf(score), STARS);

export function createBoard(
  content: Content,
  out: { deed(deed: Deed): void; sound(name: SoundName): void; close(): void },
): Board {
  const layout = boardLayout(INCIDENTS);
  const columns = Math.max(...[...layout.values()].map((p) => p.column)) + 1;
  const rows = Math.max(...[...layout.values()].map((p) => p.row)) + 1;

  const modal = dialog("board-screen", "Incident board", () => {
    if (chosen !== null || asking) back();
    else out.close();
  });

  const walk = el("button", "board-walk", "Just walk around");
  walk.type = "button";
  const closeButton = el("button", "board-close", "Close");
  closeButton.type = "button";
  closeButton.append(el("kbd", "board-key", "Esc"));
  const head = el(
    "header",
    "board-head",
    el("h1", "board-title", "Incident board"),
    el(
      "p",
      "board-days",
      "Days since last incident",
      el("b", "board-days-number", "0"),
      el("span", "board-days-small", "record: 0"),
    ),
    el("div", "board-actions", walk, closeButton),
  );
  const strings = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  strings.setAttribute("class", "board-strings");
  strings.setAttribute("viewBox", `0 0 ${columns} ${rows}`);
  strings.setAttribute("preserveAspectRatio", "none");
  strings.setAttribute("aria-hidden", "true");
  const cards = el("div", "board-cards");
  cards.style.setProperty("--columns", String(columns));
  cards.style.setProperty("--rows", String(rows));
  const cork = el("div", "board-cork", cards);
  const veil = el("div", "board-veil");
  veil.hidden = true;
  modal.element.append(head, cork, veil);

  let view: StoryView;
  let shown = "";
  let chosen: string | null = null;
  let asking = false;

  const fingerprint = (): string =>
    JSON.stringify([view.incident, view.phase === "done", view.save.done, view.save.current]);

  function back(): void {
    const id = chosen;
    chosen = null;
    asking = false;
    veil.hidden = true;
    head.inert = cork.inert = false;
    (cards.querySelector<HTMLElement>(`[data-id="${id}"]`) ?? walk).focus();
  }

  function raise(label: string, ...content_: Node[]): void {
    const sheet = el("section", "board-sheet", ...content_);
    sheet.setAttribute("aria-label", label);
    veil.replaceChildren(sheet);
    veil.hidden = false;
    head.inert = cork.inert = true;
    sheet.querySelector<HTMLElement>("button")?.focus();
  }

  function button(className: string, text: string, act: () => void): HTMLButtonElement {
    const node = el("button", className, text);
    node.type = "button";
    node.addEventListener("click", () => {
      out.sound("button");
      act();
    });
    return node;
  }

  function choose(id: string, problem?: number): void {
    chosen = null;
    out.deed({ type: "choose", incident: id, ...(problem !== undefined && { problem }) });
    out.close();
  }

  function enlarge(id: string): void {
    const incident = content.incidents.find((i) => i.id === id);
    if (!incident) return;
    chosen = id;
    const state = cardState(content, view, id);
    const best = view.save.done[id];
    const actions = el("div", "board-buttons");
    if (state === "current") {
      const running = view.incident === id && view.phase !== "done";
      const at = running ? view.problem : view.save.current!.problem;
      actions.append(
        running
          ? button("board-take", "Keep at it", out.close)
          : button("board-take", `Continue at problem ${at + 1}`, () => choose(id, at)),
        button("board-other", "Start over", () => choose(id, 0)),
      );
    } else if (state !== "locked") {
      actions.append(button("board-take", "Take the pager", () => choose(id)));
    }
    actions.append(button("board-other", "Back to the board", back));
    raise(
      incident.title,
      el("p", "board-number", `Incident ${incident.number}`),
      el("h2", "board-sheet-title", incident.title),
      el("p", "board-tagline", ...rich(incident.tagline)),
      el(
        "div",
        "board-meta",
        toastRow(incident.tier),
        el("span", "", `${problemsOf(incident).length} problems`),
      ),
      el(
        "p",
        "board-briefing",
        ...rich(
          state === "locked"
            ? `Sealed until you have survived ${needs(content, incident, view)}. Peeking is a security incident, and Bob has enough of those.`
            : incident.briefing,
        ),
      ),
      el(
        "p",
        "board-best",
        ...(best
          ? [
              "Best shift so far: ",
              stars(best),
              ` with ${best.commands} commands and ${best.hints} hints.`,
            ]
          : ["Nobody on this shift has closed it yet."]),
      ),
      actions,
    );
  }

  function card(id: string): HTMLElement {
    const fixed = INCIDENTS[id]!;
    const incident = content.incidents.find((i) => i.id === id);
    const state = cardState(content, view, id);
    const place = layout.get(id)!;
    const best = view.save.done[id];
    const node = el(
      "button",
      `board-card board-${state}`,
      el("span", "board-pin"),
      el("span", "board-number", `No. ${fixed.number}`),
      el("strong", "board-name", incident?.title ?? "???"),
      el(
        "span",
        "board-tagline",
        state === "locked"
          ? `needs: ${needs(content, incident!, view)}`
          : (incident?.tagline ?? "nobody has had this one yet"),
      ),
      el("span", "board-foot", toastRow(fixed.tier), ...(best ? [stars(best)] : [])),
    );
    if (state === "solved") node.append(el("span", "board-stamp", "Solved"));
    if (state === "current") node.append(el("span", "board-here", "you are here"));
    node.type = "button";
    node.dataset["id"] = id;
    node.disabled = state === "unwritten";
    node.style.setProperty("--column", String(place.column));
    node.style.setProperty("--row", String(place.row));
    node.style.setProperty("--tilt", `${((fixed.number * 37) % 5) - 2}deg`);
    node.addEventListener("click", () => {
      out.sound("page-turn");
      enlarge(id);
    });
    return node;
  }

  function string(from: string, to: string): SVGElement {
    const a = layout.get(from)!;
    const b = layout.get(to)!;
    // From pin to pin, sagging a little.
    const [x1, y1, x2, y2] = [a.column + 0.5, a.row + 0.12, b.column + 0.5, b.row + 0.12];
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", `M${x1} ${y1} Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + 0.22} ${x2} ${y2}`);
    path.setAttribute("class", from in view.save.done ? "board-string-done" : "board-string");
    return path;
  }

  function render(): void {
    shown = fingerprint();
    const focused = (document.activeElement as HTMLElement | null)?.dataset["id"];
    strings.replaceChildren(
      ...Object.entries(INCIDENTS).flatMap(([id, { after }]) => after.map((a) => string(a, id))),
    );
    const ids = [...layout.keys()].toSorted((a, b) => INCIDENTS[a]!.number - INCIDENTS[b]!.number);
    cards.replaceChildren(strings, ...ids.map(card));
    if (focused) cards.querySelector<HTMLElement>(`[data-id="${focused}"]`)?.focus();
  }

  walk.addEventListener("click", () => {
    out.sound("button");
    const running = content.incidents.find((i) => i.id === view.incident);
    if (!running || view.phase === "roam") return out.close();
    if (view.phase === "done") {
      out.deed({ type: "leave" });
      return out.close();
    }
    asking = true;
    raise(
      "Walk away?",
      el("h2", "board-sheet-title", `Walk away from ${running.title}?`),
      el(
        "p",
        "board-briefing",
        "The cluster stays on fire in spirit. You can pick the incident up again here, and the pager will remember.",
      ),
      el(
        "div",
        "board-buttons",
        button("board-take", "Stay on it", back),
        button("board-other", "Walk away", () => {
          asking = false;
          out.deed({ type: "leave" });
          out.close();
        }),
      ),
    );
  });
  closeButton.addEventListener("click", () => out.close());
  veil.addEventListener("click", (event) => {
    if (event.target === veil) back();
  });

  return {
    element: modal.element,
    open(next) {
      view = next;
      chosen = null;
      asking = false;
      veil.hidden = true;
      head.inert = cork.inert = false;
      render();
      modal.open(
        cards.querySelector<HTMLElement>(".board-current") ??
          cards.querySelector<HTMLElement>(".board-open"),
      );
    },
    close: modal.close,
    update(next) {
      view = next;
      if (modal.isOpen && fingerprint() !== shown) render();
    },
  };
}
