/** The screens: menu, captions, the card of a work, the detail hunt. */
import "./ui.css";
import { isPhone, type Tier } from "@vektor/engine";
import { learned } from "@vektor/shell";
import type { Work } from "../art/catalogue";
import type { Hour } from "../build/hours";
import { type Floor, type FloorId, FLOORS } from "../places/floors";
import { DETAILS } from "./hunt";
import { GAME } from "./learn";
import type { Settings } from "./settings";

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}
const hide = (node: HTMLElement, away: boolean): void => void node.classList.toggle("away", away);
const key = (name: string): HTMLElement => el("kbd", "", name);

export type Act = "closer" | "guide" | "hunt" | "torch" | "menu" | "hour" | "back";

export interface UiEvents {
  enter(): void;
  /** Begins the tour, or ends it. */
  learn(): void;
  /** The page with all keys. */
  keys(): void;
  hour(hour: Hour): void;
  changed(): void;
  act(what: Act): void;
  /** One of `FLOORS` was chosen in the lift. */
  floor(index: number): void;
}

export function createUi(root: HTMLElement, settings: Settings, on: UiEvents) {
  const dot = el("div", "dot");
  const caption = el("div", "caption away");
  const words = el("div", "words away");
  const label = el("section", "label away");
  const count = el("div", "count");
  const room = el("div", "room");
  const toast = el("div", "toast away");
  toast.setAttribute("role", "status");
  words.setAttribute("aria-live", "polite");

  // --- the hunt ------------------------------------------------------------------------------------
  const hunt = el("section", "hunt away");
  const tiles = DETAILS.map((_, i) => {
    const li = el("li");
    li.style.backgroundPosition = `${(i / (DETAILS.length - 1)) * 100}% 0`;
    return li;
  });
  const list = el("ol", "", ...tiles);
  hunt.append(
    el("h2", "", "Where have you seen this?"),
    el(
      "p",
      "",
      "Each of these is somewhere in the museum, much smaller than here. Look closely at the right picture, go up to the spot, and it is yours.",
    ),
    list,
    el("p", "by-key", key("H"), "back to the rooms"),
  );

  // --- the lift ------------------------------------------------------------------------------------
  const floors = FLOORS.map(({ name, line }, i) => {
    const b = el("button", "", key(String(i)), el("b", "", name), el("span", "", line));
    b.type = "button";
    b.addEventListener("pointerup", () => on.floor(i));
    return b;
  });
  const lift = el("nav", "lift away", ...floors);
  lift.setAttribute("aria-label", "Floors");
  const veil = el("div", "veil away", el("h2"), el("p"));
  veil.setAttribute("role", "status");
  let liftOpen = false;

  // --- the menu ------------------------------------------------------------------------------------
  const enter = el("button", "enter", "Unlocking the doors…");
  enter.type = "button";
  enter.disabled = true;
  enter.addEventListener("click", () => on.enter());
  const plain = (text: string, run: () => void): HTMLButtonElement => {
    const b = el("button", "plain", text);
    b.type = "button";
    b.addEventListener("click", run);
    return b;
  };
  const teach = plain("Learn to play", () => on.learn());
  teach.disabled = true;
  teach.classList.toggle("first", !learned(GAME));
  const pick = <T extends string>(
    names: Readonly<Record<T, string>>,
    start: T,
    change: (value: T) => void,
  ): { element: HTMLElement; set(value: T): void } => {
    const buttons = (Object.keys(names) as T[]).map((value) => {
      const b = el("button", "", names[value]);
      b.type = "button";
      b.addEventListener("click", () => {
        set(value);
        change(value);
      });
      return { value, b };
    });
    const set = (value: T): void => {
      for (const { value: v, b } of buttons) b.setAttribute("aria-pressed", String(v === value));
    };
    set(start);
    return { element: el("div", "pick", ...buttons.map(({ b }) => b)), set };
  };
  const slide = (
    name: string,
    min: number,
    max: number,
    value: number,
    change: (v: number) => void,
  ): HTMLInputElement => {
    const input = el("input");
    input.type = "range";
    input.min = String(min);
    input.max = String(max);
    input.step = "0.05";
    input.value = String(value);
    input.setAttribute("aria-label", name);
    input.addEventListener("input", () => {
      change(Number(input.value));
      on.changed();
    });
    return input;
  };
  const row = (name: string, control: HTMLElement): HTMLElement =>
    el("div", "", el("span", "", name), control);
  const hours = pick<Hour>({ day: "Day", evening: "Evening", night: "Night" }, "day", (h) =>
    on.hour(h),
  );
  const menu = el(
    "main",
    "menu",
    el(
      "div",
      "",
      el("h1", "", "After Hours"),
      el(
        "p",
        "lead",
        "The museum has closed, the guards have gone home, and somebody forgot you. Go where you like. Stand as close as you want.",
      ),
      el(
        "div",
        "ways",
        enter,
        teach,
        plain(isPhone() ? "Controls" : "Keys", () => on.keys()),
      ),
      el(
        "div",
        "options",
        row("Outside it is", hours.element),
        row(
          "Volume",
          slide("Volume", 0, 1, settings.volume, (v) => (settings.volume = v)),
        ),
        row(
          isPhone() ? "Look speed" : "Mouse speed",
          slide("Look speed", 0.2, 3, settings.sensitivity, (v) => (settings.sensitivity = v)),
        ),
        row(
          "Audio guide",
          pick<"on" | "off">(
            { on: "Speaks", off: "Text only" },
            settings.voice ? "on" : "off",
            (v) => {
              settings.voice = v === "on";
              on.changed();
            },
          ).element,
        ),
        row(
          "Head movement",
          pick<"on" | "off">({ on: "Natural", off: "None" }, settings.calm ? "off" : "on", (v) => {
            settings.calm = v === "off";
            on.changed();
          }).element,
        ),
        row(
          "Picture quality",
          pick<string>(
            {
              auto: "Auto",
              ...(isPhone() && { phone: "Phone" }),
              low: "Low",
              medium: "Medium",
              high: "High",
              ultra: "Ultra",
            },
            settings.tier,
            (v) => {
              settings.tier = v as Tier | "auto";
              on.changed();
              location.reload();
            },
          ).element,
        ),
      ),
      el("p", "help", "The lift in the foyer goes to five places that no museum has."),
      el(
        "p",
        "credit",
        "All works and scans: the museums of the Smithsonian, Open Access (CC0). The building and the places are invented.",
      ),
    ),
  );

  const press = (text: string, name: string, what: Parameters<UiEvents["act"]>[0]): HTMLElement => {
    const b = el("button", "", text);
    b.type = "button";
    b.setAttribute("aria-label", name);
    // Not `click`: iOS may not send it while another finger walks.
    b.addEventListener("pointerup", () => on.act(what));
    return b;
  };
  const finds = press("Hunt", "Detail hunt", "hunt");
  const listen = press("Listen", "Audio guide", "guide");
  const closer = press("Look closer", "Look closely", "closer");
  const touch = el(
    "div",
    "touch",
    el(
      "div",
      "tools",
      press("Torch", "Torch", "torch"),
      press("Hour", "Time of day", "hour"),
      finds,
      press("Menu", "Menu", "menu"),
    ),
    el("div", "work away", listen, closer),
  );
  const buttons = touch.lastElementChild as HTMLElement;
  root.append(dot, caption, words, label, count, room, toast, hunt, touch, lift, veil, menu);

  hide(touch, true);

  let shown: Work | null = null;
  let toastTimer = 0;
  let roomTimer = 0;
  let huntOpen = false;
  let close = false;
  return {
    get liftOpen() {
      return liftOpen;
    },
    /** The list of floors while somebody is in the lift, null outside of it. */
    lift(here: FloorId | null): void {
      liftOpen = here !== null;
      hide(lift, !liftOpen);
      floors.forEach((b, i) => b.classList.toggle("here", FLOORS[i]!.id === here));
    },
    /** Dark, with the name of where one goes; null lifts it. */
    veil(floor: Floor | null): void {
      hide(veil, !floor);
      if (!floor) return;
      veil.firstElementChild!.textContent = floor.name;
      veil.lastElementChild!.textContent = floor.line;
    },
    get huntOpen() {
      return huntOpen;
    },
    ready(): void {
      enter.disabled = teach.disabled = false;
      enter.textContent = "Walk in";
      enter.focus();
    },
    menu(open: boolean): void {
      hide(menu, !open);
      menu.inert = !open;
      hide(touch, open);
      if (open) enter.textContent = "Back to the rooms";
    },
    teaching(yes: boolean): void {
      teach.textContent = yes ? "End the tour" : "Learn to play";
      teach.classList.toggle("first", !yes && !learned(GAME));
    },
    hour: (h: Hour) => hours.set(h),
    /** What one could look at closely now. Cheap when nothing changed. */
    aim(work: Work | null, prompt: string): void {
      if (work === shown) return;
      shown = work;
      hide(caption, !work);
      if (!close) hide(buttons, !work);
      dot.classList.toggle("on", work !== null);
      if (!work) return;
      caption.replaceChildren(
        el("b", "", work.title),
        el("i", "", `${work.artist}, ${work.year}`),
        el("p", "", ...(prompt ? [prompt] : [key("E"), "look closely", key("G"), "audio guide"])),
      );
    },
    label(work: Work | null, sculpture = false): void {
      hide(label, !work);
      close = work !== null;
      hide(buttons, !close && !shown);
      closer.textContent = close ? "Step back" : "Look closer";
      hide(dot, work !== null && sculpture);
      if (!work) return;
      label.replaceChildren(
        el("h2", "", work.title),
        el("h3", "", work.artist),
        el("small", "", `${work.year}. ${work.medium}.`),
        el("small", "", `Smithsonian ${work.museum}`),
        el("p", "", work.text),
        el(
          "div",
          "keys",
          key("Mouse"),
          sculpture ? "walk around it" : "move over it",
          key("Wheel"),
          "closer",
          key("G"),
          "listen",
          key("E"),
          "back",
        ),
      );
    },
    words(text: string): void {
      hide(words, !text);
      if (text) words.textContent = text;
    },
    room(name: string): void {
      room.textContent = name;
      room.classList.add("on");
      clearTimeout(roomTimer);
      roomTimer = setTimeout(() => room.classList.remove("on"), 3800) as unknown as number;
    },
    toast(text: string, seconds = 5): void {
      toast.textContent = text;
      hide(toast, false);
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => hide(toast, true), seconds * 1000) as unknown as number;
    },
    found(which: ReadonlySet<number>): void {
      tiles.forEach((t, i) => t.classList.toggle("found", which.has(i)));
      count.replaceChildren(key("H"), `details found: ${which.size} of ${DETAILS.length}`);
    },
    hunt(open: boolean): void {
      huntOpen = open;
      hide(hunt, !open);
      finds.textContent = open ? "Back" : "Hunt";
    },
  };
}
export type Ui = ReturnType<typeof createUi>;
