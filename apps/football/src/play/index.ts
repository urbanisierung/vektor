/** Controls, display and menus. */
import { type Controls, createKeysCard } from "@vektor/shell";
import type { Part, Stage } from "../part";
import { createInput } from "./controls";
import { createHud } from "./hud";
import { createMenu } from "./menu";
import { createSchool } from "./school";
import { keyGroups, lessonAddress } from "./school/lessons";
import { loadSettings } from "./settings";
import "./play.css";

export function createPlay(stage: Stage): Part & {
  controls(out: Controls): void;
} {
  const settings = loadSettings();
  if (!stage.still) {
    const { session } = stage;
    let before = false;
    // First of all that listen for keys: its Esc is not a pause.
    createKeysCard(document.body, {
      groups: () => keyGroups(settings),
      changed(open) {
        if (open) before = session.paused;
        session.paused = open || before;
      },
      ...(!stage.params.has("lesson") && {
        learn: () => location.assign(lessonAddress(location.search)),
      }),
    });
  }
  const input = createInput(stage, settings);
  const hud = createHud(stage, settings, input);
  const school = createSchool(stage, settings, input);
  const menu = createMenu(stage, settings, input, school);
  return {
    controls: (out) => input.controls(out),
    update(dt, time, cues) {
      input.update(dt, time, cues);
      hud.update(dt, time, cues);
      school?.update(dt, time, cues);
      menu.update(dt, time, cues);
    },
  };
}
