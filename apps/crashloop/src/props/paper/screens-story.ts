/** Screens of the later incidents: a pull request, a TV shop and an autoscaler with small print. */
import type { Drawing } from "../types";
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
  sizeFor,
  TEXT,
  title,
  W,
} from "./screen-kit";

export function review(text: string): Drawing {
  const [head = "", ...rows] = text.split("\n");
  const comment = rows.pop()!;
  return monitor((c) => {
    title(c, "pull requests · hyperloaf/toast", "1 open");
    glow(c, head, 20, 68, 28, { bold: true, within: 480 });
    rows.forEach((row, i) => {
      const [words = "", after] = row.split("✅");
      const y = 102 + i * 30;
      const o = { family: "monospace" } as const;
      glow(c, words, 20, y, 18, o);
      if (after === undefined) return;
      const x = 20 + words.length * 10.9;
      card(c, x, y - 17, 22, 22, "#1f7a4d");
      glow(c, "✓", x + 11, y, 18, { align: "center", bold: true });
      glow(c, after, x + 30, y, 18, { ...o, colour: DIM });
    });
    card(c, 14, 154, 492, 76);
    // Two lines: the comment repeats itself anyway.
    const cut = comment.indexOf(", ") + 1;
    const half = [comment.slice(0, cut), comment.slice(cut).trim()];
    const size = sizeFor(c, half, 464, 21);
    half.forEach((l, i) => glow(c, l, 28, 186 + i * 30, size, { within: 464 }));
    card(c, 342, 244, 164, 34, "#238636");
    glow(c, "Merge", 424, 267, 19, { align: "center", bold: true });
    glow(c, "All checks skipped", 20, 266, 17, { colour: AMBER });
  });
}

export function tvShop(text: string): Drawing {
  const [live = "", who = "", claim = "", call = ""] = text.split("\n");
  return monitor(
    (c, _r, time) => {
      c.fillStyle = "#3b2a8a";
      for (let i = 0; i < 24; i += 2) {
        c.beginPath();
        c.moveTo(W / 2, 110);
        for (const k of [i, i + 1]) {
          const a = (k * Math.PI) / 12 + time * 0.1;
          c.lineTo(W / 2 + Math.cos(a) * 600, 110 + Math.sin(a) * 600);
        }
        c.fill();
      }
      card(c, 16, 14, 74, 30, RED);
      glow(c, live, 53, 36, 20, { align: "center", bold: true });
      const big = sizeFor(c, [claim], 480, 52, { bold: true });
      glow(c, claim, W / 2, 112 + big * 0.35, big, { align: "center", bold: true });
      bar(c, 0, 172, W, 40, "#101425");
      glow(c, who, 20, 199, 22, { bold: true, colour: AMBER, within: 480 });
      bar(c, 0, 212, W, H - 212, Math.floor(time * 2) % 2 ? RED : "#c02a2a");
      const size = sizeFor(c, [call], 490, 40, { bold: true });
      glow(c, call, W / 2, 265, size, { align: "center", bold: true });
    },
    0.5,
    "#271a66",
  );
}

export function autoscaler(text: string): Drawing {
  const [head = "", ...notes] = text.split("\n");
  const [label = "", value = ""] = head.split(": ");
  return monitor((c) => {
    title(c, "HorizontalPodAutoscaler", "marketing view");
    glow(c, `${label}:`, W / 2, 68, 28, { align: "center", bold: true, colour: BLUE });
    glow(c, value, W / 2, 160, 100, {
      align: "center",
      bold: true,
      colour: GREEN,
      within: 480,
    });
    // The small print is small, and has all the facts.
    notes.forEach((row, i) =>
      glow(c, row, 20, 224 + i * 25, 17, {
        family: "monospace",
        colour: row.includes("unknown") ? RED : TEXT,
      }),
    );
  });
}
