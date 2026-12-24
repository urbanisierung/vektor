/** The television wipe before and after a replay: slabs in the clubs' colours that cross the picture. */
import { crestOf } from "../clubs/crests";
import { toSvg } from "../clubs/drawing";
import type { Club } from "../clubs/list";
import "./show.css";

export const WIPE_SECONDS = 0.7;
/** The cut happens here; the picture is covered from 0.4 to 0.6. */
const COVERED = 0.5;

/** The wipe's clock, without the page. */
export interface Sweep {
  readonly at: number;
  readonly running: boolean;
  readonly visible: boolean;
  play(cut: () => void): void;
  update(dt: number): void;
  show(at: number): void;
}

export function createSweep(): Sweep {
  let at = 0;
  let running = false;
  let held = false;
  let waiting: (() => void) | null = null;
  return {
    get at() {
      return at;
    },
    get running() {
      return running;
    },
    get visible() {
      return running || held;
    },
    play(cut) {
      waiting = cut;
      if (running) return;
      running = true;
      held = false;
      at = 0;
    },
    update(dt) {
      if (!running) return;
      let next = at + dt / WIPE_SECONDS;
      const cut = waiting;
      if (cut && next >= COVERED) {
        // A long frame must not jump over the cover; a cut that came late goes through at once.
        if (at < COVERED) next = COVERED;
        at = Math.min(1, next);
        waiting = null;
        cut();
        return;
      }
      at = Math.min(1, next);
      if (at >= 1) running = false;
    },
    show(to) {
      running = false;
      waiting = null;
      at = Math.max(0, Math.min(1, to));
      held = at > 0 && at < 1;
    },
  };
}

/** The club's crest as SVG. */
export const crest = (club: Club): string => toSvg(crestOf(club));

const channel = (hex: string, i: number): number => Number.parseInt(hex.slice(i, i + 2), 16);
const alike = (a: string, b: string): boolean =>
  Math.hypot(
    channel(a, 1) - channel(b, 1),
    channel(a, 3) - channel(b, 3),
    channel(a, 5) - channel(b, 5),
  ) < 90;

export interface Wipe {
  /** Sweeps over the picture; `cut` is called once while it covers everything (never synchronously). A second call while one runs only replaces `cut`. */
  play(cut: () => void): void;
  /** Per frame, seconds. */
  update(dt: number): void;
  readonly running: boolean;
  /** 0..1, 0.5 fully covered; stills set it */
  show(at: number): void;
}

export function createWipe(home: Club, away: Club, calm: () => boolean): Wipe {
  const sweep = createSweep();
  const guest = alike(home.home.shirt, away.home.shirt) ? away.away : away.home;
  const root = document.createElement("div");
  root.className = "wipe";
  root.ariaHidden = "true";
  root.style.display = "none";
  root.style.setProperty("--home", home.home.shirt);
  root.style.setProperty("--home2", home.home.second);
  root.style.setProperty("--away", guest.shirt);
  root.style.setProperty("--away2", guest.second);
  root.innerHTML =
    `<div class="wipe-fade"></div>` +
    `<div class="wipe-slab wipe-first"></div><div class="wipe-slab wipe-next"></div>` +
    `<div class="wipe-slab wipe-last"></div>` +
    `<div class="wipe-slab wipe-face"><i></i><i></i></div>` +
    `<div class="wipe-crests"><b>${crest(home)}</b><b>${crest(away)}</b></div>`;
  document.body.append(root);
  let drawn = -1;
  const draw = (): void => {
    const at = sweep.visible ? sweep.at : -1;
    if (at === drawn) return;
    if (drawn < 0) {
      root.classList.toggle("wipe-calm", calm());
      root.style.display = "";
    }
    drawn = at;
    if (at < 0) root.style.display = "none";
    else root.style.setProperty("--p", at.toFixed(4));
  };
  return {
    play(cut) {
      sweep.play(cut);
      draw();
    },
    update(dt) {
      sweep.update(dt);
      draw();
    },
    get running() {
      return sweep.running;
    },
    show(at) {
      sweep.show(at);
      draw();
    },
  };
}
