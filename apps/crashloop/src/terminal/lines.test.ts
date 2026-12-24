import { expect, test } from "vite-plus/test";
import * as lines from "./lines";

/** `|` marks the selection. */
const at = (marked: string): lines.Edit => {
  const [a = "", b = "", c] = marked.split("|");
  return c === undefined
    ? { text: a + b, start: a.length, end: a.length }
    : { text: a + b + c, start: a.length, end: a.length + b.length };
};
const show = ({ text, start, end }: lines.Edit): string =>
  text.slice(0, start) + "|" + (end > start ? `${text.slice(start, end)}|` : "") + text.slice(end);

test("indents and outdents the lines of the selection", () => {
  expect(show(lines.indent(at("a:\nb|: 1")))).toBe("a:\n  b|: 1");
  expect(show(lines.indent(at("|a\nb|\nc")))).toBe("  |a\n  b|\nc");
  expect(show(lines.outdent(at("a:\n  b|: 1")))).toBe("a:\nb|: 1");
  expect(show(lines.outdent(at(" |x")))).toBe("|x");
});

test("duplicates, deletes and moves lines", () => {
  expect(show(lines.duplicate(at("a\nb|b\nc")))).toBe("a\nbb\nb|b\nc");
  expect(show(lines.remove(at("a\nb|b\nc")))).toBe("a\n|c");
  expect(show(lines.remove(at("a\nb|b")))).toBe("a|");
  expect(show(lines.up(at("a\nb|b\nc")))).toBe("b|b\na\nc");
  expect(show(lines.down(at("a\nb|b\nc")))).toBe("a\nc\nb|b");
  expect(show(lines.up(at("a|\nb")))).toBe("a|\nb");
  expect(show(lines.down(at("a\nb|")))).toBe("a\nb|");
});

test("moves the cursor and types at it", () => {
  expect(show(lines.arrow(at("ab|c"), "left"))).toBe("a|bc");
  expect(show(lines.arrow(at("ab|c"), "right"))).toBe("abc|");
  expect(show(lines.arrow(at("abcd\nx\nabc|d"), "up"))).toBe("abcd\nx|\nabcd");
  expect(show(lines.arrow(at("abc|d\nx\nabcd"), "down"))).toBe("abcd\nx|\nabcd");
  expect(show(lines.arrow(at("a|b"), "up"))).toBe("|ab");
  expect(show(lines.put(at("a|bc|d"), ": "))).toBe("a: |d");
});
