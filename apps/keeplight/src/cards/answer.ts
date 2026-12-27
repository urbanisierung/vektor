/** Whether something typed is right. A small slip counts as known, but only just. */
import type { Answer } from "./memory";

const bare = (text: string): string =>
  text
    .toLowerCase()
    .normalize("NFC")
    .replaceAll(/[‘’`´]/g, "'")
    .replaceAll(/[–—−]/g, "-")
    .replaceAll(/\([^)]*\)/g, " ")
    .replaceAll(/[.!?…"“”„«»]+/g, " ")
    .replaceAll(/\s+/g, " ")
    .trim();

/** What Germans write without their letters is right; without any accent it is a slip. */
const spelled = (s: string): string =>
  s.replaceAll("ä", "ae").replaceAll("ö", "oe").replaceAll("ü", "ue").replaceAll("ß", "ss");
const plain = (s: string): string => s.normalize("NFD").replaceAll(/\p{M}/gu, "");
/** Small words in front that nobody was asked for. */
const LEAD = /^(to|the|a|an) /;

const NUMBER = /^[+-]?\d{1,3}(?:[ .,']?\d{3})*(?:[.,]\d+)?$/;
/** "1,000", "1 000" and "1.000" are the same; a comma before other than three digits is a decimal point. */
function numeric(text: string): string | null {
  const t = text.trim().replaceAll("−", "-");
  if (!NUMBER.test(t) && !/^[+-]?\d+([.,]\d+)?$/.test(t)) return null;
  return t
    .replace(/^\+/, "")
    .replaceAll(/[ .,'](?=\d{3}(?!\d))/g, "")
    .replace(",", ".");
}

/** Steps from one word to another: letters left out, added, wrong or swapped. */
export function distance(a: string, b: string): number {
  const [s, t] = [Array.from(a), Array.from(b)];
  let two: number[] = [];
  let one = t.map((_, j) => j + 1);
  one.unshift(0);
  for (let i = 1; i <= s.length; i++) {
    const row = [i];
    for (let j = 1; j <= t.length; j++) {
      let d = Math.min(row[j - 1]! + 1, one[j]! + 1, one[j - 1]! + Number(s[i - 1] !== t[j - 1]));
      if (i > 1 && j > 1 && s[i - 1] === t[j - 2] && s[i - 2] === t[j - 1])
        d = Math.min(d, two[j - 2]! + 1);
      row.push(d);
    }
    two = one;
    one = row;
  }
  return one[t.length]!;
}

/** "usual, ordinary" and "usual / ordinary": any of them will do, and so will all. */
const choices = (answer: string): string[] => {
  const parts = bare(answer)
    .split(/\s*[,;/]\s*|\s+or\s+|\s+oder\s+/)
    .filter(Boolean);
  return [bare(answer), ...parts];
};

export function check(typed: string, answer: string): Answer {
  const number = numeric(answer);
  if (number !== null) return numeric(typed) === number ? "good" : "missed";
  const said = bare(typed);
  if (!said) return "missed";
  const parts = choices(typed);
  const rights = new Set(choices(answer).map(spelled));
  if (parts.length > 2 && parts.slice(1).every((p) => rights.has(spelled(p)))) return "good";
  let best: Answer = "missed";
  for (const right of choices(answer)) {
    const [a, b] = [spelled(said), spelled(right)];
    if (a === b || a.replace(LEAD, "") === b.replace(LEAD, "")) return "good";
    const slips = b.length >= 9 ? 2 : b.length >= 4 ? 1 : 0;
    if (plain(said) === plain(right) || distance(a, b) <= slips) best = "hard";
  }
  return best;
}

/** Short enough to be typed while a bird waits. */
export const writable = (answer: string): boolean =>
  answer.length <= 28 && answer.split(/\s+/).length <= 4;
