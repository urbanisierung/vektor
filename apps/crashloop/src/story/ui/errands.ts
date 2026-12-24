/** The small stories that run: a title and the step one is at, under the quest. */
import type { Errand } from "@vektor/incidents";
import { el } from "../../dom";
import type { SoundName } from "../../sound/names";
import type { Content } from "../content";
import type { StoryView } from "../view";
import { rich } from "./text";
import "./errands.css";

const REWARD = 8000;
const MOST = 3;

export interface ErrandRow {
  id: string;
  title: string;
  /** The present step, or the reward. */
  text: string;
  done: boolean;
}

/**
 * `saved`: steps done of each errand that has begun. `finished`: when an errand was finished while
 * watching; one that was finished before has no time and is not shown.
 */
export function errandRows(
  errands: readonly Errand[],
  saved: Readonly<Record<string, number>>,
  finished: ReadonlyMap<string, number>,
  now: number,
): ErrandRow[] {
  return errands
    .flatMap((errand): ErrandRow[] => {
      const { id, title } = errand;
      const at = saved[id];
      if (at === undefined) return [];
      const step = errand.steps[at];
      if (step) return [{ id, title, text: step.text, done: false }];
      const when = finished.get(id);
      return when !== undefined && now - when < REWARD
        ? [{ id, title, text: errand.reward, done: true }]
        : [];
    })
    .toSorted((a, b) => Number(b.done) - Number(a.done))
    .slice(0, MOST);
}

export interface Errands {
  readonly element: HTMLElement;
  update(view: StoryView): void;
}

export function createErrands(content: Content, out: { sound(name: SoundName): void }): Errands {
  const element = el("ul", "errand-list");
  element.setAttribute("aria-label", "Errands");
  element.setAttribute("aria-live", "polite");
  element.hidden = true;
  const finished = new Map<string, number>();
  /** Errands that were running, to tell finishing from having finished long ago. */
  const running = new Set<string>();
  let saved: Readonly<Record<string, number>> = {};
  let first = true;
  let shown = "";

  function render(): void {
    const rows = errandRows(content.errands, saved, finished, performance.now());
    const next = JSON.stringify(rows);
    if (next === shown) return;
    shown = next;
    element.hidden = rows.length === 0;
    element.replaceChildren(
      ...rows.map((row) =>
        el(
          "li",
          row.done ? "errand-row errand-done" : "errand-row",
          el("strong", "errand-title", row.title),
          el("span", "errand-text", ...rich(row.text)),
        ),
      ),
    );
  }

  return {
    element,
    update(view) {
      saved = view.save.errands;
      for (const errand of content.errands) {
        const at = saved[errand.id];
        if (at === undefined) continue;
        if (at < errand.steps.length) {
          running.add(errand.id);
          continue;
        }
        // Also one that is begun and finished between two looks counts, except at the start.
        if (!finished.has(errand.id) && (!first || running.has(errand.id))) {
          finished.set(errand.id, performance.now());
          out.sound("errand");
          setTimeout(render, REWARD + 50);
        } else if (first) finished.set(errand.id, -REWARD);
      }
      first = false;
      render();
    },
  };
}
