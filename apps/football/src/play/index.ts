/** Controls, display and menus. Now keys, one gamepad and the score; workstream `play` owns this folder. */
import { Button, Match, Now, Phase } from "@vektor/football-wasm";
import type { Controls } from "@vektor/shell";
import type { Part, Stage } from "../part";
import "./play.css";

const KEYS: Readonly<Record<string, number>> = {
  KeyS: Button.pass,
  KeyW: Button.through,
  KeyA: Button.loft,
  KeyD: Button.shoot,
  ShiftLeft: Button.sprint,
  Space: Button.switch,
  KeyQ: Button.finesse,
  KeyE: Button.trick,
  KeyC: Button.keeper,
};
/** Buttons of a standard gamepad, in their order. */
const PAD: readonly number[] = [
  Button.pass,
  Button.shoot,
  Button.loft,
  Button.through,
  Button.switch,
  Button.finesse,
  Button.trick,
  Button.sprint,
];

export function createPlay({ seen, session, fixture }: Stage): Part & {
  controls(out: Controls): void;
} {
  const held = new Set<string>();
  addEventListener("keydown", (e) => {
    if (e.code in KEYS || e.code.startsWith("Arrow")) e.preventDefault();
    held.add(e.code);
    if (e.code === "Escape") session.paused = !session.paused;
  });
  addEventListener("keyup", (e) => held.delete(e.code));
  addEventListener("blur", () => held.clear());
  const board = document.createElement("div");
  board.className = "score";
  document.getElementById("hud")!.append(board);
  const names = Object.entries(Phase);
  let shown = "";
  session.paused = false;
  const axis = (minus: string, plus: string): number =>
    Number(held.has(plus)) - Number(held.has(minus));
  return {
    controls(out) {
      out.x = axis("ArrowLeft", "ArrowRight");
      out.y = axis("ArrowDown", "ArrowUp");
      out.buttons = 0;
      for (const code of held) out.buttons |= KEYS[code] ?? 0;
      const pad = navigator.getGamepads()[0];
      if (!pad) return;
      const [x = 0, y = 0] = pad.axes;
      if (Math.hypot(x, y) > 0.2) {
        out.x = x;
        out.y = -y;
      }
      PAD.forEach((bit, i) => {
        if (pad.buttons[i]?.pressed) out.buttons |= bit;
      });
    },
    update() {
      const { words, floats } = seen;
      const seconds = Math.floor(floats[Match.clock]!);
      const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
      const phase = words[Now.phase]!;
      const said = phase === Phase.play ? "" : ` ${names[phase]![0]}`;
      const text = `${fixture.home.code} ${words[Now.score]} : ${words[Now.score + 1]} ${fixture.away.code}  ${time}${said}`;
      if (text !== shown) board.textContent = shown = text;
    },
  };
}
