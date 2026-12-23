/** A4 sheets: mail, letter, handbook page, postmortem, fax and support ticket. */
import { between, seeded } from "../random";
import type { Ctx, Drawing, Random } from "../types";
import { type Block, parseBlocks } from "./blocks";
import { write } from "./hand";
import { coffeeRing, lines, paper, print, scribble, shade, toastMark, widthOf } from "./stock";
import { plain, typeset } from "./typeset";

export type LetterKind = "mail" | "letter" | "postmortem" | "page" | "ticket" | "fax";
export interface LetterOptions {
  title?: string;
  kind?: LetterKind;
}
interface Sheet {
  c: Ctx;
  text: string;
  title: string | undefined;
  /** Fixed by the words, for numbers that belong to them. */
  number: number;
  random: Random;
}

const rule = (c: Ctx, x: number, y: number, width: number, thick = 0.35, colour = "#3a3b40") => {
  c.fillStyle = colour;
  c.fillRect(x, y, width, thick);
};

function mail({ c, text, title, random }: Sheet) {
  paper(c, 210, 297, "#f3f2ed", random);
  const all = text.split("\n");
  const head: [string, string][] = [];
  while (all.length) {
    const found = /^(From|To|Cc|Subject|Date|Sent):\s*(.*)$/.exec(all[0]!);
    if (!found) break;
    head.push([found[1]!, found[2]!]);
    all.shift();
  }
  if (title && !head.some(([k]) => k === "Subject")) head.push(["Subject", title]);
  print(c, "Hyperloaf Mail", 18, 17, 4, { bold: true });
  print(c, "printed for reasons of trust", 192, 17, 3.4, { align: "right", colour: "#55585e" });
  rule(c, 18, 20, 174, 1);
  let y = 30;
  for (const [key, value] of head) {
    print(c, `${key}:`, 18, y, 4.4, { bold: true });
    const bold = key === "Subject";
    for (const line of lines(c, value, 4.4, 146, { bold })) {
      print(c, line, 46, y, 4.4, { bold, within: 146 });
      y += 6.4;
    }
  }
  if (head.length) rule(c, 18, y - 2, 174);
  plain(c, all.join("\n").trim(), {
    x: 18,
    y: y + 4,
    width: 174,
    height: 268 - y - 4,
    size: 5.4,
    family: "sans-serif",
  });
  print(c, "Please consider the toast before printing this e-mail.", 105, 284, 3.2, {
    align: "center",
    colour: "#55585e",
    italic: true,
  });
  // A tired drum: pale bands down the page and a grey streak.
  for (let i = 0; i < 4; i++) {
    c.fillStyle = `rgba(243,242,237,${between(random, 0.25, 0.45)})`;
    c.fillRect(between(random, 10, 200), 0, between(random, 0.3, 1.6), 297);
  }
  c.fillStyle = "rgba(40,40,45,0.08)";
  c.fillRect(between(random, 160, 200), 0, 1.4, 297);
}

function letterhead({ c, text, title, random }: Sheet) {
  paper(c, 210, 297, "#f6f2e7", random);
  toastMark(c, 20, 12, 19);
  print(c, "HYPERLOAF GmbH", 44, 23, 8.5, { family: "serif", bold: true, colour: "#5f300c" });
  print(c, "Toast as a Service", 44, 30, 4.4, { family: "serif", italic: true, colour: "#7a4213" });
  ["Crust Lane 4", "04711 Crumbford", "toast@hyperloaf.example"].forEach((l, i) =>
    print(c, l, 190, 17 + i * 5, 3.4, { align: "right", colour: "#54504a" }),
  );
  rule(c, 20, 36, 170, 0.6, "#a0641f");
  for (const y of [99, 198]) rule(c, 4, y, 6, 0.3, "#777");
  if (title) print(c, title, 25, 55, 5.6, { family: "serif", bold: true, within: 160 });
  const top = title ? 64 : 50;
  const used = typeset(c, parseBlocks(text), {
    x: 25,
    y: top,
    width: 160,
    height: 264 - top,
    size: 5.6,
    family: "serif",
    hard: true,
  });
  const end = top + used;
  if (end < 235) {
    // Somebody signed it, in a hurry and in blue.
    const blue = "#1d3f9e";
    const points = Array.from({ length: 14 }, (_, i): [number, number] => [
      28 + i * 4 + between(random, -5, 5),
      end + 14 + between(random, -7, 7) * (i < 3 ? 1.6 : 0.6),
    ]);
    scribble(c, points, { colour: blue, width: 0.6, random });
    c.save();
    c.translate(143, Math.min(end + 24, 250));
    c.rotate(-0.16);
    c.strokeStyle = "rgba(180,30,25,0.65)";
    c.lineWidth = 1.4;
    c.strokeRect(-34, -13, 68, 23);
    const red = { align: "center", bold: true, colour: "rgba(180,30,25,0.7)" } as const;
    print(c, "APPROVED", 0, 1, 11, red);
    print(c, "by nobody in particular", 0, 7, 4, red);
    c.restore();
  }
  rule(c, 20, 272, 170, 0.3, "#a0641f");
  print(
    c,
    "Managing Directors: the Toaster, by proxy · Registry court of Crumbford · HRB 0x2A",
    105,
    279,
    3,
    { align: "center", colour: "#54504a", within: 170 },
  );
}

function page({ c, text, title, number, random }: Sheet) {
  paper(c, 210, 297, "#f5f0e2", random);
  // The gutter of a bound book.
  shade(c, [0, 0, 16, 297], "90,70,40,0.22", "90,70,40,0", true);
  print(c, "HYPERLOAF ENGINEERING HANDBOOK", 24, 15, 3.4, { colour: "#6d5c42", bold: true });
  if (title) print(c, title, 190, 15, 3.4, { align: "right", colour: "#6d5c42", within: 80 });
  rule(c, 24, 18, 166, 0.3, "#6d5c42");
  const blocks = parseBlocks(text);
  if (title && blocks[0]?.kind !== "heading")
    blocks.unshift({ kind: "heading", level: 1, spans: [{ text: title, style: "plain" }] });
  const used = typeset(c, blocks, {
    x: 24,
    y: 23,
    width: 166,
    height: 252,
    size: 6.2,
    family: "serif",
    highlight: true,
  });
  if (used < 205) margin(c, MARGINALIA[number % MARGINALIA.length]!, 40, used + 38, random);
  print(c, `— ${(number % 300) + 12} —`, 107, 287, 4, { family: "serif", align: "center" });
  if (random() < 0.55)
    coffeeRing(c, between(random, 140, 185), between(random, 215, 260), 22, random);
}

const MARGINALIA = [
  "tried this. now two things\nare broken.",
  "ask Günther first!!",
  "page 2 was used to level\nthe coffee machine",
  "still true in 2026?",
];

/** What a reader left in biro. */
function margin(c: Ctx, text: string, x: number, y: number, random: Random) {
  const o = { hand: "ballpoint" as const, random, x, size: 6, width: 130 };
  const made = write(c, text, { ...o, y });
  const under = y + made.height + 3;
  scribble(
    c,
    [
      [x, under],
      [x + made.width / 2, under + 2],
      [x + made.width, under - 1],
    ],
    {
      colour: "#1b2f8f",
      width: 0.6,
      random,
    },
  );
}

/** "Cause: …" lines become the table every review has. */
export function facts(text: string): { rows: [string, string][]; rest: string } {
  const rows: [string, string][] = [];
  const rest = text.split("\n").filter((line) => {
    const found = /^(Cause|Root cause|Impact|Luck|Trigger|Detection):\s*(.+)$/i.exec(line);
    if (found) rows.push([found[1]!, found[2]!]);
    return !found;
  });
  return { rows, rest: rest.join("\n").trim() };
}

function postmortem({ c, text, title, number, random }: Sheet) {
  paper(c, 210, 297, "#f4f2ea", random);
  print(c, `BLAMELESS POSTMORTEM · PM-${number % 900} · DRAFT v7`, 20, 18, 3.6, {
    bold: true,
    colour: "#9a2a1c",
  });
  print(c, title ?? "Incident review", 20, 31, 10, { bold: true, within: 170 });
  rule(c, 20, 36, 170, 1.2);
  const { rows, rest } = facts(text);
  let y = 43;
  for (const [key, value] of rows) {
    const set = lines(c, value, 4.6, 130);
    const h = set.length * 6.2 + 5;
    c.fillStyle = "rgba(60,62,75,0.1)";
    c.fillRect(20, y, 34, h);
    c.strokeStyle = "#3a3b40";
    c.lineWidth = 0.35;
    c.strokeRect(20, y, 170, h);
    c.strokeRect(54, y, 0, h);
    print(c, key, 23, y + 7.6, 4.6, { bold: true, within: 29 });
    set.forEach((l, i) => print(c, l, 57, y + 7.6 + i * 6.2, 4.6, { within: 130 }));
    y += h;
  }
  // Every list in a review is a list of things to do, one day.
  const blocks = parseBlocks(rest).map((b): Block =>
    b.kind === "list" ? { kind: "list", items: b.items.map((i) => ({ ...i, box: true })) } : b,
  );
  const used = typeset(c, blocks, {
    x: 20,
    y: y + 6,
    width: 170,
    height: 274 - y - 6,
    size: 5.6,
    family: "sans-serif",
  });
  if (y + used < 235) margin(c, "due: never\n(carried over ×4)", 105, y + used + 12, random);
  print(c, "Next review of this review: when it happens again.", 20, 284, 3.4, {
    italic: true,
    colour: "#55585e",
  });
}

function fax({ c, text, title, random }: Sheet) {
  paper(c, 210, 297, "#e8e6e0", random);
  const ink = "#232228";
  print(c, "23-DEC  03:14  FROM: HYPERLOAF BASEMENT  TO: WHOEVER   P.01/01", 8, 9, 3.6, {
    family: "monospace",
    colour: ink,
    within: 194,
  });
  rule(c, 8, 12, 194, 0.5, ink);
  print(c, title ?? "F A X", 105, 30, 12, {
    family: "monospace",
    bold: true,
    align: "center",
    colour: ink,
    within: 180,
  });
  plain(c, text, { x: 18, y: 40, width: 174, height: 240, size: 6.4, family: "monospace" });
  // Thermal dither: the print breaks up and the background gathers dirt.
  for (let i = 0; i < 14000; i++) {
    c.fillStyle = i % 3 ? "rgba(232,230,224,0.85)" : "rgba(50,48,55,0.28)";
    c.fillRect(random() * 210, random() * 297, 0.55, 0.55);
  }
  for (let y = 0; y < 297; y += 1.7) {
    c.fillStyle = "rgba(232,230,224,0.3)";
    c.fillRect(0, y, 210, 0.35);
  }
  shade(c, [0, 0, 30, 297], "110,100,90,0.25", "110,100,90,0", true);
  shade(c, [180, 0, 30, 297], "110,100,90,0", "110,100,90,0.25", true);
}

function ticket({ c, text, title, number, random }: Sheet) {
  paper(c, 210, 297, "#f2f1ec", random);
  print(c, "HYPERLOAF SERVICE DESK", 16, 20, 5, { bold: true });
  print(c, `TICKET #${40000 + (number % 9999)}`, 16, 36, 12, { bold: true, family: "monospace" });
  // A barcode that scans as nothing.
  c.fillStyle = "#17181c";
  for (let x = 138; x < 192; x += between(random, 1.2, 2.4))
    c.fillRect(x, 13, between(random, 0.35, 1.1), 17);
  print(c, `*${number % 1000000}*`, 165, 36, 3.6, { family: "monospace", align: "center" });
  rule(c, 16, 42, 178, 1);
  const stamp = ["Priority: P1 (all are P1)", "Status: WAITING FOR YOU", "SLA: breached in 2023"];
  stamp.forEach((s, i) => print(c, s, 16, 52 + i * 7, 4.6, { family: "monospace" }));
  rule(c, 16, 72, 178);
  const size = 5.8;
  if (title) print(c, title, 16, 84, 6.4, { bold: true, family: "monospace", within: 178 });
  plain(c, text, { x: 16, y: title ? 91 : 78, width: 178, height: 170, size, family: "monospace" });
  c.setLineDash([2, 2]);
  c.strokeStyle = "#55585e";
  c.lineWidth = 0.4;
  c.beginPath();
  c.moveTo(8, 268);
  c.lineTo(202, 268);
  c.stroke();
  c.setLineDash([]);
  const foot = "Was this ticket helpful?   [ ] Yes   [ ] Also yes";
  print(c, foot, 105, 283, Math.min(4.2, (4.2 * 178) / widthOf(c, foot, 4.2)), { align: "center" });
}

const KINDS: Record<LetterKind, (sheet: Sheet) => void> = {
  mail,
  letter: letterhead,
  page,
  postmortem,
  fax,
  ticket,
};

export function letter(text: string, _random: Random, options: LetterOptions = {}): Drawing {
  const { title, kind = "letter" } = options;
  const number = Math.floor(seeded(text)() * 1e6);
  return {
    width: 210,
    height: 297,
    paint(c, random) {
      c.save();
      KINDS[kind]({ c, text, title, number, random });
      c.restore();
    },
  };
}
