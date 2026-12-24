/** Controls, display and menus. */
import type { Controls } from "@vektor/shell";
import type { Part, Stage } from "../part";
import { createInput } from "./controls";
import { createHud } from "./hud";
import { createMenu } from "./menu";
import { loadSettings } from "./settings";
import "./play.css";

export function createPlay(stage: Stage): Part & {
  controls(out: Controls): void;
} {
  const settings = loadSettings();
  const input = createInput(stage, settings);
  const hud = createHud(stage, settings, input);
  const menu = createMenu(stage, settings, input);
  return {
    controls: (out) => input.controls(out),
    update(dt, time, cues) {
      input.update(dt, time, cues);
      hud.update(dt, time, cues);
      menu.update(dt, time, cues);
    },
  };
}
