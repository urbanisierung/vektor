/** What monitors show: dashboards, terminals, the CI wall. */
import type { Drawing, Random } from "../types";

/** 520 x 292 mm, a stand-in. */
export function screen(text: string, _picture: string | undefined, _random: Random): Drawing {
  return {
    width: 520,
    height: 292,
    density: 1.8,
    paint(c) {
      c.fillStyle = "#081018";
      c.fillRect(0, 0, 520, 292);
      c.fillStyle = "#7fe0a0";
      c.font = "22px monospace";
      text.split("\n").forEach((line, i) => c.fillText(line, 24, 50 + i * 34, 470));
    },
  };
}
export const SCREEN_SAMPLES: Readonly<Record<string, Drawing>> = {};
