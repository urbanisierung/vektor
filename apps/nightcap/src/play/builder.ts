/** A table with squares on which one builds a night, tries it and sends it as a link. */
import type { Kept } from "../core/keep";
import { OWN } from "../core/keep";
import { type Built, cleanName, decode, empty, encode, EVERY, HIGH, lacks, LIMIT, NAME, STUFF, type Thing, THINGS, WIDE } from "../core/link"; // prettier-ignore
import { DREAMS } from "../core/tuning";
import { COLOURS, css, svg } from "../look/icons";
import { el } from "./dom";
import { DREAM_WORDS } from "./words";

export interface BuilderActs {
  /** Plays it; when it ends well, `won` is called with the dreams it took. */
  test(built: Built): void;
  leave(): void;
  changed(): void;
  pressed(): void;
  drawn(): void;
}
export interface Builder {
  readonly open: boolean;
  show(): void;
  close(): void;
  /** Its builder has brought enough home with so many dreams. */
  won(dreams: number): void;
}
const STUFF_WORDS = { air: "Nothing", wall: "House", snow: "Snow", thatch: "Thatch", water: "Water", board: "Rotten boards", glass: "Skylight", loose: "Loose snow" } as const; // prettier-ignore
const STUFF_COLOURS = ["#141d45", "#8d7f86", "#eef3ff", "#c79a55", "#2c74ad", "#8a6a4a", "#9fdcff", "#b9c2f5"]; // prettier-ignore
const THING_WORDS: Readonly<Record<Thing, string>> = { door: "Door, to the right", back: "Door, to the left", bed: "Bed", cat: "Cat", bell: "Bell", cock: "Weathercock" }; // prettier-ignore
/** In a square of 24. */
const THING_PATHS: Readonly<Record<Thing, string>> = {
  door: "M3 21V9a5 5 0 0 1 10 0v12zM15 11h3V8l5 5-5 5v-3h-3z",
  back: "M11 21V9a5 5 0 0 1 10 0v12zM9 11H6V8l-5 5 5 5v-3h3z",
  bed: "M2 6v14h3v-3h14v3h3v-7a3 3 0 0 0-3-3h-8v4H5V6zM6 10a2 2 0 1 0 4 0 2 2 0 0 0-4 0",
  cat: "M4 4l4 3h8l4-3v9a8 8 0 0 1-16 0zM8 11v2h2v-2zM14 11v2h2v-2z",
  bell: "M12 2a6 6 0 0 1 6 6c0 5 1 7 3 9H3c2-2 3-4 3-9a6 6 0 0 1 6-6zM9.500 19h5a2.500 2.500 0 0 1-5 0",
  cock: "M3 6c2 4 4 5 7 5l5-7c3 0 4 1 4 3l3 1-3 2c0 5-3 7-6 7v4h-2v-4C6 17 3 13 3 6z",
};
const THING_COLOURS: Readonly<Record<Thing, string>> = { door: "#ff9d4a", back: "#ff9d4a", bed: "#ffe08a", cat: "#c8f06a", bell: "#e6b557", cock: "#ff7a6a" }; // prettier-ignore

const pathOf = (thing: Thing): Path2D => new Path2D(THING_PATHS[thing]);

export function createBuilder(
  root: HTMLElement,
  kept: Kept,
  address: (code: string) => string,
  acts: BuilderActs,
): Builder {
  // prettier-ignore
  let built = empty();
  /** Which of one's own it is, -1 for a new one. */
  let own = -1;
  let tool: { stuff: number } | { thing: Thing } = { stuff: 1 };
  const menu = el("div", { cls: "menu build", hidden: true, role: "dialog", aria: { label: "Build a night", modal: "true" } }); // prettier-ignore
  root.append(menu);
  const table = el("canvas", { width: WIDE * 24, height: HIGH * 24, tabIndex: 0, aria: { label: "The town as squares. Arrows move, Space draws." } }); // prettier-ignore
  const pen = table.getContext("2d")!;
  const at = { x: 4, y: 6, seen: false };
  const said = el("p", { cls: "small", aria: { live: "polite" } });

  const draw = (): void => {
    const s = 24;
    pen.fillStyle = STUFF_COLOURS[0]!;
    pen.fillRect(0, 0, WIDE * s, HIGH * s);
    for (let y = 0; y < HIGH; y++)
      for (let x = 0; x < WIDE; x++) {
        const m = built.blocks[y * WIDE + x]!;
        const [px, py] = [x * s, (HIGH - 1 - y) * s];
        if (m) {
          pen.fillStyle = STUFF_COLOURS[m]!;
          pen.fillRect(px, py, s, s);
          pen.fillStyle = "rgb(0 0 20 / 0.13)";
          pen.fillRect(px, py + s - 2, s, 2);
        }
        pen.strokeStyle = "rgb(150 170 255 / 0.1)";
        pen.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
      }
    for (const { thing, x, y } of built.things) {
      pen.save();
      pen.translate(x * s, (HIGH - 1 - y) * s);
      pen.fillStyle = "rgb(8 12 34 / 0.75)";
      pen.fillRect(0, 0, s, s);
      pen.fillStyle = THING_COLOURS[thing];
      pen.fill(pathOf(thing));
      pen.restore();
    }
    if (at.seen) {
      pen.strokeStyle = "#ffe08a";
      pen.lineWidth = 2;
      pen.strokeRect(at.x * s + 1, (HIGH - 1 - at.y) * s + 1, s - 2, s - 2);
      pen.lineWidth = 1;
    }
    const missing = lacks(built);
    said.textContent = missing ?? (built.par ? `You brought them home with ${built.par}. Ready to be sent.` : "Bring them home yourself once, and it can be sent."); // prettier-ignore
    for (const b of menu.querySelectorAll<HTMLButtonElement>("[data-needs]")) b.disabled = b.dataset["needs"] === "won" ? !built.par : missing !== null; // prettier-ignore
  };
  /** Whatever is changed has not been finished by anybody. */
  const changed = (): void => {
    built.par = 0;
    acts.drawn();
    draw();
  };
  const paint = (x: number, y: number): void => {
    if (x < 0 || x >= WIDE || y < 0 || y >= HIGH) return;
    const here = built.things.findIndex((t) => t.x === x && t.y === y);
    if ("stuff" in tool) {
      const i = y * WIDE + x;
      if (here >= 0) built.things.splice(here, 1);
      else if (built.blocks[i] === tool.stuff) return;
      built.blocks[i] = tool.stuff;
      return changed();
    }
    const { thing } = tool;
    if (here >= 0 && built.things[here]!.thing === thing) return;
    if (here >= 0) built.things.splice(here, 1);
    // One too many takes the place of the oldest.
    if (built.things.filter((t) => t.thing === thing).length >= LIMIT[thing]) built.things.splice(built.things.findIndex((t) => t.thing === thing), 1); // prettier-ignore
    built.things.push({ thing, x, y });
    built.blocks[y * WIDE + x] = 0;
    changed();
  };
  let last: { x: number; y: number } | null = null;
  const where = (e: PointerEvent): { x: number; y: number } => {
    const box = table.getBoundingClientRect();
    return {
      x: Math.floor(((e.clientX - box.left) / box.width) * WIDE),
      y: HIGH - 1 - Math.floor(((e.clientY - box.top) / box.height) * HIGH),
    };
  };
  table.addEventListener("pointerdown", (e) => {
    table.setPointerCapture(e.pointerId);
    at.seen = false;
    last = where(e);
    paint(last.x, last.y);
  });
  table.addEventListener("pointermove", (e) => {
    if (!last || !table.hasPointerCapture(e.pointerId)) return;
    const to = where(e);
    if (to.x === last.x && to.y === last.y) return;
    // Quick strokes leave no gaps.
    const n = Math.max(Math.abs(to.x - last.x), Math.abs(to.y - last.y));
    if ("stuff" in tool) for (let i = 1; i <= n; i++) paint(Math.round(last.x + ((to.x - last.x) * i) / n), Math.round(last.y + ((to.y - last.y) * i) / n)); // prettier-ignore
    last = to;
  });
  table.addEventListener("pointerup", () => (last = null));
  table.addEventListener("keydown", (e) => {
    const way = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, [number, number]>)[e.code]; // prettier-ignore
    if (way) {
      at.x = Math.min(WIDE - 1, Math.max(0, at.x + way[0]));
      at.y = Math.min(HIGH - 1, Math.max(0, at.y + way[1]));
      if (e.shiftKey) paint(at.x, at.y);
    } else if (e.code === "Space" || e.code === "Enter") paint(at.x, at.y);
    else return;
    at.seen = true;
    e.preventDefault();
    draw();
  });
  table.addEventListener("blur", () => {
    at.seen = false;
    draw();
  });

  const btn = (text: string, run: () => void, cls = "", needs = ""): HTMLButtonElement =>
    el("button", { type: "button", cls: `btn ${cls}`, data: needs ? { needs } : {}, onclick: () => { acts.pressed(); run(); } }, text); // prettier-ignore
  const store = (): void => {
    const code = encode(built);
    if (own >= 0) kept.own[own] = code;
    else if (kept.own.length < OWN) own = kept.own.push(code) - 1;
    else {
      // The oldest makes room.
      kept.own.shift();
      own = kept.own.push(code) - 1;
    }
    acts.changed();
  };
  const render = (): void => {
    const tools = el("div", { cls: "tools" });
    const pick = (b: HTMLElement): void => {
      for (const other of tools.children) other.setAttribute("aria-pressed", String(other === b));
    };
    STUFF.forEach((s, i) => {
      const b = el("button", { type: "button", title: STUFF_WORDS[s], aria: { label: STUFF_WORDS[s], pressed: String("stuff" in tool && tool.stuff === i) } }); // prettier-ignore
      b.append(el("i"));
      (b.firstChild as HTMLElement).style.background = STUFF_COLOURS[i]!;
      b.append(STUFF_WORDS[s]);
      b.addEventListener("click", () => {
        tool = { stuff: i };
        pick(b);
      });
      tools.append(b);
    });
    for (const t of THINGS) {
      const b = el("button", { type: "button", title: THING_WORDS[t], aria: { label: THING_WORDS[t], pressed: String("thing" in tool && tool.thing === t) } }); // prettier-ignore
      b.innerHTML = `<i style="background:#0d1530"><svg viewBox="0 0 24 24" width="22" height="22"><path fill="${THING_COLOURS[t]}" d="${THING_PATHS[t]}"/></svg></i>`;
      b.append(THING_WORDS[t]);
      b.addEventListener("click", () => {
        tool = { thing: t };
        pick(b);
      });
      tools.append(b);
    }
    const stock = el("div", { cls: "stock" });
    for (const d of DREAMS) {
      const n = el("b", {}, String(built.stock[d]));
      const pic = el("i");
      pic.innerHTML = svg(d, 26);
      pic.style.color = css(COLOURS[d]);
      const step = (by: number) => (): void => {
        built.stock[d] = (built.stock[d] + by + 10) % 10;
        n.textContent = String(built.stock[d]);
        changed();
      };
      stock.append(
        el(
          "div",
          { title: `${DREAM_WORDS[d].name}: ${DREAM_WORDS[d].does}` },
          el("button", { type: "button", aria: { label: `Fewer: ${DREAM_WORDS[d].name}` }, onclick: step(-1) }, "−"), // prettier-ignore
          pic,
          n,
          el("button", { type: "button", aria: { label: `More: ${DREAM_WORDS[d].name}` }, onclick: step(1) }, "+"), // prettier-ignore
        ),
      );
    }
    const name = el("input", { type: "text", maxLength: NAME, value: built.name, placeholder: "Name of the night", aria: { label: "Name of the night" } }); // prettier-ignore
    name.addEventListener("change", () => (name.value = built.name = cleanName(name.value)));
    const many = el("input", { type: "range", min: "1", max: "30", value: String(built.count), aria: { label: "Sleepers" } }); // prettier-ignore
    const manySays = el("b", {}, String(built.count));
    many.addEventListener("input", () => {
      // Sixty are the most that a night can hold.
      const doors = built.things.filter((t) => t.thing === "door" || t.thing === "back").length;
      built.count = Math.min(Number(many.value), Math.floor(60 / Math.max(1, doors)));
      manySays.textContent = String(built.count);
      changed();
    });
    const often = el("input", { type: "range", min: "0", max: String(EVERY.length - 1), value: String(EVERY.indexOf(built.every as (typeof EVERY)[number])), aria: { label: "Gap between two" } }); // prettier-ignore
    often.addEventListener("input", () => {
      built.every = EVERY[Number(often.value)]!;
      changed();
    });
    const mine = el("select", { aria: { label: "Your nights" } }, el("option", { value: "-1" }, "A new night")); // prettier-ignore
    kept.own.forEach((code, i) => {
      const b = decode(code);
      if (b) mine.append(el("option", { value: String(i), selected: i === own }, b.name || `Night ${i + 1}`)); // prettier-ignore
    });
    mine.addEventListener("change", () => {
      own = Number(mine.value);
      built = (own >= 0 && decode(kept.own[own]!)) || empty();
      render();
    });
    const link = btn("Copy the link", () => {
      store();
      const url = address(encode(built));
      navigator.clipboard?.writeText(url).then(
        () => (link.textContent = "Copied"),
        () => says(url),
      );
      if (!navigator.clipboard) says(url);
    }, "", "won"); // prettier-ignore
    const says = (url: string): void => {
      const field = el("input", { type: "text", value: url, readOnly: true, aria: { label: "Link" } }); // prettier-ignore
      link.replaceWith(field);
      field.select();
    };
    menu.replaceChildren(
      el(
        "div",
        { cls: "plate" },
        el("div", { cls: "head" }, el("h2", {}, "Build a night"), said, mine, name),
        el("div", { cls: "table" }, table, el("div", { cls: "side" }, tools, el("label", { cls: "slide" }, el("span", {}, "Sleepers ", manySays), many), el("label", { cls: "slide" }, el("span", {}, "Gap"), often))), // prettier-ignore
        stock,
        el(
          "div",
          { cls: "row foot" },
          btn("Try it", () => {
            store();
            acts.test(built);
          }, "main", "all"), // prettier-ignore
          btn("Keep", () => {
            if (lacks(built)) return;
            store();
            render();
          }, "", "all"), // prettier-ignore
          link,
          btn("Leave", acts.leave, "plain"),
        ),
      ),
    );
    draw();
  };
  return {
    get open() {
      return !menu.hidden;
    },
    show() {
      render();
      menu.hidden = false;
    },
    close() {
      menu.hidden = true;
    },
    won(dreams) {
      built.par = Math.min(31, Math.max(1, dreams));
      store();
    },
  };
}
