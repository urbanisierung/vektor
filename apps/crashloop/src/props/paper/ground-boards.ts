/** The whiteboards of the ground floor that no incident needs. */
import type { Drawing } from "../types";
import { write } from "./hand";
import { INKS } from "./stock";
import { heading, surface } from "./whiteboard";

const PILL = ["#f4d968", "#f2a9b8", "#a9d8ea", "#bfe3a3", "#f7b977"];

/** Everything is to do, one thing is done. */
const kanban: Drawing = {
  width: 2400,
  height: 1200,
  density: 0.7,
  paint(c, random) {
    c.save();
    surface(c, 2400, 1200, random);
    heading(c, "SPRINT 47  (goal: finish sprint 46)", 2400, random);
    const say = (text: string, x: number, y: number, size: number, color: string) =>
      write(c, text, { hand: "marker", random, x, y, size, color });
    c.fillStyle = "#3a3b40";
    for (const x of [1330, 1760, 2110]) c.fillRect(x, 220, 7, 930);
    for (const [text, x] of [
      ["TO DO", 90],
      ["DOING", 1370],
      ["STUCK", 1800],
      ["DONE", 2140],
    ] as const)
      say(text, x, 222, 56, INKS[1]);
    const pin = (text: string, x: number, y: number, colour: string) => {
      c.save();
      c.translate(x + 80, y + 75);
      c.rotate((random() - 0.5) * 0.16);
      c.fillStyle = "rgba(0,0,0,0.16)";
      c.fillRect(-72, -66, 160, 150);
      c.fillStyle = colour;
      c.fillRect(-80, -75, 160, 150);
      write(c, text, {
        hand: "marker",
        random,
        x: 0,
        y: -56,
        size: 25,
        width: 146,
        align: "center",
        color: INKS[0],
      });
      c.restore();
    };
    const todo = [
      "fix login",
      "un-fix login",
      "tests",
      "tests for tests",
      "dark mode",
      "darker mode",
      "find Kevin",
      "docs",
      "DNS",
      "rename v2 to final",
      "reply to Gertrud",
      "delete staging?",
      "ask who owns this",
      "butter API",
      "remove TODOs",
      "add TODOs",
      "hire a tester",
      "test the tester",
      "Q3",
      "Q3 (again)",
      "logo 2 px left",
      "logo back",
      "refactor the board",
      "breathe",
    ];
    todo.forEach((text, i) =>
      pin(
        text,
        70 + (i % 8) * 154 + random() * 14,
        320 + Math.floor(i / 8) * 262 + (i % 3) * 34,
        PILL[(i * 7) % 5]!,
      ),
    );
    pin("moving post-its", 1450, 420, PILL[0]!);
    pin("standup (day 3)", 1500, 700, PILL[2]!);
    pin("waiting for Bob", 1840, 380, PILL[1]!);
    pin("waiting for Bob to wait", 1860, 610, PILL[1]!);
    pin("the moon", 1830, 860, PILL[4]!);
    pin("buy post-its", 2160, 440, PILL[3]!);
    say("wow!", 2150, 640, 62, INKS[3]);
    c.restore();
  },
};

/** Who lives in which rack, and what is known about them. */
const racks: Drawing = {
  width: 2400,
  height: 1200,
  density: 0.7,
  paint(c, random) {
    c.save();
    surface(c, 2400, 1200, random);
    heading(c, "CAPACITY PLAN (do not show to finance)", 2400, random);
    const say = (text: string, x: number, y: number, size: number, color: string, width?: number) =>
      write(c, text, { hand: "marker", random, x, y, size, color, ...(width && { width }) });
    const nodes = [
      ["control-1", 0.98, "thinks", INKS[2]],
      ["node-1", 0.8, "the good one", INKS[3]],
      ["node-2", 0.7, "fine. ask again", INKS[3]],
      ["node-3", 0.35, "towel", INKS[1]],
      ["node-4", 0.62, "hums in B flat", INKS[3]],
      ["node-5", 0.12, "coffee", INKS[2]],
    ] as const;
    nodes.forEach(([name, full, words, colour], i) => {
      const x = 120 + i * 375;
      c.lineWidth = 11;
      c.strokeStyle = INKS[0];
      c.strokeRect(x, 330, 260, 560);
      c.fillStyle = colour;
      c.globalAlpha = 0.55;
      for (let y = 880; y > 880 - 540 * full; y -= 26)
        c.fillRect(x + 14 + random() * 8, y - 14, 222 + random() * 12, 11);
      c.globalAlpha = 1;
      say(name, x + 4, 256, 50, INKS[0]);
      say(words, x, 920, 52, colour, 320);
    });
    say("free:  0.4 CPU + 1 chair     reserved: all of it", 120, 1080, 60, INKS[1]);
    c.restore();
  },
};

export const GROUND_BOARDS: Readonly<Record<string, Drawing>> = { kanban, racks };
