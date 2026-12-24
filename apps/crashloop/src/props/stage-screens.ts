/**
 * What the control room's own monitors show. Its author built a wall of twelve and two on every desk
 * (`building/places/noc.ts`): our pictures lie on their glass.
 */
import { type Furnishing, press } from "./rules";

/** Metres: the width of our pictures at scale 1, and of the monitors. */
const PICTURE = 0.52;
const [ON_WALL, ON_DESK] = [1.72, 0.46];
/** The wall: where its glass is looked for, the rows from below, the columns from left to right. */
const BEFORE = -29.2;
const ROWS = [0.58, 1.57, 2.56] as const;
const COLUMNS = [10.8, 9, 7.2, 5.4] as const;
const WEST = 90;

/** On a monitor of the wall. */
export const onWall = (column: 0 | 1 | 2 | 3, row: 0 | 1 | 2) =>
  press([BEFORE, ROWS[row], COLUMNS[column]], WEST, {
    as: "pane",
    scale: ON_WALL / PICTURE,
    turn: 0,
    give: 0,
  });
/** One before the four in the middle: the biggest screen of the house. */
export const BIGGEST = press([BEFORE, 2.065, 8.1], WEST, {
  scale: 6.46,
  turn: 0,
  give: 0,
  uneven: 0.12,
});

const pane = (screen: string, rule: Furnishing["rule"]): Furnishing => ({
  name: `screen-${screen}`,
  model: "pane",
  screen,
  rule,
});

/** Four small ones on one monitor of the wall. */
const four = (
  column: 0 | 3,
  row: 0 | 2,
  screens: readonly [string, string, string, string],
): Furnishing[] =>
  screens.map((screen, i) =>
    pane(
      screen,
      press(
        [BEFORE, ROWS[row] + (i < 2 ? 1 : -1) * 0.2425, COLUMNS[column] + (i % 2 ? -1 : 1) * 0.431],
        WEST,
        { scale: 0.852 / PICTURE, turn: 0, give: 0 },
      ),
    ),
  );

/** Rows of desks around the wall: middle, radius, floor above the room's, and their angles. */
const [CX, CZ] = [-29.5, 8.1];
const FRONT = { radius: 4.3, up: 0, angles: [-0.52, -0.26, 0, 0.26, 0.52] };
const BACK = { radius: 6.7, up: 0.18, angles: [-0.51, -0.34, -0.17, 0, 0.17, 0.34, 0.51] };

/** A point of a desk: to the right of who sits there, above its floor, towards the chair. */
export function atDesk(
  row: "front" | "back",
  desk: number,
  u: number,
  up: number,
  out: number,
): { x: number; y: number; z: number; turn: number } {
  const { radius, angles, up: floor } = row === "front" ? FRONT : BACK;
  const angle = angles[desk]!;
  const yaw = Math.PI / 2 - angle;
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  return {
    x: CX + radius * Math.cos(angle) + c * u + s * out,
    y: floor + up,
    z: CZ + radius * Math.sin(angle) - s * u + c * out,
    turn: (yaw * 180) / Math.PI,
  };
}

/** On the left or the right monitor of a desk. */
function onDesk(screen: string, row: "front" | "back", desk: number, side: -1 | 1): Furnishing {
  const aside = -side * 0.16;
  const { x, y, z, turn } = atDesk(row, desk, side * 0.25, 0.98, -0.24);
  const yaw = turn + (aside * 180) / Math.PI;
  const [s, c] = [Math.sin((yaw * Math.PI) / 180), Math.cos((yaw * Math.PI) / 180)];
  return {
    name: `${row}-${desk}-${side < 0 ? "left" : "right"}`,
    model: "pane",
    screen,
    rule: press([x + s * 0.2, y, z + c * 0.2], yaw, {
      scale: ON_DESK / PICTURE,
      turn: 0,
      give: 0,
    }),
  };
}

/** From left to right, the left and the right monitor of every desk. One of the back row has given up. */
const ON_DESKS = [
  [
    "front",
    [
      ["yaml", "logTail"],
      ["sprintBurndown", "merge"],
      ["inbox", "manPage"],
      ["browser", "podGrid"],
      ["editor", "noData"],
    ],
  ],
  [
    "back",
    [
      ["chat", ""],
      ["tickets", "alertList"],
      ["kernelpanic", "queueDepth"],
      ["calendar", "shellHistory"],
      ["spreadsheet", "uptime"],
      ["updater", "ciWall"],
      ["screensaver", "videocall"],
    ],
  ],
] as const;

export const SCREENS: readonly Furnishing[] = [
  ...four(0, 2, ["errorBudget", "queueDepth", "uptime", "burnRate"]),
  pane("latencyHeatmap", onWall(0, 1)),
  pane("worldMap", onWall(3, 2)),
  pane("alertList", onWall(2, 0)),
  ...four(3, 0, ["podGrid", "ciWall", "costChart", "weather"]),
  ...ON_DESKS.flatMap(([row, screens]) =>
    screens.flatMap((pair, desk) =>
      pair.flatMap((screen, i) => (screen ? [onDesk(screen, row, desk, i === 0 ? -1 : 1)] : [])),
    ),
  ),
];
