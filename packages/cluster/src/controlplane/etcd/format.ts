/** Sizes and tables as etcd's tools print them. */
import type { Output } from "../../api";

/** 25 MB, 348 kB: as `humanize.Bytes`. */
export function si(bytes: number): string {
  if (bytes < 10) return `${bytes} B`;
  const units = ["B", "kB", "MB", "GB", "TB"];
  const e = Math.floor(Math.log10(bytes) / 3);
  const value = Math.floor((bytes / 1000 ** e) * 10 + 0.5) / 10;
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[e]}`;
}

const line = (cells: string[]): string => `│${cells.map((c) => ` ${c} `).join("│")}│\n`;

const centre = (text: string, width: number): string =>
  text.padStart(text.length + Math.floor((width - text.length) / 2)).padEnd(width);

const numeric = (text: string): boolean =>
  /^(-?\d[\d.]*( ?([kMGT]?B|%|m?s))?|\d[\d.]*%|true|false)$/.test(text);

/** Words stand left, numbers and what has a size stand right. */
export function table(head: readonly string[], rows: readonly (readonly string[])[]): string {
  const widths = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i]!.length)));
  const rule = (left: string, middle: string, right: string): string =>
    `${left}${widths.map((w) => "─".repeat(w + 2)).join(middle)}${right}\n`;
  return [
    rule("┌", "┬", "┐"),
    line(head.map((h, i) => centre(h, widths[i]!))),
    rule("├", "┼", "┤"),
    ...rows.map((r) =>
      line(r.map((c, i) => (numeric(c) ? c.padStart(widths[i]!) : c.padEnd(widths[i]!)))),
    ),
    rule("└", "┴", "┘"),
  ].join("");
}

export const said = (stdout: string, stderr = "", code = 0): Output => ({ code, stdout, stderr });
/** 128 is for a wrong command line, 1 for the rest. */
export const wrong = (text: string, code = 1, before = ""): Output =>
  said("", `${before}Error: ${text}\n`, code);

export type Options = Record<string, string>;
/** Flags in any place; `spec`: name to whether it takes a value. */
export function split(
  args: readonly string[],
  spec: Readonly<Record<string, boolean>>,
): { words: string[]; options: Options; unknown?: string; lacks?: string } {
  const words: string[] = [];
  const options: Options = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    const [, long, short, inline] = /^(?:--([\w-]+)|-([a-z]))(?:=([\s\S]*))?$/.exec(arg) ?? [];
    const name = long ?? (short === "w" ? "write-out" : short === "h" ? "help" : short);
    if (name === undefined) {
      words.push(arg);
      continue;
    }
    const takes = spec[name];
    if (takes === undefined)
      return { words, options, unknown: `unknown flag: ${long ? "--" : "-"}${long ?? short}` };
    const value = inline ?? (takes ? args[++i] : "true");
    if (value === undefined) return { words, options, lacks: `flag needs an argument: --${name}` };
    options[name] = value;
  }
  return { words, options };
}
