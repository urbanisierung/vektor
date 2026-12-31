/** The few things that lie over the picture: three buttons, wishes, a finger that shows how, and a corner for grown-ups. */
import "./ui.css";
import type { Passenger } from "../core/passengers";
import type { Toys } from "../scene/toys";
import type { Eye } from "./eye";
import { ICONS, wishIcon } from "./icons";
import { type Settings, TIMES } from "./keep";

export interface Actions {
  ride(): void;
  night(): void;
  second(): void;
  tidy(): void;
  /** Somebody's wish was tapped. */
  wish(p: Passenger): void;
  pressed(): void;
  changed(): void;
  clear(): void;
  /** Once more, though the day is over. */
  again(): void;
  /** The corner for grown-ups is open: everything waits. */
  adults(open: boolean): void;
  /** What fingers and keys do, for grown-ups. */
  keys(): void;
  /** The hand shows everything once more. */
  teach(): void;
}
export interface Ui {
  ready(): void;
  riding(on: boolean): void;
  night(on: boolean): void;
  second(on: boolean): void;
  tidy(on: boolean): void;
  asleep(on: boolean): void;
  readonly adultsOpen: boolean;
  /** Once per frame: wishes over heads. */
  wishes(all: readonly Passenger[], toys: Toys, eye: Eye, show: boolean): void;
  /** A tap here, in pixels, was meant for a wish. */
  hit(x: number, y: number): boolean;
  /** The finger that shows how: 0..1 on the screen, or at the button to get in; null: away. `down`: it presses. */
  finger(at: readonly [number, number] | "ride" | null, down?: boolean): void;
}

/** Milliseconds one holds the button of the grown-ups. */
const HOLD = 3000;

const face = (b: HTMLElement, icon: string, label: string): void => {
  b.firstElementChild!.innerHTML = icon;
  b.setAttribute("aria-label", label);
};

export function createUi(root: HTMLElement, settings: Settings, act: Actions): Ui {
  const make = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    name: string,
    inner = "",
    into: HTMLElement = root,
  ): HTMLElementTagNameMap[K] => {
    const e = document.createElement(tag);
    e.className = name;
    e.innerHTML = inner;
    into.append(e);
    return e;
  };
  const bubbles = make("div", "wishes");
  const side = make("div", "side");
  const button = (into: HTMLElement, icon: string, label: string, press: () => void) => {
    const b = make("button", "big", `<span>${icon}</span>`, into);
    b.type = "button";
    b.setAttribute("aria-label", label);
    b.addEventListener("click", () => {
      act.pressed();
      press();
    });
    return b;
  };
  const tray = make("div", "tray", "", side);
  const openTray = (open: boolean): void => {
    tray.setAttribute("aria-hidden", String(!open));
    box.setAttribute("aria-pressed", String(open));
  };
  const tidy = button(tray, ICONS.tidy, "Tidy up track", act.tidy);
  const second = button(tray, ICONS.second, "Second train", act.second);
  const box = button(side, ICONS.box, "Toy box", () =>
    openTray(tray.getAttribute("aria-hidden") === "true"),
  );
  openTray(false);
  const ride = button(side, ICONS.ride, "Get in", act.ride);
  const night = button(side, ICONS.night, "Night", act.night);
  for (const b of [second, tidy]) b.setAttribute("aria-pressed", "false");

  make("div", "sleepy", ICONS.moon);
  const finger = make("div", "finger", ICONS.finger);
  finger.style.opacity = "0";

  // The corner for grown-ups.
  const adults = make(
    "button",
    "adults",
    '<svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="14"/><circle class="ring" cx="17" cy="17" r="14"/></svg><em>Hold for three seconds</em>',
  );
  adults.type = "button";
  adults.setAttribute("aria-label", "For grown-ups, hold for three seconds");
  let corner: HTMLElement | null = null;
  let timer = 0;
  const hold = (on: boolean): void => {
    adults.classList.toggle("held", on);
    clearTimeout(timer);
    if (on) timer = window.setTimeout(() => (hold(false), open()), HOLD);
  };
  adults.addEventListener("pointerdown", () => hold(true));
  for (const name of ["pointerup", "pointerleave", "pointercancel", "blur"] as const)
    adults.addEventListener(name, () => hold(false));
  adults.addEventListener("keydown", (e) => {
    if (!e.repeat && (e.key === "Enter" || e.key === " ")) hold(true);
  });
  adults.addEventListener("keyup", () => hold(false));

  const close = (): void => {
    corner?.remove();
    corner = null;
    act.adults(false);
  };
  const open = (): void => {
    if (corner) return;
    act.adults(true);
    corner = make("div", "corner");
    const form = document.createElement("form");
    corner.append(form);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      close();
    });
    make("h1", "", "For grown-ups", form);
    const times = make("fieldset", "", "<legend>Play time a day, in minutes</legend>", form);
    const row = make("div", "times", "", times);
    for (const minutes of TIMES) {
      const b = make("button", "", minutes ? String(minutes) : "No end", row);
      b.type = "button";
      const mark = (): void => b.setAttribute("aria-pressed", String(settings.minutes === minutes));
      mark();
      b.addEventListener("click", () => {
        settings.minutes = minutes;
        for (const other of row.children) other.setAttribute("aria-pressed", "false");
        mark();
        act.changed();
      });
    }
    make(
      "p",
      "",
      "When it is over, evening comes, the train is put into its shed, and the room sleeps until tomorrow.",
      form,
    );
    const sound = make("div", "", '<label for="volume">Sound</label>', form);
    const volume = make("input", "", "", sound);
    volume.id = "volume";
    volume.type = "range";
    volume.min = "0";
    volume.max = "1";
    volume.step = "0.05";
    volume.value = String(settings.volume);
    volume.addEventListener("input", () => {
      settings.volume = Number(volume.value);
      act.changed();
    });
    make(
      "p",
      "",
      "The railway is kept on this device only. The game has no account, no ads, no links and sends nothing.",
      form,
    );
    make(
      "p",
      "",
      "Children need no words: a small hand shows how to draw a line, how to tap on the train and how to get in, each until they have done it.",
      form,
    );
    const help = make("div", "row", "", form);
    const teach = make("button", "", "Show it again", help);
    teach.type = "button";
    teach.addEventListener("click", () => {
      close();
      act.teach();
    });
    const keys = make("button", "", "Fingers and keys", help);
    keys.type = "button";
    keys.addEventListener("click", () => {
      close();
      act.keys();
    });
    const last = make("div", "row", "", form);
    const clear = make("button", "", "Clear the room", last);
    clear.type = "button";
    clear.addEventListener("click", () => {
      if (clear.dataset["sure"]) {
        act.clear();
        close();
      } else {
        clear.dataset["sure"] = "1";
        clear.textContent = "Really take all track away?";
      }
    });
    const again = make("button", "", "Start the day again", last);
    again.type = "button";
    again.addEventListener("click", () => {
      act.again();
      close();
    });
    const done = make("button", "main", "Back to the railway", last);
    done.type = "submit";
    done.focus({ preventScroll: true });
  };

  const loading = make("div", "loading", `${ICONS.ride}<span>Rug Railway</span>`);
  const shown = new Map<string, { e: HTMLButtonElement; p: Passenger; wish: string }>();
  const at: [number, number] = [0, 0];
  return {
    ready() {
      loading.style.opacity = "0";
      setTimeout(() => loading.remove(), 1000);
    },
    riding(on) {
      face(ride, on ? ICONS.out : ICONS.ride, on ? "Get out" : "Get in");
      if (on) openTray(false);
    },
    night: (on) => face(night, on ? ICONS.day : ICONS.night, on ? "Day" : "Night"),
    second: (on) => second.setAttribute("aria-pressed", String(on)),
    tidy(on) {
      tidy.setAttribute("aria-pressed", String(on));
      if (!on) openTray(false);
    },
    asleep: (on) => void root.classList.toggle("asleep", on),
    get adultsOpen() {
      return corner !== null;
    },
    wishes(all, toys, eye, show) {
      for (const p of all) {
        const has = shown.get(p.who);
        const wants = show && (p.mood === "wishing" || p.mood === "riding");
        if (has && (!wants || has.wish !== p.wish || has.p !== p)) {
          has.e.remove();
          shown.delete(p.who);
        }
        if (!wants) continue;
        let bubble = shown.get(p.who);
        if (!bubble) {
          const e = make("button", "wish new", `<span>${wishIcon(p.wish, p.who)}</span>`, bubbles);
          e.type = "button";
          e.setAttribute("aria-label", `Wish of the ${p.who}: ${p.wish}`);
          e.addEventListener("click", () => act.wish(p));
          shown.set(p.who, (bubble = { e, p, wish: p.wish }));
        }
        const s = toys.seen[p.who];
        const ahead = eye.project(s[0]!, s[1]! + 1.25, s[2]!, at);
        const { clientWidth: w, clientHeight: h } = root;
        const size = bubble.e.offsetWidth || 80;
        let [x, y] = [at[0] * w, at[1] * h];
        if (!ahead) {
          // Behind one: at the edge on its side.
          x = at[0] < 0.5 ? w : 0;
          y = h * 0.4;
        }
        const [left, right] = [size * 0.62, w - size * 0.62 - side.offsetWidth];
        const [top, bottom] = [size * 1.25, h - 8];
        const [cx, cy] = [Math.min(right, Math.max(left, x)), Math.min(bottom, Math.max(top, y))];
        bubble.e.classList.toggle("edge", Math.hypot(cx - x, cy - y) > 24);
        bubble.e.style.transform = `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px)`;
      }
    },
    hit(x, y) {
      for (const { e } of shown.values()) {
        const r = e.getBoundingClientRect();
        if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
        e.click();
        return true;
      }
      return false;
    },
    finger(to, down = false) {
      finger.style.opacity = to ? "1" : "0";
      if (!to) return;
      let [x, y] = [0, 0];
      if (to === "ride") {
        const [r, all] = [ride.getBoundingClientRect(), root.getBoundingClientRect()];
        x = r.left - all.left + r.width / 2;
        y = r.top - all.top + r.height / 2;
      } else {
        x = to[0] * root.clientWidth;
        y = to[1] * root.clientHeight;
      }
      finger.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      finger.classList.toggle("down", down);
    },
  };
}
