/**
 * What is always over the world: what is wrong (never what to do), the line under the crosshair, the
 * player's thoughts and the banner of a new problem.
 */
import { el } from "../../dom";
import { areaOf } from "../../building/plan";
import { press } from "../../play/tap";
import type { SoundName } from "../../sound/names";
import { type Content, problemsOf } from "../content";
import type { Deed, Phase, StoryView } from "../view";
import { rich } from "./text";
import "./quest.css";

export type Lamp = "solved" | "current" | "waiting";

export interface QuestModel {
  phase: Phase;
  /** Of the incident. */
  title: string | null;
  problem: string | null;
  alert: string | null;
  room: string | null;
  lamps: readonly Lamp[];
  /** What the phase has to say. */
  line: string | null;
  progress: number | null;
  hints: readonly string[];
  /** Null when there is nothing to ask for. */
  hintsLeft: number | null;
}

const LINES: Partial<Record<Phase, string>> = {
  roam: "Nothing is on fire. Suspicious.",
  loading: "Rewinding the building…",
  breaking: "Something just changed…",
  done: "All fixed. The printer is warming up.",
};

export function questOf(content: Content, view: StoryView): QuestModel {
  const { phase } = view;
  const incident =
    phase === "roam" ? undefined : content.incidents.find((i) => i.id === view.incident);
  const problem = incident && problemsOf(incident)[view.problem];
  const told = phase === "broken" || phase === "solved";
  const allLit = phase === "done";
  return {
    phase,
    title: incident?.title ?? null,
    problem: told ? (problem?.title ?? null) : null,
    // A page that was never sent is not shown.
    alert: told && !view.already ? (problem?.alert ?? null) : null,
    room: told && problem ? areaOf(problem.place).title : null,
    lamps: incident
      ? Array.from({ length: view.problems }, (_, i) =>
          allLit || i < view.problem || (i === view.problem && phase === "solved")
            ? "solved"
            : i === view.problem
              ? "current"
              : "waiting",
        )
      : [],
    line: view.already ? "You had fixed this before it broke." : (LINES[phase] ?? null),
    progress: phase === "loading" ? Math.round(view.progress * 100) / 100 : null,
    hints: told ? view.hints : [],
    hintsLeft: phase === "broken" ? view.hintsLeft : null,
  };
}

/** "E  use the terminal" is a key and what it does. */
export function splitPrompt(text: string): [key: string | null, rest: string] {
  const found = /^(\S+(?: \S+)?) {2,}(.+)$/.exec(text);
  return found ? [found[1]!, found[2]!] : [null, text];
}

/** Writes a line, or takes it away. */
function set(node: HTMLElement, text: string | null): void {
  node.textContent = text ?? "";
  node.hidden = text === null;
}

export interface Quest {
  readonly element: HTMLElement;
  /** The column at the top left. Append other lists here to have them under the quest. */
  readonly corner: HTMLElement;
  update(view: StoryView, now?: number): void;
  /** "" hides it. */
  prompt(text: string): void;
  /** A thought of the player. "" hides it. */
  say(text: string): void;
}

const BANNER = 4000;
const THOUGHT = 5000;

export function createQuest(
  content: Content,
  out: { deed(deed: Deed): void; sound(name: SoundName): void },
): Quest {
  const incident = el("p", "quest-incident");
  const lamps = el("div", "quest-lamps");
  const count = el("span", "quest-count");
  const progressRow = el("div", "quest-progress-row", lamps, count);
  const problem = el("h2", "quest-problem");
  const alert = el("code", "quest-alert");
  const room = el("p", "quest-room");
  const line = el("p", "quest-line");
  const bar = el("progress", "quest-loading");
  bar.max = 1;
  bar.setAttribute("aria-label", "Loading the incident");
  const stamp = el("p", "quest-stamp", "Resolved");
  const card = el(
    "section",
    "quest-card",
    incident,
    problem,
    alert,
    progressRow,
    room,
    line,
    bar,
    stamp,
  );
  card.setAttribute("aria-label", "The present problem");
  card.setAttribute("aria-live", "polite");
  const notes = el("ol", "quest-notes");
  notes.setAttribute("aria-label", "Hints so far");
  const hintText = el("span");
  const hint = el("button", "quest-hint", el("kbd", "quest-key", "H"), hintText);
  hint.type = "button";
  press(hint, () => {
    out.sound("button");
    out.deed({ type: "hint" });
  });
  const corner = el("div", "quest-corner", card, notes, hint);

  const banner = el("div", "quest-banner");
  banner.setAttribute("role", "status");
  const promptLine = el("p", "quest-prompt");
  const thought = el("p", "quest-thought");
  thought.setAttribute("aria-live", "polite");
  banner.hidden = promptLine.hidden = thought.hidden = true;
  const element = el("div", "quest-layer", corner, banner, promptLine, thought);

  // With the mouse caught in the world, the button is only a reminder of the key.
  document.addEventListener("pointerlockchange", () => {
    element.classList.toggle("quest-locked", document.pointerLockElement !== null);
  });

  let shown = "";
  let announced = "";
  let bannerUntil = 0;
  let bannerTimer: ReturnType<typeof setTimeout> | undefined;
  let thoughtTimer: ReturnType<typeof setTimeout> | undefined;
  let promptShown = "";
  let hinted = 0;

  function announce(model: QuestModel, now: number): void {
    bannerUntil = now + BANNER;
    banner.replaceChildren(
      el("p", "quest-banner-room", model.room ?? ""),
      el("p", "quest-banner-title", model.problem ?? ""),
      el("code", "quest-banner-alert", model.alert ?? ""),
    );
    banner.hidden = false;
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => (banner.hidden = true), BANNER);
  }

  return {
    element,
    corner,
    update(view, now = performance.now()) {
      if (now >= bannerUntil) banner.hidden = true;
      const model = questOf(content, view);
      const next = JSON.stringify(model);
      if (next === shown) return;
      shown = next;

      card.dataset["phase"] = model.phase;
      set(incident, model.title);
      set(problem, model.problem);
      set(alert, model.alert);
      set(room, model.room);
      set(line, model.line);
      progressRow.hidden = model.lamps.length === 0;
      lamps.replaceChildren(...model.lamps.map((lamp) => el("i", `quest-lamp quest-lamp-${lamp}`)));
      const at = model.lamps.lastIndexOf("current");
      count.textContent = `problem ${(at < 0 ? model.lamps.lastIndexOf("solved") : at) + 1} of ${model.lamps.length}`;
      bar.hidden = model.progress === null;
      if (model.progress !== null) bar.value = model.progress;
      stamp.hidden = model.phase !== "solved";

      while (notes.children.length > model.hints.length) notes.lastElementChild!.remove();
      model.hints.forEach((text, i) => {
        const note = notes.children[i];
        if (!note) notes.append(el("li", "quest-note", ...rich(text)));
        else if ((note as HTMLElement).dataset["text"] !== text)
          note.replaceChildren(...rich(text));
        (notes.children[i] as HTMLElement).dataset["text"] = text;
      });
      const more = model.hints.length > hinted;
      hinted = model.hints.length;
      notes.hidden = model.hints.length === 0;
      // Nobody can scroll while the mouse looks around.
      if (more) notes.scrollTop = notes.scrollHeight;
      hint.hidden = model.hintsLeft === null;
      hint.disabled = model.hintsLeft === 0;
      hintText.textContent = model.hintsLeft
        ? `ask for a hint (${model.hintsLeft} left)`
        : "no hints left. It is just you now.";

      const key = `${view.incident}/${view.problem}`;
      if (model.phase === "broken" && key !== announced) {
        announced = key;
        announce(model, now);
      } else if (model.phase !== "broken") {
        banner.hidden = true;
        // A problem that is made new is announced again.
        if (model.phase === "loading" || model.phase === "roam") announced = "";
      }
    },
    prompt(text) {
      if (text === promptShown) return;
      promptShown = text;
      const [key, rest] = splitPrompt(text);
      promptLine.replaceChildren(...(key ? [el("kbd", "quest-key", key)] : []), rest);
      promptLine.hidden = text === "";
    },
    say(text) {
      clearTimeout(thoughtTimer);
      thought.textContent = text;
      thought.hidden = text === "";
      if (text) thoughtTimer = setTimeout(() => (thought.hidden = true), THOUGHT);
    },
  };
}
