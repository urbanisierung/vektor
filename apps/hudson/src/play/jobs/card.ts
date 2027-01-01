/** How a job went: a card over the resting flight. */
import { AWARDS } from "./logbook";
import { readCode } from "./job";
import { dayText, shareText, stars } from "./board";
import type { Finished } from "./desk";
import "./card.css";

export interface CardHost {
  /** Closed: one flies on. */
  close(): void;
  again(what: Finished): void;
  /** To the jobs in the menu. */
  more(): void;
}
const MEDALS = ["No medal this time", "Bronze", "Silver", "Gold"];

const line = (tag: string, text: string, className = ""): HTMLElement => {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
};
const button = (label: string, press: () => void): HTMLButtonElement => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.addEventListener("click", press);
  return b;
};

export function createCard(root: HTMLElement, host: CardHost) {
  const box = document.createElement("div");
  box.className = "hd-result";
  box.hidden = true;
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", "How it went");
  root.append(box);
  const hide = (): void => {
    box.hidden = true;
  };
  box.addEventListener("keydown", (e) => {
    const all = [...box.querySelectorAll("button")];
    const by =
      e.key === "Tab"
        ? e.shiftKey
          ? -1
          : 1
        : e.key === "ArrowRight" || e.key === "ArrowDown"
          ? 1
          : e.key === "ArrowLeft" || e.key === "ArrowUp"
            ? -1
            : 0;
    if (!by) return;
    const at = all.indexOf(e.target as HTMLButtonElement);
    all[(at + by + all.length) % all.length]?.focus();
    e.preventDefault();
  });
  return {
    get isOpen(): boolean {
      return !box.hidden;
    },
    leave(): void {
      hide();
      host.close();
    },
    open(what: Finished): void {
      const { job, result, day } = what;
      const sheet = document.createElement("section");
      const table = document.createElement("dl");
      for (const row of result.rows) {
        const share = document.createElement("i");
        share.style.setProperty("--share", String(row.share));
        const says = line("dd", row.says);
        says.append(share);
        table.append(line("dt", row.name), says);
      }
      const foot = document.createElement("footer");
      const first = button("Fly on", () => {
        hide();
        host.close();
      });
      foot.append(
        first,
        button("Once more", () => {
          hide();
          host.again(what);
        }),
        button("More jobs", () => {
          hide();
          host.more();
        }),
      );
      if (day !== null) {
        const text = shareText(day, job.title, result, location.href);
        const share = button("Share", () => {
          const copy = (): void => {
            navigator.clipboard?.writeText(text).then(
              () => (share.textContent = "Copied"),
              () => (share.textContent = "Not allowed here"),
            );
          };
          // Phones have a sheet for it; a computer gets the text.
          if (navigator.share && matchMedia("(pointer: coarse)").matches)
            navigator.share({ text }).catch((e: unknown) => {
              if ((e as Error).name !== "AbortError") copy();
            });
          else copy();
        });
        foot.append(share);
      }
      const { place } = readCode(job.code)!;
      sheet.append(
        line("small", day === null ? place.name : `Flight of the day, ${dayText(day)}`),
        line("h2", job.title),
        line("p", stars(result.medal), "stars"),
        line("p", `${MEDALS[result.medal]}, ${result.score} of 100`),
        table,
        line("p", `${what.points} points for your logbook.`),
        ...(what.rank ? [line("p", `You are now: ${what.rank}.`, "new")] : []),
        ...what.awards.map((a) => line("p", `New: ${AWARDS[a].name}. ${AWARDS[a].rule}`, "new")),
        foot,
      );
      box.replaceChildren(sheet);
      box.hidden = false;
      first.focus();
    },
  };
}
