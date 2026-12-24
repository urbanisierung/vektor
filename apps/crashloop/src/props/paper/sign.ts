/** Company signs: the official ones, and the one somebody made at home. */
import { between, pick, seeded } from "../random";
import type { Ctx, Drawing, Random } from "../types";
import { write } from "./hand";
import { headline, paper, print, shade, tape, toastMark } from "./stock";

export type SignStyle = "warning" | "door" | "notice" | "exit";
const [W, H] = [297, 210];

export function styleFor(text: string): SignStyle {
  if (/danger|warning|caution|voltage|hazard|do not/i.test(text)) return "warning";
  if (/\bexit\b|emergency|this way|assembly point/i.test(text)) return "exit";
  if (/!{2}|please|kitchen|fridge|mug|whoever/i.test(text)) return "notice";
  return "door";
}

function warning(c: Ctx, head: string, rest: string, random: Random) {
  paper(c, W, H, "#f7c417", random);
  // Hazard stripes all round.
  c.save();
  c.beginPath();
  c.rect(0, 0, W, H);
  c.rect(14, 14, W - 28, H - 28);
  c.clip("evenodd");
  c.fillStyle = "#17161a";
  for (let x = -H; x < W + H; x += 24) {
    c.beginPath();
    c.moveTo(x, H);
    c.lineTo(x + 12, H);
    c.lineTo(x + 12 + H, 0);
    c.lineTo(x + H, 0);
    c.fill();
  }
  c.restore();
  c.lineJoin = "round";
  c.lineWidth = 7;
  c.strokeStyle = "#17161a";
  c.beginPath();
  c.moveTo(62, 28);
  c.lineTo(98, 92);
  c.lineTo(26, 92);
  c.closePath();
  c.stroke();
  print(c, "!", 62, 85, 44, { bold: true, align: "center" });
  headline(c, head, { x: 108, y: 24, width: 165, height: 72 }, 36, { bold: true });
  c.fillStyle = "#17161a";
  c.fillRect(26, 101, W - 52, 2.5);
  headline(c, rest, { x: 28, y: 109, width: W - 56, height: 80 }, 24, { bold: true });
}

function door(c: Ctx, head: string, rest: string, random: Random) {
  paper(c, W, H, "#eef0ee", random);
  c.fillStyle = "#7a4213";
  c.fillRect(0, 0, W, 34);
  toastMark(c, 13, 6, 22, "#3f2008");
  print(c, "HYPERLOAF", 42, 23, 12, { bold: true, colour: "#fbeed4" });
  print(c, "Toast as a Service", W - 14, 22, 8, { align: "right", colour: "#fbeed4" });
  headline(c, head, { x: 18, y: 46, width: W - 36, height: rest ? 96 : 140 }, 58, { bold: true });
  if (rest)
    headline(c, rest, { x: 24, y: 146, width: W - 48, height: 48 }, 19, { colour: "#4a4d55" });
  shade(c, [0, 0, W, H], "255,255,255,0.18", "60,70,90,0.12");
  c.fillStyle = "#8d9094";
  for (const x of [8, W - 8])
    for (const y of [42, H - 8]) {
      c.beginPath();
      c.arc(x, y, 3, 0, Math.PI * 2);
      c.fill();
    }
}

/** Our own clip art: a very cross mug. */
function crossMug(c: Ctx, x: number, y: number, s: number) {
  c.save();
  c.translate(x, y);
  c.scale(s / 100, s / 100);
  c.lineWidth = 5;
  c.lineCap = c.lineJoin = "round";
  c.strokeStyle = "#17161a";
  c.fillStyle = "#4bb3e6";
  c.beginPath();
  c.arc(76, 56, 17, -1.4, 1.4);
  c.stroke();
  c.beginPath();
  c.roundRect(14, 30, 62, 62, [4, 4, 18, 18]);
  c.fill();
  c.stroke();
  c.beginPath();
  for (const [a, b, d, e] of [
    [27, 48, 40, 55],
    [63, 48, 50, 55],
  ] as const) {
    c.moveTo(a, b);
    c.lineTo(d, e);
  }
  c.moveTo(32, 78);
  c.quadraticCurveTo(45, 64, 58, 78);
  for (const dx of [28, 45, 62]) {
    c.moveTo(dx, 22);
    c.bezierCurveTo(dx - 8, 14, dx + 8, 10, dx, 2);
  }
  c.stroke();
  c.fillStyle = "#17161a";
  for (const dx of [34, 56]) c.fillRect(dx - 3, 57, 6, 7);
  c.restore();
}

function notice(c: Ctx, head: string, rest: string, random: Random) {
  paper(c, W, H, "#f7f5ee", random);
  const loud = `${head.replace(/[.!]+$/, "")}!!!!!`;
  headline(c, loud, { x: 16, y: 16, width: W - 32, height: 66 }, 40, {
    bold: true,
    colour: "#c8161d",
  });
  c.fillStyle = "#c8161d";
  c.fillRect(40, 84, W - 80, 2);
  headline(c, rest || "THIS MEANS YOU!!!", { x: 96, y: 90, width: 186, height: 104 }, 25, {
    bold: true,
    colour: "#15308f",
  });
  crossMug(c, 14, 100, 78);
  // A yellow starburst, because it was in the menu.
  c.save();
  c.translate(56, 183);
  c.fillStyle = "#ffd91a";
  c.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r = i % 2 ? 0.72 : 1;
    c.lineTo(Math.cos(a) * r * 36, Math.sin(a) * r * 18);
  }
  c.fill();
  c.restore();
  print(c, "THANK YOU :)", 56, 186, 9, {
    bold: true,
    align: "center",
    colour: "#19713a",
    within: 52,
  });
  tape(c, 10, 9, 36, -0.75);
  tape(c, W - 10, 9, 36, 0.75);
  tape(c, 10, H - 9, 36, 0.75);
  tape(c, W - 10, H - 9, 36, -0.75);
}

function exit(c: Ctx, head: string, rest: string, random: Random) {
  paper(c, W, H, "#0d7a43", random);
  c.strokeStyle = c.fillStyle = "#f2f7ef";
  c.lineWidth = 4;
  c.strokeRect(9, 9, W - 18, H - 18);
  // A runner who did not leave without the toast.
  c.lineWidth = 12;
  c.lineCap = c.lineJoin = "round";
  const limb = (...p: [number, number][]) => {
    c.beginPath();
    for (const [x, y] of p) c.lineTo(x, y);
    c.stroke();
  };
  limb([84, 58], [68, 98]);
  limb([68, 98], [94, 114], [92, 146]);
  limb([68, 98], [52, 126], [24, 130]);
  limb([80, 66], [106, 80], [124, 66]);
  limb([80, 66], [56, 66], [42, 86]);
  c.beginPath();
  c.arc(96, 40, 13, 0, Math.PI * 2);
  c.fill();
  c.fillRect(120, 48, 20, 18);
  c.beginPath();
  c.arc(125, 48, 6, 0, Math.PI * 2);
  c.arc(135, 48, 6, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  for (const p of [
    [168, 66],
    [218, 66],
    [218, 42],
    [272, 84],
    [218, 126],
    [218, 102],
    [168, 102],
  ])
    c.lineTo(p[0]!, p[1]!);
  c.fill();
  const white = { bold: true, colour: "#f2f7ef" };
  headline(c, head, { x: 18, y: 150, width: W - 36, height: rest ? 32 : 44 }, 34, white);
  if (rest) headline(c, rest, { x: 18, y: 182, width: W - 36, height: 16 }, 12, white);
}

const STYLES = { warning, door, notice, exit };

export function sign(text: string, random: Random, style?: SignStyle): Drawing {
  const all = text.split("\n");
  const added = all.filter((l) => l.startsWith("+ ")).map((l) => l.slice(2));
  const [head = "", ...rest] = all.filter((l) => !l.startsWith("+ "));
  const kind = style ?? styleFor(text);
  const hand = pick(random, ["marker", "ballpoint", "hurried"] as const);
  const tilt = between(random, -0.09, 0.05);
  const colour = seeded(text)() < 0.5 ? "#1d3f9e" : "#17181c";
  return {
    width: W,
    height: H,
    density: 1.5,
    paint(c, r) {
      STYLES[kind](c, head, rest.join("\n"), r);
      if (!added.length) return;
      // Scrawled on a strip of masking tape, so it reads on any colour.
      const words = added.join("\n");
      c.save();
      c.translate(W * 0.64, H - 33);
      c.rotate(tilt);
      c.fillStyle = "rgba(240,230,190,0.94)";
      const size = 9;
      const probe = write(c, words, { hand, random: r, x: 0, y: -900, size, width: 160 });
      const top = 22 - probe.height;
      c.fillRect(-probe.width / 2 - 7, top - 4, probe.width + 14, probe.height + 8);
      write(c, words, {
        hand,
        random: r,
        x: 0,
        y: top,
        size,
        width: 160,
        align: "center",
        color: colour,
      });
      c.restore();
    },
  };
}
