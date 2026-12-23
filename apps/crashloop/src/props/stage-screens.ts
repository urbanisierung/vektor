/** The wall of screens in the NOC, with gaps for those that belong to an incident. */
import { type Furnishing, wall } from "./rules";

/** Metres: between the middles of two screens, and of the lowest row above the floor. */
const [ACROSS, UP, LOWEST] = [0.74, 0.43, 1.27];
/** z of the middle of the wall: straight before who stands at the spot "screens". */
const MIDDLE = 8;
export const SCREEN_SCALE = 1.3;

/** Rows from below, from left to right. A dot is the big screen, a dash one of the packs'. */
const WALL: readonly (readonly string[])[] = [
  ["-", "latencyHeatmap", "-", "podGrid", "logTail", "errorBudget"],
  ["ciWall", "burnRate", ".", ".", "alertList", "queueDepth"],
  ["costChart", "worldMap", ".", ".", "uptime", "noData"],
  ["shellHistory", "kernelpanic", "weather", "-", "sprintBurndown", "screensaver"],
];

export const SCREENS: readonly Furnishing[] = WALL.flatMap((row, y) =>
  row.flatMap((screen, x) =>
    screen.length < 2
      ? []
      : [
          {
            name: `screen-${screen}`,
            model: "television",
            screen,
            rule: wall("west", MIDDLE + (2.5 - x) * ACROSS, LOWEST + y * UP, {
              scale: SCREEN_SCALE,
              turn: 0,
              give: 0,
            }),
          },
        ],
  ),
);
