/** Windows, tabs and code as they look on a desk, in the millimetres of screen-kit. */
import type { Ctx } from "../types";
import { bar, BLUE, DIM, GREEN, TEXT, W } from "./screen-kit";
import { print, widthOf } from "./stock";

/** A light window: grey bar, three dots, a title. */
export function appWindow(c: Ctx, name: string, ground = "#dfe2e6") {
  bar(c, 0, 0, W, 292, ground);
  bar(c, 0, 0, W, 28, "#b9bec6");
  ["#d9574d", "#e0a93a", "#4ca65b"].forEach((colour, i) => {
    c.fillStyle = colour;
    c.beginPath();
    c.arc(16 + i * 18, 14, 6, 0, Math.PI * 2);
    c.fill();
  });
  print(c, name, W / 2, 19, 13.5, { align: "center", bold: true, within: 380 });
}

/** The tab bar of a dark editor. */
export function chrome(c: Ctx, tabs: readonly string[], open: number) {
  bar(c, 0, 0, W, 30, "#182433");
  let x = 0;
  tabs.forEach((name, i) => {
    const w = widthOf(c, name, 13, { family: "monospace" }) + 30;
    if (i === open) bar(c, x, 0, w, 30, "#0a1119");
    if (i === open) bar(c, x, 0, w, 3, BLUE);
    print(c, name, x + 15, 20, 13, { family: "monospace", colour: i === open ? TEXT : DIM });
    x += w + 2;
  });
}

const KEYWORDS = /^(export|function|const|return|try|catch|await|as|spec|template|metadata)$/;

/** Numbered lines with just enough colour to read as code. */
export function code(
  c: Ctx,
  x: number,
  y: number,
  step: number,
  size: number,
  first: number,
  rows: readonly string[],
) {
  const mono = { family: "monospace" } as const;
  rows.forEach((row, i) => {
    const base = y + i * step;
    print(c, String(first + i), x + 18, base, size * 0.8, {
      ...mono,
      align: "right",
      colour: DIM,
    });
    const left = x + 32;
    const whole = { ...mono, within: W - left - 6 };
    const note = row.indexOf("//");
    const marker = /^(<<<<|====|>>>>)/.test(row);
    if (note === 0 || marker) {
      print(c, row, left, base, size, { ...whole, colour: marker ? "#ff8f7a" : "#6fbf73" });
      return;
    }
    let at = left;
    const made = note < 0 ? row : row.slice(0, note);
    for (const part of made.split(/(\w+)/)) {
      const colour = KEYWORDS.test(part) ? "#c792ea" : /^\d+$/.test(part) ? "#ffbf3f" : TEXT;
      print(c, part, at, base, size, { ...mono, colour });
      at += widthOf(c, part, size, mono);
    }
    if (note > 0) print(c, row.slice(note), at, base, size, { ...mono, colour: GREEN });
  });
}
