/** The postmortem: continuous paper that comes out of a printer, with stamps for what went well. */
import { el } from "../../dom";
import type { SoundName } from "../../sound/names";
import type { Content } from "../content";
import { type Deed, fewCommands, type Score, type StoryView } from "../view";
import { dialog } from "./dialog";
import { starRow } from "./icons";
import { rich } from "./text";
import "./results.css";

export function duration(seconds: number): string {
  const s = Math.round(seconds);
  if (s >= 3600) return `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;
  return s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`;
}

const count = (n: number, what: string): string => `${n} ${what}${n === 1 ? "" : "s"}`;

export interface StarLine {
  name: string;
  won: boolean;
  /** Why it is there or why not. */
  reason: string;
}

const starLine = (name: string, won: boolean, yes: string, no: string): StarLine => ({
  name,
  won,
  reason: won ? yes : no,
});

export function starLines(score: Score): StarLine[] {
  return [
    starLine("Solved", true, "It is green. Do not touch it.", ""),
    starLine(
      "No hints",
      score.hints === 0,
      "Not one hint. The hint button feels ignored.",
      `${count(score.hints, "hint")} asked for. No shame. A little paper.`,
    ),
    starLine(
      "Few commands",
      fewCommands(score),
      "You typed like somebody who reads first.",
      `${score.commands} commands where ${2 * score.par + 5} would have earned it.`,
    ),
    starLine(
      "Calm hand",
      score.harmed.length === 0,
      "Nothing healthy was hurt.",
      `${count(score.harmed.length, "healthy thing")} broke on the way.`,
    ),
  ];
}

export const RANKS = [
  "Unpaid Intern of Uptime",
  "Person Who Restarted It",
  "Junior Log Scroller",
  "Certified YAML Indenter",
  "Pod Whisperer (Probationary)",
  "Acting Senior Guesser",
  "Keeper of the Sacred Runbook",
  "Staff Firefighter",
  "Principal Toast Recovery Officer",
  "Distinguished Root Cause Haver",
  "Fellow of the Green Dashboard",
  "The One Who Is Paged Last",
] as const;

/** `stars` 1 to 4, `tier` 1 to 5. */
export function rankOf(stars: number, tier: number): (typeof RANKS)[number] {
  const at = Math.round(((stars - 1) / 3) * 7) + tier - 1;
  return RANKS[Math.min(RANKS.length - 1, Math.max(0, at))]!;
}

const HARMED = [
  "It was fine before you came.",
  "It had a family of replicas.",
  "Nobody will notice until Friday.",
  "It did nothing wrong.",
  "Finance has been informed.",
];

const section = (title: string, text: string): Node[] => [
  el("h2", "", title),
  el("p", "", ...rich(text)),
];
const figure = (name: string, value: string): HTMLElement =>
  el("tr", "", el("th", "", name), el("td", "", value));

export interface Results {
  readonly element: HTMLElement;
  open(view: StoryView): void;
  close(): void;
}

export function createResults(
  content: Content,
  out: {
    deed(deed: Deed): void;
    sound(name: SoundName): void;
    close(): void;
    /** Opens the incident board after "Back to the board". */
    board?(): void;
  },
): Results {
  const modal = dialog("result-screen", "Postmortem", () => out.close());
  let timers: ReturnType<typeof setTimeout>[] = [];
  let incidentId = "";

  const scroll = el("div", "result-scroll");
  // Arrows scroll the paper.
  scroll.tabIndex = 0;
  scroll.setAttribute("role", "document");
  const footer = el("footer", "result-buttons");
  modal.element.append(el("div", "result-printer"), scroll, footer);

  function button(text: string, main: boolean, act: () => void): HTMLButtonElement {
    const node = el("button", main ? "result-button result-main" : "result-button", text);
    node.type = "button";
    node.addEventListener("click", () => {
      out.sound("button");
      act();
    });
    return node;
  }
  const leave = (): void => {
    out.deed({ type: "leave" });
    out.close();
  };
  footer.append(
    button("Back to the board", true, () => {
      leave();
      out.board?.();
    }),
    button("Walk around", false, leave),
    button("Play it again", false, () => {
      out.deed({ type: "choose", incident: incidentId, problem: 0 });
      out.close();
    }),
  );

  const stop = (): void => {
    timers.forEach(clearTimeout);
    timers = [];
  };

  return {
    element: modal.element,
    open(view) {
      stop();
      const incident = content.incidents.find((i) => i.id === view.incident);
      if (!incident) return;
      incidentId = incident.id;
      const score = view.score;
      const lines = starLines(score);
      const won = lines.filter((l) => l.won).length;
      const { cause, impact, luck, actions } = incident.postmortem;
      const still =
        matchMedia("(prefers-reduced-motion: reduce)").matches ||
        document.querySelector("#hud.calm") !== null;

      const starItems = lines.map((l) =>
        el(
          "li",
          l.won ? "result-star result-won" : "result-star",
          starRow(Number(l.won), 1),
          el("strong", "", l.name),
          el("span", "", l.reason),
        ),
      );
      const paper = el(
        "article",
        still ? "result-paper" : "result-paper result-feed",
        el("p", "result-kicker", `Postmortem of incident ${incident.number}. Blameless, mostly.`),
        el("h1", "", incident.title),
        el("ul", "result-stars", ...starItems),
        el(
          "p",
          "result-rank",
          "Your rank, effective immediately",
          el("strong", "", rankOf(won, incident.tier)),
        ),
        ...section("Cause", cause),
        ...section("Impact", impact),
        ...section("Where we got lucky", luck),
        el("h2", "", "Action items"),
        el(
          "ul",
          "result-actions",
          ...actions.map((action) => {
            const box = el("input");
            box.type = "checkbox";
            return el("li", "", el("label", "", box, el("span", "", ...rich(action))));
          }),
        ),
        el("h2", "", "Your shift"),
        el(
          "table",
          "result-table",
          el(
            "tbody",
            "",
            figure("Time on shift", duration(score.seconds)),
            figure("Commands", `${score.commands} (par ${score.par})`),
            figure("Hints", String(score.hints)),
            figure("Things harmed", score.harmed.length ? String(score.harmed.length) : "none"),
          ),
        ),
        el(
          "ul",
          "result-harmed",
          ...score.harmed.map((thing, i) =>
            el("li", "", el("code", "", thing), ` ${HARMED[i % HARMED.length]}`),
          ),
        ),
      );
      scroll.replaceChildren(paper);
      scroll.scrollTop = 0;
      modal.open(footer.querySelector("button"));

      // The stamps come after the paper, one after the other.
      out.sound("printer");
      const printing = still ? 0 : 2200;
      let delay = printing;
      for (const [i, item] of starItems.entries()) {
        if (still || !lines[i]!.won) continue;
        item.classList.add("result-pending");
        delay += 420;
        timers.push(
          setTimeout(() => {
            item.classList.remove("result-pending");
            out.sound("stamp");
          }, delay),
        );
      }
      if (still) out.sound("stamp");
    },
    close() {
      stop();
      modal.close();
    },
  };
}
