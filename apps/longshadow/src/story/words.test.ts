import { expect, test } from "vite-plus/test";
import * as TEXTS from "./texts";
import { worded } from "./words";

/** Every string anywhere in the story. */
function strings(of: unknown, into: string[] = []): string[] {
  if (typeof of === "string") into.push(of);
  else if (typeof of === "object" && of !== null)
    for (const v of Object.values(of)) strings(v, into);
  return into;
}

const KEYS =
  /\b([Pp]ress|[Hh]it|[Hh]old) ([A-Z]\b|Space|Shift|Ctrl|Esc)|\b([Cc]lick|keyboard)\b|(?<![\w'.])[EFQR](?= [a-z])/;

test("by touch the story names no key; with keys its words are untouched", () => {
  const all = strings(TEXTS);
  expect(all.some((s) => KEYS.test(s))).toBe(true);
  for (const s of all) {
    expect(worded(s, false)).toBe(s);
    expect(worded(s, true)).not.toMatch(KEYS);
  }
  expect(worded("Jump off something and press R.", true)).toBe(
    "Jump off something and tap Parasol.",
  );
});
