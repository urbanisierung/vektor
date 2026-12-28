/** The card beside a work. */
import type { Work } from "./catalogue";

export const CARD = { width: 0.2, height: 0.14, pixels: [400, 280] } as const;

/** Lines that fit into `width` pixels. */
export function wrap(measure: (text: string) => number, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const longer = line ? `${line} ${word}` : word;
    if (line && measure(longer) > width) {
      lines.push(line);
      line = word;
    } else line = longer;
  }
  return line ? [...lines, line] : lines;
}

export function drawCard(
  work: Pick<Work, "title" | "artist" | "year" | "medium" | "museum">,
  dark = false,
): OffscreenCanvas {
  const [w, h] = CARD.pixels;
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = dark ? "#1b1a19" : "#f6f3ec";
  ctx.fillRect(0, 0, w, h);
  let y = 24;
  const put = (font: string, color: string, text: string, step: number): void => {
    ctx.font = font;
    ctx.fillStyle = color;
    for (const line of wrap((t) => ctx.measureText(t).width, text, w - 48)) {
      y += step;
      ctx.fillText(line, 24, y);
    }
  };
  const [strong, soft] = dark ? ["#f1ece2", "#a9a296"] : ["#191714", "#6a645a"];
  put("600 24px Helvetica, Arial, sans-serif", strong, work.artist, 26);
  y += 5;
  put("italic 25px Georgia, serif", strong, work.title, 30);
  put("20px Georgia, serif", soft, work.year, 28);
  y += 6;
  put("16px Helvetica, Arial, sans-serif", soft, work.medium, 21);
  put("16px Helvetica, Arial, sans-serif", soft, `Smithsonian ${work.museum}`, 21);
  return canvas;
}
