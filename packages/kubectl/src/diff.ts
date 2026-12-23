/** `diff -u -N` of two directories of flat files, for `kubectl diff`. */
import type { Files } from "./files";

const CONTEXT = 3;

interface Edit {
  sign: " " | "-" | "+";
  line: string;
}

const same = (line: string): Edit => ({ sign: " ", line });

/** The shortest edit script, by the longest common subsequence. */
function edits(a: readonly string[], b: readonly string[]): Edit[] {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  while (end < a.length - start && end < b.length - start && a.at(-1 - end) === b.at(-1 - end))
    end++;
  const x = a.slice(start, a.length - end);
  const y = b.slice(start, b.length - end);
  const common = Array.from({ length: x.length + 1 }, () => new Int32Array(y.length + 1));
  for (let i = x.length - 1; i >= 0; i--)
    for (let j = y.length - 1; j >= 0; j--)
      common[i]![j] =
        x[i] === y[j]
          ? common[i + 1]![j + 1]! + 1
          : Math.max(common[i + 1]![j]!, common[i]![j + 1]!);
  const found: Edit[] = a.slice(0, start).map(same);
  let [i, j] = [0, 0];
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) {
      found.push(same(x[i]!));
      i++;
      j++;
    } else if (i < x.length && (j === y.length || common[i + 1]![j]! >= common[i]![j + 1]!))
      found.push({ sign: "-", line: x[i++]! });
    else found.push({ sign: "+", line: y[j++]! });
  }
  return [...found, ...a.slice(a.length - end).map(same)];
}

const lines = (text: string): string[] => (text ? text.replace(/\n$/, "").split("\n") : []);

/** "3,4", "3" for one line, "0,0" for none. */
const range = (before: number, count: number): string =>
  count === 1 ? `${before + 1}` : `${count ? before + 1 : before},${count}`;

function hunks(all: readonly Edit[]): string {
  let out = "";
  let [a, b, i] = [0, 0, 0];
  while (i < all.length) {
    const next = all.findIndex((e, at) => at >= i && e.sign !== " ");
    if (next < 0) break;
    const from = Math.max(i, next - CONTEXT);
    a += from - i;
    b += from - i;
    // Changes that share context are one hunk.
    let last = next;
    for (let at = next + 1; at < all.length && at - last <= 2 * CONTEXT + 1; at++)
      if (all[at]!.sign !== " ") last = at;
    const to = Math.min(all.length, last + CONTEXT + 1);
    const part = all.slice(from, to);
    const old = part.filter((e) => e.sign !== "+").length;
    const now = part.filter((e) => e.sign !== "-").length;
    out += `@@ -${range(a, old)} +${range(b, now)} @@\n`;
    out += part.map((e) => `${e.sign}${e.line}\n`).join("");
    a += old;
    b += now;
    i = to;
  }
  return out;
}

export function diffDirectories(
  files: Files,
  from: string,
  to: string,
  absolute: (path: string) => string,
  now: number,
): string {
  const [left, right] = [absolute(from), absolute(to)];
  const names = new Set([...files.list(left), ...files.list(right)]);
  const stamp = new Date(now).toISOString().replace("T", " ").replace("Z", "000000 +0000");
  let out = "";
  for (const name of [...names].toSorted()) {
    const a = files.read(`${left}/${name}`) ?? "";
    const b = files.read(`${right}/${name}`) ?? "";
    if (a === b) continue;
    out += `diff -u -N ${from}/${name} ${to}/${name}\n`;
    out += `--- ${from}/${name}\t${stamp}\n+++ ${to}/${name}\t${stamp}\n`;
    out += hunks(edits(lines(a), lines(b)));
  }
  return out;
}
