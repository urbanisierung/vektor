/** What is open on the desks: somebody's work, left as it was when the pager went off. */
import type { Drawing } from "../types";
import { chrome, code, appWindow } from "./workscreen-kit";
import {
  AMBER,
  bar,
  BLUE,
  card,
  DIM,
  glow,
  GREEN,
  H,
  monitor,
  RED,
  type Show,
  TEXT,
  W,
} from "./screen-kit";
import { print, widthOf } from "./stock";
import { AWAY_SCREENS } from "./workscreens-away";

const mono = { family: "monospace" } as const;
const bold = { bold: true } as const;

const editor: Show = (c) => {
  chrome(c, ["toaster.ts", "kevin_do_not_touch.ts"], 0);
  const files = ["src", "  butter.ts", "  crumbs.ts", "  toaster.ts", "  temp.ts", "  temp2.ts"];
  bar(c, 0, 30, 112, H - 30, "#111a25");
  files.forEach((f, i) => print(c, f, 8, 52 + i * 19, 12, { ...mono, colour: DIM }));
  code(c, 120, 48, 17.5, 13.2, 41, [
    "// I don't know why this works.",
    "// I wrote it at 3 am and told",
    "// the reviewer it was a refactor.",
    "// Bruno, if you read this: sorry.",
    "export function toast(bread: Bread) {",
    "  sleep(412); // do NOT remove",
    "  try {",
    "    return heat(bread as any);",
    "  } catch {",
    "    return bread; // close enough",
    "  }",
    "}",
  ]);
  bar(c, 0, H - 22, W, 22, "#1f5c99");
  print(c, "main*   0 errors, 0 tests, 0 regrets", 10, H - 7, 12.5, { colour: "#eef4fa" });
};

const merge: Show = (c) => {
  chrome(c, ["config.ts  ! merge conflict"], 0);
  const sides = [
    { y: 62, h: 62, colour: "#12382a" },
    { y: 144, h: 62, colour: "#16304d" },
  ];
  for (const s of sides) bar(c, 0, s.y, W, s.h, s.colour);
  code(c, 12, 52, 20.3, 15, 1, [
    "export const config = {",
    "<<<<<<< HEAD (yours)",
    "  timeout: 30,",
    "  retries: 3,",
    "=======",
    "  timeout: 30000,  // trust me",
    "  retries: Infinity,",
    ">>>>>>> kevin/final-final-v2",
    "};",
  ]);
  ["Accept yours", "Accept theirs", "Accept fate"].forEach((t, i) => {
    card(c, 20 + i * 166, 248, 150, 32, i === 2 ? "#8a2f2f" : "#2b4156");
    glow(c, t, 95 + i * 166, 270, 16, { align: "center", ...bold });
  });
};

const tickets: Show = (c) => {
  appWindow(c, "Hyperloaf board  -  sprint 41", "#e3e6ea");
  const columns: [string, string][] = [
    ["TO DO", "0"],
    ["IN PROGRESS", "37"],
    ["REVIEW", "0"],
    ["DONE", "0"],
  ];
  const widths = [78, 278, 68, 68];
  let x = 8;
  columns.forEach(([name, count], i) => {
    const w = widths[i]!;
    bar(c, x, 36, w, H - 42, i === 1 ? "#f0d9a0" : "#d0d5db");
    print(c, `${name}  ${count}`, x + 6, 54, 12.5, { ...bold, within: w - 12 });
    x += w + 6;
  });
  const cards = [
    "Fix login",
    "Fix the fix",
    "Spike: spikes",
    "Rename toast",
    "TODO",
    "Ask Kevin",
    "Upgrade (2019)",
    "Make it pop",
    "Urgent!!",
    "Also urgent",
    "Butter API",
    "Why is it slow",
    "Delete this",
  ];
  cards.forEach((t, i) => {
    const [cx, cy] = [98 + (i % 3) * 90, 62 + Math.floor(i / 3) * 44];
    bar(c, cx + 2, cy + 2, 84, 38, "rgba(0,0,0,0.18)");
    bar(c, cx, cy, 84, 38, "#fbfbf8");
    bar(c, cx, cy, 4, 38, [RED, AMBER, BLUE][i % 3]!);
    print(c, t, cx + 9, cy + 17, 12, { within: 72 });
    print(c, `TOA-${301 + i * 7}`, cx + 9, cy + 32, 9, { colour: "#70757d" });
  });
  print(c, "and 24 more", 237, 259, 12, { align: "center", ...bold });
  print(c, "(empty)", 47, 90, 12, { align: "center", colour: "#70757d" });
};

const yaml: Show = (c) => {
  chrome(c, ["deployment.yaml"], 0);
  bar(c, 0, 138, W, 27, "#4a1d24");
  code(c, 14, 56, 25.5, 18, 1, [
    "spec:",
    "  template:",
    "    metadata:",
    "      name: toaster",
    "       labels:",
    "        app: toaster",
    "  replicas: 3",
  ]);
  const at = 46 + widthOf(c, "      ", 18, mono);
  c.strokeStyle = RED;
  c.lineWidth = 2;
  c.beginPath();
  for (let x = 0; x <= 70; x += 5) c.lineTo(at + x, x % 10 ? 164 : 160);
  c.stroke();
  glow(c, "<- one space", 220, 157, 16, { colour: AMBER, ...bold });
  bar(c, 0, H - 56, W, 56, "#121d29");
  glow(c, "error: line 5: mapping values are not allowed", 14, H - 32, 15, {
    ...mono,
    colour: RED,
    within: 492,
  });
  glow(c, "attempt 14. the file is fine. it is me.", 14, H - 11, 14, { ...mono, colour: DIM });
};

const manPage: Show = (c) => {
  bar(c, 0, 0, W, H, "#05080b");
  const rows: [string, string][] = [
    ["EXIT(1)          Survival Manual          EXIT(1)", DIM],
    ["NAME", TEXT],
    ["    exit - how to leave an editor", GREEN],
    ["SYNOPSIS", TEXT],
    ["    ESC :q   ESC :q!   ^X   ^C ^C ^C   help   HELP", GREEN],
    ["DESCRIPTION", TEXT],
    ["    Nobody has done this. Open a new terminal", GREEN],
    ["    and pretend the old one is not there.", GREEN],
    ["    Some users have been inside since 2019.", GREEN],
    ["SEE ALSO", TEXT],
    ["    power_button(8), new_laptop(5), crying(7)", GREEN],
  ];
  rows.forEach(([t, colour], i) =>
    glow(c, t, 14, 26 + i * 21, 15, { ...mono, colour, within: 492, bold: colour === TEXT }),
  );
  bar(c, 14, 260, 250, 22, TEXT);
  print(c, "Manual page exit(1) line 1", 20, 276, 13, { ...mono, colour: "#05080b", within: 238 });
  glow(c, ":q :q :qqq", 290, 276, 14, { ...mono, colour: AMBER });
};

const still = (show: Show) => monitor(show);
export const DESK_SCREENS: Readonly<Record<string, Drawing>> = {
  editor: still(editor),
  merge: still(merge),
  tickets: monitor(tickets, undefined, "#c9ced4"),
  yaml: still(yaml),
  manPage: still(manPage),
  ...AWAY_SCREENS,
};
