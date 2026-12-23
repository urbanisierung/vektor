/** The start and pause menu. The landing page waits for `.menu .play`. */
import { el } from "./dom";

export interface Menu {
  readonly open: boolean;
  show(): void;
  hide(): void;
}

export function createMenu(root: HTMLElement, onPlay: () => void): Menu {
  const play = el("button", "play", "Start your shift");
  const box = el(
    "div",
    "menu",
    el("h1", "", "CrashLoopBackOff"),
    el("p", "", "The building is the cluster. The cluster is on fire. This is fine."),
    play,
    el("p", "keys", "WASD walk · Shift run · C crouch · Space jump · E use · Esc pause"),
  );
  root.append(box);
  play.addEventListener("click", onPlay);
  return {
    get open() {
      return !box.hidden;
    },
    show() {
      play.textContent = "Back to work";
      box.hidden = false;
      play.focus();
    },
    hide() {
      box.hidden = true;
    },
  };
}
