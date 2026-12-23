/** The desk screens that are not about code: mail, calls, updates and other waiting. */
import { seeded } from "../random";
import type { Drawing } from "../types";
import {
  AMBER,
  bar,
  BLUE,
  card,
  DIM,
  glow,
  H,
  monitor,
  RED,
  type Show,
  TEXT,
  W,
} from "./screen-kit";
import { print, widthOf } from "./stock";
import { appWindow } from "./workscreen-kit";

const bold = { bold: true } as const;
const centre = { align: "center" } as const;

const spreadsheet: Show = (c) => {
  appWindow(c, "bread_final_v7(2)_REAL.ods", "#eef0ec");
  bar(c, 8, 34, 504, 22, "#fff");
  print(c, "D7    =SUM(everything) * vibes", 16, 50, 14, { family: "monospace" });
  const x = [8, 40, 190, 300, 396, 512];
  bar(c, 8, 60, 504, 20, "#cdd2cc");
  ["A", "B", "C", "D"].forEach((n, i) =>
    print(c, n, (x[i + 1]! + x[i + 2]!) / 2, 75, 12, { ...centre, ...bold }),
  );
  const rows = [
    ["Bread", "Slices", "Toasted", "Total"],
    ["Rye", "412", "411", "#REF!"],
    ["Wheat", "1 200", "yes", "#VALUE!"],
    ["Sourdough", "alive", "no", "??"],
    ["Kevin's", "-3", "maybe", "#REF!"],
    ["misc", "see tab 9", "", "7"],
    ["TOTAL", "", "", "a lot"],
  ];
  rows.forEach((row, i) => {
    const y = 80 + i * 25;
    bar(c, 8, y, 32, 25, "#cdd2cc");
    print(c, String(i + 1), 24, y + 17, 12, centre);
    row.forEach((v, k) => {
      const wrong = v.startsWith("#");
      bar(c, x[k + 1]!, y, x[k + 2]! - x[k + 1]! - 1, 24, wrong ? "#f6d2cc" : "#fdfdfb");
      print(c, v, x[k + 1]! + 8, y + 17, 15, {
        colour: wrong ? "#a81d12" : "#1c1d20",
        bold: i === 0 || i === 6,
        within: x[k + 2]! - x[k + 1]! - 14,
      });
    });
  });
  c.strokeStyle = "#1a7a3c";
  c.lineWidth = 2.5;
  c.strokeRect(396, 230, 115, 24);
  ["final", "final_new", "USE THIS ONE", "old USE THIS"].forEach((t, i) => {
    bar(c, 8 + i * 126, 262, 122, 24, i === 2 ? "#fdfdfb" : "#c3c8c2");
    print(c, t, 69 + i * 126, 279, 13, { ...centre, bold: i === 2, within: 112 });
  });
};

const inbox: Show = (c) => {
  appWindow(c, "Mail", "#eceef1");
  bar(c, 0, 28, 112, H - 28, "#d3d7dd");
  print(c, "Inbox", 12, 54, 16, bold);
  print(c, "4,312", 100, 54, 14, { align: "right", colour: "#b3231b", ...bold });
  ["Drafts  88", "Sent", "Spam (nicer)", "Later", "Never"].forEach((t, i) =>
    print(c, t, 12, 82 + i * 26, 13, { within: 92 }),
  );
  const mails = [
    ["Kevin", "Meeting accepted (from 2021)"],
    ["HR", "Mandatory fun, Friday, bring joy"],
    ["ALERT", "Alert: too many alerts"],
    ["ALERT", "Alert: the alert alerter is down"],
    ["Marvin", "RE: RE: FWD: RE: the toaster"],
    ["IT", "Your password expired 400 days ago"],
    ["Bob", "who keeps replying to all??"],
    ["all@", "RE: who keeps replying to all??"],
  ];
  mails.forEach(([from, subject], i) => {
    const y = 32 + i * 32;
    bar(c, 116, y, 400, 30, "#fcfcfb");
    c.fillStyle = BLUE;
    c.beginPath();
    c.arc(126, y + 15, 4, 0, Math.PI * 2);
    c.fill();
    print(c, from!, 138, y + 20, 14, { ...bold, within: 62 });
    print(c, subject!, 208, y + 20, 14, { within: 300 });
  });
};

const browser: Show = (c) => {
  bar(c, 0, 0, W, H, "#f1f1ee");
  bar(c, 0, 0, W, 26, "#8e949d");
  const r = seeded("tabs");
  for (let i = 0; i < 118; i++) {
    const x = 6 + i * 3.9;
    bar(c, x, 6, 3.1, 20, i === 61 ? "#f1f1ee" : "#c2c6cd");
    bar(c, x + 0.5, 10, 2, 3, ["#c94a3e", "#3d77c2", "#e0a93a", "#4ca65b"][Math.floor(r() * 4)]!);
  }
  card(c, 466, 4, 48, 20, "#c0392b");
  print(c, "214", 490, 19, 14, { ...centre, ...bold, colour: "#fff" });
  bar(c, 8, 32, 504, 24, "#fff");
  print(c, "how to close tabs without losing yourself", 18, 49, 14, { colour: "#444a52" });
  print(c, "You might need these later.", 24, 98, 27, { family: "serif", ...bold });
  print(c, "(You will not. Not one of them.)", 24, 126, 17, { family: "serif", colour: "#555" });
  for (let i = 0; i < 7; i++)
    bar(c, 24, 144 + i * 17, i === 6 ? 140 : 250 + r() * 30, 7, "#c4c4bf");
  card(c, 300, 140, 206, 138, "#fff7dd");
  bar(c, 300, 140, 206, 5, AMBER);
  print(c, "This page is slow", 403, 170, 17, { ...centre, ...bold });
  print(c, "Cause: the other 213", 403, 192, 14, centre);
  print(c, "Fan noise: aircraft", 403, 210, 14, centre);
  card(c, 312, 232, 88, 32, "#2c6fb7");
  card(c, 406, 232, 88, 32, "#c4c8ce");
  print(c, "Open tab", 356, 253, 14, { ...centre, ...bold, colour: "#fff" });
  print(c, "Also tab", 450, 253, 14, { ...centre, ...bold });
};

/** Head and shoulders, seen by a bad camera. */
const person = (c: Parameters<Show>[0], x: number, y: number, skin: string, top: string) => {
  c.fillStyle = top;
  c.beginPath();
  c.ellipse(x, y + 50, 46, 30, 0, Math.PI, 0);
  c.fill();
  c.fillStyle = skin;
  c.beginPath();
  c.arc(x, y, 22, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#14171c";
  for (const s of [-8, 8]) c.fillRect(x + s - 2.5, y - 4, 5, 4);
  c.beginPath();
  c.ellipse(x, y + 10, 5, 6, 0, 0, Math.PI * 2);
  c.fill();
};

const videocall: Show = (c) => {
  bar(c, 0, 0, W, H, "#101216");
  const who = ["Ada", "Bruno", "Marvin", "Cleo", "Dario", "You"];
  const skins = ["#c98f68", "#8d5a3c", "#e0b394", "#a8714c", "#d6a07c", "#bb8462"];
  const tops = ["#38598a", "#6b3f5e", "#3c6a4e", "#8a5a2a", "#4a4f5a", "#7a3434"];
  who.forEach((name, i) => {
    const [x, y] = [6 + (i % 3) * 171, 6 + Math.floor(i / 3) * 118];
    bar(c, x, y, 166, 113, ["#27313d", "#33302b", "#2a3531"][i % 3]!);
    person(c, x + 83, y + 45, skins[i]!, tops[i]!);
    bar(c, x, y + 89, 166, 24, "rgba(0,0,0,0.65)");
    print(c, name, x + 8, y + 107, 15, { colour: TEXT });
    // A microphone, struck through.
    bar(c, x + 145, y + 93, 7, 11, RED);
    bar(c, x + 143, y + 106, 11, 2, RED);
    c.strokeStyle = "#fff";
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(x + 139, y + 92);
    c.lineTo(x + 159, y + 110);
    c.stroke();
  });
  card(c, 90, 244, 340, 40, "#b3231b");
  print(c, "YOU ARE ON MUTE (so is everyone)", 260, 270, 18, {
    ...centre,
    ...bold,
    colour: "#fff",
    within: 320,
  });
};

const updater: Show = (c) => {
  glow(c, "Installing update 1 of 1", W / 2, 62, 24, centre);
  glow(c, "3 %", W / 2, 154, 82, { ...centre, ...bold });
  bar(c, 80, 176, 360, 14, "#3b5f99");
  bar(c, 80, 176, 11, 14, "#fff");
  glow(c, "Do not turn off your computer.", W / 2, 228, 21, { ...centre, ...bold });
  glow(c, "Started: 14 months ago", W / 2, 262, 17, { ...centre, colour: "#b9ccee" });
};

const calendar: Show = (c) => {
  appWindow(c, "Calendar  -  week 51", "#f4f4f1");
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
  days.forEach((d, i) => {
    print(c, d, 84 + i * 96, 44, 13, { ...centre, ...bold });
    bar(c, 36 + i * 96, 48, 1, H, "#c9cac5");
  });
  for (let h = 0; h < 6; h++) {
    print(c, `${9 + h}:00`, 4, 62 + h * 40, 10, { colour: "#777" });
    bar(c, 36, 52 + h * 40, 480, 1, "#d8d9d4");
  }
  const blocks: [number, number, number, string, string][] = [
    [0, 0, 2, "sync about syncs", "#3d77c2"],
    [0, 2, 3, "pre-sync", "#7b55b5"],
    [1, 0, 1, "sync (sync)", "#2f8c74"],
    [1, 1, 4, "planning the planning", "#b9741f"],
    [2, 0, 3, "sync retro", "#7b55b5"],
    [2, 3, 2, "retro of the retro", "#c0493c"],
    [3, 0, 2, "quick call", "#2f8c74"],
    [3, 2, 1, "sync", "#3d77c2"],
    [3, 3, 2, "quick call (cont.)", "#2f8c74"],
    [4, 0, 3, "focus time (overbooked)", "#777d86"],
    [4, 3, 2, "sync about Monday", "#3d77c2"],
    [0, 5, 1, "lunch: declined", "#c0493c"],
  ];
  for (const [day, from, long, name, colour] of blocks) {
    const [x, y] = [39 + day * 96, 53 + from * 40];
    bar(c, x, y, 91, long * 40 - 3, colour);
    const words = name.split(" ");
    const rows: string[] = [];
    for (const word of words) {
      const longer = `${rows.at(-1) ?? ""} ${word}`.trim();
      if (rows.length && widthOf(c, longer, 12, bold) < 83) rows[rows.length - 1] = longer;
      else rows.push(word);
    }
    rows.forEach((row, k) =>
      print(c, row, x + 5, y + 15 + k * 14, 12, { ...bold, colour: "#fff", within: 83 }),
    );
  }
};

const lockScreen: Show = (c) => {
  const g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#1c2b52");
  g.addColorStop(1, "#4a2545");
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  glow(c, "03:12", 170, 112, 86, { ...centre, ...bold });
  glow(c, "Thursday, probably", 170, 142, 19, centre);
  card(c, 60, 176, 220, 36, "rgba(255,255,255,0.14)");
  glow(c, "password", 76, 200, 16, { colour: DIM });
  glow(c, "3 attempts, 2 wrong people", 170, 244, 14, { ...centre, colour: "#d9c3da" });
  c.save();
  c.translate(404, 142);
  c.rotate(0.05);
  bar(c, -86, -80, 180, 176, "rgba(0,0,0,0.3)");
  bar(c, -92, -86, 180, 176, "#f4d968");
  ["GONE TO", "REBOOT", "MYSELF."].forEach((t, i) =>
    print(c, t, -2, -46 + i * 32, 27, { ...centre, ...bold }),
  );
  print(c, "back in 5 min", -2, 54, 17, { ...centre, italic: true });
  print(c, "(written in March)", -2, 76, 14, { ...centre, italic: true });
  c.restore();
};

const chat: Show = (c) => {
  appWindow(c, "# review-please  -  41 members", "#f6f6f3");
  const said: [string, string, boolean][] = [
    ["Marvin", "PR is up: 9,412 lines, 'small fix'", true],
    ["Cleo", "looks good to me", false],
    ["Bruno", "+1", false],
    ["Dario", "+1", false],
    ["Ada", "looks good to me", false],
    ["Bob", "+1 (did not open it)", false],
    ["Ute", "+1", false],
    ["Marvin", "it deletes the database", true],
    ["Cleo", "looks good to me", false],
  ];
  said.forEach(([name, text, mine], i) => {
    const y = 33 + i * 28;
    const w = widthOf(c, text, 15) + 20;
    print(c, name, 66, y + 18, 13, { align: "right", bold: true, colour: "#555b66" });
    card(c, 74, y, w, 25, mine ? "#cfe3fb" : "#e4e4df");
    print(c, text, 84, y + 18, 15);
  });
};

export const AWAY_SCREENS: Readonly<Record<string, Drawing>> = {
  spreadsheet: monitor(spreadsheet),
  inbox: monitor(inbox),
  browser: monitor(browser),
  videocall: monitor(videocall),
  updater: monitor(updater, undefined, "#1f4a8f"),
  calendar: monitor(calendar),
  lockScreen: monitor(lockScreen),
  chat: monitor(chat),
};
