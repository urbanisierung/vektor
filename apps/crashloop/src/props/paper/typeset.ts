/** Sets blocks into a column, shrinking until they fit. */
import type { Ctx } from "../types";
import type { Block, Span } from "./blocks";
import { lines, print, type Type, widthOf } from "./stock";

export interface Column {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Body size in millimetres when there is room. */
  size: number;
  family: NonNullable<Type["family"]>;
  /** Keep the line breaks of the source, as letters do. */
  hard?: boolean;
  /** Draws a highlighter stroke behind the first command. */
  highlight?: boolean;
}

const typeOf = (span: Span, column: Column): Type => ({
  family: span.style === "code" ? "monospace" : column.family,
  bold: span.style === "bold",
  italic: span.style === "italic",
});

/** Lays out from the top and returns the height; draws only when `draw`. */
function lay(c: Ctx, blocks: readonly Block[], column: Column, size: number, draw: boolean) {
  const { x, width, family, hard } = column;
  let y = column.y;
  let marked = !column.highlight;
  const marker = (mx: number, w: number, baseline: number, s: number) => {
    if (marked) return;
    marked = true;
    c.fillStyle = "rgba(255,226,0,0.55)";
    c.beginPath();
    c.moveTo(mx - s * 0.4, baseline - s * 0.95);
    c.lineTo(mx + w + s * 0.5, baseline - s * 1.05);
    c.lineTo(mx + w + s * 0.2, baseline + s * 0.35);
    c.lineTo(mx - s * 0.2, baseline + s * 0.42);
    c.fill();
  };

  /** Words of several styles, wrapped into one paragraph. */
  const flow = (spans: readonly Span[], left: number, s: number, bold = false) => {
    let pen = left;
    for (const span of spans) {
      const type = { ...typeOf(span, column), ...(bold && { bold }) };
      const set = span.style === "code" ? s * 0.92 : s;
      // A command stays in one piece, unless no line can hold it.
      const whole = span.style === "code" && widthOf(c, span.text, set, type) <= width;
      const text = hard ? span.text : span.text.replace(/\n/g, " ");
      for (const word of whole ? [text] : text.split(/(\n| +)/)) {
        if (word === "\n") {
          pen = left;
          y += s * 1.45;
          continue;
        }
        const w = widthOf(c, word, set, type);
        if (word.trim() === "") {
          if (pen > left) pen += w;
          continue;
        }
        if (pen > left && pen + w > x + width) {
          pen = left;
          y += s * 1.45;
        }
        if (draw) {
          if (span.style === "code") {
            c.fillStyle = "rgba(40,40,50,0.08)";
            c.fillRect(pen - s * 0.1, y + s * 0.1, w + s * 0.2, s * 1.2);
            if (word.includes("kubectl")) marker(pen, w, y + s, s);
          }
          print(c, word, pen, y + s, set, { ...type, within: x + width - pen });
        }
        pen += w;
      }
    }
    y += s * 1.45;
  };

  for (const block of blocks) {
    if (block.kind === "heading") {
      const s = size * [1.85, 1.4, 1.15][block.level - 1]!;
      y += s * 0.35;
      flow(block.spans, x, s, true);
      if (block.level < 3 && draw) {
        c.fillStyle = block.level === 1 ? "#8a4b16" : "rgba(30,30,35,0.25)";
        c.fillRect(x, y - s * 0.05, width, block.level === 1 ? 0.9 : 0.35);
      }
      y += s * 0.3;
    } else if (block.kind === "text") flow(block.spans, x, size);
    else if (block.kind === "list") {
      for (const item of block.items) {
        const left = x + size * 1.9;
        if (draw && item.box) {
          c.strokeStyle = "#1c1d20";
          c.lineWidth = size * 0.09;
          c.strokeRect(x + size * 0.35, y + size * 0.2, size * 0.9, size * 0.9);
          if (item.done) print(c, "✓", x + size * 0.3, y + size, size * 1.3);
        } else if (draw) print(c, item.mark, x + size * 0.4, y + size, size, { family });
        flow(item.spans, left, size);
      }
    } else {
      // Commands never wrap: the longest line decides their size.
      const longest = Math.max(
        1,
        ...block.lines.map((l) => widthOf(c, l, 100, { family: "monospace" })),
      );
      const s = Math.min(size * 0.95, ((width - size * 1.6) * 100) / longest);
      const h = block.lines.length * s * 1.4 + size * 0.9;
      if (draw) {
        c.fillStyle = "rgba(50,52,62,0.11)";
        c.fillRect(x, y, width, h);
        c.fillStyle = "rgba(50,52,62,0.45)";
        c.fillRect(x, y, 0.9, h);
        block.lines.forEach((line, i) => {
          const base = y + size * 0.4 + s * (1.05 + i * 1.4);
          if (!line.startsWith("#") && line.trim())
            marker(x + size * 0.8, widthOf(c, line, s, { family: "monospace" }), base, s);
          print(c, line, x + size * 0.8, base, s, {
            family: "monospace",
            colour: line.startsWith("#") ? "#5c6068" : "#15161a",
          });
        });
      }
      y += h;
    }
    y += size * 0.75;
  }
  return y - column.y;
}

export function typeset(c: Ctx, blocks: readonly Block[], column: Column): number {
  let size = column.size;
  while (size > 0.8 && lay(c, blocks, column, size, false) > column.height) size *= 0.94;
  return lay(c, blocks, column, size, true);
}

/** Plain lines in one face, for print-outs that know no Markdown. */
export function plain(c: Ctx, text: string, column: Column) {
  let size = column.size;
  const type = { family: column.family };
  let set = lines(c, text, size, column.width, type);
  while (size > 0.8 && set.length * size * 1.45 > column.height)
    set = lines(c, text, (size *= 0.94), column.width, type);
  set.forEach((line, i) =>
    print(c, line, column.x, column.y + size * (1 + i * 1.45), size, {
      ...type,
      within: column.width,
    }),
  );
}
