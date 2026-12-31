/** The card in front of a lamp: what it asks, how one answers, what was right. */
import type { Question } from "../cards/evening";
import type { Answer } from "../cards/memory";
import { el } from "./dom";

export interface CardActs {
  /** A new card was looked at. */
  seen(): void;
  gate(index: number): void;
  /** One's own word for it. */
  judge(answer: Answer): void;
  typed(text: string): void;
  /** Away from the lamp. `count`: what was typed is to count as right. */
  next(count: boolean): void;
}

export interface Verdict {
  result: Answer;
  /** What was typed or chosen, if it was not the answer to the letter. */
  given?: string;
  /** Typed: whoever typed it may say that it was right. */
  mine?: boolean;
}

export interface CardView {
  readonly open: boolean;
  ask(question: Question, set: string): void;
  verdict(v: Verdict): void;
  close(): void;
  /** Share of the picture that the card covers from below, and from the right. */
  covers(): { below: number; right: number };
  /** Keys belong to the card while it is open. True: it took it. */
  key(e: KeyboardEvent): boolean;
}

const size = (text: string): string =>
  text.length > 90 ? "small" : text.length > 34 ? "middle" : "large";

const hint = (q: Question): HTMLElement | null => {
  if (!q.hint) return null;
  const node = el("button", { type: "button", cls: "hint" }, "Give me a hint");
  node.addEventListener("click", () => {
    node.textContent = q.hint!;
    node.disabled = true;
  });
  return node;
};

const picture = (q: Question): HTMLElement | null =>
  q.picture ? el("img", { cls: "picture", src: q.picture, alt: "" }) : null;

const row = (...nodes: HTMLElement[]): HTMLElement => el("div", { cls: "acts" }, ...nodes);

const text = (value: string, cls: string): HTMLElement =>
  el("p", { cls: `${cls} ${size(value)}` }, value);
const act = (label: string, run: () => void, cls: string, key: string): HTMLButtonElement =>
  el(
    "button",
    { type: "button", cls: `btn ${cls}`, onclick: run },
    el("span", {}, label),
    el("kbd", {}, key),
  );

export function createCard(root: HTMLElement, acts: CardActs): CardView {
  const box = el("section", { cls: "card", hidden: true, aria: { live: "polite", label: "Card" } });
  root.append(box);
  let question: Question | null = null;
  let stage: "ask" | "judge" | "verdict" = "ask";
  let main: (() => void) | null = null;
  let head: HTMLElement = el("header");
  const fill = (...nodes: (Node | null | false | undefined)[]): void => {
    box.replaceChildren(...nodes.filter((n): n is Node => Boolean(n)));
    box.hidden = false;
  };

  const judge = (): void => {
    const q = question!;
    stage = "judge";
    main = null;
    fill(
      head,
      text(q.question, "question"),
      text(q.answer, "answer"),
      row(
        act("I knew it", () => acts.judge("good"), "yes", "1"),
        act("Almost", () => acts.judge("hard"), "", "2"),
        act("Not yet", () => acts.judge("missed"), "", "3"),
      ),
    );
  };

  return {
    get open() {
      return !box.hidden;
    },
    ask(q, set) {
      question = q;
      stage = "ask";
      main = null;
      box.dataset["form"] = q.form;
      delete box.dataset["result"];
      head = el(
        "header",
        {},
        el("span", {}, set),
        el(
          "span",
          {},
          {
            learn: "A new lamp",
            gates: "Fly through the right ring",
            say: "Say it out loud",
            write: "Write it",
          }[q.form],
        ),
      );
      switch (q.form) {
        case "learn":
          main = acts.seen;
          fill(
            head,
            picture(q),
            text(q.question, "question"),
            text(q.answer, "answer"),
            q.hint ? el("p", { cls: "note" }, q.hint) : null,
            row(act("Got it", acts.seen, "yes", "Enter")),
          );
          return;
        case "gates":
          fill(head, picture(q), text(q.question, "question"), hint(q));
          return;
        case "say":
          main = judge;
          fill(
            head,
            picture(q),
            text(q.question, "question"),
            hint(q),
            row(act("Show the answer", judge, "yes", "Enter")),
          );
          return;
        case "write": {
          const input = el("input", {
            type: "text",
            autocomplete: "off",
            autocapitalize: "off",
            spellcheck: false,
            maxLength: 240,
            aria: { label: "Your answer" },
          });
          input.setAttribute("autocorrect", "off");
          const send = (): void => {
            if (input.value.trim()) acts.typed(input.value);
            else input.focus();
          };
          main = send;
          const idk = el("button", { type: "button", cls: "hint", onclick: () => acts.typed("") });
          idk.textContent = "I don't know";
          fill(
            head,
            picture(q),
            text(q.question, "question"),
            el("div", { cls: "write" }, input, act("Check", send, "yes", "Enter")),
            el("div", { cls: "helps" }, hint(q), idk),
          );
          input.focus({ preventScroll: true });
        }
      }
    },
    verdict({ result, given, mine }) {
      const q = question!;
      stage = "verdict";
      box.dataset["result"] = result;
      main = () => acts.next(false);
      const says = {
        good: "The lamp burns.",
        hard: "The lamp burns. Look once more:",
        missed:
          q.form === "gates" || given
            ? "Not this one. It glows on, you come back tonight."
            : "It glows on. You come back tonight.",
      }[result];
      fill(
        head,
        el("p", { cls: "says" }, says),
        text(q.question, "question"),
        given ? el("p", { cls: "given" }, given) : null,
        text(q.answer, "answer"),
        row(
          act("Fly on", () => acts.next(false), "yes", "Enter"),
          ...(mine ? [act("Mine is right too", () => acts.next(true), "", "R")] : []),
        ),
      );
    },
    close() {
      box.hidden = true;
      question = null;
      main = null;
    },
    covers() {
      if (box.hidden) return { below: 0, right: 0 };
      const r = box.getBoundingClientRect();
      const aside = r.left > innerWidth * 0.4;
      return {
        below: aside ? 0 : Math.max(0, 1 - r.top / innerHeight),
        right: aside ? 1 - r.left / innerWidth : 0,
      };
    },
    key(e) {
      if (!question || e.ctrlKey || e.metaKey || e.altKey) return false;
      const typing = question.form === "write" && stage === "ask";
      if (e.code === "Enter" || e.code === "NumpadEnter" || (e.code === "Space" && !typing)) {
        if (e.repeat) return !typing;
        if (!main) return e.code === "Space";
        e.preventDefault();
        main();
        return true;
      }
      if (typing) return true;
      const n = ["1", "2", "3"].indexOf(e.key);
      if (stage === "judge" && n >= 0) acts.judge((["good", "hard", "missed"] as const)[n]!);
      else if (stage === "ask" && question.form === "gates") {
        const side = n >= 0 ? n : ["KeyA", "KeyW", "KeyD"].indexOf(e.code);
        const arrow = ["ArrowLeft", "ArrowUp", "ArrowRight"].indexOf(e.code);
        if (side >= 0 || arrow >= 0) acts.gate(Math.max(side, arrow));
        else return false;
      } else if (stage === "verdict" && e.code === "KeyR") acts.next(true);
      else return false;
      return true;
    },
  };
}
