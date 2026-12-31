/** The lost item of the day: somebody at the counter, a row of jars, and what is said about the right one. */
import { type Case, caseOf } from "../core/daily";
import { before, type Kept, today } from "../core/keep";
import { customer, CUSTOMERS, inWords, say, THINGS, thingOf, yours } from "../core/people";
import { el } from "./dom";
import { drawJar } from "./icons";
import type { Sound } from "./sound";

export const caseFor = (date: string): Case => caseOf(date, CUSTOMERS.length, THINGS.length);
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]; // prettier-ignore
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const inFull = (date: string): string => `${Number(date.slice(8))} ${MONTHS[Number(date.slice(5, 7)) - 1]}`; // prettier-ignore
/** How far back the archive goes. */
export const BACK = 60;

export interface Counter {
  readonly open: boolean;
  /** `greet`: somebody comes to the counter; resolves when they stand there. */
  show(date: string): void;
  close(): void;
}
export function createCounter(
  root: HTMLElement,
  kept: Kept,
  sound: Sound,
  acts: { changed(): void; leave(): void; archive(): void; nod(yes: boolean, who: string): void },
): Counter {
  const box = el("div", { cls: "counter", hidden: true });
  root.append(box);
  const show = (date: string): void => {
    const c = caseFor(date);
    const who = customer(c);
    const thing = thingOf(c);
    const away = new Set<number>();
    let chosen = -1;
    let tries = 0;
    let over = false;
    const reply = el("p", { cls: "reply", aria: { live: "polite" } }, who.hello.replace("*", thing)); // prettier-ignore
    const about = el("p", { cls: "about" }, "Take a jar.");
    const aside = el("button", { type: "button", cls: "btn quiet", disabled: true }, "Set aside");
    const give = el("button", { type: "button", cls: "btn play", disabled: true }, "Hand it over");
    const jars = c.jars.map((jar, i) => {
      const b = el("button", { type: "button", cls: "jar", aria: { label: `Jar ${i + 1}: ${inWords(jar)}`, pressed: "false" }, onclick: () => choose(i) }); // prettier-ignore
      b.innerHTML = drawJar(jar);
      return b;
    });
    const draw = (): void => {
      jars.forEach((b, i) => {
        b.classList.toggle("on", i === chosen);
        b.classList.toggle("away", away.has(i));
        b.setAttribute("aria-pressed", String(i === chosen));
      });
      const jar = c.jars[chosen];
      about.textContent = jar ? `${inWords(jar).replace(/^./, (x) => x.toUpperCase())}.` : "Take a jar."; // prettier-ignore
      aside.disabled = give.disabled = !jar || over;
      aside.textContent = away.has(chosen) ? "Put back" : "Set aside";
    };
    const choose = (i: number): void => {
      if (over) return;
      sound.play("button");
      chosen = i;
      draw();
    };
    aside.addEventListener("click", () => {
      sound.play("clack");
      if (!away.delete(chosen)) away.add(chosen);
      draw();
    });
    const foot = el("div", { cls: "row" }, aside, give);
    give.addEventListener("click", () => {
      if (chosen < 0 || over) return;
      tries++;
      const right = chosen === c.answer;
      reply.textContent = right ? who.thanks : who.wrong[(tries - 1) % who.wrong.length]!;
      sound.play(right ? "right" : "wrong");
      sound.babble(who.who, reply.textContent.split(" ").length);
      acts.nod(right, who.who);
      if (!right) {
        away.add(chosen);
        chosen = -1;
        draw();
        return;
      }
      over = true;
      // The first time counts.
      kept.days[date] ??= { tries };
      acts.changed();
      draw();
      jars[c.answer]!.classList.add("right");
      about.textContent = `${tries === 1 ? "At the first go" : `At go number ${tries}`}. Entered: "${THINGS[c.thing]![1]}"`; // prettier-ignore
      const older = [1, 2, 3, 4, 5, 6, 7].map((n) => before(date, n)).find((d) => !kept.days[d]);
      foot.replaceChildren(
        ...(older ? [el("button", { type: "button", cls: "btn play", onclick: () => acts.archive() }, "Older cases")] : []), // prettier-ignore
        el("button", { type: "button", cls: "btn", onclick: () => acts.leave() }, "Close the counter"), // prettier-ignore
      );
      foot.querySelector("button")?.focus();
    });
    const { length } = c.jars;
    box.replaceChildren(
      el("header", {}, el("b", {}, date === today() ? "Today's lost item" : `Lost on ${inFull(date)}`), el("small", {}, `${DAYS[c.hard - 1]}, ${length} jars`), el("button", { type: "button", cls: "none", aria: { label: "Close the counter" }, onclick: () => acts.leave() }, "×")), // prettier-ignore
      el("div", { cls: "says" }, el("b", {}, who.name), reply, el("ul", {}, ...c.clues.map((x) => el("li", {}, say(x))))), // prettier-ignore
      el("div", { cls: "shelf" }, ...jars),
      about,
      foot,
    );
    box.setAttribute("aria-label", `${who.name} has lost ${yours(thing)}`);
    box.hidden = false;
    draw();
    sound.play("bell");
    sound.babble(who.who, 14);
  };
  return {
    get open() {
      return !box.hidden;
    },
    show,
    close() {
      box.hidden = true;
    },
  };
}
