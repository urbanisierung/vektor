/** What lies over the picture while one plays: words, the bag, the ring, the questions, the buttons in the corner. */
import type { Vec } from "../scene";
import { el } from "./dom";
import { icon } from "./icons";

export interface Spot {
  id: string;
  /** Middle and radius on the screen, in pixels. */
  x: number;
  y: number;
  r: number;
}
export interface Choice {
  text: string;
  old?: boolean;
  /** The way out of a talk. */
  bye?: boolean;
  run(): void;
}
export interface Slice {
  icon: string;
  text: string;
  run(): void;
}
interface Acts {
  hint(): void;
  journal(): void;
  /** Shows all that can be used, as long as it is held. */
  reveal(on: boolean): void;
  menu(): void;
  item(id: string): void;
  lookItem(id: string): void;
  useItem(id: string): void;
  close(): void;
}
export interface Hud {
  readonly element: HTMLElement;
  readonly ringOpen: boolean;
  readonly asking: boolean;
  show(on: boolean): void;
  say(who: string, name: string, text: string): void;
  quiet(): void;
  /** Moves the words to where the speaker is. */
  place(at: Vec | null): void;
  name(text: string | null, x?: number, y?: number, r?: number, hot?: boolean): void;
  marks(spots: readonly Spot[] | null, kind?: (id: string) => string, text?: (id: string) => string): void; // prettier-ignore
  bag(items: readonly { id: string; name: string }[], held: string, can: boolean): void;
  ask(who: string, list: readonly Choice[] | null): void;
  ring(x: number, y: number, title: string, slices: readonly Slice[] | null): void;
  toast(sign: string, text: string): void;
  card(title: string, text: string): Promise<void>;
  /** Paper over the picture while the scene changes. */
  page(on: boolean): Promise<void>;
  scene(name: string): void;
  second(text: string | null, more: readonly Choice[]): void;
  size(n: number): void;
  corner(second: boolean, notes: boolean): void;
}
const pause = (s: number): Promise<void> => new Promise((go) => setTimeout(go, s * 1000));

const small = (sign: string, text: string, key: string, run: () => void): HTMLButtonElement =>
  el("button", { type: "button", cls: "small", title: `${text} (${key})`, aria: { label: text }, onclick: run }, icon(sign)); // prettier-ignore

export function createHud(root: HTMLElement, acts: Acts): Hud {
  const words = el("div", { cls: "words", hidden: true });
  words.setAttribute("role", "status");
  const label = el("div", { cls: "label", hidden: true });
  const marks = el("div", { cls: "marks" });
  const bag = el("div", { cls: "bag" });
  const talk = el("div", { cls: "talk", hidden: true });
  const ring = el("div", { cls: "ring", hidden: true });
  const toasts = el("div", { cls: "toasts" });
  const where = el("div", { cls: "where" });
  const card = el("div", { cls: "act", hidden: true });
  const page = el("div", { cls: "page", hidden: true });
  const second = el("div", { cls: "second", hidden: true });
  const hint = small("hint", "Ask the Second Thought", "H", acts.hint);
  const journal = small("journal", "Journal", "J", acts.journal);
  const eye = small("show", "Hold: show everything", "R", () => {});
  eye.addEventListener("pointerdown", (e) => {
    eye.setPointerCapture(e.pointerId);
    acts.reveal(true);
  });
  for (const kind of ["pointerup", "pointercancel", "lostpointercapture"])
    eye.addEventListener(kind, () => acts.reveal(false));
  const corner = el("div", { cls: "corner" }, hint, journal, eye, small("menu", "Menu", "Esc", acts.menu)); // prettier-ignore
  const low = el("div", { cls: "low" }, talk, bag);
  const all = el("div", { cls: "play", hidden: true }, marks, label, where, corner, second, words, low, ring, toasts); // prettier-ignore
  root.append(all, card, page);
  let who = "";
  let [w, h] = [0, 0];
  const pool: HTMLElement[] = [];
  const laid: { x: number; y: number; half: number }[] = [];
  let bagWas = "";
  let said = "";
  return {
    element: all,
    get ringOpen() {
      return !ring.hidden;
    },
    get asking() {
      return !talk.hidden;
    },
    show(on) {
      all.hidden = !on;
    },
    say(from, name, text) {
      who = from;
      words.className = `words ${from === "" ? "told" : from === "me" ? "mine" : from}`;
      words.replaceChildren(...(name && from !== "me" ? [el("b", {}, name)] : []), el("span", {}, text)); // prettier-ignore
      words.hidden = false;
      words.style.translate = "";
      [w, h] = [words.offsetWidth, words.offsetHeight];
    },
    quiet() {
      words.hidden = true;
    },
    place(at) {
      if (words.hidden || who === "") return;
      const { clientWidth: wide, clientHeight: high } = root;
      const x = Math.max(12, Math.min(wide - w - 12, (at ? at[0] * wide : wide / 2) - w / 2));
      const y = Math.max(58, Math.min(high - h - 130, (at ? at[1] * high : high / 2) - h - 14));
      words.style.translate = `${Math.round(x)}px ${Math.round(y)}px`;
      const tail = Math.max(18, Math.min(w - 18, (at ? at[0] * wide : wide / 2) - x));
      words.style.setProperty("--tail", `${Math.round(tail)}px`);
    },
    name(text, x = 0, y = 0, r = 0, hot = false) {
      if (text === null) {
        if (!label.hidden) label.hidden = true;
        said = "";
        return;
      }
      if (text !== said) {
        said = text;
        label.textContent = text;
        label.hidden = false;
      }
      label.classList.toggle("hot", hot);
      const half = label.offsetWidth / 2 + 8;
      const wide = root.clientWidth;
      const top = y - r - 34 < 54 ? Math.min(root.clientHeight - 120, y + r + 6) : y - r - 34;
      label.style.translate = `calc(${Math.round(Math.max(half, Math.min(wide - half, x)))}px - 50%) ${Math.round(top)}px`; // prettier-ignore
    },
    marks(spots, kind, text) {
      const n = spots?.length ?? 0;
      while (pool.length < n) {
        const m = el("i", {}, el("span"));
        pool.push(m);
        marks.append(m);
      }
      const { clientWidth: wide, clientHeight: high } = root;
      for (let i = 0; i < pool.length; i++) {
        const m = pool[i]!;
        const spot = spots?.[i];
        m.hidden = !spot;
        if (!spot) continue;
        const name = kind?.(spot.id) ?? "";
        if (m.className !== name) m.className = name;
        const tag = m.firstElementChild as HTMLElement;
        const says = text?.(spot.id) ?? "";
        if (tag.textContent !== says) {
          tag.textContent = says;
          tag.dataset["w"] = String(tag.offsetWidth);
        }
        const half = Number(tag.dataset["w"]) / 2 + 4;
        const x = Math.max(16, Math.min(wide - 16, spot.x));
        const y = Math.max(16, Math.min(high - 16, spot.y));
        // Names stay on the screen, and off each other.
        const side = Math.max(half - x, Math.min(wide - half - x, 0));
        let down = y > high - 34 ? -38 : 0;
        for (let k = 0; k < i; k++) {
          const o = laid[k]!;
          if (Math.abs(o.x - x - side) < o.half + half && Math.abs(o.y - y - down) < 18) {
            down = o.y - y + 18;
            k = -1;
          }
        }
        const l = (laid[i] ??= { x: 0, y: 0, half: 0 });
        [l.x, l.y, l.half] = [x + side, y + down, half];
        tag.style.setProperty("--side", `${Math.round(side)}px`);
        tag.style.setProperty("--down", `${Math.round(down)}px`);
        m.style.translate = `${Math.round(x)}px ${Math.round(y)}px`;
      }
    },
    bag(items, held, can) {
      const key = `${items.map((i) => i.id).join()}|${held}|${can}`;
      if (key === bagWas) return;
      bagWas = key;
      const focus = bag.contains(document.activeElement)
        ? (document.activeElement as HTMLElement).dataset["id"]
        : undefined;
      bag.replaceChildren(
        ...items.map(({ id, name }) => {
          const b = el("button", { type: "button", cls: `item${id === held ? " held" : ""}`, title: name, aria: { label: name, pressed: String(id === held) }, data: { id }, onclick: () => acts.item(id) }, icon(id)); // prettier-ignore
          b.addEventListener("contextmenu", (e) => {
            e.preventDefault();
            acts.lookItem(id);
          });
          if (id !== held) return b;
          const tools = el("span", { cls: "tools" }, el("em", {}, name), el("button", { type: "button", onclick: () => acts.lookItem(id) }, "Look"), el("button", { type: "button", onclick: () => acts.useItem(id) }, "Use")); // prettier-ignore
          return el("span", { cls: "holding" }, tools, b);
        }),
      );
      bag.classList.toggle("off", !can);
      if (focus) bag.querySelector<HTMLElement>(`[data-id="${focus}"]`)?.focus();
    },
    ask(name, list) {
      talk.hidden = !list;
      bag.hidden = Boolean(list);
      if (!list) return;
      talk.replaceChildren(
        el("h3", {}, name),
        ...list.map((c, i) =>
          el("button", { type: "button", cls: `${c.old ? "old" : ""} ${c.bye ? "bye" : ""}`.trim(), onclick: c.run }, el("small", {}, i < 9 ? String(i + 1) : ""), el("span", {}, c.text))), // prettier-ignore
      );
      talk.scrollTop = 0;
    },
    ring(x, y, title, slices) {
      ring.hidden = !slices;
      if (!slices) return;
      const { clientWidth: wide, clientHeight: high } = root;
      const far = 62;
      ring.style.translate = `${Math.max(far + 52, Math.min(wide - far - 52, x))}px ${Math.max(far + 74, Math.min(high - far - 64, y))}px`; // prettier-ignore
      ring.replaceChildren(
        el("b", {}, title),
        ...slices.map((s, i) => {
          const a = (i / slices.length) * Math.PI * 2 - Math.PI / 2;
          const b = el("button", { type: "button", onclick: s.run, aria: { label: s.text } }, icon(s.icon), el("span", {}, s.text)); // prettier-ignore
          b.style.translate = `calc(${Math.round(Math.cos(a) * far)}px - 50%) calc(${Math.round(Math.sin(a) * far)}px - 50%)`; // prettier-ignore
          return b;
        }),
        el(
          "button",
          { type: "button", cls: "none", aria: { label: "Close" }, onclick: acts.close },
          "×",
        ),
      );
    },
    toast(sign, text) {
      const t = el("div", {}, icon(sign), el("span", {}, text));
      toasts.append(t);
      setTimeout(() => t.classList.add("gone"), 2900);
      setTimeout(() => t.remove(), 3400);
      while (toasts.children.length > 3) toasts.firstElementChild!.remove();
    },
    async card(title, text) {
      card.replaceChildren(el("div", {}, el("small", {}, title), el("b", {}, text)));
      card.hidden = false;
      card.classList.remove("gone");
      await Promise.race([
        pause(4.2),
        new Promise<void>((go) => {
          const on = (): void => {
            removeEventListener("keydown", on);
            go();
          };
          card.addEventListener("pointerdown", on, { once: true });
          setTimeout(() => addEventListener("keydown", on, { once: true }), 500);
        }),
      ]);
      card.classList.add("gone");
      await pause(0.5);
      card.hidden = true;
    },
    async page(on) {
      if (on) {
        page.hidden = false;
        page.className = "page";
        void page.offsetWidth;
        page.classList.add("over");
        await pause(0.42);
      } else {
        page.classList.add("off");
        await pause(0.42);
        page.hidden = true;
      }
    },
    scene(name) {
      where.textContent = name;
      where.classList.remove("new");
      void where.offsetWidth;
      where.classList.add("new");
    },
    second(text, more) {
      second.hidden = text === null;
      if (text === null) return;
      second.replaceChildren(
        icon("hint"),
        el("div", {}, el("p", {}, text), el("div", { cls: "row" }, ...more.map((c) => el("button", { type: "button", cls: c.bye ? "quiet" : "", onclick: c.run }, c.text)))), // prettier-ignore
      );
    },
    size(n) {
      root.dataset["size"] = String(n);
    },
    corner(withHint, withNotes) {
      hint.hidden = !withHint;
      journal.hidden = !withNotes;
    },
  };
}
