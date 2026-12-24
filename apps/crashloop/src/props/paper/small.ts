/** The small things: lids, stubs, plates, books, the calendar and label tape. */
import { between, pick, seeded } from "../random";
import type { Ctx, Drawing, Random } from "../types";
import { write } from "./hand";
import { blotch, coffeeRing, headline, paper, print, scribble, shade, toastMark } from "./stock";

const COVERS = ["#8c2f2a", "#1f4e79", "#2c6b4f", "#c9932b", "#4b3a6e", "#2b2d33", "#b85c38"];

function donut(c: Ctx, x: number, y: number, r: number, icing: string, random: Random) {
  const disc = (radius: number, colour: string, dy = 0) => {
    c.fillStyle = colour;
    c.beginPath();
    c.arc(x, y + dy, radius, 0, Math.PI * 2);
    c.fill();
  };
  disc(r, "#c98a45", r * 0.06);
  disc(r * 0.84, icing);
  disc(r * 0.3, "#c98a45");
  disc(r * 0.22, "#f3b9c9", r * 0.03);
  for (let i = 0; i < 26; i++) {
    const a = random() * Math.PI * 2;
    const d = between(random, 0.4, 0.75) * r;
    c.save();
    c.translate(x + Math.cos(a) * d, y + Math.sin(a) * d);
    c.rotate(random() * 3);
    c.fillStyle = pick(random, ["#fff", "#2f8fd0", "#ffd21f", "#2fa45a"]);
    c.fillRect(-r * 0.07, -r * 0.02, r * 0.14, r * 0.045);
    c.restore();
  }
}

export function donutLid(random: Random): Drawing {
  const note = pick(random, [
    "last one! -K.",
    "NOT for standup",
    "mine. I licked it.",
    "Friday's. Probably.",
  ]);
  return {
    width: 300,
    height: 300,
    density: 1.2,
    paint(c, r) {
      paper(c, 300, 300, "#f3b9c9", r);
      c.strokeStyle = "#7a2b4a";
      c.lineWidth = 3;
      c.strokeRect(12, 12, 276, 276);
      print(c, "DOUGH OPS", 150, 62, 40, { bold: true, align: "center", colour: "#7a2b4a" });
      print(c, "artisanal · hand-rolled · rolled back", 150, 80, 11, {
        align: "center",
        italic: true,
        colour: "#7a2b4a",
      });
      donut(c, 92, 164, 50, "#f06f9b", r);
      donut(c, 208, 164, 50, "#5a2f1d", r);
      donut(c, 150, 192, 50, "#f7efe0", r);
      print(c, "12 PIECES · 99.9% FRESH SLA", 150, 262, 13, {
        bold: true,
        align: "center",
        colour: "#7a2b4a",
      });
      blotch(c, 245, 235, 26, { colour: "150,110,40", alpha: 0.28 });
      blotch(c, 60, 245, 14, { colour: "150,110,40", alpha: 0.3 });
      write(c, note, {
        hand: "marker",
        random: r,
        x: 150,
        y: 88,
        size: 13,
        align: "center",
        width: 250,
      });
    },
  };
}

export function ticketStub(text: string, random: Random): Drawing {
  const number = String(Math.floor(between(random, 1, 999))).padStart(3, "0");
  return {
    width: 140,
    height: 62,
    paint(c, r) {
      paper(c, 140, 62, "#efd9a8", r);
      c.strokeStyle = "#8a2d1c";
      c.lineWidth = 0.7;
      c.strokeRect(3, 3, 96, 56);
      c.setLineDash([1.5, 2]);
      c.beginPath();
      c.moveTo(103, 0);
      c.lineTo(103, 62);
      c.stroke();
      c.setLineDash([]);
      print(c, "HYPERLOAF · ADMIT ONE", 51, 12, 5, {
        bold: true,
        align: "center",
        colour: "#8a2d1c",
      });
      headline(c, text, { x: 7, y: 16, width: 88, height: 32 }, 11, { bold: true });
      print(c, "no refunds · no rollbacks", 51, 55, 3.6, { align: "center", colour: "#8a2d1c" });
      print(c, "No.", 121, 22, 5, { align: "center", colour: "#8a2d1c" });
      print(c, number, 121, 40, 16, {
        bold: true,
        family: "monospace",
        align: "center",
        within: 32,
      });
    },
  };
}

export function nameplate(text: string, _random: Random): Drawing {
  const [name = "", ...role] = text.split("\n");
  return {
    width: 200,
    height: 50,
    paint(c, r) {
      c.fillStyle = "#b9bbbd";
      c.fillRect(0, 0, 200, 50);
      for (let i = 0; i < 700; i++) {
        c.fillStyle = r() < 0.5 ? "rgba(255,255,255,0.3)" : "rgba(60,64,70,0.16)";
        c.fillRect(between(r, -30, 200), r() * 50, between(r, 8, 60), 0.18);
      }
      shade(c, [0, 0, 80, 50], "255,255,255,0", "255,255,255,0.35", true);
      shade(c, [80, 0, 80, 50], "255,255,255,0.35", "255,255,255,0", true);
      c.strokeStyle = "rgba(40,42,48,0.6)";
      c.lineWidth = 0.8;
      c.strokeRect(2.5, 2.5, 195, 45);
      // Engraved: a light lip under the dark cut.
      const sub = role.join(" ");
      const cut = (t: string, y: number, size: number, bold: boolean) => {
        const at = { bold, align: "center", within: 168 } as const;
        print(c, t, 100, y + 0.5, size, { ...at, colour: "rgba(255,255,255,0.8)" });
        print(c, t, 100, y, size, { ...at, colour: "#1f2126" });
      };
      cut(name, sub ? 26 : 31.5, 18, true);
      if (sub) cut(sub, 40, 8.5, false);
      for (const x of [8, 192]) {
        c.fillStyle = "#6b6e73";
        c.beginPath();
        c.arc(x, 25, 2.4, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#e4e6e8";
        c.fillRect(x - 1.8, 24.6, 3.6, 0.8);
      }
    },
  };
}

const coverColour = (title: string, colour?: string): string =>
  colour ?? pick(seeded(title), COVERS);

export function bookSpine(title: string, random: Random, colour?: string): Drawing {
  const base = coverColour(title, colour);
  const bands = Math.floor(between(random, 0, 3));
  return {
    width: 30,
    height: 230,
    paint(c, r) {
      paper(c, 30, 230, base, r);
      // A round back catches light in the middle.
      shade(c, [0, 0, 15, 230], "0,0,0,0.4", "255,255,255,0.08", true);
      shade(c, [15, 0, 15, 230], "255,255,255,0.08", "0,0,0,0.4", true);
      c.fillStyle = "#e9d9a6";
      for (const y of bands === 1 ? [12, 17, 196] : bands === 2 ? [8, 202, 207] : [24, 190])
        c.fillRect(0, y, 30, 1.6);
      c.save();
      c.translate(15, 107);
      c.rotate(Math.PI / 2);
      print(c, title, 0, 4.6, 13, {
        bold: true,
        family: "serif",
        align: "center",
        colour: "#fbf3da",
        within: 156,
      });
      c.restore();
      toastMark(c, 8, 210, 14, "#4a2c0c");
    },
  };
}

export function bookCover(title: string, random: Random): Drawing {
  const base = coverColour(title);
  const art = Math.floor(random() * 3);
  return {
    width: 170,
    height: 240,
    paint(c, r) {
      paper(c, 170, 240, base, r);
      c.fillStyle = "#f4ead0";
      c.fillRect(12, 14, 146, 78);
      headline(c, title, { x: 19, y: 18, width: 132, height: 70 }, 27, {
        bold: true,
        family: "serif",
      });
      c.strokeStyle = c.fillStyle = "#f4ead0";
      c.lineWidth = 2.5;
      const disc = (x: number, y: number, radius: number) => {
        c.beginPath();
        c.arc(x, y, radius, 0, Math.PI * 2);
        c.fill();
      };
      if (art === 0) {
        // A sun over ploughed rows.
        disc(85, 138, 26);
        for (let i = 0; i < 7; i++) {
          c.beginPath();
          c.moveTo(12, 164 + i * 5.5);
          c.bezierCurveTo(60, 148 + i * 7, 110, 184 + i * 3, 158, 160 + i * 5.5);
          c.stroke();
        }
      } else if (art === 1) {
        // Pods in a cluster.
        const hex = (x: number, y: number) => {
          c.beginPath();
          for (let i = 0; i < 6; i++)
            c.lineTo(x + Math.cos(i * 1.047) * 18, y + Math.sin(i * 1.047) * 18);
          c.closePath();
          if (r() < 0.35) c.fill();
          else c.stroke();
        };
        for (let col = 0; col < 4; col++)
          for (let row = 0; row < 3; row++) hex(44 + col * 28, 122 + row * 33 + (col % 2) * 16.5);
      } else {
        // One great slice of toast, rising.
        toastMark(c, 45, 108, 80, "#3a1c06");
        for (let i = 0; i < 13; i++)
          disc(between(r, 20, 150), between(r, 105, 200), between(r, 0.6, 2));
      }
      print(c, "THE DEFINITIVE GUIDE, 1st ed.", 85, 214, 7, { align: "center", colour: "#f4ead0" });
      print(c, "Hyperloaf Press", 85, 227, 7, {
        align: "center",
        italic: true,
        family: "serif",
        colour: "#f4ead0",
      });
      shade(c, [0, 0, 12, 240], "0,0,0,0.35", "0,0,0,0", true);
      if (r() < 0.5) coffeeRing(c, between(r, 100, 140), between(r, 150, 200), 20, r);
    },
  };
}

/** "December" heads the page, the other lines are written under it; days up to today are crossed. */
export function calendar(text: string, random: Random): Drawing {
  const [month = "DECEMBER", ...notes] = text.split("\n");
  const today = 23;
  // The days that the notes are about, or one that nobody remembers.
  const named = notes.map((n) => Number(/^(\d{1,2})\b/.exec(n)?.[1])).filter(Boolean);
  const circled = named.length ? named : [Math.floor(between(random, 25, 31))];
  return {
    width: 300,
    height: 400,
    density: 1.2,
    paint(c, r) {
      paper(c, 300, 400, "#f4f2ea", r);
      c.fillStyle = "#a9261f";
      c.fillRect(0, 0, 300, 92);
      print(c, month.toUpperCase(), 150, 58, 36, {
        bold: true,
        align: "center",
        colour: "#fff6ea",
        within: 270,
      });
      print(c, "Hyperloaf · deploy freeze edition", 150, 78, 11, {
        align: "center",
        colour: "#fff6ea",
      });
      c.fillStyle = "#2a2b30";
      for (let x = 30; x < 290; x += 24) c.fillRect(x, 4, 5, 16);
      const [left, top, w, h] = [10, 118, 40, 40];
      ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].forEach((d, i) =>
        print(c, d, left + i * w + 20, 111, 12, {
          bold: true,
          align: "center",
          colour: i > 4 ? "#a9261f" : "#2a2b30",
        }),
      );
      // December 2026 starts on a Tuesday.
      for (let day = 1; day <= 31; day++) {
        const x = left + (day % 7) * w;
        const y = top + Math.floor(day / 7) * h;
        c.strokeStyle = "rgba(40,42,50,0.35)";
        c.lineWidth = 0.6;
        c.strokeRect(x, y, w, h);
        print(c, String(day), x + 4, y + 13, 12, { colour: day % 7 > 4 ? "#a9261f" : "#1c1d20" });
        const o = { colour: "#a9261f", width: 2.2, random: r };
        if (day < today) {
          scribble(
            c,
            [
              [x + 7, y + 9],
              [x + 33, y + 33],
            ],
            o,
          );
          scribble(
            c,
            [
              [x + 33, y + 8],
              [x + 8, y + 32],
            ],
            o,
          );
        }
        if (circled.includes(day)) {
          const ring = Array.from({ length: 11 }, (_, i): [number, number] => [
            x + 20 + Math.cos(i * 0.68) * 19,
            y + 20 + Math.sin(i * 0.68) * 17,
          ]);
          scribble(c, ring, { ...o, colour: "#1d3f9e" });
        }
      }
      const words = notes.join("\n");
      if (words)
        write(c, words, {
          hand: "marker",
          random: r,
          x: 18,
          y: 328,
          size: 13,
          width: 264,
          color: "#1d3f9e",
        });
    },
  };
}

export function keyLabel(text: string, _random: Random): Drawing {
  return {
    width: 60,
    height: 20,
    density: 6,
    paint(c, r) {
      c.fillStyle = "#1d1e22";
      c.fillRect(0, 0, 60, 20);
      for (let i = 0; i < 120; i++) {
        c.fillStyle = "rgba(255,255,255,0.07)";
        c.fillRect(r() * 60, r() * 20, between(r, 2, 9), 0.15);
      }
      shade(c, [0, 1, 60, 7], "255,255,255,0.2", "255,255,255,0.02");
      // Embossed: stressed plastic turns white, with a shadow beneath.
      const at = { bold: true, family: "monospace", align: "center", within: 54 } as const;
      print(c, text.toUpperCase(), 30, 13.9, 9.5, { ...at, colour: "#000" });
      print(c, text.toUpperCase(), 30, 13.4, 9.5, { ...at, colour: "#f3f2ec" });
    },
  };
}
